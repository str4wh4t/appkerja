<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import DeleteRecordSummary from "@/components/common/DeleteRecordSummary.vue";
import { getBlogCategoriesPaginated, type BlogCategoryRow } from "@/services/graphql/blog-categories.service";
import {
  deleteBlogPostById,
  generateBlogPostImages,
  duplicateBlogPostById,
  getBlogPostsPaginated,
  restoreBlogPostById,
  type BlogPostRow,
} from "@/services/graphql/blog-posts.service";
import {
  getCurrentUserPermissionCodes,
  hasAnyPermission,
  hasPermission,
} from "@/services/graphql/user-permissions.service";
import { isAllowedPageSize } from "@/utils/page-size";
import { requireBlogAccess } from "@/composables/useBlogAccess";
import { BLOG_POST_LIST_STATE_KEY, BLOG_POST_LIST_PENDING_KEY, BLOG_POST_LIST_NOTICE_KEY } from "@/utils/blog-post-list-state";

const props = defineProps<{ mode: "table" | "grid" }>();

const isLoading = ref(false);
const scopeLoading = ref(false);
const errorMessage = ref("");
const rows = ref<BlogPostRow[]>([]);
const page = ref(1);
const limit = ref(10);
const total = ref(0);
const tableSearch = ref("");
const sortBy = ref(props.mode === "grid" ? "publishedAt" : "createdAt");
const descending = ref(true);
const filterStatus = ref<string | null>(null);
const filterCategoryId = ref<string | null>(null);
const filterOpen = ref(false);
const filterLoading = ref(false);
const categoriesLoaded = ref(false);
const categories = ref<BlogCategoryRow[]>([]);
const statusOptions = ["draft", "scheduled", "published", "archived"].map((value) => ({
  title: value.charAt(0).toUpperCase() + value.slice(1), value,
}));
const activeFilterCount = computed(() => Number(Boolean(filterStatus.value)) + Number(Boolean(filterCategoryId.value)));
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const actionLoading = ref(false);
const router = useRouter();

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
const deleteDialog = ref(false);
const selectedBlog = ref<BlogPostRow | null>(null);
const selectedBlogIds = ref<string[]>([]);
const failedImages = ref<Record<string, number>>({});
const sortOptions = [
  { title: "Published: newest", value: "publishedAt:desc" },
  { title: "Published: oldest", value: "publishedAt:asc" },
  { title: "Recently updated", value: "updatedAt:desc" },
];
const gridSort = computed(() => `${sortBy.value}:${descending.value ? "desc" : "asc"}`);
const allSelected = computed(() => rows.value.length > 0 && rows.value.every((row) => selectedBlogIds.value.includes(row.id)));
const someSelected = computed(() => rows.value.some((row) => selectedBlogIds.value.includes(row.id)) && !allSelected.value);
const toggleSelectPage = (selected: boolean | null) => {
  const ids = new Set(rows.value.map((row) => row.id));
  selectedBlogIds.value = selected
    ? [...new Set([...selectedBlogIds.value, ...ids])]
    : selectedBlogIds.value.filter((id) => !ids.has(id));
};
const imageSource = (row: BlogPostRow) => {
  return failedImages.value[row.id] ? "" : row.thumbnailUrl || "";
};
const onImageError = (row: BlogPostRow) => {
  failedImages.value[row.id] = 1;
};

const headers = ref([
  { title: "Actions", key: "actions", sortable: false, align: "center" as const, width: 72 },
  { title: "Title", key: "title" },
  { title: "Status", key: "status" },
  { title: "Category", key: "categoryLabel", sortable: false },
  { title: "Featured", key: "featured", sortable: false },
  { title: "Published", key: "publishedAt" },
]);

const blogListScope = ref<"active" | "deleted">("active");
const isDeletedBlogList = computed(() => blogListScope.value === "deleted");
const permissionCodes = ref<Set<string>>(new Set());
const canCreate = computed(() => hasPermission(permissionCodes.value, "blog_posts.create"));
const canUpdate = computed(() => hasPermission(permissionCodes.value, "blog_posts.update"));
const canDelete = computed(() => hasPermission(permissionCodes.value, "blog_posts.delete"));
const canRestore = computed(() => hasPermission(permissionCodes.value, "blog_posts.restore"));
const hasAnyActiveAction = computed(() =>
  hasAnyPermission(permissionCodes.value, ["blog_posts.read", "blog_posts.create", "blog_posts.update", "blog_posts.delete"]),
);
const hasAnyDeletedAction = computed(() =>
  hasAnyPermission(permissionCodes.value, ["blog_posts.read", "blog_posts.restore"]),
);

