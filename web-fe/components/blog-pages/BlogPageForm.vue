<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import BlogContentEditor from '@/components/blogs/shared/BlogContentEditor.vue';
import BlogImageField from '@/components/blogs/shared/BlogImageField.vue';
import EntityFormSectionHeader from '@/components/common/EntityFormSectionHeader.vue';
import { generateBlogPageSeo, getBlogPageById, getBlogPagesAccess, getBlogPagesPaginated, saveBlogPageWithImage, type BlogPageInput, type BlogPageRow, type BlogPageStatus } from '@/services/graphql/blog-pages.service';
import { getCurrentUserPermissionCodes, hasPermission } from '@/services/graphql/user-permissions.service';
import { blogBodyPlainText } from '@/utils/blog-body';
import { slugifyBlogValue } from '@/composables/useBlogAccess';

const props = defineProps<{ mode: 'create' | 'edit'; recordId?: string }>();
const router = useRouter();
const isCreate = computed(() => props.mode === 'create');
const pageTitle = computed(() => isCreate.value ? 'Create Page' : 'Update Page');
const pageSubtitle = computed(() => isCreate.value ? 'Create a standalone page for the active tenant.' : 'Update this page and its publication settings.');
const isLoading = ref(false);
const isSaving = ref(false);
const isGeneratingSeo = ref(false);
const allowed = ref(false);
const canRead = ref(false);
const canPublish = ref(false);
const canCallAi = ref(false);
const formError = ref('');
const formRef = ref<{ validate: () => Promise<{ valid: boolean }> } | null>(null);
const contentTouched = ref(false);
const success = ref(false);
const successText = ref('');
const parentItems = ref<Array<{ title: string; value: string | null }>>([{ title: 'No parent', value: null }]);
const imageFile = ref<File | null>(null);
const removeImagePending = ref(false);
const slugTouched = ref(false);
const record = ref<BlogPageRow | null>(null);
const form = ref({
  title: '',
  slug: '',
  parentId: null as string | null,
  content: '',
  status: 'draft' as BlogPageStatus,
  publishedAt: '',
  seoTitle: '',
  seoDescription: '',
  imageUrl: '',
  imageAlt: '',
  showInNavigation: false,
  navigationOrder: 0,
});

const generateSeo = async () => {
  formError.value = '';
  if (!form.value.title.trim() || !blogBodyPlainText(form.value.content)) {
    formError.value = 'Enter a title and content before generating SEO metadata.';
    return;
  }
  isGeneratingSeo.value = true;
  try {
    const response = await generateBlogPageSeo(form.value.title, form.value.content);
    const suggestion = response.data?.blogPagesGenerateSeo;
    if (!suggestion) throw new Error('SEO metadata could not be generated.');
    form.value.seoTitle = suggestion.seoTitle;
    form.value.seoDescription = suggestion.seoDescription;
  } catch (error: any) {
    formError.value = error?.message || 'SEO metadata could not be generated.';
  } finally {
    isGeneratingSeo.value = false;
  }
};
const baseline = ref('');
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const titleRules = [
  (value: string) => !!String(value || '').trim() || 'Title is required',
  (value: string) => String(value || '').trim().length <= 200 || 'Title must be at most 200 characters',
];
const slugRules = [
  (value: string) => !!String(value || '').trim() || 'Slug is required',
  (value: string) => String(value || '').trim().length <= 180 || 'Slug must be at most 180 characters',
  (value: string) => !String(value || '').trim() || slugPattern.test(String(value || '').trim()) || 'Slug may contain only lowercase letters, numbers, and hyphens',
];
const contentRules = [
  (value: string) => !!blogBodyPlainText(value) || 'Content is required',
  (value: string) => String(value || '').length <= 100000 || 'Content must be at most 100000 characters',
];
const contentError = computed(() => {
  if (!contentTouched.value) return '';
  for (const rule of contentRules) {
    const result = rule(form.value.content);
    if (result !== true) return String(result);
  }
  return '';
});

