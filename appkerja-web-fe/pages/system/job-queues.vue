<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  clearJobQueueHistory,
  getJobQueueMonitor,
  getJobQueueNames,
  type JobQueueHistoryRow,
  type JobQueueScheduleRow,
} from "@/services/graphql/job-queue.service";
import {
  getCurrentUserPermissionCodes,
  isSuperAdminPermissionSet,
} from "@/services/graphql/user-permissions.service";

definePageMeta({
  middleware: ["auth"],
});

const isLoading = ref(false);
const isClearing = ref(false);
const namesLoading = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
const queueOptions = ref<string[]>([]);
const selectedQueue = ref("");
const queueName = ref("");
const waitingCount = ref(0);
const activeCount = ref(0);
const failedCount = ref(0);
const completedCount = ref(0);
const schedules = ref<JobQueueScheduleRow[]>([]);
const historyRows = ref<JobQueueHistoryRow[]>([]);

const hasHistory = computed(() => historyRows.value.length > 0);
const scheduleHeaders = [
  { title: "Job Name", key: "name", sortable: false },
  { title: "Cron", key: "pattern", sortable: false },
  { title: "Timezone", key: "timezone", sortable: false },
  { title: "Next Run", key: "nextRunAtText", sortable: false },
];
const historyHeaders = [
  { title: "Job ID", key: "id", sortable: false },
  { title: "State", key: "state", sortable: false },
  { title: "Processed At", key: "processedAtText", sortable: false },
  { title: "Finished At", key: "finishedAtText", sortable: false },
  { title: "Error", key: "failedReasonText", sortable: false },
];

const formatDate = (raw?: string | null) => {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
};

const scheduleTableRows = computed(() =>
  schedules.value.map((item) => ({
    ...item,
    nextRunAtText: formatDate(item.nextRunAt),
    pattern: item.pattern || "—",
    timezone: item.timezone || "—",
    name: item.name || "—",
  })),
);

const historyTableRows = computed(() =>
  historyRows.value.map((item) => ({
    ...item,
    processedAtText: formatDate(item.processedAt),
    finishedAtText: formatDate(item.finishedAt),
    failedReasonText: item.failedReason || "—",
  })),
);

const loadQueueNames = async () => {
  namesLoading.value = true;
  errorMessage.value = "";
  try {
    const res = await getJobQueueNames();
    const names = res.data?.jobQueueNames ?? [];
    queueOptions.value = names;
    if (!selectedQueue.value && names.length > 0) {
      selectedQueue.value = names[0] ?? "";
    }
  } catch (error: any) {
    errorMessage.value = String(error?.message || "Failed to load queue list.");
  } finally {
    namesLoading.value = false;
  }
};

const loadMonitor = async () => {
  const q = String(selectedQueue.value || "").trim();
  if (!q) {
    errorMessage.value = "Select a job queue.";
    return;
  }
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const res = await getJobQueueMonitor(q);
    const payload = res.data?.jobQueueMonitor;
    if (!payload) throw new Error("Queue monitor data not found.");

    queueName.value = payload.queueName || "";
    waitingCount.value = Number(payload.waitingCount || 0);
    activeCount.value = Number(payload.activeCount || 0);
    failedCount.value = Number(payload.failedCount || 0);
    completedCount.value = Number(payload.completedCount || 0);
    schedules.value = (payload.schedules ?? []).map(
      (row): JobQueueScheduleRow => ({
        key: String(row?.key ?? ""),
        name: String(row?.name ?? ""),
        pattern: row?.pattern ?? null,
        timezone: row?.timezone ?? null,
        nextRunAt: row?.nextRunAt ?? null,
      }),
    ).filter((row) => row.key.length > 0);
    historyRows.value = (payload.history ?? []).map(
      (row): JobQueueHistoryRow => ({
        id: String(row?.id ?? ""),
        name: String(row?.name ?? ""),
        state: String(row?.state ?? ""),
        processedAt: row?.processedAt ?? null,
        finishedAt: row?.finishedAt ?? null,
        failedReason: row?.failedReason ?? null,
      }),
    ).filter((row) => row.id.length > 0);
  } catch (error: any) {
    errorMessage.value = String(error?.message || "Failed to load queue monitor.");
  } finally {
    isLoading.value = false;
  }
};

const handleClearHistory = async () => {
  const q = String(selectedQueue.value || "").trim();
  if (!q) return;
  isClearing.value = true;
  errorMessage.value = "";
  successMessage.value = "";
  try {
    const res = await clearJobQueueHistory(q);
    const deleted = Number(res.data?.jobQueueClearHistory || 0);
    successMessage.value = `Queue history cleared. Removed ${deleted} record(s).`;
    await loadMonitor();
  } catch (error: any) {
    errorMessage.value = String(error?.message || "Failed to clear history.");
  } finally {
    isClearing.value = false;
  }
};

onMounted(async () => {
  const codes = await getCurrentUserPermissionCodes();
  if (!isSuperAdminPermissionSet(codes)) {
    await navigateTo("/dashboards/dashboard", { replace: true });
    return;
  }
  await loadQueueNames();
  await loadMonitor();
});
</script>