const statusLabel = (value?: string | null) => {
  const map: Record<string, string> = {
    draft: "Draft",
    scheduled: "Scheduled",
    published: "Published",
    archived: "Archived",
  };
  return map[String(value || "")] || "—";
};

const excerptPreview = (value?: string | null) => {
  const excerpt = String(value || "No excerpt").trim();
  if (excerpt.length <= 200) return excerpt;
  return `${excerpt.slice(0, 200).trimEnd()}…`;
};

const tableRows = computed(() =>
  rows.value.map((row) => ({
    ...row,
    categoryLabel: row.category?.name || "—",
  })),
);

const queueSelectedGenerate = async (ids: string[]) => {
  const uniqueIds = [...new Set(ids.map((id) => String(id || "").trim()).filter(Boolean))];
  if (uniqueIds.length === 0) {
    showErrorSnack("Generate images", "Select at least one post.");
    return;
  }
  try {
    const response = await generateBlogPostImages(uniqueIds);
    const result = response.data?.blogPostsImagesGenerate;
    const queued = result?.queuedCount ?? 0;
    const skipped = result?.skippedCount ?? 0;
    if (queued < 1) {
      showErrorSnack(
        "Generate images",
        "No selected post has a post image ready to generate.",
      );
      return;
    }
    successMessage.value =
      skipped > 0
        ? `Queued ${queued} post${queued === 1 ? "" : "s"}. Skipped ${skipped}.`
        : `Queued ${queued} post${queued === 1 ? "" : "s"}.`;
    successSnackbar.value = true;
    selectedBlogIds.value = [];
  } catch (error: any) {
    showErrorSnack("Generate images", error?.message || "Post images could not be generated.");
  }
};

