<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import DeleteRecordSummary from "@/components/common/DeleteRecordSummary.vue";
import {
  deleteBlogById,
  generateBlogImages,
  getBlogsPaginated,
  restoreBlogById,
  type BlogRow,
} from "@/services/graphql/blogs.service";
import {
  getCurrentUserPermissionCodes,
  hasAnyPermission,
  hasPermission,
} from "@/services/graphql/user-permissions.service";
import { isAllowedPageSize } from "@/utils/page-size";
import { requireCmsAccess } from "@/composables/useCmsAccess";

definePageMeta({
  middleware: ["auth"],
});

const isLoading = ref(false);
const scopeLoading = ref(false);
const errorMessage = ref("");
const rows = ref<BlogRow[]>([]);
const page = ref(1);
const limit = ref(10);
const total = ref(0);
const tableSearch = ref("");
const sortBy = ref("createdAt");
const descending = ref(true);
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const actionLoading = ref(false);
const router = useRouter();
const BLOG_LIST_STATE_KEY = "appkerja:blogs-list";
const BLOG_LIST_PENDING_KEY = "appkerja:blogs-list-pending";
const BLOG_LIST_NOTICE_KEY = "appkerja:blogs-notice";
const skipScopeReload = ref(false);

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
const selectedBlog = ref<BlogRow | null>(null);
const selectedBlogIds = ref<string[]>([]);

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
const canCreate = computed(() => hasPermission(permissionCodes.value, "blogs.create"));
const canUpdate = computed(() => hasPermission(permissionCodes.value, "blogs.update"));
const canDelete = computed(() => hasPermission(permissionCodes.value, "blogs.delete"));
const canRestore = computed(() => hasPermission(permissionCodes.value, "blogs.restore"));
const hasAnyActiveAction = computed(() =>
  hasAnyPermission(permissionCodes.value, ["blogs.read", "blogs.update", "blogs.delete"]),
);
const hasAnyDeletedAction = computed(() =>
  hasAnyPermission(permissionCodes.value, ["blogs.read", "blogs.restore"]),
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

const tableRows = computed(() =>
  rows.value.map((row) => ({
    ...row,
    categoryLabel: row.category?.name || "—",
  })),
);

const queueSelectedGenerate = async (ids: string[]) => {
  const uniqueIds = [...new Set(ids.map((id) => String(id || "").trim()).filter(Boolean))];
  if (uniqueIds.length === 0) {
    showErrorSnack("Generate images", "Select at least one blog.");
    return;
  }
  try {
    const response = await generateBlogImages(uniqueIds);
    const result = response.data?.blogsImagesGenerate;
    const queued = result?.queuedCount ?? 0;
    const skipped = result?.skippedCount ?? 0;
    if (queued < 1) {
      showErrorSnack(
        "Generate images",
        "No selected blog has a blog image ready to generate.",
      );
      return;
    }
    successMessage.value =
      skipped > 0
        ? `Queued ${queued} blog${queued === 1 ? "" : "s"}. Skipped ${skipped}.`
        : `Queued ${queued} blog${queued === 1 ? "" : "s"}.`;
    successSnackbar.value = true;
    selectedBlogIds.value = [];
  } catch (error: any) {
    showErrorSnack("Generate images", error?.message || "Blog images could not be generated.");
  }
};

const loadBlogs = async () => {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const response = await getBlogsPaginated(
      page.value,
      limit.value,
      String(tableSearch.value || "").trim(),
      sortBy.value,
      descending.value,
      isDeletedBlogList.value,
    );
    const payload = response.data?.blogsFindAllPaginated;
    rows.value = (payload?.data ?? []) as BlogRow[];
    total.value = payload?.total ?? 0;
  } catch (error: any) {
    errorMessage.value = error?.message || "Failed to load blogs.";
  } finally {
    isLoading.value = false;
  }
};

const triggerServerSearch = () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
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
  if (shouldReload) await loadBlogs();
};

const captureBlogListState = () => {
  if (!import.meta.client) return;
  sessionStorage.setItem(
    BLOG_LIST_STATE_KEY,
    JSON.stringify({
      page: page.value,
      limit: limit.value,
      search: tableSearch.value,
      sortBy: sortBy.value,
      descending: descending.value,
      scope: blogListScope.value,
    }),
  );
};