<template>
  <v-row>
    <v-col cols="12">
      <v-card elevation="10">
        <div class="pa-6 border-b">
          <h3 class="text-h4 font-weight-bold mb-1">Job queue monitor</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">
            Job queue schedules and execution history (whitelist).
          </p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">
            {{ errorMessage }}
          </v-alert>
          <v-alert v-if="successMessage" type="success" variant="tonal" class="mb-4">
            {{ successMessage }}
          </v-alert>

          <div class="d-flex flex-wrap align-center ga-3 mb-4">
            <v-select
              v-model="selectedQueue"
              label="Queue"
              :items="queueOptions"
              :loading="namesLoading"
              hide-details
              density="compact"
              variant="outlined"
              color="primary"
              class="queue-table-filter"
              @update:model-value="loadMonitor"
            />
          </div>

          <v-row class="mb-4">
            <v-col cols="12" md="3">
              <v-card variant="outlined">
                <v-card-text class="pa-4">
                  <div class="text-caption text-medium-emphasis mb-1">Queue</div>
                  <div class="text-body-1 font-weight-bold">{{ queueName || "—" }}</div>
                </v-card-text>
              </v-card>
            </v-col>
            <v-col cols="6" md="2">
              <v-card variant="outlined">
                <v-card-text class="pa-4">
                  <div class="text-caption text-medium-emphasis mb-1">Waiting</div>
                  <div class="text-h6 font-weight-bold">{{ waitingCount }}</div>
                </v-card-text>
              </v-card>
            </v-col>
            <v-col cols="6" md="2">
              <v-card variant="outlined">
                <v-card-text class="pa-4">
                  <div class="text-caption text-medium-emphasis mb-1">Active</div>
                  <div class="text-h6 font-weight-bold">{{ activeCount }}</div>
                </v-card-text>
              </v-card>
            </v-col>
            <v-col cols="6" md="2">
              <v-card variant="outlined">
                <v-card-text class="pa-4">
                  <div class="text-caption text-medium-emphasis mb-1">Completed</div>
                  <div class="text-h6 font-weight-bold text-success">{{ completedCount }}</div>
                </v-card-text>
              </v-card>
            </v-col>
            <v-col cols="6" md="3">
              <v-card variant="outlined">
                <v-card-text class="pa-4">
                  <div class="text-caption text-medium-emphasis mb-1">Failed</div>
                  <div class="text-h6 font-weight-bold text-error">{{ failedCount }}</div>
                </v-card-text>
              </v-card>
            </v-col>
          </v-row>

          <v-data-table
            class="border rounded-md crud-tbl mb-4"
            :headers="scheduleHeaders"
            :items="scheduleTableRows"
            item-value="key"
            :loading="isLoading"
            hide-default-footer
            disable-sort
          >
            <template #top>
              <v-toolbar flat elevation="0" class="border-bottom px-2 list-toolbar">
                <v-toolbar-title class="text-subtitle-1 font-weight-bold">
                  Schedule
                </v-toolbar-title>
                <v-spacer />
                <v-btn
                  color="primary"
                  variant="tonal"
                  class="mobile-icon-btn"
                  prepend-icon="mdi-refresh"
                  :loading="isLoading"
                  density="compact"
                  height="40"
                  aria-label="Refresh"
                  @click="loadMonitor"
                >
                  Refresh
                </v-btn>
                <v-btn
                  color="error"
                  variant="tonal"
                  class="mobile-icon-btn"
                  prepend-icon="mdi-delete-sweep"
                  :disabled="!hasHistory || !selectedQueue"
                  :loading="isClearing"
                  density="compact"
                  height="40"
                  aria-label="Clear history"
                  @click="handleClearHistory"
                >
                  Clear history
                </v-btn>
              </v-toolbar>
            </template>
            <template #no-data>
              <div class="text-medium-emphasis py-4">No schedule rows found.</div>
            </template>
          </v-data-table>

          <v-data-table
            class="border rounded-md crud-tbl"
            :headers="historyHeaders"
            :items="historyTableRows"
            item-value="id"
            :loading="isLoading"
            hide-default-footer
            disable-sort
          >
            <template #top>
              <v-toolbar flat elevation="0" class="border-bottom px-2">
                <v-toolbar-title class="text-subtitle-1 font-weight-bold">
                  History
                </v-toolbar-title>
              </v-toolbar>
            </template>
            <template #item.state="{ item }">
              <span
                class="font-weight-medium"
                :class="{
                  'text-success': item.state === 'completed',
                  'text-error': item.state === 'failed',
                }"
              >
                {{ item.state }}
              </span>
            </template>
            <template #no-data>
              <div class="text-medium-emphasis py-4">No history yet.</div>
            </template>
          </v-data-table>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>
</template>

<style scoped>
.queue-table-filter {
  min-width: 220px;
  max-width: 320px;
}

@media (max-width: 959.98px) {
  .queue-table-filter {
    min-width: 0;
    max-width: none;
    width: 100%;
    flex: 1 1 100%;
  }
}
</style>