const handleDuplicate = async (id: string) => {
  actionLoading.value = true;
  try {
    const response = await duplicateBlogPostById(id);
    const duplicate = response.data?.blogPostsDuplicate;
    if (!duplicate?.id) throw new Error("The post could not be duplicated.");
    successMessage.value = `Draft copy “${duplicate.title}” created.`;
    successSnackbar.value = true;
    await loadBlogs();
  } catch (error: any) {
    showErrorSnack("Failed to duplicate post", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

let latestLoad = 0;
const loadBlogs = async () => {
  const request = ++latestLoad;
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const response = await getBlogPostsPaginated(
      page.value,
      limit.value,
      String(tableSearch.value || "").trim(),
      sortBy.value,
      descending.value,
      isDeletedBlogList.value,
      filterStatus.value || undefined,
      filterCategoryId.value || undefined,
    );
    if (request !== latestLoad) return;
    const payload = response.data?.blogPostsFindAllPaginated;
    rows.value = (payload?.data ?? []) as BlogPostRow[];
    total.value = payload?.total ?? 0;
  } catch (error: any) {
    if (request !== latestLoad) return;
    errorMessage.value = error?.message || "Failed to load posts.";
  } finally {
    if (request === latestLoad) isLoading.value = false;
  }
};

watch(filterOpen, async (open) => {
  if (!open) return;
  if (categoriesLoaded.value || filterLoading.value) return;
  filterLoading.value = true;
  try {
    const collected: BlogCategoryRow[] = [];
    let categoryPage = 1;
    let categoryTotal = 0;
    do {
      const response = await getBlogCategoriesPaginated(categoryPage++, 250, "", "name", false);
      const result = response.data?.blogCategoriesFindAllPaginated;
      const batch = result?.data || [];
      collected.push(...batch);
      categoryTotal = result?.total || 0;
      if (!batch.length) break;
    } while (collected.length < categoryTotal);
    categories.value = collected;
    categoriesLoaded.value = true;
  } catch (error: any) {
    showErrorSnack("Failed to load categories", error?.message);
  } finally {
    filterLoading.value = false;
  }
});

const onStatusFilterChange = async (value: string | null) => {
  filterStatus.value = value;
  page.value = 1;
  selectedBlogIds.value = [];
  await loadBlogs();
};

const onCategoryFilterChange = async (value: string | null) => {
  filterCategoryId.value = value;
  page.value = 1;
  selectedBlogIds.value = [];
  await loadBlogs();
};

const resetFilters = async () => {
  filterStatus.value = null;
  filterCategoryId.value = null;
  page.value = 1;
  selectedBlogIds.value = [];
  await loadBlogs();
};

const triggerServerSearch = () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
  page.value = 1;
  searchDebounceTimer = setTimeout(async () => {
    page.value = 1;
    await loadBlogs();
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
  if (props.mode === "table") {
    const firstSort = options.sortBy?.[0];
    const allowed = ["createdAt", "updatedAt", "title", "slug", "status", "publishedAt"];
    const rawKey = firstSort?.key || "createdAt";
    const nextSortBy = allowed.includes(rawKey) ? rawKey : "createdAt";
    const nextDescending = firstSort?.order === "desc";
    if (nextSortBy !== sortBy.value || nextDescending !== descending.value) {
      sortBy.value = nextSortBy;
      descending.value = nextDescending;
      shouldReload = true;
    }
  }
  if (shouldReload) await loadBlogs();
};

const captureBlogListState = () => {
  if (!import.meta.client) return;
  sessionStorage.setItem(
    BLOG_POST_LIST_STATE_KEY,
    JSON.stringify({
      page: page.value,
      limit: limit.value,
      total: total.value,
      search: tableSearch.value,
      filterStatus: filterStatus.value,
      filterCategoryId: filterCategoryId.value,
      sortBy: sortBy.value,
      descending: descending.value,
      scope: blogListScope.value,
      mode: props.mode,
      selectedIds: selectedBlogIds.value,
    }),
  );
};

const restoreBlogListState = () => {
  if (!import.meta.client) return;
  if (sessionStorage.getItem(BLOG_POST_LIST_PENDING_KEY) !== "1") return;
  sessionStorage.removeItem(BLOG_POST_LIST_PENDING_KEY);
  try {
    const saved = JSON.parse(sessionStorage.getItem(BLOG_POST_LIST_STATE_KEY) || "{}") as {
      page?: number;
      limit?: number;
      total?: number;
      search?: string;
      filterStatus?: string | null;
      filterCategoryId?: string | null;
      sortBy?: string;
      descending?: boolean;
      scope?: "active" | "deleted";
      selectedIds?: string[];
    };
    const nextPage = Number(saved.page || 1);
    const nextLimit = Number(saved.limit || limit.value);
    if (Number.isFinite(nextPage) && nextPage > 0) page.value = nextPage;
    if (isAllowedPageSize(nextLimit)) limit.value = nextLimit;
    if (Number.isFinite(Number(saved.total)) && Number(saved.total) >= 0) total.value = Number(saved.total);
    if (typeof saved.search === "string") tableSearch.value = saved.search;
    if (statusOptions.some((option) => option.value === saved.filterStatus)) filterStatus.value = saved.filterStatus!;
    if (typeof saved.filterCategoryId === "string") filterCategoryId.value = saved.filterCategoryId;
    if (saved.sortBy) sortBy.value = saved.sortBy;
    if (typeof saved.descending === "boolean") descending.value = saved.descending;
    if (Array.isArray(saved.selectedIds)) selectedBlogIds.value = saved.selectedIds.filter((id): id is string => typeof id === "string");
    if (saved.scope === "active" || saved.scope === "deleted") {
      blogListScope.value = saved.scope;
    }
  } catch {
    // Keep the default list when stored state is unreadable.
  }
};

restoreBlogListState();

const normalizeGridSort = () => {
  if (!sortOptions.some((option) => option.value === gridSort.value)) {
    sortBy.value = "publishedAt";
    descending.value = true;
    page.value = 1;
  }
};
if (props.mode === "grid") normalizeGridSort();

const switchView = async (mode: "table" | "grid") => {
  if (mode === props.mode) return;
  if (mode === "grid") normalizeGridSort();
  captureBlogListState();
  sessionStorage.setItem(BLOG_POST_LIST_PENDING_KEY, "1");
  await router.push(mode === "grid" ? "/blog-posts-grid" : "/blog-posts");
};

const changeGridSort = async (value: string) => {
  const [key, order] = String(value).split(":");
  if (!sortOptions.some((option) => option.value === value)) return;
  sortBy.value = key;
  descending.value = order === "desc";
  page.value = 1;
  await loadBlogs();
};

watch(blogListScope, async () => {
  selectedBlogIds.value = [];
  page.value = 1;
  scopeLoading.value = true;
  try {
    await loadBlogs();
  } finally {
    scopeLoading.value = false;
  }
});

const goView = (id: string) => {
  if (!id) return;
  captureBlogListState();
  router.push({
    path: `/blog-posts/${id}`,
    query: isDeletedBlogList.value ? { trashed: "1" } : undefined,
  });
};

const goCreate = () => {
  captureBlogListState();
  router.push("/blog-posts/create");
};

const handleEdit = (id: string) => {
  if (!id) return;
  captureBlogListState();
  router.push(`/blog-posts/${id}/edit`);
};

const handleDelete = (id: string) => {
  selectedBlog.value = rows.value.find((row) => String(row.id) === id) ?? null;
  deleteDialog.value = true;
};

const handleRestore = async (id: string) => {
  if (!id) return;
  actionLoading.value = true;
  try {
    const res = await restoreBlogPostById(id);
    if (!res.data?.blogPostsRestore?.id) throw new Error("Failed to restore post.");
    successMessage.value = "Post has been restored.";
    successSnackbar.value = true;
    await loadBlogs();
  } catch (error: any) {
    showErrorSnack("Failed to restore post", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

const confirmDelete = async () => {
  if (!selectedBlog.value?.id) return;
  actionLoading.value = true;
  try {
    await deleteBlogPostById(String(selectedBlog.value.id));
    deleteDialog.value = false;
    successMessage.value = "Post has been deleted.";
    successSnackbar.value = true;
    await loadBlogs();
  } catch (error: any) {
    showErrorSnack("Failed to delete post", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

onMounted(async () => {
  const blogAccessAllowed = await requireBlogAccess();
  if (!blogAccessAllowed) return;
  if (import.meta.client) {
    const notice = sessionStorage.getItem(BLOG_POST_LIST_NOTICE_KEY);
    if (notice) {
      sessionStorage.removeItem(BLOG_POST_LIST_NOTICE_KEY);
      successMessage.value = notice;
      successSnackbar.value = true;
    }
  }
  permissionCodes.value = await getCurrentUserPermissionCodes();
  await loadBlogs();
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
          <h3 class="text-h4 font-weight-bold mb-1">Posts</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">
            Manage posts for the active tenant.
          </p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">
            {{ errorMessage }}
          </v-alert>

          <div class="d-flex flex-wrap align-center justify-center ga-3 mb-4">
            <v-btn-toggle
              v-model="blogListScope"
              class="list-scope-toggle"
              mandatory
              variant="outlined"
              color="primary"
            >
              <v-btn value="active" :loading="scopeLoading && blogListScope === 'active'"> All </v-btn>
              <v-btn
                value="deleted"
                prepend-icon="mdi-delete-outline"
                :loading="scopeLoading && blogListScope === 'deleted'"
              >
                Trashed
              </v-btn>
            </v-btn-toggle>
          </div>

          <div class="d-flex justify-end mb-3">
            <v-btn-toggle :model-value="mode" class="list-scope-toggle blog-view-toggle" mandatory variant="outlined" color="primary" @update:model-value="switchView">
              <v-btn value="table" aria-label="Table view" title="Table view"><v-icon>mdi-format-list-bulleted</v-icon></v-btn>
              <v-btn value="grid" aria-label="Grid view" title="Grid view"><v-icon>mdi-view-grid-outline</v-icon></v-btn>
            </v-btn-toggle>
          </div>

          <v-data-table-server
            class="border rounded-md crud-tbl"
            :class="{ 'blog-grid-table': mode === 'grid' }"
            :headers="headers"
            :items="tableRows"
            :items-length="total"
            :loading="isLoading"
            :items-per-page="limit"
            :page="page"
            :sort-by="[{ key: sortBy, order: descending ? 'desc' : 'asc' }]"
            item-value="id"
            :show-select="!isDeletedBlogList && canUpdate"
            v-model="selectedBlogIds"
            @update:options="onTableOptionsUpdate"
          >
            <template #top>
              <v-toolbar flat elevation="0" class="border-bottom px-2 list-toolbar">
                <v-checkbox-btn
                  v-if="mode === 'grid' && !isDeletedBlogList && canUpdate && rows.length"
                  :model-value="allSelected"
                  :indeterminate="someSelected"
                  aria-label="Select all posts on this page"
                  class="blog-grid-select-all mr-2"
                  density="compact"
                  @update:model-value="toggleSelectPage"
                />
                <v-menu v-model="filterOpen" :close-on-content-click="false" location="bottom end" offset="8">
                  <template #activator="{ props: menuProps, isActive }">
                    <v-btn v-bind="menuProps" icon variant="outlined" density="comfortable" aria-label="Filter posts" class="blog-filter-btn" :class="{ 'blog-filter-btn--active': isActive || activeFilterCount > 0 }">
                      <v-badge v-if="activeFilterCount" :content="String(activeFilterCount)" color="warning" floating>
                        <v-icon size="20">mdi-filter-outline</v-icon>
                      </v-badge>
                      <v-icon v-else size="20">mdi-filter-outline</v-icon>
                    </v-btn>
                  </template>
                  <v-card rounded="lg" elevation="8" min-width="280" class="blog-filter-panel">
                    <div class="d-flex align-center justify-space-between px-4 pt-4 pb-2">
                      <span class="text-subtitle-1 font-weight-bold">Filters</span>
                      <button type="button" class="blog-filter-reset" @click="resetFilters">Reset</button>
                    </div>
                    <div class="px-4 pb-4">
                    <div class="text-body-2 font-weight-medium mb-1">Status</div>
                    <v-select :model-value="filterStatus" :items="statusOptions" placeholder="All" aria-label="Status filter" class="blog-filter-status mb-3" hide-details density="compact" variant="outlined" rounded="lg" clearable @update:model-value="onStatusFilterChange" />
                    <div class="text-body-2 font-weight-medium mb-1">Category</div>
                    <v-select :model-value="filterCategoryId" :items="categories" item-title="name" item-value="id" placeholder="All" aria-label="Category filter" class="blog-filter-category" :loading="filterLoading" hide-details density="compact" variant="outlined" rounded="lg" clearable @update:model-value="onCategoryFilterChange" />
                    </div>
                  </v-card>
                </v-menu>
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
                <v-select v-if="mode === 'grid'" :model-value="gridSort" :items="sortOptions" label="Sort by" density="compact" variant="outlined" hide-details class="blog-grid-sort" @update:model-value="changeGridSort" />
                <v-btn
                  v-if="!isDeletedBlogList && canUpdate"
                  color="info"
                  class="mobile-icon-btn"
                  prepend-icon="mdi-image-multiple-outline"
                  variant="tonal"
                  density="compact"
                  height="40"
                  aria-label="Generate images"
                  :disabled="selectedBlogIds.length === 0"
                  @click="queueSelectedGenerate(selectedBlogIds)"
                >
                  Generate images
                </v-btn>
                <v-btn
                  v-if="!isDeletedBlogList && canCreate"
                  color="success"
                  class="mobile-icon-btn"
                  prepend-icon="mdi-plus"
                  variant="tonal"
                  density="compact"
                  height="40"
                  aria-label="Create Post"
                  @click="goCreate"
                >
                  Create Post
                </v-btn>
              </v-toolbar>
            </template>

            <template #item.title="{ item }">
              <span
                v-if="hasPermission(permissionCodes, 'blog_posts.read')"
                class="list-record-link"
                @click="goView(String(item.id || ''))"
              >
                {{ item.title || "—" }}
              </span>
              <span v-else>{{ item.title || "—" }}</span>
            </template>

            <template #item.status="{ item }">
              {{ statusLabel(item.status) }}
            </template>

            <template #item.featured="{ item }">
              <span :class="{ 'text-success': item.featured === true }">
                {{ item.featured ? "Yes" : "No" }}
              </span>
            </template>

            <template #item.publishedAt="{ item }">
              {{ item.publishedAt ? new Date(item.publishedAt).toLocaleString() : "—" }}
            </template>

            <template #item.actions="{ item }">
              <div class="d-flex align-center justify-center">
                <v-menu
                  v-if="
                    (isDeletedBlogList && hasAnyDeletedAction) ||
                    (!isDeletedBlogList && hasAnyActiveAction)
                  "
                  location="bottom end"
                >
                  <template #activator="{ props }">
                    <v-btn icon size="small" variant="text" color="error" v-bind="props">
                      <v-icon size="18">mdi-dots-vertical</v-icon>
                    </v-btn>
                  </template>
                  <v-list density="compact" min-width="168" class="action-menu-compact">
                    <template v-if="isDeletedBlogList">
                      <v-list-item
                        v-if="hasPermission(permissionCodes, 'blog_posts.read')"
                        density="compact"
                        min-height="30"
                        @click="goView(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template>
                        <v-list-item-title>View</v-list-item-title>
                      </v-list-item>
                      <v-list-item
                        v-if="canRestore"
                        density="compact"
                        min-height="30"
                        @click="handleRestore(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="success">mdi-restore</v-icon></template>
                        <v-list-item-title>Restore</v-list-item-title>
                      </v-list-item>
                    </template>
                    <template v-else>
                      <v-list-item
                        v-if="hasPermission(permissionCodes, 'blog_posts.read')"
                        density="compact"
                        min-height="30"
                        @click="goView(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template>
                        <v-list-item-title>View</v-list-item-title>
                      </v-list-item>
                      <v-list-item
                        v-if="canUpdate"
                        density="compact"
                        min-height="30"
                        @click="handleEdit(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="warning">mdi-pencil</v-icon></template>
                        <v-list-item-title>Update</v-list-item-title>
                      </v-list-item>
                      <v-list-item
                        v-if="canUpdate"
                        density="compact"
                        min-height="30"
                        @click="queueSelectedGenerate([String(item.id || '')])"
                      >
                        <template #prepend><v-icon size="16" color="info">mdi-image-multiple-outline</v-icon></template>
                        <v-list-item-title>Generate images</v-list-item-title>
                      </v-list-item>
                      <v-list-item
                        v-if="canCreate"
                        density="compact"
                        min-height="30"
                        @click="handleDuplicate(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="primary">mdi-content-duplicate</v-icon></template>
                        <v-list-item-title>Duplicate</v-list-item-title>
                      </v-list-item>
                      <v-list-item
                        v-if="canDelete"
                        density="compact"
                        min-height="30"
                        @click="handleDelete(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="error">mdi-delete</v-icon></template>
                        <v-list-item-title>Delete</v-list-item-title>
                      </v-list-item>
                    </template>
                  </v-list>
                </v-menu>
              </div>
            </template>

            <template #no-data>
              <div class="text-medium-emphasis py-4">No posts to display.</div>
            </template>
            <template v-if="mode === 'grid'" #headers />
            <template v-if="mode === 'grid'" #body>
              <tr>
                <td class="blog-grid-body">
                <v-progress-linear v-if="isLoading" indeterminate color="primary" class="mb-4" />
                <v-row v-if="rows.length">
                  <v-col v-for="row in rows" :key="row.id" cols="12" sm="6" lg="4" class="d-flex">
                    <v-card variant="outlined" class="blog-grid-card d-flex flex-column w-100">
                      <div class="blog-grid-image">
                        <v-img v-if="imageSource(row)" :src="imageSource(row)" :alt="row.title" cover class="w-100 h-100" @error="onImageError(row)" />
                        <div v-else class="blog-grid-placeholder"><v-icon size="44" color="medium-emphasis">mdi-image-outline</v-icon><span>No cover yet</span></div>
                        <v-checkbox-btn
                          v-if="!isDeletedBlogList && canUpdate"
                          v-model="selectedBlogIds"
                          :value="row.id"
                          density="compact"
                          :aria-label="`Select ${row.title}`"
                          class="blog-grid-card-select"
                        />
                        <div v-if="row.featured || row.status === 'published'" class="blog-grid-badges">
                          <v-chip v-if="row.featured" size="x-small" color="info" variant="flat">Featured</v-chip>
                          <v-chip v-if="row.status === 'published'" size="x-small" color="primary" variant="flat">Published</v-chip>
                        </div>
                      </div>
                      <v-card-text class="d-flex flex-column flex-grow-1 pa-4">
                        <div class="blog-grid-heading">
                          <button v-if="hasPermission(permissionCodes, 'blog_posts.read')" type="button" class="blog-grid-title text-left" @click="goView(row.id)">{{ row.title }}</button>
                          <div v-else class="blog-grid-title">{{ row.title }}</div>
                          <v-menu v-if="(isDeletedBlogList && hasAnyDeletedAction) || (!isDeletedBlogList && hasAnyActiveAction)" location="bottom end">
                            <template #activator="{ props: menuProps }"><v-btn icon size="small" variant="text" color="error" v-bind="menuProps" :aria-label="`Actions for ${row.title}`"><v-icon size="18">mdi-dots-vertical</v-icon></v-btn></template>
                            <v-list density="compact" min-width="168" class="action-menu-compact">
                              <v-list-item v-if="hasPermission(permissionCodes, 'blog_posts.read')" density="compact" min-height="30" @click="goView(row.id)"><template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template><v-list-item-title>View</v-list-item-title></v-list-item>
                              <v-list-item v-if="!isDeletedBlogList && canUpdate" density="compact" min-height="30" @click="handleEdit(row.id)"><template #prepend><v-icon size="16" color="warning">mdi-pencil</v-icon></template><v-list-item-title>Update</v-list-item-title></v-list-item>
                              <v-list-item v-if="!isDeletedBlogList && canUpdate" density="compact" min-height="30" @click="queueSelectedGenerate([row.id])"><template #prepend><v-icon size="16" color="info">mdi-image-multiple-outline</v-icon></template><v-list-item-title>Generate images</v-list-item-title></v-list-item>
                              <v-list-item v-if="!isDeletedBlogList && canCreate" density="compact" min-height="30" @click="handleDuplicate(row.id)"><template #prepend><v-icon size="16" color="primary">mdi-content-duplicate</v-icon></template><v-list-item-title>Duplicate</v-list-item-title></v-list-item>
                              <v-list-item v-if="!isDeletedBlogList && canDelete" density="compact" min-height="30" @click="handleDelete(row.id)"><template #prepend><v-icon size="16" color="error">mdi-delete</v-icon></template><v-list-item-title>Delete</v-list-item-title></v-list-item>
                              <v-list-item v-if="isDeletedBlogList && canRestore" density="compact" min-height="30" @click="handleRestore(row.id)"><template #prepend><v-icon size="16" color="success">mdi-restore</v-icon></template><v-list-item-title>Restore</v-list-item-title></v-list-item>
                            </v-list>
                          </v-menu>
                        </div>
                        <div class="text-caption text-medium-emphasis mt-1">By: {{ row.authorName || '—' }}</div>
                        <div class="text-caption text-medium-emphasis mt-1">{{ row.publishedAt ? new Date(row.publishedAt).toLocaleString() : 'Not published' }}</div>
                        <div class="text-body-2 mt-2">{{ row.category?.name || '—' }}</div>
                        <div v-if="row.tags?.length" class="blog-grid-tags text-body-2 mt-2">
                          <v-icon size="16" aria-hidden="true">mdi-tag-multiple-outline</v-icon>
                          <span>{{ row.tags.map((tag) => tag.name).join(', ') }}</span>
                        </div>
                        <p class="text-body-2 text-medium-emphasis blog-grid-excerpt mt-3 mb-0">{{ excerptPreview(row.excerpt) }}</p>
                      </v-card-text>
                    </v-card>
                  </v-col>
                </v-row>
                <div v-else-if="!isLoading" class="text-medium-emphasis py-8 text-center">No posts to display.</div>
    
                </td>
              </tr>
            </template>
          </v-data-table-server>


          <v-dialog v-model="deleteDialog" max-width="460">
            <v-card>
              <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Delete Post</v-card-title>
              <v-card-text class="pa-5">
                <p class="mb-0">Are you sure you want to delete this item?</p>
                <DeleteRecordSummary
                  class="mt-4"
                  :item="{ label: 'Title', value: selectedBlog?.title || '—' }"
                />
              </v-card-text>
              <v-card-actions class="pa-5 border-t">
                <v-spacer />
                <v-btn
                  color="warning"
                  variant="tonal"
                  class="px-4 rounded-pill"
                  :loading="actionLoading"
                  @click="confirmDelete"
                >
                  Delete
                </v-btn>
                <v-btn
                  color="secondary"
                  variant="tonal"
                  class="px-4 rounded-pill"
                  :disabled="actionLoading"
                  @click="deleteDialog = false"
                >
                  Close
                </v-btn>
              </v-card-actions>
            </v-card>
          </v-dialog>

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

          <v-snackbar
            v-model="errorSnackbar"
            location="top right"
            color="error"
            rounded="lg"
            timeout="4000"
            max-width="420"
          >
            <div class="d-flex align-start ga-3">
              <v-icon size="20" class="mt-0">mdi-alert-circle-outline</v-icon>
              <div>
                <div class="text-body-1 font-weight-medium">{{ errorSnackTitle }}</div>
                <div v-if="errorSnackDescription" class="text-body-2 text-medium-emphasis mt-1">
                  {{ errorSnackDescription }}
                </div>
              </div>
            </div>
          </v-snackbar>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>
</template>

<style scoped>
.blog-view-toggle { height: 40px !important; }
.blog-grid-sort { flex: 0 1 190px; max-width: 190px; }
.blog-filter-btn { border-color: rgba(var(--v-theme-on-surface), 0.22) !important; color: rgba(var(--v-theme-on-surface), 0.7); }
.blog-filter-btn--active { border-color: rgb(var(--v-theme-primary)) !important; color: rgb(var(--v-theme-primary)); }
.blog-filter-panel { border: 1px solid rgba(var(--v-theme-on-surface), 0.08); }
.blog-filter-reset { border: 0; background: transparent; color: rgb(var(--v-theme-error)); font-size: 0.875rem; font-weight: 600; cursor: pointer; padding: 0; }
.blog-filter-reset:hover { text-decoration: underline; }
.blog-grid-card { min-width: 0; }
.blog-grid-card { position: relative; }
.blog-grid-heading { display: flex; align-items: center; gap: 4px; min-width: 0; }
.blog-grid-select-all { flex: 0 0 auto; }
.blog-grid-image { position: relative; aspect-ratio: 16 / 9; overflow: hidden; background: rgba(var(--v-theme-on-surface), 0.04); }

.blog-grid-card-select { position: absolute; top: 6px; left: 10px; z-index: 1; width: 28px; height: 28px; min-height: 28px; border-radius: 4px; background: transparent; }
.blog-grid-card-select :deep(.v-selection-control) { width: 28px; min-height: 28px; }
.blog-grid-card-select :deep(.v-selection-control__wrapper) { width: 20px; height: 20px; }
.blog-grid-card-select :deep(.v-selection-control__input) { width: 20px; height: 20px; border-radius: 3px; background: rgb(var(--v-theme-surface)); }
.blog-grid-badges { position: absolute; top: 10px; right: 10px; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
.blog-grid-tags { display: flex; align-items: flex-start; gap: 6px; color: rgba(var(--v-theme-on-surface), 0.72); }
.blog-grid-placeholder { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; color: rgba(var(--v-theme-on-surface), 0.6); font-size: 0.875rem; }
.blog-grid-title { color: inherit; flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 1.125rem; line-height: 1.3; font-weight: 600; }
button.blog-grid-title:hover { color: rgb(var(--v-theme-primary)); }
.blog-grid-excerpt { overflow-wrap: anywhere; }
.blog-grid-table :deep(.v-table__wrapper > table) { min-width: 100%; table-layout: fixed; }
.blog-grid-table :deep(.v-table__wrapper > table > tbody > tr > td.blog-grid-body) { position: static; white-space: normal; padding: 16px; }
@media (max-width: 959.98px) {
  .blog-grid-sort { flex: 1 1 100%; max-width: none; }
}
</style>


