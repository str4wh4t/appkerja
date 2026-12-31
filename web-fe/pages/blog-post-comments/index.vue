<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import DeleteRecordSummary from "@/components/common/DeleteRecordSummary.vue";
import {
  deleteBlogPostComment,
  forceDeleteBlogPostComment,
  getBlogPostCommentsPaginated,
  restoreBlogPostComment,
  type BlogPostCommentRow,
  type BlogPostCommentStatus,
} from "@/services/graphql/blog-post-comments.service";
import { getCurrentUserPermissionCodes, hasPermission } from "@/services/graphql/user-permissions.service";
import { requireBlogAccess } from "@/composables/useBlogAccess";

definePageMeta({ middleware: ["auth"] });

type CommentListScope = "all" | "trash";

const router = useRouter();
const LIST_STATE_KEY = "appkerja:blog-post-comments-list";
const LIST_PENDING_KEY = "appkerja:blog-post-comments-list-pending";
const LIST_NOTICE_KEY = "appkerja:blog-post-comments-notice";

const rows = ref<BlogPostCommentRow[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(10);
const search = ref("");
const scope = ref<CommentListScope>("all");
const statusFilter = ref<BlogPostCommentStatus | null>(null);
const filterOpen = ref(false);
const loading = ref(false);
const ready = ref(false);
const scopeLoading = ref(false);
const actionLoading = ref(false);
const error = ref("");
const success = ref(false);
const successText = ref("");
const deleteOpen = ref(false);
const forceDeleteOpen = ref(false);
const selected = ref<BlogPostCommentRow | null>(null);
const permissionCodes = ref<Set<string>>(new Set());
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const canRead = computed(() => hasPermission(permissionCodes.value, "blog_post_comments.read"));
const canDelete = computed(() => hasPermission(permissionCodes.value, "blog_post_comments.delete"));
const canRestore = computed(() => hasPermission(permissionCodes.value, "blog_post_comments.restore"));
const canForceDelete = computed(() => hasPermission(permissionCodes.value, "blog_post_comments.force_delete"));
const isTrash = computed(() => scope.value === "trash");
const activeFilterCount = computed(() => (statusFilter.value ? 1 : 0));
const statusItems = [
  { title: "Pending", value: "pending" },
  { title: "Approved", value: "approved" },
];

const headers = [
  { title: "Actions", key: "actions", sortable: false, align: "center" as const, width: 76 },
  { title: "Author", key: "authorName", sortable: false },
  { title: "Comment", key: "body", sortable: false },
  { title: "Post", key: "postTitle", sortable: false },
  { title: "Status", key: "status", sortable: false },
  { title: "Date", key: "createdAt", sortable: false },
];

const persistListState = () => {
  if (!import.meta.client) return;
  sessionStorage.setItem(LIST_STATE_KEY, JSON.stringify({
    page: page.value,
    limit: limit.value,
    search: search.value,
    scope: scope.value,
    status: statusFilter.value,
  }));
};

const restoreListState = () => {
  if (!import.meta.client) return;
  if (sessionStorage.getItem(LIST_PENDING_KEY) !== "1") return;
  sessionStorage.removeItem(LIST_PENDING_KEY);
  const raw = sessionStorage.getItem(LIST_STATE_KEY);
  if (!raw) return;
  try {
    const saved = JSON.parse(raw) as {
      page?: number;
      limit?: number;
      search?: string;
      scope?: CommentListScope;
      status?: BlogPostCommentStatus | null;
      filter?: string;
    };
    if (typeof saved.page === "number" && saved.page >= 1) page.value = saved.page;
    if (typeof saved.limit === "number" && saved.limit >= 1) limit.value = saved.limit;
    if (typeof saved.search === "string") search.value = saved.search;
    if (saved.scope === "all" || saved.scope === "trash") {
      scope.value = saved.scope;
    } else if (saved.filter === "trash") {
      scope.value = "trash";
    }
    if (saved.status === "pending" || saved.status === "approved") {
      statusFilter.value = saved.status;
    } else if (saved.filter === "pending" || saved.filter === "approved") {
      statusFilter.value = saved.filter;
    }
  } catch {
    /* keep defaults */
  }
};

const load = async () => {
  loading.value = true;
  error.value = "";
  try {
    const response = await getBlogPostCommentsPaginated(
      page.value,
      limit.value,
      search.value,
      statusFilter.value || undefined,
      isTrash.value,
    );
    const payload = response.data?.blogPostCommentsFindAllPaginated;
    rows.value = payload?.data ?? [];
    total.value = payload?.total ?? 0;
    persistListState();
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : "Failed to load comments.";
  } finally {
    loading.value = false;
  }
};

const onSearch = () => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    page.value = 1;
    void load();
  }, 300);
};

