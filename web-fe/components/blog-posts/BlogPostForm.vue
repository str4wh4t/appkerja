<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import BlogContentEditor from "@/components/blogs/shared/BlogContentEditor.vue";
import BlogImageField from "@/components/blogs/shared/BlogImageField.vue";
import EntityFormSectionHeader from "@/components/common/EntityFormSectionHeader.vue";
import {
  saveBlogPostWithImage,
  getBlogPostById,
  generateBlogPostSeo,
  type BlogPostStatus,
} from "@/services/graphql/blog-posts.service";
import { getBlogCategoriesPaginated } from "@/services/graphql/blog-categories.service";
import { getBlogTagsPaginated } from "@/services/graphql/blog-tags.service";
import { BLOG_POST_LIST_PENDING_KEY, BLOG_POST_LIST_NOTICE_KEY, getBlogPostListReturnPath } from "@/utils/blog-post-list-state";
import {
  getCurrentUserPermissionCodes,
  hasPermission,
} from "@/services/graphql/user-permissions.service";
import { requireBlogAccess, slugifyBlogValue } from "@/composables/useBlogAccess";
import { blogBodyPlainText } from "@/utils/blog-body";
import { assertBlogJpegFile } from "@/utils/blog-image";

const props = defineProps<{
  mode: "create" | "edit";
  recordId?: string;
}>();

const router = useRouter();
const isCreate = computed(() => props.mode === "create");
const pageTitle = computed(() => (isCreate.value ? "Create Post" : "Update Post"));
const pageSubtitle = computed(() =>
  isCreate.value
    ? "Add a post for the active tenant."
    : "Update this post, publishing state, and SEO fields.",
);
const breadcrumbs = computed(() => [
  { title: "Posts", to: "/blog-posts", disabled: false },
  { title: isCreate.value ? "Create" : "Update", disabled: true },
]);


const isLoading = ref(false);
const isSaving = ref(false);
const isGeneratingSeo = ref(false);
const formReady = ref(false);
const formError = ref("");
const successSnackbar = ref(false);
const successMessage = ref("");
const saveErrorDialog = ref(false);
const saveErrorTitle = ref("Failed to save changes");
const saveErrorMessage = ref("");
const allowed = ref(true);
const canView = ref(false);
const canPublish = ref(false);
const canCallAi = ref(false);
const slugTouched = ref(false);
const contentTouched = ref(false);

const formRef = ref<{
  validate: () => Promise<{ valid: boolean }>;
  resetValidation: () => void;
} | null>(null);

type BlogPostFormState = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  blogCategoryId: string | null;
  blogTagIds: string[];
  status: BlogPostStatus;
  featured: boolean;
  commentsEnabled: boolean;
  publishedAt: string;
  seoTitle: string;
  seoDescription: string;
  imageUrl: string;
  imageAlt: string;
};

const emptyForm = (): BlogPostFormState => ({
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  blogCategoryId: null,
  blogTagIds: [],
  status: "draft",
  featured: false,
  commentsEnabled: true,
  publishedAt: "",
  seoTitle: "",
  seoDescription: "",
  imageUrl: "",
  imageAlt: "",
});

const cloneForm = (source: BlogPostFormState): BlogPostFormState => ({
  ...source,
  blogTagIds: [...source.blogTagIds],
});

const form = ref<BlogPostFormState>(emptyForm());
const baseline = ref<BlogPostFormState>(cloneForm(form.value));
const blogImageFile = ref<File | null>(null);
const removeImagePending = ref(false);
const categoryItems = ref<Array<{ title: string; value: string }>>([]);
const tagItems = ref<Array<{ title: string; value: string }>>([]);

