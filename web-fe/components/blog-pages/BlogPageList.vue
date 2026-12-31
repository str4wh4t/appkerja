<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import DeleteRecordSummary from '@/components/common/DeleteRecordSummary.vue';
import { deleteBlogPageById, getBlogPagesAccess, getBlogPagesPaginated, publishBlogPageById, restoreBlogPageById, unpublishBlogPageById, type BlogPageRow } from '@/services/graphql/blog-pages.service';
import { getCurrentUserPermissionCodes, hasAnyPermission, hasPermission } from '@/services/graphql/user-permissions.service';

const router = useRouter();
const rows = ref<BlogPageRow[]>([]);
const page = ref(1);
const limit = ref(10);
const total = ref(0);
const search = ref('');
const status = ref<string | null>(null);
const deleted = ref(false);
const filterOpen = ref(false);
const loading = ref(false);
const ready = ref(false);
const actionLoading = ref(false);
const error = ref('');
const success = ref(false);
const successText = ref('');
const deleteOpen = ref(false);
const selected = ref<BlogPageRow | null>(null);
const permissions = ref<Set<string>>(new Set());
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const canCreate = computed(() => hasPermission(permissions.value, 'blog_pages.create'));
const canUpdate = computed(() => hasPermission(permissions.value, 'blog_pages.update'));
const canDelete = computed(() => hasPermission(permissions.value, 'blog_pages.delete'));
const canRestore = computed(() => hasPermission(permissions.value, 'blog_pages.restore'));
const canPublish = computed(() => hasPermission(permissions.value, 'blog_pages.publish'));
const canRead = computed(() => hasPermission(permissions.value, 'blog_pages.read'));
const canAct = computed(() => deleted.value
  ? hasAnyPermission(permissions.value, ['blog_pages.read', 'blog_pages.restore'])
  : hasAnyPermission(permissions.value, ['blog_pages.read', 'blog_pages.update', 'blog_pages.delete', 'blog_pages.publish']));
const activeFilterCount = computed(() => status.value ? 1 : 0);

const headers = [
  { title: 'Actions', key: 'actions', sortable: false, align: 'center' as const, width: 76 },
  { title: 'Title', key: 'title' },
  { title: 'Path', key: 'path', sortable: false },
  { title: 'Parent', key: 'parentLabel', sortable: false },
  { title: 'Status', key: 'status' },
  { title: 'Show in navigation', key: 'showInNavigation', sortable: false },
  { title: 'Navigation order', key: 'navigationOrder', sortable: false },
  { title: 'Published', key: 'publishedAt' },
];
const statusItems = [
  { title: 'All statuses', value: null },
  { title: 'Draft', value: 'draft' },
  { title: 'Scheduled', value: 'scheduled' },
  { title: 'Published', value: 'published' },
  { title: 'Archived', value: 'archived' },
];

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const response = await getBlogPagesPaginated({ page: page.value, limit: limit.value, search: search.value, sortBy: 'updatedAt', descending: true, isDeleted: deleted.value, status: status.value || undefined });
    const result = response.data?.blogPagesFindAllPaginated;
    rows.value = result?.data || [];
    total.value = result?.total || 0;
  } catch (err: any) {
    error.value = err?.message || 'Failed to load pages.';
  } finally {
    loading.value = false;
  }
};

const goCreate = () => { void router.push('/blog-pages/create'); };
const goView = (row: BlogPageRow) => { void router.push({ path: `/blog-pages/${row.id}`, query: deleted.value ? { trashed: '1' } : undefined }); };
const goEdit = (row: BlogPageRow) => { void router.push(`/blog-pages/${row.id}/edit`); };
const askDelete = (row: BlogPageRow) => { selected.value = row; deleteOpen.value = true; };

const publishAction = async (row: BlogPageRow) => {
  actionLoading.value = true;
  try {
    if (row.status === 'published') await unpublishBlogPageById(row.id);
    else await publishBlogPageById(row.id);
    successText.value = row.status === 'published' ? 'Page has been unpublished.' : 'Page has been published.';
    success.value = true;
    await load();
  } catch (err: any) {
    error.value = err?.message || 'Publication status could not be changed.';
  } finally {
    actionLoading.value = false;
  }
};