const onScopeChange = async (value: CommentListScope | null) => {
  if (value !== "all" && value !== "trash") return;
  scope.value = value;
  page.value = 1;
  scopeLoading.value = true;
  try {
    await load();
  } finally {
    scopeLoading.value = false;
  }
};

const onStatusFilterChange = (value: BlogPostCommentStatus | null) => {
  statusFilter.value = value === "pending" || value === "approved" ? value : null;
  page.value = 1;
  void load();
};

const resetFilters = () => {
  statusFilter.value = null;
  page.value = 1;
  void load();
};

const onTableOptions = (options: { page: number; itemsPerPage: number }) => {
  if (!ready.value) return;
  page.value = options.page;
  limit.value = options.itemsPerPage;
  void load();
};

const goView = (row: BlogPostCommentRow) => {
  persistListState();
  if (import.meta.client) sessionStorage.setItem(LIST_PENDING_KEY, "1");
  void router.push(`/blog-post-comments/${row.id}`);
};

const askDelete = (row: BlogPostCommentRow) => {
  selected.value = row;
  deleteOpen.value = true;
};

const askForceDelete = (row: BlogPostCommentRow) => {
  selected.value = row;
  forceDeleteOpen.value = true;
};

const confirmDelete = async () => {
  if (!canDelete.value || !selected.value) return;
  actionLoading.value = true;
  error.value = "";
  try {
    await deleteBlogPostComment(selected.value.id);
    deleteOpen.value = false;
    selected.value = null;
    successText.value = "Comment has been deleted.";
    success.value = true;
    await load();
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : "Delete failed.";
  } finally {
    actionLoading.value = false;
  }
};

const confirmRestore = async (row: BlogPostCommentRow) => {
  if (!canRestore.value) return;
  actionLoading.value = true;
  error.value = "";
  try {
    await restoreBlogPostComment(row.id);
    successText.value = "Comment has been restored.";
    success.value = true;
    await load();
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : "Restore failed.";
  } finally {
    actionLoading.value = false;
  }
};

const confirmForceDelete = async () => {
  if (!canForceDelete.value || !selected.value) return;
  actionLoading.value = true;
  error.value = "";
  try {
    await forceDeleteBlogPostComment(selected.value.id);
    forceDeleteOpen.value = false;
    selected.value = null;
    successText.value = "Comment has been permanently deleted.";
    success.value = true;
    await load();
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : "Force Delete failed.";
  } finally {
    actionLoading.value = false;
  }
};

const statusLabel = (status: string) => (status === "approved" ? "Approved" : "Pending");
const excerpt = (value: string) => {
  const text = String(value || "").trim();
  return text.length > 80 ? `${text.slice(0, 80)}…` : text || "—";
};

onMounted(async () => {
  const blogAccessAllowed = await requireBlogAccess();
  if (!blogAccessAllowed) return;
  permissionCodes.value = await getCurrentUserPermissionCodes();
  if (!canRead.value) {
    await router.replace("/dashboards/dashboard");
    return;
  }
  restoreListState();
  if (import.meta.client) {
    const notice = sessionStorage.getItem(LIST_NOTICE_KEY);
    if (notice) {
      sessionStorage.removeItem(LIST_NOTICE_KEY);
      successText.value = notice;
      success.value = true;
    }
  }
  ready.value = true;
  await load();
});

