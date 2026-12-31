<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  getLogEntriesPaginated,
  getLogFiles,
  type LogEntryRow,
  type LogFileRow,
} from "@/services/graphql/logs.service";
import {
  getCurrentUserPermissionCodes,
  isSuperAdminPermissionSet,
} from "@/services/graphql/user-permissions.service";
import { isAllowedPageSize } from "@/utils/page-size";

definePageMeta({
  middleware: ["auth"],
});

const isLoading = ref(false);
const filesLoading = ref(false);
const errorMessage = ref("");
const files = ref<LogFileRow[]>([]);
const selectedFile = ref("");
const selectedLevel = ref("");
const search = ref("");
const page = ref(1);
const limit = ref(10);
const total = ref(0);
const entries = ref<LogEntryRow[]>([]);
let searchTimer: ReturnType<typeof setTimeout> | null = null;

const levelOptions = [
  { title: "All levels", value: "" },
  { title: "ERROR", value: "ERROR" },
  { title: "WARN", value: "WARN" },
  { title: "INFO", value: "INFO" },
  { title: "DEBUG", value: "DEBUG" },
];

const fileOptions = computed(() =>
  files.value.map((file) => ({
    title: file.filename,
    value: file.filename,
  })),
);

const headers = [
  { title: "Time", key: "timestamp", sortable: false, width: 180 },
  { title: "Level", key: "level", sortable: false, width: 100 },
  { title: "Context", key: "context", sortable: false, width: 180 },
  { title: "Message", key: "message", sortable: false },
];

const tableRows = computed(() =>
  entries.value.map((entry) => ({
    ...entry,
    timestamp: entry.timestamp || "—",
    level: entry.level || "—",
    context: entry.context || "—",
    message: entry.message || "—",
  })),
);

const formatSize = (bytes: number) => {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const selectedFileMeta = computed(() =>
  files.value.find((file) => file.filename === selectedFile.value) ?? null,
);

const selectedFileKindLabel = computed(() => {
  const kind = selectedFileMeta.value?.kind;
  if (kind === "error") return "Error";
  if (kind === "app") return "Application";
  return "—";
});

const formatDateTime = (raw?: string | null) => {
  if (!raw) return "—";
  const value = new Date(raw);
  if (Number.isNaN(value.getTime())) return "—";
  return value.toLocaleString();
};

const loadFiles = async () => {
  filesLoading.value = true;
  errorMessage.value = "";
  try {
    const res = await getLogFiles();
    files.value = res.data?.logsFindFiles ?? [];
    if (
      !selectedFile.value ||
      !files.value.some((file) => file.filename === selectedFile.value)
    ) {
      selectedFile.value = files.value[0]?.filename ?? "";
    }
  } catch (error: any) {
    errorMessage.value = String(error?.message || "Failed to load log files.");
  } finally {
    filesLoading.value = false;
  }
};

const loadEntries = async () => {
  const filename = String(selectedFile.value || "").trim();
  if (!filename) {
    entries.value = [];
    total.value = 0;
    return;
  }

  isLoading.value = true;
  errorMessage.value = "";
  try {
    const paginationInput: {
      filename: string;
      page: number;
      limit: number;
      search?: string;
      level?: string;
      descending: boolean;
    } = {
      filename,
      page: page.value,
      limit: limit.value,
      descending: true,
    };
    const trimmedSearch = String(search.value || "").trim();
    if (trimmedSearch) paginationInput.search = trimmedSearch;
    if (selectedLevel.value) paginationInput.level = selectedLevel.value;

    const res = await getLogEntriesPaginated(paginationInput);
    const payload = res.data?.logsFindEntriesPaginated;
    if (!payload) throw new Error("Log entries not found.");
    entries.value = payload.data ?? [];
    total.value = Number(payload.total || 0);
    page.value = Number(payload.page || page.value);
    if (isAllowedPageSize(Number(payload.limit))) {
      limit.value = Number(payload.limit);
    }
  } catch (error: any) {
    entries.value = [];
    total.value = 0;
    errorMessage.value = String(error?.message || "Failed to load log entries.");
  } finally {
    isLoading.value = false;
  }
};

const reload = async () => {
  await loadFiles();
  await loadEntries();
};

const onFileChange = async () => {
  page.value = 1;
  await loadEntries();
};

const onLevelChange = async () => {
  page.value = 1;
  await loadEntries();
};

const onSearchChange = () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    page.value = 1;
    await loadEntries();
  }, 300);
};