const generateSeo = async () => {
  formError.value = '';
  if (!form.value.title.trim() || !blogBodyPlainText(form.value.content)) {
    formError.value = 'Enter a title and content before generating SEO metadata.';
    return;
  }
  isGeneratingSeo.value = true;
  try {
    const response = await generateBlogPostSeo(form.value.title, form.value.content);
    const suggestion = response.data?.blogPostsGenerateSeo;
    if (!suggestion) throw new Error('SEO metadata could not be generated.');
    form.value.seoTitle = suggestion.seoTitle;
    form.value.seoDescription = suggestion.seoDescription;
  } catch (error: any) {
    formError.value = error?.message || 'SEO metadata could not be generated.';
  } finally {
    isGeneratingSeo.value = false;
  }
};

const statusItems = computed(() => {
  const items = [
    { title: "Draft", value: "draft" },
    { title: "Scheduled", value: "scheduled" },
    { title: "Published", value: "published" },
    { title: "Archived", value: "archived" },
  ];
  if (canPublish.value) return items;
  return items.filter((item) => item.value === "draft" || item.value === form.value.status);
});

const titleRules = [
  (v: string) => !!String(v || "").trim() || "Title is required",
  (v: string) => String(v || "").trim().length <= 200 || "Title must be at most 200 characters",
];
const slugRules = [
  (v: string) => !!String(v || "").trim() || "Slug is required",
  (v: string) =>
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(v || "").trim()) ||
    "Slug may contain only lowercase letters, numbers, and hyphens",
];
const contentRules = [
  (v: string) => !!blogBodyPlainText(v) || "Content is required",
];
const contentError = computed(() => {
  if (!contentTouched.value) return "";
  const result = contentRules[0](form.value.content);
  return result === true ? "" : String(result);
});

const toLocalInput = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const rememberBaseline = () => {
  baseline.value = cloneForm(form.value);
  blogImageFile.value = null;
  removeImagePending.value = false;
};

const resetForm = async () => {
  form.value = cloneForm(baseline.value);
  formError.value = "";
  contentTouched.value = false;
  blogImageFile.value = null;
  removeImagePending.value = false;
  await nextTick();
  formRef.value?.resetValidation();
};

const returnToList = async (notice?: string) => {
  if (import.meta.client) {
    sessionStorage.setItem(BLOG_POST_LIST_PENDING_KEY, "1");
    if (notice) sessionStorage.setItem(BLOG_POST_LIST_NOTICE_KEY, notice);
  }
  await router.push(getBlogPostListReturnPath());
};

const goView = async () => {
  const id = String(props.recordId || "").trim();
  if (!id || isCreate.value || !canView.value) return;
  await router.push(`/blog-posts/${id}`);
};

const onTitleInput = (value: string) => {
  form.value.title = value;
  if (!slugTouched.value) {
    form.value.slug = slugifyBlogValue(value);
  }
};

const loadOptions = async () => {
  const tags = await getBlogTagsPaginated(1, 250, "", "name", false);
  const categoryRows: import("@/services/graphql/blog-categories.service").BlogCategoryRow[] = [];
  for (let page = 1; ; page++) {
    const response = await getBlogCategoriesPaginated(page, 250, "", "name", false);
    const result = response.data?.blogCategoriesFindAllPaginated;
    const batch = result?.data ?? [];
    categoryRows.push(...batch);
    if (!result || categoryRows.length >= result.total || !batch.length) break;
  }
  categoryItems.value = categoryRows.map(
    (row) => ({ title: row.name, value: row.id }),
  );
  if (isCreate.value) {
    form.value.blogCategoryId = categoryRows.find((row) => row.isDefault)?.id ?? null;
  }
  tagItems.value = (tags.data?.blogTagsFindAllPaginated?.data ?? []).map((row) => ({
    title: row.name,
    value: row.id,
  }));
};

const loadRecord = async () => {
  if (!props.recordId) return;
  const response = await getBlogPostById(props.recordId);
  const detail = response.data?.blogPostsFindOne;
  if (!detail) throw new Error("Post not found.");
  form.value = {
    title: detail.title || "",
    slug: detail.slug || "",
    excerpt: detail.excerpt || "",
    content: detail.content || "",
    blogCategoryId: detail.blogCategoryId || null,
    blogTagIds: (detail.tags || []).map((tag) => tag.id),
    status: detail.status || "draft",
    featured: detail.featured === true,
    commentsEnabled: detail.commentsEnabled !== false,
    publishedAt: toLocalInput(detail.publishedAt),
    seoTitle: detail.seoTitle || "",
    seoDescription: detail.seoDescription || "",
    imageUrl: detail.imageUrl || "",
    imageAlt: detail.imageAlt || "",
  };
  slugTouched.value = true;
};