onBeforeUnmount(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
});
</script>

<template>
  <v-row>
    <v-col cols="12">
      <v-card elevation="10">
        <div class="pa-6 border-b">
          <h3 class="text-h4 font-weight-bold mb-1">Comments</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">Moderate comments sent from public blog posts.</p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="error" type="error" variant="tonal" class="mb-4">{{ error }}</v-alert>
          <div class="d-flex flex-wrap align-center justify-center ga-3 mb-4">
            <v-btn-toggle
              :model-value="scope"
              class="list-scope-toggle"
              mandatory
              variant="outlined"
              color="primary"
              @update:model-value="onScopeChange"
            >
              <v-btn value="all" :loading="scopeLoading && scope === 'all'">All</v-btn>
              <v-btn value="trash" prepend-icon="mdi-delete-outline" :loading="scopeLoading && scope === 'trash'">Trash</v-btn>
            </v-btn-toggle>
          </div>
          <v-data-table-server
            class="border rounded-md crud-tbl"
            :headers="headers"
            :items="rows"
            :items-length="total"
            :items-per-page="limit"
            :page="page"
            :loading="loading || actionLoading"
            :items-per-page-options="[10, 25, 50, 100]"
            item-value="id"
            @update:options="onTableOptions"
          >
            <template #top>
              <v-toolbar flat elevation="0" class="border-bottom px-2 list-toolbar">
                <v-menu v-model="filterOpen" :close-on-content-click="false" location="bottom end" offset="8">
                  <template #activator="{ props: menuProps, isActive }">
                    <v-btn
                      v-bind="menuProps"
                      icon
                      variant="outlined"
                      density="comfortable"
                      aria-label="Filter comments"
                      class="comment-filter-btn"
                      :class="{ 'comment-filter-btn--active': isActive || activeFilterCount > 0 }"
                    >
                      <v-badge v-if="activeFilterCount" :content="String(activeFilterCount)" color="warning" floating>
                        <v-icon size="20">mdi-filter-outline</v-icon>
                      </v-badge>
                      <v-icon v-else size="20">mdi-filter-outline</v-icon>
                    </v-btn>
                  </template>
                  <v-card rounded="lg" elevation="8" min-width="280" class="comment-filter-panel">
                    <div class="d-flex align-center justify-space-between px-4 pt-4 pb-2">
                      <span class="text-subtitle-1 font-weight-bold">Filters</span>
                      <button type="button" class="comment-filter-reset" @click="resetFilters">Reset</button>
                    </div>
                    <div class="px-4 pb-4">
                      <div class="text-body-2 font-weight-medium mb-1">Status</div>
                      <v-select
                        :model-value="statusFilter"
                        :items="statusItems"
                        item-title="title"
                        item-value="value"
                        placeholder="All"
                        aria-label="Status filter"
                        hide-details
                        density="compact"
                        variant="outlined"
                        rounded="lg"
                        clearable
                        @update:model-value="onStatusFilterChange"
                      />
                    </div>
                  </v-card>
                </v-menu>
                <v-text-field
                  v-model="search"
                  prepend-inner-icon="mdi-magnify"
                  label="Search"
                  single-line
                  hide-details
                  density="compact"
                  variant="outlined"
                  class="list-search-field"
                  clearable
                  @update:model-value="onSearch"
                />
              </v-toolbar>
            </template>
            <template #item.actions="{ item }">
              <v-menu location="bottom end">
                <template #activator="{ props: menuProps }">
                  <v-btn icon size="small" variant="text" color="error" v-bind="menuProps" :aria-label="`Actions for ${item.authorName}`">
                    <v-icon size="18">mdi-dots-vertical</v-icon>
                  </v-btn>
                </template>
                <v-list density="compact" min-width="168" class="action-menu-compact">
                  <v-list-item v-if="canRead" density="compact" min-height="30" @click="goView(item)">
                    <template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template>
                    <v-list-item-title>View</v-list-item-title>
                  </v-list-item>
                  <v-list-item v-if="!isTrash && canDelete" density="compact" min-height="30" @click="askDelete(item)">
                    <template #prepend><v-icon size="16" color="error">mdi-delete</v-icon></template>
                    <v-list-item-title>Delete</v-list-item-title>
                  </v-list-item>
                  <v-list-item v-if="isTrash && canRestore" density="compact" min-height="30" @click="confirmRestore(item)">
                    <template #prepend><v-icon size="16" color="success">mdi-restore</v-icon></template>
                    <v-list-item-title>Restore</v-list-item-title>
                  </v-list-item>
                  <v-list-item v-if="isTrash && canForceDelete" density="compact" min-height="30" @click="askForceDelete(item)">
                    <template #prepend><v-icon size="16" color="error">mdi-delete-forever</v-icon></template>
                    <v-list-item-title>Force Delete</v-list-item-title>
                  </v-list-item>
                </v-list>
              </v-menu>
            </template>
            <template #item.authorName="{ item }">
              <span v-if="canRead" class="list-record-link" @click="goView(item)">{{ item.authorName }}</span>
              <span v-else>{{ item.authorName }}</span>
            </template>
            <template #item.body="{ item }">{{ excerpt(item.body) }}</template>
            <template #item.postTitle="{ item }">{{ item.postTitle || "—" }}</template>
            <template #item.status="{ item }">{{ statusLabel(item.status) }}</template>
            <template #item.createdAt="{ item }">{{ item.createdAt ? new Date(item.createdAt).toLocaleString() : "—" }}</template>
            <template #no-data><div class="text-medium-emphasis py-4">No comments to display.</div></template>
          </v-data-table-server>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-dialog v-model="deleteOpen" max-width="460">
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Delete Comment</v-card-title>
      <v-card-text class="pa-5">
        <p class="mb-0">Are you sure you want to delete this item?</p>
        <DeleteRecordSummary class="mt-4" :item="{ label: 'Author', value: selected?.authorName || '—' }" />
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn color="warning" variant="tonal" class="px-4 rounded-pill" :loading="actionLoading" @click="confirmDelete">Delete</v-btn>
        <v-btn color="secondary" variant="tonal" class="px-4 rounded-pill" :disabled="actionLoading" @click="deleteOpen = false">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="forceDeleteOpen" max-width="560" scrollable>
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Force Delete</v-card-title>
      <v-card-text class="pa-5">
        <p class="mb-0">Are you sure you want to delete this item?</p>
        <DeleteRecordSummary class="mt-4 mb-3" :item="{ label: 'Author', value: selected?.authorName || '—' }" />
        <p class="text-body-2 text-medium-emphasis mb-0">
          Data will be removed permanently. Replies under this comment are also removed.
        </p>
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn color="error" variant="tonal" class="px-4 rounded-pill" :loading="actionLoading" @click="confirmForceDelete">Force Delete</v-btn>
        <v-btn color="secondary" variant="tonal" class="px-4 rounded-pill" :disabled="actionLoading" @click="forceDeleteOpen = false">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-snackbar v-model="success" location="top right" color="success" rounded="pill" timeout="2500">
    <div class="d-flex align-center ga-2">
      <v-icon size="18">mdi-check-circle-outline</v-icon>
      <span>{{ successText }}</span>
    </div>
  </v-snackbar>
</template>

<style scoped>
.comment-filter-btn { border-color: rgba(var(--v-theme-on-surface), 0.22) !important; color: rgba(var(--v-theme-on-surface), 0.7); }
.comment-filter-btn--active { border-color: rgb(var(--v-theme-primary)) !important; color: rgb(var(--v-theme-primary)); }
.comment-filter-panel { border: 1px solid rgba(var(--v-theme-on-surface), 0.08); }
.comment-filter-reset { border: 0; background: transparent; color: rgb(var(--v-theme-error)); font-size: 0.875rem; font-weight: 600; cursor: pointer; padding: 0; }
.comment-filter-reset:hover { text-decoration: underline; }
</style>