const breadcrumbs = computed(() => [
  { title: 'Pages', to: '/blog-pages', disabled: false },
  { title: isCreate.value ? 'Create' : 'Update', disabled: true },
]);
const statusItems = computed(() => {
  const items = [
    { title: 'Draft', value: 'draft' },
    { title: 'Scheduled', value: 'scheduled' },
    { title: 'Published', value: 'published' },
    { title: 'Archived', value: 'archived' },
  ];
  return canPublish.value ? items : items.filter((item) => item.value === form.value.status);
});

const toLocalInput = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

const loadParents = async () => {
  const response = await getBlogPagesPaginated({ page: 1, limit: 250, sortBy: 'title', descending: false });
  const currentPath = record.value?.path || '';
  parentItems.value = [
    { title: 'No parent', value: null },
    ...(response.data?.blogPagesFindAllPaginated.data || [])
      .filter((item) => item.id !== record.value?.id && (!currentPath || !item.path.startsWith(`${currentPath}/`)))
      .map((item) => ({ title: `${item.path} — ${item.title}`, value: item.id })),
  ];
};

const loadRecord = async () => {
  if (!props.recordId) return;
  const response = await getBlogPageById(props.recordId);
  const detail = response.data?.blogPagesFindOne;
  if (!detail) throw new Error('Page not found.');
  record.value = detail;
  form.value = {
    title: detail.title,
    slug: detail.slug,
    parentId: detail.parentId || null,
    content: detail.content || '',
    status: detail.status,
    publishedAt: toLocalInput(detail.publishedAt),
    seoTitle: detail.seoTitle || '',
    seoDescription: detail.seoDescription || '',
    imageUrl: detail.imageUrl || '',
    imageAlt: detail.imageAlt || '',
    showInNavigation: Boolean(detail.showInNavigation),
    navigationOrder: detail.navigationOrder ?? 0,
  };
  slugTouched.value = true;
  baseline.value = JSON.stringify(form.value);
};

const onTitleInput = () => {
  if (!slugTouched.value) form.value.slug = slugifyBlogValue(form.value.title, 180);
};

const payload = (): BlogPageInput => ({
  title: form.value.title.trim(),
  slug: form.value.slug.trim(),
  parentId: form.value.parentId,
  content: form.value.content,
  ...(canPublish.value || isCreate.value
    ? {
        status: form.value.status,
        publishedAt: form.value.publishedAt ? new Date(form.value.publishedAt).toISOString() : null,
      }
    : {}),
  seoTitle: form.value.seoTitle.trim() || null,
  seoDescription: form.value.seoDescription.trim() || null,
  imageAlt: form.value.imageAlt.trim() || null,
  showInNavigation: form.value.showInNavigation,
  navigationOrder: form.value.navigationOrder,
});

const submit = async () => {
  formError.value = '';
  contentTouched.value = true;
  const validation = await formRef.value?.validate();
  if (validation && !validation.valid) return;
  if (form.value.seoTitle.trim().length > 200) { formError.value = 'SEO title must be at most 200 characters.'; return; }
  if (form.value.seoDescription.trim().length > 300) { formError.value = 'SEO description must be at most 300 characters.'; return; }
  if (form.value.status === 'scheduled') {
    if (!form.value.publishedAt) { formError.value = 'Scheduled page needs a publish date.'; return; }
    if (new Date(form.value.publishedAt).getTime() <= Date.now()) { formError.value = 'Scheduled page needs a publish date in the future.'; return; }
  }
  isSaving.value = true;
  try {
    const response = await saveBlogPageWithImage(isCreate.value ? null : props.recordId || null, payload(), imageFile.value, removeImagePending.value && !imageFile.value);
    const id = response.data?.blogPagesCreateWithImage?.id || response.data?.blogPagesUpdateWithImage?.id;
    if (!id) throw new Error(isCreate.value ? 'Failed to create page.' : 'Failed to update page.');
    imageFile.value = null;
    removeImagePending.value = false;
    if (isCreate.value) {
      await router.push('/blog-pages');
      return;
    }
    await loadRecord();
    await loadParents();
    successText.value = 'Page has been updated.';
    success.value = true;
  } catch (error: any) {
    formError.value = error?.message || 'Page could not be saved.';
  } finally {
    isSaving.value = false;
  }
};

