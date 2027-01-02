<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import DeleteRecordSummary from '@/components/common/DeleteRecordSummary.vue';
import {
  deleteContactSubmission,
  getContactSubmissionsPaginated,
  type ContactSubmissionRow,
} from '@/services/graphql/contact-submissions.service';
import { getCurrentUserPermissionCodes, hasPermission } from '@/services/graphql/user-permissions.service';

definePageMeta({ middleware: ['auth'] });

const router = useRouter();
const LIST_STATE_KEY = 'blackpearl:contact-submissions-list';
const LIST_PENDING_KEY = 'blackpearl:contact-submissions-list-pending';
const LIST_NOTICE_KEY = 'blackpearl:contact-submissions-notice';

const rows = ref<ContactSubmissionRow[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(10);
const search = ref('');
const loading = ref(false);
const ready = ref(false);
const actionLoading = ref(false);
const error = ref('');
const success = ref(false);
const successText = ref('');
const deleteOpen = ref(false);
const selected = ref<ContactSubmissionRow | null>(null);
const permissionCodes = ref<Set<string>>(new Set());
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const canRead = computed(() => hasPermission(permissionCodes.value, 'contact_submissions.read'));
const canDelete = computed(() => hasPermission(permissionCodes.value, 'contact_submissions.delete'));

const headers = [
  { title: 'Actions', key: 'actions', sortable: false, align: 'center' as const, width: 76 },
  { title: 'Subject', key: 'subject', sortable: false },
  { title: 'Name', key: 'submitterName', sortable: false },
  { title: 'Email', key: 'submitterEmail', sortable: false },
  { title: 'Reply', key: 'replyEmailStatus', sortable: false },
  { title: 'Received', key: 'createdAt', sortable: false },
];

const persistListState = () => {
  if (!import.meta.client) return;
  sessionStorage.setItem(LIST_STATE_KEY, JSON.stringify({
    page: page.value,
    limit: limit.value,
    search: search.value,
  }));
};

const restoreListState = () => {
  if (!import.meta.client) return;
  if (sessionStorage.getItem(LIST_PENDING_KEY) !== '1') return;
  sessionStorage.removeItem(LIST_PENDING_KEY);
  const raw = sessionStorage.getItem(LIST_STATE_KEY);
  if (!raw) return;
  try {
    const saved = JSON.parse(raw) as { page?: number; limit?: number; search?: string };
    if (typeof saved.page === 'number' && saved.page >= 1) page.value = saved.page;
    if (typeof saved.limit === 'number' && saved.limit >= 1) limit.value = saved.limit;
    if (typeof saved.search === 'string') search.value = saved.search;
  } catch {
    /* keep defaults */
  }
};

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const response = await getContactSubmissionsPaginated(page.value, limit.value, search.value);
    const payload = response.data?.contactSubmissionsFindAllPaginated;
    rows.value = payload?.data ?? [];
    total.value = payload?.total ?? 0;
    persistListState();
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Failed to load contact submissions.';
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

const onTableOptions = (options: { page: number; itemsPerPage: number }) => {
  if (!ready.value) return;
  page.value = options.page;
  limit.value = options.itemsPerPage;
  void load();
};

const goView = (row: ContactSubmissionRow) => {
  persistListState();
  if (import.meta.client) sessionStorage.setItem(LIST_PENDING_KEY, '1');
  void router.push(`/contact-submissions/${row.id}`);
};

const askDelete = (row: ContactSubmissionRow) => {
  selected.value = row;
  deleteOpen.value = true;
};

const confirmDelete = async () => {
  if (!canDelete.value || !selected.value) return;
  actionLoading.value = true;
  error.value = '';
  try {
    await deleteContactSubmission(selected.value.id);
    deleteOpen.value = false;
    selected.value = null;
    successText.value = 'Contact submission has been deleted.';
    success.value = true;
    await load();
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Delete failed.';
  } finally {
    actionLoading.value = false;
  }
};

const replyLabel = (row: ContactSubmissionRow) => {
  if (!row.replyBody) return '—';
  if (row.replyEmailStatus === 'sent') return 'Sent';
  if (row.replyEmailStatus === 'failed') return 'Failed';
  if (row.replyEmailStatus === 'queued') return 'Queued';
  return 'Replied';
};

onMounted(async () => {
  permissionCodes.value = await getCurrentUserPermissionCodes();
  if (!canRead.value) {
    await router.replace('/dashboards/dashboard');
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
          <h3 class="text-h4 font-weight-bold mb-1">Contact submissions</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">Messages sent from the public Contact Us form.</p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="error" type="error" variant="tonal" class="mb-4">{{ error }}</v-alert>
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
                  <v-btn icon size="small" variant="text" color="error" v-bind="menuProps" :aria-label="`Actions for ${item.subject}`">
                    <v-icon size="18">mdi-dots-vertical</v-icon>
                  </v-btn>
                </template>
                <v-list density="compact" min-width="168" class="action-menu-compact">
                  <v-list-item v-if="canRead" density="compact" min-height="30" @click="goView(item)">
                    <template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template>
                    <v-list-item-title>View</v-list-item-title>
                  </v-list-item>
                  <v-list-item v-if="canDelete" density="compact" min-height="30" @click="askDelete(item)">
                    <template #prepend><v-icon size="16" color="error">mdi-delete</v-icon></template>
                    <v-list-item-title>Delete</v-list-item-title>
                  </v-list-item>
                </v-list>
              </v-menu>
            </template>
            <template #item.subject="{ item }">
              <span v-if="canRead" class="list-record-link" @click="goView(item)">{{ item.subject }}</span>
              <span v-else>{{ item.subject }}</span>
            </template>
            <template #item.replyEmailStatus="{ item }">{{ replyLabel(item) }}</template>
            <template #item.createdAt="{ item }">{{ item.createdAt ? new Date(item.createdAt).toLocaleString() : '—' }}</template>
            <template #no-data><div class="text-medium-emphasis py-4">No contact submissions to display.</div></template>
          </v-data-table-server>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-dialog v-model="deleteOpen" max-width="460">
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Delete Contact submission</v-card-title>
      <v-card-text class="pa-5">
        <p class="mb-0">Are you sure you want to delete this item?</p>
        <DeleteRecordSummary class="mt-4" :item="{ label: 'Subject', value: selected?.subject || '—' }" />
        <p class="text-caption text-error font-weight-bold mt-3 mb-0">* This contact submission will be permanently deleted.</p>
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn color="warning" variant="tonal" class="px-4 rounded-pill" :loading="actionLoading" @click="confirmDelete">Delete</v-btn>
        <v-btn color="secondary" variant="tonal" class="px-4 rounded-pill" :disabled="actionLoading" @click="deleteOpen = false">Close</v-btn>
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