const confirmDelete = async () => {
  if (!selected.value) return;
  actionLoading.value = true;
  try {
    await deleteBlogPageById(selected.value.id);
    deleteOpen.value = false;
    successText.value = 'Page has been deleted.';
    success.value = true;
    await load();
  } catch (err: any) {
    error.value = err?.message || 'Page could not be deleted.';
  } finally {
    actionLoading.value = false;
  }
};

const restore = async (row: BlogPageRow) => {
  actionLoading.value = true;
  try {
    const response = await restoreBlogPageById(row.id);
    if (!response.data?.blogPagesRestore?.id) throw new Error('Page could not be restored.');
    successText.value = 'Page has been restored.';
    success.value = true;
    await load();
  } catch (err: any) {
    error.value = err?.message || 'Page could not be restored.';
  } finally {
    actionLoading.value = false;
  }
};

const onSearch = () => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => { page.value = 1; void load(); }, 300);
};

const setScope = (value: boolean) => {
  deleted.value = value;
  page.value = 1;
  void load();
};

const setStatus = (value: string | null) => {
  status.value = value;
  page.value = 1;
  void load();
};

const resetFilters = () => setStatus(null);

const onTableOptions = (options: { page: number; itemsPerPage: number }) => {
  if (!ready.value) return;
  page.value = options.page;
  limit.value = options.itemsPerPage;
  void load();
};

onMounted(async () => {
  try {
    const access = await getBlogPagesAccess();
    if (!access.data?.blogPagesFindAccess) { await router.replace('/dashboards/dashboard'); return; }
    permissions.value = await getCurrentUserPermissionCodes();
    if (!canRead.value) { error.value = 'You do not have permission for this action.'; return; }
    ready.value = true;
    await load();
  } catch (err: any) {
    error.value = err?.message || 'Failed to load pages.';
  }
});

onBeforeUnmount(() => { if (debounceTimer) clearTimeout(debounceTimer); });
</script>

