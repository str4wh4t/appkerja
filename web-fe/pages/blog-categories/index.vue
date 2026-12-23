<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import DeleteRecordSummary from "@/components/common/DeleteRecordSummary.vue";
import InfoList, { type InfoListItem } from "@/components/common/InfoList.vue";
import {
  createBlogCategory,
  deleteBlogCategoryById,
  getBlogCategoriesPaginated,
  getBlogCategoryById,
  restoreBlogCategoryById,
  updateBlogCategoryById,
  type BlogCategoryRow,
} from "@/services/graphql/blog-categories.service";
import {
  getCurrentUserPermissionCodes,
  hasAnyPermission,
  hasPermission,
} from "@/services/graphql/user-permissions.service";
import { isAllowedPageSize } from "@/utils/page-size";
import { requireCmsAccess, slugifyBlogValue } from "@/composables/useCmsAccess";

definePageMeta({ middleware: ["auth"] });

const isLoading = ref(false);
const scopeLoading = ref(false);
const errorMessage = ref("");
const rows = ref<BlogCategoryRow[]>([]);
const page = ref(1);
const limit = ref(10);
const total = ref(0);
const tableSearch = ref("");
const sortBy = ref("createdAt");
const descending = ref(true);
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const actionLoading = ref(false);
const permissionCodes = ref<Set<string>>(new Set());
const listScope = ref<"active" | "deleted">("active");
const isDeletedList = computed(() => listScope.value === "deleted");

const canCreate = computed(() => hasPermission(permissionCodes.value, "blog_categories.create"));
const canUpdate = computed(() => hasPermission(permissionCodes.value, "blog_categories.update"));
const canDelete = computed(() => hasPermission(permissionCodes.value, "blog_categories.delete"));
const canRestore = computed(() => hasPermission(permissionCodes.value, "blog_categories.restore"));
const hasAnyActiveAction = computed(() =>
  hasAnyPermission(permissionCodes.value, [
    "blog_categories.read",
    "blog_categories.update",
    "blog_categories.delete",
  ]),
);
const hasAnyDeletedAction = computed(() =>
  hasAnyPermission(permissionCodes.value, ["blog_categories.read", "blog_categories.restore"]),
);

const headers = [
  { title: "Actions", key: "actions", sortable: false, align: "center" as const, width: 72 },
  { title: "Name", key: "name" },
  { title: "Slug", key: "slug" },
];

const successSnackbar = ref(false);
const successMessage = ref("");
const errorSnackbar = ref(false);
const errorSnackTitle = ref("");
const errorSnackDescription = ref("");
const showErrorSnack = (title: string, description?: string | null) => {
  errorSnackTitle.value = (title || "Something went wrong").trim();
  errorSnackDescription.value = String(description ?? "").trim();
  errorSnackbar.value = true;
};

const createDialog = ref(false);
const editDialog = ref(false);
const viewDialog = ref(false);
const deleteDialog = ref(false);
const formError = ref("");
const viewError = ref("");
const viewLoading = ref(false);
const selected = ref<BlogCategoryRow | null>(null);
const slugTouched = ref(false);
const form = ref({ name: "", slug: "", description: "" });
const formRef = ref<{ validate: () => Promise<{ valid: boolean }>; resetValidation: () => void } | null>(
  null,
);

const nameRules = [
  (v: string) => !!String(v || "").trim() || "Name is required",
  (v: string) => String(v || "").trim().length <= 100 || "Name must be at most 100 characters",
];
const slugRules = [
  (v: string) => !!String(v || "").trim() || "Slug is required",
  (v: string) =>
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(v || "").trim()) ||
    "Slug may contain only lowercase letters, numbers, and hyphens",
];

const viewItems = computed<InfoListItem[]>(() => [
  { label: "Name", value: selected.value?.name || "—" },
  { label: "Slug", value: selected.value?.slug || "—" },
  { label: "Description", value: selected.value?.description?.trim() || "—" },
  {
    label: "Created",
    value: selected.value?.createdAt ? new Date(selected.value.createdAt).toLocaleString() : "—",
  },
]);

const loadRows = async () => {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const response = await getBlogCategoriesPaginated(
      page.value,
      limit.value,
      String(tableSearch.value || "").trim(),
      sortBy.value,
      descending.value,
      isDeletedList.value,
    );
    const payload = response.data?.blogCategoriesFindAllPaginated;
    rows.value = payload?.data ?? [];
    total.value = payload?.total ?? 0;
  } catch (error: any) {
    errorMessage.value = error?.message || "Failed to load categories.";
  } finally {
    isLoading.value = false;
  }
};

const triggerServerSearch = () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(async () => {
    page.value = 1;
    await loadRows();
  }, 350);
};