const cancel = async () => {
  if (isCreate.value) { await router.push('/blog-pages'); return; }
  await loadRecord();
  await loadParents();
  imageFile.value = null;
  removeImagePending.value = false;
};

const goView = () => { if (props.recordId) void router.push(`/blog-pages/${props.recordId}`); };

onMounted(async () => {
  isLoading.value = true;
  try {
    const access = await getBlogPagesAccess();
    if (!access.data?.blogPagesFindAccess) { await router.replace('/dashboards/dashboard'); return; }
    const codes = await getCurrentUserPermissionCodes();
    canRead.value = hasPermission(codes, 'blog_pages.read');
    canPublish.value = hasPermission(codes, 'blog_pages.publish');
    canCallAi.value = hasPermission(codes, 'ai.call');
    allowed.value = isCreate.value
      ? hasPermission(codes, 'blog_pages.create')
      : hasPermission(codes, 'blog_pages.update') && canRead.value;
    if (!allowed.value) { formError.value = 'You do not have permission for this action.'; return; }
    if (!isCreate.value) await loadRecord();
    else form.value.content = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] });
    await loadParents();
  } catch (error: any) {
    formError.value = error?.message || 'Failed to load page form.';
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
      <v-breadcrumbs :items="breadcrumbs" class="record-form-crumbs pa-0 flex-shrink-0" density="compact" />
    </div>
    <v-card-text v-if="isLoading" class="pa-6"><v-skeleton-loader type="article" /></v-card-text>
    <v-card-text v-else-if="allowed" class="pa-6">
      <v-alert v-if="formError" type="error" variant="tonal" density="compact" class="mb-4" rounded="md">{{ formError }}</v-alert>
      <v-form id="blog-page-form" ref="formRef" validate-on="input lazy" @submit.prevent="submit">
        <v-row dense>
          <v-col cols="12" md="8">
            <v-text-field v-model="form.title" label="Title" variant="outlined" density="compact" color="primary" maxlength="200" hint="Required, max 200 characters" persistent-hint hide-details="auto" :rules="titleRules" @update:model-value="onTitleInput" />
          </v-col>
          <v-col cols="12" md="4">
            <v-text-field v-model="form.slug" label="Slug" variant="outlined" density="compact" color="primary" maxlength="180" hint="Required, max 180 characters; lowercase letters, numbers, and hyphens" persistent-hint hide-details="auto" :rules="slugRules" @update:model-value="slugTouched = true" />
          </v-col>
          <v-col cols="12">
            <v-select v-model="form.parentId" label="Parent page" :items="parentItems" item-title="title" item-value="value" variant="outlined" density="compact" color="primary" hide-details="auto" clearable />
          </v-col>
          <v-col cols="12">
            <div class="text-subtitle-1 font-weight-medium mb-2">Content</div>
            <BlogContentEditor v-model="form.content" :error="contentError" @blur="contentTouched = true" />
            <v-text-field v-model="form.content" class="d-none" :rules="contentRules" />
          </v-col>
          <v-col cols="12" md="6">
            <v-select v-model="form.status" label="Status" :items="statusItems" item-title="title" item-value="value" variant="outlined" density="compact" color="primary" hide-details="auto" :disabled="!canPublish" />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.publishedAt" label="Publish date" type="datetime-local" variant="outlined" density="compact" color="primary" hide-details="auto" :disabled="!canPublish" hint="Required when status is Scheduled" persistent-hint />
          </v-col>
          <v-col cols="12" class="mt-4">
            <EntityFormSectionHeader title="Public site navigation" hint="Published pages with no parent can appear in the public website navbar (Home, these items, Blog, Contact Us)." />
          </v-col>
          <v-col cols="12" md="6">
            <fieldset class="form-switch-fieldset form-switch-fieldset--compact" :disabled="!!form.parentId">
              <legend>Show in public navigation</legend>
              <div class="form-switch-fieldset__row">
                <v-switch
                  v-model="form.showInNavigation"
                  color="primary"
                  density="compact"
                  hide-details
                  inset
                  :ripple="false"
                  :disabled="!!form.parentId"
                  class="form-switch-fieldset__switch"
                />
                <span class="form-switch-fieldset__state">{{ form.showInNavigation ? 'Yes' : 'No' }}</span>
              </div>
            </fieldset>
            <p v-if="form.parentId" class="text-caption text-medium-emphasis mt-2 mb-0">Only top-level pages can appear in the navbar.</p>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model.number="form.navigationOrder" type="number" label="Navigation order" variant="outlined" density="compact" color="primary" hide-details="auto" hint="Lower numbers appear first (default 0)." persistent-hint :disabled="!form.showInNavigation" />
          </v-col>
          <v-col cols="12" class="mt-4">
            <EntityFormSectionHeader title="Featured image" hint="JPEG or JPG, exactly 3840×2160. The page image is optional." />
            <BlogImageField v-model="imageFile" label="Page image" hint="JPEG or JPG, exactly 3840×2160. The page image is optional." :image-url="removeImagePending ? '' : form.imageUrl" remove-label="Remove page image" :disabled="isSaving" @remove="removeImagePending = true" />
            <v-text-field v-model="form.imageAlt" class="mt-3" label="Image alt text" variant="outlined" density="compact" maxlength="500" hint="Describe what the image shows. Leave blank for decorative images." persistent-hint />
          </v-col>
          <v-col cols="12" class="mt-4">
            <EntityFormSectionHeader title="SEO" hint="Optional title and description for search and sharing." />
            <div v-if="canCallAi" class="d-flex justify-start mt-3 mb-2">
              <v-btn variant="tonal" color="primary" class="rounded-pill px-4" prepend-icon="mdi-auto-fix" :loading="isGeneratingSeo" :disabled="isSaving || !form.title.trim() || !blogBodyPlainText(form.content)" @click="generateSeo">Generate SEO</v-btn>
            </div>
            <v-row dense>
              <v-col cols="12"><v-text-field v-model="form.seoTitle" label="SEO title" variant="outlined" density="compact" color="primary" maxlength="200" hide-details="auto" /></v-col>
              <v-col cols="12"><v-textarea v-model="form.seoDescription" label="SEO description" variant="outlined" density="compact" color="primary" maxlength="300" rows="2" hide-details="auto" /></v-col>
            </v-row>
          </v-col>
        </v-row>
      </v-form>
    </v-card-text>
    <v-card-actions v-if="!isLoading && allowed" class="pa-5 border-t">
      <v-btn variant="tonal" color="secondary" class="rounded-pill px-4" :disabled="isSaving || isGeneratingSeo" to="/blog-pages">Back</v-btn>
      <v-spacer />
      <v-btn type="submit" form="blog-page-form" variant="tonal" color="success" class="rounded-pill px-4" :loading="isSaving" :disabled="isGeneratingSeo">Save</v-btn>
      <v-btn v-if="!isCreate && canRead" variant="tonal" color="info" class="rounded-pill px-4" prepend-icon="mdi-eye" :disabled="isSaving || isGeneratingSeo" @click="goView">View</v-btn>
      <v-btn variant="tonal" color="secondary" class="rounded-pill px-4" :disabled="isSaving || isGeneratingSeo" @click="cancel">Cancel</v-btn>
    </v-card-actions>
  </v-card>
  <v-snackbar v-model="success" location="top right" color="success" rounded="pill" timeout="2500">{{ successText }}</v-snackbar>
</template>

<style scoped>
.record-form-crumbs :deep(.v-breadcrumbs-item) { padding: 0; font-size: 0.875rem; }
</style>