const payloadFromForm = (includePublicationFields = true) => ({
  title: form.value.title.trim(),
  slug: form.value.slug.trim(),
  excerpt: form.value.excerpt.trim() || null,
  content: form.value.content,
  blogCategoryId: form.value.blogCategoryId || null,
  blogTagIds: form.value.blogTagIds,
  ...(includePublicationFields
    ? {
        status: form.value.status,
        publishedAt: form.value.publishedAt
          ? new Date(form.value.publishedAt).toISOString()
          : null,
      }
    : {}),
  featured: form.value.featured,
  commentsEnabled: form.value.commentsEnabled,
  seoTitle: form.value.seoTitle.trim() || null,
  seoDescription: form.value.seoDescription.trim() || null,
  imageAlt: form.value.imageAlt.trim() || null,
});

const submit = async () => {
  contentTouched.value = true;
  const formEl = formRef.value;
  if (formEl) {
    const { valid } = await formEl.validate();
    if (!valid) return;
  }
  if (!blogBodyPlainText(form.value.content)) return;
  if (form.value.status === "scheduled" && !form.value.publishedAt) {
    formError.value = "Scheduled post needs a publish date.";
    return;
  }
  isSaving.value = true;
  formError.value = "";
  saveErrorDialog.value = false;
  try {
    if (isCreate.value) {
      if (blogImageFile.value) await assertBlogJpegFile(blogImageFile.value);
      const created = await saveBlogPostWithImage(null, payloadFromForm(), blogImageFile.value, false);
      const id = created.data?.blogPostsCreateWithImage?.id;
      if (!id) throw new Error("Failed to create post.");
      await returnToList("Post has been created.");
      return;
    }
    if (!props.recordId) return;
    if (blogImageFile.value) await assertBlogJpegFile(blogImageFile.value);
    await saveBlogPostWithImage(props.recordId, payloadFromForm(canPublish.value), blogImageFile.value, removeImagePending.value && !blogImageFile.value);
    try {
      await loadRecord();
      rememberBaseline();
    } catch (reloadError: any) {
      formError.value = reloadError?.message || "Failed to load post form.";
    }
    successMessage.value = "Post has been updated.";
    successSnackbar.value = true;
  } catch (error: any) {
    const message =
      error?.message || (isCreate.value ? "Failed to create post." : "Failed to save changes.");
    if (isCreate.value) {
      formError.value = message;
      return;
    }
    saveErrorTitle.value = "Failed to save changes";
    saveErrorMessage.value = message;
    saveErrorDialog.value = true;
  } finally {
    isSaving.value = false;
  }
};

const removeBlogImage = () => {
  removeImagePending.value = true;
  blogImageFile.value = null;
};