const onTableOptionsUpdate = async (options: {
  page: number;
  itemsPerPage: number;
  sortBy?: Array<{ key: string; order?: "asc" | "desc" }>;
}) => {
  let shouldReload = false;
  const nextPage = Number(options.page || 1);
  if (nextPage !== page.value) {
    page.value = nextPage;
    shouldReload = true;
  }
  const nextLimit = Number(options.itemsPerPage || limit.value);
  if (isAllowedPageSize(nextLimit) && nextLimit !== limit.value) {
    limit.value = nextLimit;
    page.value = 1;
    shouldReload = true;
  }
  const firstSort = options.sortBy?.[0];
  const allowed = ["createdAt", "updatedAt", "name", "slug"];
  const nextSortBy = allowed.includes(firstSort?.key || "") ? String(firstSort?.key) : "createdAt";
  const nextDescending = firstSort?.order === "desc";
  if (nextSortBy !== sortBy.value || nextDescending !== descending.value) {
    sortBy.value = nextSortBy;
    descending.value = nextDescending;
    shouldReload = true;
  }
  if (shouldReload) await loadRows();
};

watch(listScope, async () => {
  page.value = 1;
  scopeLoading.value = true;
  try {
    await loadRows();
  } finally {
    scopeLoading.value = false;
  }
});

const openCreate = () => {
  formError.value = "";
  slugTouched.value = false;
  form.value = { name: "", slug: "", description: "" };
  createDialog.value = true;
};

const onNameInput = (value: string) => {
  form.value.name = value;
  if (!slugTouched.value) form.value.slug = slugifyBlogValue(value, 120);
};

const goView = async (id: string) => {
  viewError.value = "";
  selected.value = null;
  viewDialog.value = true;
  viewLoading.value = true;
  try {
    const res = await getBlogCategoryById(id, isDeletedList.value);
    if (!res.data?.blogCategoriesFindOne) throw new Error("Category not found.");
    selected.value = res.data.blogCategoriesFindOne;
  } catch (error: any) {
    viewError.value = error?.message || "Failed to load category.";
  } finally {
    viewLoading.value = false;
  }
};

const goViewFromEdit = async () => {
  const id = String(selected.value?.id || "");
  if (!id || !hasPermission(permissionCodes.value, "blog_categories.read")) return;
  editDialog.value = false;
  await goView(id);
};

const handleEdit = async (id: string) => {
  formError.value = "";
  try {
    const res = await getBlogCategoryById(id);
    const detail = res.data?.blogCategoriesFindOne;
    if (!detail) throw new Error("Category not found.");
    selected.value = detail;
    slugTouched.value = true;
    form.value = {
      name: detail.name,
      slug: detail.slug,
      description: detail.description || "",
    };
    editDialog.value = true;
  } catch (error: any) {
    showErrorSnack("Failed to load category", error?.message);
  }
};

const submitCreate = async () => {
  formError.value = "";
  const valid = await formRef.value?.validate();
  if (valid && !valid.valid) return;
  actionLoading.value = true;
  try {
    await createBlogCategory({
      name: form.value.name.trim(),
      slug: form.value.slug.trim(),
      description: form.value.description.trim() || undefined,
    });
    createDialog.value = false;
    successMessage.value = "Category has been created.";
    successSnackbar.value = true;
    await loadRows();
  } catch (error: any) {
    formError.value = error?.message || "Failed to create category.";
  } finally {
    actionLoading.value = false;
  }
};

const submitEdit = async () => {
  if (!selected.value?.id) return;
  formError.value = "";
  const valid = await formRef.value?.validate();
  if (valid && !valid.valid) return;
  actionLoading.value = true;
  try {
    await updateBlogCategoryById(selected.value.id, {
      name: form.value.name.trim(),
      slug: form.value.slug.trim(),
      description: form.value.description.trim() || null,
    });
    editDialog.value = false;
    successMessage.value = "Category has been updated.";
    successSnackbar.value = true;
    await loadRows();
  } catch (error: any) {
    formError.value = error?.message || "Failed to update category.";
  } finally {
    actionLoading.value = false;
  }
};