<template>
  <v-row>
    <v-col cols="12">
      <v-card elevation="10">
        <div class="pa-6 border-b">
          <h3 class="text-h4 font-weight-bold mb-1">Pages</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">Manage standalone and hierarchical pages for the active tenant.</p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="error" type="error" variant="tonal" class="mb-4">{{ error }}</v-alert>
          <div class="d-flex flex-wrap align-center justify-center ga-3 mb-4">
            <v-btn-toggle
              :model-value="deleted ? 'deleted' : 'active'"
              class="list-scope-toggle"
              mandatory
              variant="outlined"
              color="primary"
              @update:model-value="setScope($event === 'deleted')"
            >
              <v-btn value="active">All</v-btn>
              <v-btn value="deleted" prepend-icon="mdi-delete-outline">Trashed</v-btn>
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
                    <v-btn v-bind="menuProps" icon variant="outlined" density="comfortable" aria-label="Filter pages" class="blog-filter-btn" :class="{ 'blog-filter-btn--active': isActive || activeFilterCount > 0 }">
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
                      <v-select :model-value="status" :items="statusItems.slice(1)" item-title="title" item-value="value" placeholder="All" aria-label="Status filter" class="blog-filter-status" hide-details density="compact" variant="outlined" rounded="lg" clearable @update:model-value="setStatus" />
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
                <v-btn
                  v-if="!deleted && canCreate"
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
      <template #item.actions="{ item }">
        <v-menu v-if="canAct" location="bottom end">
          <template #activator="{ props: menuProps }"><v-btn icon size="small" variant="text" color="error" v-bind="menuProps" :aria-label="`Actions for ${item.title}`"><v-icon size="18">mdi-dots-vertical</v-icon></v-btn></template>
          <v-list density="compact" min-width="168" class="action-menu-compact">
            <v-list-item v-if="canRead" density="compact" min-height="30" @click="goView(item)"><template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template><v-list-item-title>View</v-list-item-title></v-list-item>
            <v-list-item v-if="!deleted && canUpdate" density="compact" min-height="30" @click="goEdit(item)"><template #prepend><v-icon size="16" color="warning">mdi-pencil</v-icon></template><v-list-item-title>Update</v-list-item-title></v-list-item>
            <v-list-item v-if="!deleted && canPublish" density="compact" min-height="30" @click="publishAction(item)"><template #prepend><v-icon size="16" :color="item.status === 'published' ? 'error' : 'success'">{{ item.status === 'published' ? 'mdi-eye-off-outline' : 'mdi-eye-outline' }}</v-icon></template><v-list-item-title>{{ item.status === 'published' ? 'Unpublish' : 'Publish' }}</v-list-item-title></v-list-item>
            <v-list-item v-if="!deleted && canDelete" density="compact" min-height="30" @click="askDelete(item)"><template #prepend><v-icon size="16" color="error">mdi-delete</v-icon></template><v-list-item-title>Delete</v-list-item-title></v-list-item>
            <v-list-item v-if="deleted && canRestore" density="compact" min-height="30" @click="restore(item)"><template #prepend><v-icon size="16" color="success">mdi-restore</v-icon></template><v-list-item-title>Restore</v-list-item-title></v-list-item>
          </v-list>
        </v-menu>
      </template>
      <template #item.title="{ item }">
        <button v-if="canRead" type="button" class="page-record-link" @click="goView(item)">{{ item.title }}</button>
        <span v-else>{{ item.title }}</span>
      </template>
      <template #item.parentLabel="{ item }">{{ item.parent?.title || '—' }}</template>
      <template #item.status="{ item }"><v-chip size="small" variant="tonal" :color="item.status === 'published' ? 'success' : item.status === 'draft' ? 'secondary' : 'info'">{{ item.status }}</v-chip></template>
      <template #item.showInNavigation="{ item }">
        <span :class="{ 'text-success': item.showInNavigation === true }">{{ item.showInNavigation ? 'Yes' : 'No' }}</span>
      </template>
      <template #item.navigationOrder="{ item }">{{ item.navigationOrder ?? '—' }}</template>
      <template #item.publishedAt="{ item }">{{ item.publishedAt ? new Date(item.publishedAt).toLocaleString() : '—' }}</template>
            <template #no-data><div class="text-medium-emphasis py-4">No pages to display.</div></template>
          </v-data-table-server>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-dialog v-model="deleteOpen" max-width="460">
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Delete Page</v-card-title>
      <v-card-text class="pa-5"><p class="mb-0">Are you sure you want to delete this item?</p><DeleteRecordSummary class="mt-4" :item="{ label: 'Title', value: selected?.title || '—' }" /><p class="text-caption text-error font-weight-bold mt-3 mb-0">* Pages with child pages cannot be deleted until those children are moved or deleted.</p></v-card-text>
      <v-card-actions class="pa-5 border-t"><v-spacer /><v-btn color="warning" variant="tonal" class="px-4 rounded-pill" :loading="actionLoading" @click="confirmDelete">Delete</v-btn><v-btn color="secondary" variant="tonal" class="px-4 rounded-pill" :disabled="actionLoading" @click="deleteOpen = false">Close</v-btn></v-card-actions>
    </v-card>
  </v-dialog>
  <v-snackbar v-model="success" location="top right" color="success" rounded="pill" timeout="2500">{{ successText }}</v-snackbar>
</template>

<style scoped>
.page-record-link { color: inherit; text-align: left; }
.page-record-link:hover { color: rgb(var(--v-theme-primary)); }
.blog-filter-btn { border-color: rgba(var(--v-theme-on-surface), 0.22) !important; color: rgba(var(--v-theme-on-surface), 0.7); }
.blog-filter-btn--active { border-color: rgb(var(--v-theme-primary)) !important; color: rgb(var(--v-theme-primary)); }
.blog-filter-panel { border: 1px solid rgba(var(--v-theme-on-surface), 0.08); }
.blog-filter-reset { border: 0; background: transparent; color: rgb(var(--v-theme-error)); font-size: 0.875rem; font-weight: 600; cursor: pointer; padding: 0; }
.blog-filter-reset:hover { text-decoration: underline; }
</style>