const restoreBlogListState = () => {
  if (!import.meta.client) return;
  if (sessionStorage.getItem(BLOG_LIST_PENDING_KEY) !== "1") return;
  sessionStorage.removeItem(BLOG_LIST_PENDING_KEY);
  try {
    const saved = JSON.parse(sessionStorage.getItem(BLOG_LIST_STATE_KEY) || "{}") as {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      descending?: boolean;
      scope?: "active" | "deleted";
    };
    const nextPage = Number(saved.page || 1);
    const nextLimit = Number(saved.limit || limit.value);
    if (Number.isFinite(nextPage) && nextPage > 0) page.value = nextPage;
    if (isAllowedPageSize(nextLimit)) limit.value = nextLimit;
    if (typeof saved.search === "string") tableSearch.value = saved.search;
    if (saved.sortBy) sortBy.value = saved.sortBy;
    if (typeof saved.descending === "boolean") descending.value = saved.descending;
    if (saved.scope === "active" || saved.scope === "deleted") {
      if (saved.scope !== blogListScope.value) skipScopeReload.value = true;
      blogListScope.value = saved.scope;
    }
  } catch {
    // Keep the default list when stored state is unreadable.
  }
};

restoreBlogListState();

watch(blogListScope, async () => {
  selectedBlogIds.value = [];
  if (skipScopeReload.value) {
    skipScopeReload.value = false;
    return;
  }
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
    path: `/blogs/${id}`,
    query: isDeletedBlogList.value ? { trashed: "1" } : undefined,
  });
};

const goCreate = () => {
  captureBlogListState();
  router.push("/blogs/create");
};

const handleEdit = (id: string) => {
  if (!id) return;
  captureBlogListState();
  router.push(`/blogs/${id}/edit`);
};

const handleDelete = (id: string) => {
  selectedBlog.value = rows.value.find((row) => String(row.id) === id) ?? null;
  deleteDialog.value = true;
};

const handleRestore = async (id: string) => {
  if (!id) return;
  actionLoading.value = true;
  try {
    const res = await restoreBlogById(id);
    if (!res.data?.blogsRestore?.id) throw new Error("Failed to restore blog.");
    successMessage.value = "Blog has been restored.";
    successSnackbar.value = true;
    await loadBlogs();
  } catch (error: any) {
    showErrorSnack("Failed to restore blog", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

const confirmDelete = async () => {
  if (!selectedBlog.value?.id) return;
  actionLoading.value = true;
  try {
    await deleteBlogById(String(selectedBlog.value.id));
    deleteDialog.value = false;
    successMessage.value = "Blog has been deleted.";
    successSnackbar.value = true;
    await loadBlogs();
  } catch (error: any) {
    showErrorSnack("Failed to delete blog", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

onMounted(async () => {
  const cmsAllowed = await requireCmsAccess();
  if (!cmsAllowed) return;
  if (import.meta.client) {
    const notice = sessionStorage.getItem(BLOG_LIST_NOTICE_KEY);
    if (notice) {
      sessionStorage.removeItem(BLOG_LIST_NOTICE_KEY);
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
          <h3 class="text-h4 font-weight-bold mb-1">Blogs</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">
            Manage public blogs for the default tenant.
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

          <v-data-table-server
            class="border rounded-md crud-tbl"
            :headers="headers"
            :items="tableRows"
            :items-length="total"
            :loading="isLoading"
            :items-per-page="limit"
            :page="page"
            item-value="id"
            :show-select="!isDeletedBlogList && canUpdate"
            v-model="selectedBlogIds"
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
                  aria-label="Create Record"
                  @click="goCreate"
                >
                  Create Record
                </v-btn>
              </v-toolbar>
            </template>

            <template #item.title="{ item }">
              <span
                v-if="hasPermission(permissionCodes, 'blogs.read')"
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
                        v-if="hasPermission(permissionCodes, 'blogs.read')"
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
                        v-if="hasPermission(permissionCodes, 'blogs.read')"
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
              <div class="text-medium-emphasis py-4">No blogs to display.</div>
            </template>
          </v-data-table-server>

          <v-dialog v-model="deleteDialog" max-width="460">
            <v-card>
              <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Delete Blog</v-card-title>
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
.action-menu-compact :deep(.v-list-item-title) {
  font-size: 0.8125rem;
  line-height: 1.2;
}
</style>