const confirmDelete = async () => {
  if (!selected.value?.id) return;
  actionLoading.value = true;
  try {
    await deleteBlogCategoryById(selected.value.id);
    deleteDialog.value = false;
    successMessage.value = "Category has been deleted.";
    successSnackbar.value = true;
    await loadRows();
  } catch (error: any) {
    showErrorSnack("Failed to delete category", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

const handleRestore = async (id: string) => {
  actionLoading.value = true;
  try {
    await restoreBlogCategoryById(id);
    successMessage.value = "Category has been restored.";
    successSnackbar.value = true;
    await loadRows();
  } catch (error: any) {
    showErrorSnack("Failed to restore category", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

onMounted(async () => {
  const cmsAllowed = await requireCmsAccess();
  if (!cmsAllowed) return;
  permissionCodes.value = await getCurrentUserPermissionCodes();
  await loadRows();
});

onBeforeUnmount(() => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
});
</script>

<template>
  <v-row>
    <v-col cols="12">
      <v-card elevation="10">
        <div class="pa-6 border-b">
          <h3 class="text-h4 font-weight-bold mb-1">Blog categories</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">
            Categories for blogs on the default tenant.
          </p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">{{ errorMessage }}</v-alert>
          <div class="d-flex flex-wrap align-center justify-center ga-3 mb-4">
            <v-btn-toggle v-model="listScope" class="list-scope-toggle" mandatory variant="outlined" color="primary">
              <v-btn value="active" :loading="scopeLoading && listScope === 'active'"> All </v-btn>
              <v-btn value="deleted" prepend-icon="mdi-delete-outline" :loading="scopeLoading && listScope === 'deleted'">
                Trashed
              </v-btn>
            </v-btn-toggle>
          </div>
          <v-data-table-server
            class="border rounded-md crud-tbl"
            :headers="headers"
            :items="rows"
            :items-length="total"
            :loading="isLoading"
            :items-per-page="limit"
            :page="page"
            item-value="id"
            @update:options="onTableOptionsUpdate"
          >
            <template #top>
              <v-toolbar flat elevation="0" class="border-bottom px-2 list-toolbar">
                <v-text-field
                  v-model="tableSearch"
                  prepend-inner-icon="mdi-magnify"
                  label="Search"
                  single-line
                  hide-details
                  density="compact"
                  variant="outlined"
                  class="list-search-field"
                  clearable
                  @update:model-value="triggerServerSearch"
                />
                <v-btn
                  v-if="!isDeletedList && canCreate"
                  color="success"
                  class="mobile-icon-btn"
                  prepend-icon="mdi-plus"
                  variant="tonal"
                  density="compact"
                  height="40"
                  aria-label="Create Record"
                  @click="openCreate"
                >
                  Create Record
                </v-btn>
              </v-toolbar>
            </template>
            <template #item.name="{ item }">
              <span
                v-if="hasPermission(permissionCodes, 'blog_categories.read')"
                class="list-record-link"
                @click="goView(String(item.id || ''))"
              >
                {{ item.name || "—" }}
              </span>
              <span v-else>{{ item.name || "—" }}</span>
            </template>
            <template #item.actions="{ item }">
              <div class="d-flex align-center justify-center">
                <v-menu
                  v-if="(isDeletedList && hasAnyDeletedAction) || (!isDeletedList && hasAnyActiveAction)"
                  location="bottom end"
                >
                  <template #activator="{ props }">
                    <v-btn icon size="small" variant="text" color="error" v-bind="props">
                      <v-icon size="18">mdi-dots-vertical</v-icon>
                    </v-btn>
                  </template>
                  <v-list density="compact" min-width="168" class="action-menu-compact">
                    <v-list-item
                      v-if="hasPermission(permissionCodes, 'blog_categories.read')"
                      density="compact"
                      min-height="30"
                      @click="goView(String(item.id || ''))"
                    >
                      <template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template>
                      <v-list-item-title>View</v-list-item-title>
                    </v-list-item>
                    <v-list-item
                      v-if="!isDeletedList && canUpdate"
                      density="compact"
                      min-height="30"
                      @click="handleEdit(String(item.id || ''))"
                    >
                      <template #prepend><v-icon size="16" color="warning">mdi-pencil</v-icon></template>
                      <v-list-item-title>Update</v-list-item-title>
                    </v-list-item>
                    <v-list-item
                      v-if="!isDeletedList && canDelete"
                      density="compact"
                      min-height="30"
                      @click="selected = item as BlogCategoryRow; deleteDialog = true"
                    >
                      <template #prepend><v-icon size="16" color="error">mdi-delete</v-icon></template>
                      <v-list-item-title>Delete</v-list-item-title>
                    </v-list-item>
                    <v-list-item
                      v-if="isDeletedList && canRestore"
                      density="compact"
                      min-height="30"
                      @click="handleRestore(String(item.id || ''))"
                    >
                      <template #prepend><v-icon size="16" color="success">mdi-restore</v-icon></template>
                      <v-list-item-title>Restore</v-list-item-title>
                    </v-list-item>
                  </v-list>
                </v-menu>
              </div>
            </template>
            <template #no-data>
              <div class="text-medium-emphasis py-4">No categories to display.</div>
            </template>
          </v-data-table-server>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-dialog v-model="createDialog" max-width="560">
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Create category</v-card-title>
      <v-card-text class="pa-5">
        <v-alert v-if="formError" type="error" variant="tonal" density="compact" class="mb-4">{{ formError }}</v-alert>
        <v-form ref="formRef" validate-on="input lazy" @submit.prevent="submitCreate">
          <v-text-field
            :model-value="form.name"
            label="Name"
            color="primary"
            variant="outlined"
            density="compact"
            hide-details="auto"
            class="mb-3"
            :rules="nameRules"
            @update:model-value="onNameInput"
          />
          <v-text-field
            v-model="form.slug"
            label="Slug"
            color="primary"
            variant="outlined"
            density="compact"
            hide-details="auto"
            class="mb-3"
            :rules="slugRules"
            @update:model-value="slugTouched = true"
          />
          <v-textarea
            v-model="form.description"
            label="Description"
            color="primary"
            variant="outlined"
            density="compact"
            hide-details="auto"
            rows="2"
          />
        </v-form>
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn color="success" variant="tonal" class="px-4 rounded-pill" :loading="actionLoading" @click="submitCreate">
          Save
        </v-btn>
        <v-btn color="secondary" variant="tonal" class="px-4 rounded-pill" @click="createDialog = false">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="editDialog" max-width="560">
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Update category</v-card-title>
      <v-card-text class="pa-5">
        <v-alert v-if="formError" type="error" variant="tonal" density="compact" class="mb-4">{{ formError }}</v-alert>
        <v-form ref="formRef" validate-on="input lazy" @submit.prevent="submitEdit">
          <v-text-field v-model="form.name" label="Name" color="primary" variant="outlined" density="compact" hide-details="auto" class="mb-3" :rules="nameRules" />
          <v-text-field v-model="form.slug" label="Slug" color="primary" variant="outlined" density="compact" hide-details="auto" class="mb-3" :rules="slugRules" />
          <v-textarea v-model="form.description" label="Description" color="primary" variant="outlined" density="compact" hide-details="auto" rows="2" />
        </v-form>
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn color="success" variant="tonal" class="px-4 rounded-pill" :loading="actionLoading" @click="submitEdit">Save</v-btn>
        <v-btn
          v-if="hasPermission(permissionCodes, 'blog_categories.read') && selected"
          color="info"
          variant="tonal"
          class="px-4 rounded-pill"
          prepend-icon="mdi-eye"
          :disabled="actionLoading"
          @click="goViewFromEdit"
        >
          View
        </v-btn>
        <v-btn color="secondary" variant="tonal" class="px-4 rounded-pill" @click="editDialog = false">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="viewDialog" max-width="560">
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">View category</v-card-title>
      <v-card-text class="pa-5">
        <v-alert v-if="viewError" type="error" variant="tonal" density="compact" class="mb-4">{{ viewError }}</v-alert>
        <v-skeleton-loader v-if="viewLoading" type="article" />
        <InfoList v-else-if="selected" :items="viewItems" :columns="1" />
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn
          v-if="canUpdate && selected && !isDeletedList"
          color="warning"
          variant="tonal"
          class="px-4 rounded-pill"
          prepend-icon="mdi-pencil"
          @click="viewDialog = false; handleEdit(String(selected.id))"
        >
          Update
        </v-btn>
        <v-btn color="secondary" variant="tonal" class="px-4 rounded-pill" @click="viewDialog = false">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="deleteDialog" max-width="460">
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Delete category</v-card-title>
      <v-card-text class="pa-5">
        <p class="mb-0">Are you sure you want to delete this item?</p>
        <DeleteRecordSummary
          class="mt-4"
          :item="{ label: 'Name', value: selected?.name || '—' }"
        />
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn color="warning" variant="tonal" class="px-4 rounded-pill" :loading="actionLoading" @click="confirmDelete">Delete</v-btn>
        <v-btn color="secondary" variant="tonal" class="px-4 rounded-pill" @click="deleteDialog = false">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-snackbar v-model="successSnackbar" location="top right" color="success" rounded="pill" timeout="2500">
    <div class="d-flex align-center ga-2">
      <v-icon size="18">mdi-check-circle-outline</v-icon>
      <span>{{ successMessage }}</span>
    </div>
  </v-snackbar>
  <v-snackbar v-model="errorSnackbar" location="top right" color="error" rounded="lg" timeout="4000" max-width="420">
    <div class="d-flex align-start ga-3">
      <v-icon size="20">mdi-alert-circle-outline</v-icon>
      <div>
        <div class="text-body-1 font-weight-medium">{{ errorSnackTitle }}</div>
        <div v-if="errorSnackDescription" class="text-body-2 text-medium-emphasis mt-1">{{ errorSnackDescription }}</div>
      </div>
    </div>
  </v-snackbar>
</template>