onMounted(async () => {
  isLoading.value = true;
  formError.value = "";
  try {
    const blogAccessAllowed = await requireBlogAccess();
    if (!blogAccessAllowed) return;
    const codes = await getCurrentUserPermissionCodes();
    const needed = isCreate.value ? "blog_posts.create" : "blog_posts.update";
    allowed.value = hasPermission(codes, needed);
    canView.value = hasPermission(codes, "blog_posts.read");
    canPublish.value = hasPermission(codes, "blog_posts.publish");
    canCallAi.value = hasPermission(codes, "ai.call");
    if (!allowed.value) {
      formError.value = "You do not have permission for this action.";
      return;
    }
    await loadOptions();
    if (!isCreate.value) await loadRecord();
    formReady.value = !formError.value;
    if (formReady.value) rememberBaseline();
  } catch (error: any) {
    formError.value = error?.message || "Failed to load post form.";
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <v-card elevation="10">
    <div class="d-flex align-center justify-space-between flex-wrap ga-3 pa-6 border-b">
      <div class="min-width-0">
        <h3 class="text-h5 font-weight-bold mb-1">{{ pageTitle }}</h3>
        <p class="text-subtitle-1 text-medium-emphasis mb-0">{{ pageSubtitle }}</p>
      </div>
      <v-breadcrumbs :items="breadcrumbs" class="record-form-crumbs pa-0 flex-shrink-0" density="compact">
        <template #divider>
          <span class="text-medium-emphasis">/</span>
        </template>
      </v-breadcrumbs>
    </div>

    <v-card-text class="pa-6">
      <v-alert v-if="formError" type="error" variant="tonal" density="compact" class="mb-4" rounded="md">
        {{ formError }}
      </v-alert>
      <v-skeleton-loader v-if="isLoading" type="article, actions" />
      <v-form
        v-else-if="allowed && formReady"
        id="blog-form"
        ref="formRef"
        validate-on="input lazy"
        @submit.prevent="submit"
      >
        <v-row dense>
          <v-col cols="12" md="8">
            <v-text-field
              :model-value="form.title"
              label="Title"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              hint="Required, max 200 characters"
              persistent-hint
              :rules="titleRules"
              @update:model-value="onTitleInput"
            />
          </v-col>
          <v-col cols="12" md="4">
            <v-text-field
              v-model="form.slug"
              label="Slug"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              hint="Unique per tenant"
              persistent-hint
              :rules="slugRules"
              @update:model-value="slugTouched = true"
            />
          </v-col>
          <v-col cols="12">
            <v-textarea
              v-model="form.excerpt"
              label="Excerpt"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              hint="Optional, max 500 characters"
              persistent-hint
              rows="2"
            />
          </v-col>
          <v-col cols="12">
            <div class="text-body-2 mb-2">Content</div>
            <BlogContentEditor
              v-model="form.content"
              :error="contentError"
              @blur="contentTouched = true"
              @ready="rememberBaseline"
            />
            <v-text-field
              v-model="form.content"
              class="d-none"
              :rules="contentRules"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-select
              v-model="form.blogCategoryId"
              label="Category"
              :items="categoryItems"
              item-title="title"
              item-value="value"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              :rules="[(value: string | null) => !!value || 'Category is required']"
              hint="Required"
              persistent-hint
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-select
              v-model="form.blogTagIds"
              label="Tags"
              :items="tagItems"
              item-title="title"
              item-value="value"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              multiple
              chips
              hint="Optional"
              persistent-hint
            />
          </v-col>
          <v-col cols="12" md="4">
            <v-select
              v-model="form.status"
              label="Status"
              :items="statusItems"
              item-title="title"
              item-value="value"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              :disabled="!canPublish"
            />
          </v-col>
          <v-col cols="12" md="4">
            <v-text-field
              v-model="form.publishedAt"
              label="Publish date"
              type="datetime-local"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              :disabled="!canPublish"
              hint="Required when status is Scheduled"
              persistent-hint
            />
          </v-col>
          <v-col cols="12" md="4">
            <fieldset class="form-switch-fieldset form-switch-fieldset--compact">
              <legend>Featured</legend>
              <div class="form-switch-fieldset__row">
                <v-switch
                  v-model="form.featured"
                  color="primary"
                  density="compact"
                  hide-details
                  inset
                  :ripple="false"
                  class="form-switch-fieldset__switch"
                />
                <span class="form-switch-fieldset__state">{{ form.featured ? "Yes" : "No" }}</span>
              </div>
            </fieldset>
          </v-col>
          <v-col cols="12" md="4">
            <fieldset class="form-switch-fieldset form-switch-fieldset--compact">
              <legend>Comments</legend>
              <div class="form-switch-fieldset__row">
                <v-switch
                  v-model="form.commentsEnabled"
                  color="primary"
                  density="compact"
                  hide-details
                  inset
                  :ripple="false"
                  class="form-switch-fieldset__switch"
                />
                <span class="form-switch-fieldset__state">{{ form.commentsEnabled ? "Yes" : "No" }}</span>
              </div>
            </fieldset>
          </v-col>
          <v-col cols="12">
            <EntityFormSectionHeader
              title="Images"
              hint="The post image is the 3840×2160 master image. Other sizes are generated later."
            />
            <BlogImageField
              v-model="blogImageFile"
              label="Post image"
              :image-url="removeImagePending ? '' : form.imageUrl"
              remove-label="Remove post image"
              :disabled="isSaving"
              @remove="removeBlogImage"
            />
            <v-text-field v-model="form.imageAlt" class="mt-3" label="Image alt text" variant="outlined" density="compact" maxlength="500" hint="Describe what the image shows. Leave blank for decorative images." persistent-hint />
          </v-col>
          <v-col cols="12" class="mt-4">
            <EntityFormSectionHeader
              title="SEO"
              hint="Optional title and description for search and sharing."
            />
            <div v-if="canCallAi" class="d-flex justify-start mt-3 mb-2">
              <v-btn variant="tonal" color="primary" class="rounded-pill px-4" prepend-icon="mdi-auto-fix" :loading="isGeneratingSeo" :disabled="isSaving || !form.title.trim() || !blogBodyPlainText(form.content)" @click="generateSeo">Generate SEO</v-btn>
            </div>
            <v-row dense>
              <v-col cols="12">
                <v-text-field
                  v-model="form.seoTitle"
                  label="SEO title"
                  color="primary"
                  variant="outlined"
                  density="compact"
                  hide-details="auto"
                  hint="Optional, max 200 characters"
                  persistent-hint
                />
              </v-col>
              <v-col cols="12">
                <v-textarea
                  v-model="form.seoDescription"
                  label="SEO description"
                  color="primary"
                  variant="outlined"
                  density="compact"
                  hide-details="auto"
                  hint="Optional, max 300 characters"
                  persistent-hint
                  rows="2"
                />
              </v-col>
            </v-row>
          </v-col>
        </v-row>
      </v-form>
    </v-card-text>

    <v-card-actions v-if="!isLoading && allowed && formReady" class="pa-5 border-t">
      <v-btn
        variant="tonal"
        color="secondary"
        class="rounded-pill px-4"
        :disabled="isSaving || isGeneratingSeo"
        @click="returnToList()"
      >
        Back
      </v-btn>
      <v-spacer />
      <v-btn
        type="submit"
        form="blog-form"
        variant="tonal"
        color="success"
        class="rounded-pill px-4"
        :loading="isSaving"
        :disabled="isGeneratingSeo"
      >
        Save
      </v-btn>
      <v-btn
        v-if="!isCreate && canView"
        variant="tonal"
        color="info"
        class="rounded-pill px-4"
        prepend-icon="mdi-eye"
        :disabled="isSaving || isGeneratingSeo"
        @click="goView"
      >
        View
      </v-btn>
      <v-btn
        variant="tonal"
        color="secondary"
        class="rounded-pill px-4"
        :disabled="isSaving || isGeneratingSeo"
        @click="resetForm"
      >
        Cancel
      </v-btn>
    </v-card-actions>
  </v-card>

  <v-snackbar
    v-model="successSnackbar"
    location="top right"
    color="success"
    rounded="pill"
    timeout="2500"
  >
    <div class="d-flex align-center ga-2">
      <v-icon size="18">mdi-check-circle-outline</v-icon>
      <span>{{ successMessage }}</span>
    </div>
  </v-snackbar>

  <CommonSaveErrorDialog
    v-model="saveErrorDialog"
    :title="saveErrorTitle"
    :message="saveErrorMessage"
  />
</template>

<style scoped>
.record-form-crumbs :deep(.v-breadcrumbs-item) {
  padding: 0;
  font-size: 0.875rem;
}

.record-form-crumbs :deep(.v-breadcrumbs-divider) {
  padding: 0 6px;
}
</style>