const onTableOptionsUpdate = async (options: {
  page: number;
  itemsPerPage: number;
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
  if (shouldReload) await loadEntries();
};

onMounted(async () => {
  const codes = await getCurrentUserPermissionCodes();
  if (!isSuperAdminPermissionSet(codes)) {
    await navigateTo("/dashboards/dashboard", { replace: true });
    return;
  }
  await loadFiles();
  await loadEntries();
});
</script>

<template>
  <v-row>
    <v-col cols="12">
      <v-card elevation="10">
        <div class="pa-6 border-b">
          <h3 class="text-h4 font-weight-bold mb-1">Application logs</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">
            Operational log files from the application.
          </p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">
            {{ errorMessage }}
          </v-alert>

          <div class="d-flex flex-wrap align-center ga-3 mb-4">
            <v-select
              v-model="selectedFile"
              label="File"
              :items="fileOptions"
              :loading="filesLoading"
              hide-details
              density="compact"
              variant="outlined"
              color="primary"
              class="logs-table-filter"
              @update:model-value="onFileChange"
            />
          </div>

          <v-row class="mb-4">
            <v-col cols="12" md="4">
              <v-card variant="outlined">
                <v-card-text class="pa-4">
                  <div class="text-caption text-medium-emphasis mb-1">File</div>
                  <div class="text-body-1 font-weight-bold">{{ selectedFileMeta?.filename || "—" }}</div>
                </v-card-text>
              </v-card>
            </v-col>
            <v-col cols="6" md="2">
              <v-card variant="outlined">
                <v-card-text class="pa-4">
                  <div class="text-caption text-medium-emphasis mb-1">Type</div>
                  <div
                    class="text-body-1 font-weight-bold"
                    :class="{ 'text-error': selectedFileMeta?.kind === 'error' }"
                  >
                    {{ selectedFileKindLabel }}
                  </div>
                </v-card-text>
              </v-card>
            </v-col>
            <v-col cols="6" md="2">
              <v-card variant="outlined">
                <v-card-text class="pa-4">
                  <div class="text-caption text-medium-emphasis mb-1">Size</div>
                  <div class="text-body-1 font-weight-bold">
                    {{ selectedFileMeta ? formatSize(selectedFileMeta.sizeBytes) : "—" }}
                  </div>
                </v-card-text>
              </v-card>
            </v-col>
            <v-col cols="12" md="4">
              <v-card variant="outlined">
                <v-card-text class="pa-4">
                  <div class="text-caption text-medium-emphasis mb-1">Updated</div>
                  <div class="text-body-1 font-weight-bold">
                    {{ formatDateTime(selectedFileMeta?.modifiedAt) }}
                  </div>
                </v-card-text>
              </v-card>
            </v-col>
          </v-row>

          <v-data-table-server
            class="border rounded-md crud-tbl"
            :headers="headers"
            :items="tableRows"
            :items-length="total"
            :loading="isLoading"
            :items-per-page="limit"
            :page="page"
            item-value="id"
            @update:options="onTableOptionsUpdate"
          >
            <template #top>
              <v-toolbar flat elevation="0" class="border-bottom px-2 logs-table-toolbar list-toolbar">
                <v-select
                  v-model="selectedLevel"
                  label="Level"
                  :items="levelOptions"
                  hide-details
                  density="compact"
                  variant="outlined"
                  color="primary"
                  class="logs-table-filter logs-table-filter--level"
                  @update:model-value="onLevelChange"
                />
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
                  @update:model-value="onSearchChange"
                />
                <v-btn
                  color="primary"
                  variant="tonal"
                  class="mobile-icon-btn"
                  prepend-icon="mdi-refresh"
                  :loading="isLoading || filesLoading"
                  density="compact"
                  height="40"
                  aria-label="Refresh"
                  @click="reload"
                >
                  Refresh
                </v-btn>
              </v-toolbar>
            </template>
            <template #item.level="{ item }">
              <span
                class="font-weight-medium"
                :class="{
                  'text-error': item.level === 'ERROR',
                  'text-warning': item.level === 'WARN',
                }"
              >
                {{ item.level }}
              </span>
            </template>
            <template #item.message="{ item }">
              <div class="log-message">
                <div>{{ item.message }}</div>
                <pre v-if="item.stack" class="log-stack">{{ item.stack }}</pre>
              </div>
            </template>
            <template #no-data>
              <div class="text-medium-emphasis py-4">No log entries found.</div>
            </template>
          </v-data-table-server>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>
</template>

<style scoped>
.logs-table-toolbar {
  gap: 0;
}

.logs-table-filter {
  min-width: 220px;
  max-width: 280px;
}

.logs-table-filter--level {
  min-width: 140px;
  max-width: 180px;
}

@media (max-width: 959.98px) {
  .logs-table-filter,
  .logs-table-filter--level {
    min-width: 0;
    max-width: none;
    flex: 1 1 100%;
    width: 100%;
  }
}

.log-message {
  white-space: pre-wrap;
  word-break: break-word;
}

.log-stack {
  margin: 8px 0 0;
  max-height: 180px;
  overflow: auto;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
  white-space: pre-wrap;
}
</style>
