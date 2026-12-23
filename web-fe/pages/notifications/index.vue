<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import {
  getNotificationsPaginated,
  getUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type NotificationRow,
} from "@/services/graphql/notifications.service";

definePageMeta({
  middleware: ["auth"],
});

const PAGE_SIZE = 10;

const router = useRouter();
const filter = ref<"all" | "unread">("all");
const items = ref<NotificationRow[]>([]);
const page = ref(1);
const hasNextPage = ref(false);
const unreadCount = ref(0);
const loading = ref(false);
const filterLoading = ref(false);
const loadingMore = ref(false);
const actionLoading = ref(false);
const readLoadingId = ref<string | null>(null);
const error = ref("");
let loadRequest = 0;

const formatNotificationTime = (iso?: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const refreshUnreadCount = async () => {
  try {
    const result = await getUnreadNotificationCount();
    unreadCount.value = result.data?.notificationsCountUnread ?? 0;
  } catch {
    // Keep the last known count when the count request fails.
  }
};

const loadPage = async (append = false) => {
  const requestId = ++loadRequest;
  const nextPage = append ? page.value + 1 : 1;
  if (append) loadingMore.value = true;
  else {
    loading.value = true;
    items.value = [];
    hasNextPage.value = false;
  }
  error.value = "";
  try {
    const result = await getNotificationsPaginated({
      page: nextPage,
      limit: PAGE_SIZE,
      unreadOnly: filter.value === "unread",
    });
    if (requestId !== loadRequest) return;
    const payload = result.data?.notificationsFindAllPaginated;
    const rows = payload?.data ?? [];
    items.value = append ? [...items.value, ...rows] : rows;
    page.value = payload?.page ?? nextPage;
    hasNextPage.value = Boolean(payload?.hasNextPage);
    await refreshUnreadCount();
  } catch (err: any) {
    if (requestId !== loadRequest) return;
    error.value = err?.message || "Failed to load notifications.";
  } finally {
    if (requestId === loadRequest) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
};

const onMarkAllRead = async () => {
  actionLoading.value = true;
  try {
    await markAllNotificationsAsRead();
    await loadPage(false);
  } catch (err: any) {
    error.value = err?.message || "Failed to mark notifications as read.";
  } finally {
    actionLoading.value = false;
  }
};

const openNotification = async (item: NotificationRow) => {
  readLoadingId.value = item.id;
  try {
    if (item.actionPath) {
      await router.push(item.actionPath);
      return;
    }
    const result = await markNotificationAsRead(item.id);
    const readAt = result.data?.notificationsMarkAsRead?.readAt ?? new Date().toISOString();
    if (filter.value === "unread") {
      items.value = items.value.filter((row) => row.id !== item.id);
    } else {
      items.value = items.value.map((row) =>
        row.id === item.id ? { ...row, readAt } : row,
      );
    }
    unreadCount.value = Math.max(unreadCount.value - 1, 0);
  } catch (err: any) {
    error.value = err?.message || "Failed to open the notification.";
  } finally {
    readLoadingId.value = null;
  }
};

watch(filter, async () => {
  filterLoading.value = true;
  try {
    await loadPage(false);
  } finally {
    filterLoading.value = false;
  }
});

onMounted(() => {
  void loadPage(false);
});
</script>

<template>
  <v-card elevation="10">
    <div class="pa-6 border-b">
      <h1 class="text-h4 font-weight-bold mb-1">Notifications</h1>
      <p class="text-subtitle-1 text-medium-emphasis mb-0">
        History of notifications you have received.
      </p>
    </div>

    <v-card-text>
      <div class="d-flex flex-wrap align-center ga-2 mb-4">
        <v-btn
          :variant="filter === 'all' ? 'tonal' : 'text'"
          color="primary"
          :loading="filterLoading && filter === 'all'"
          @click="filter = 'all'"
        >
          All
        </v-btn>
        <v-btn
          :variant="filter === 'unread' ? 'tonal' : 'text'"
          color="primary"
          :loading="filterLoading && filter === 'unread'"
          @click="filter = 'unread'"
        >
          Unread
        </v-btn>
        <v-spacer />
        <v-btn
          v-if="unreadCount > 0"
          size="small"
          variant="text"
          color="primary"
          class="text-none"
          :loading="actionLoading"
          @click="onMarkAllRead"
        >
          Mark all as read
        </v-btn>
      </div>

      <v-progress-linear v-if="loading" indeterminate color="primary" height="2" class="mb-4" />

      <v-alert
        v-if="error && !loading"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-4"
      >
        {{ error }}
      </v-alert>

      <v-list v-if="items.length" class="py-0 notification-history-list">
        <v-list-item
          v-for="item in items"
          :key="item.id"
          class="notification-history-item"
          :ripple="false"
          :disabled="readLoadingId === item.id"
          @click="openNotification(item)"
        >
          <template #prepend>
            <v-avatar size="40" color="primary" variant="tonal">
              <v-icon size="22">mdi-email-outline</v-icon>
            </v-avatar>
          </template>

          <div class="d-flex align-start justify-space-between ga-2 w-100">
            <div class="min-w-0 flex-grow-1 overflow-hidden">
              <v-list-item-title :class="{ 'font-weight-bold': !item.readAt }">
                {{ item.title }}
              </v-list-item-title>
              <v-list-item-subtitle v-if="item.body">
                {{ item.body }}
              </v-list-item-subtitle>
            </div>
            <div class="notification-history-meta">
              <span v-if="item.createdAt" class="notification-history-time text-medium-emphasis">
                {{ formatNotificationTime(item.createdAt) }}
              </span>
              <span v-if="!item.readAt" class="notification-history-dot" />
            </div>
          </div>
        </v-list-item>
      </v-list>

      <div
        v-else-if="!loading"
        class="d-flex flex-column align-center justify-center text-center px-6 py-10"
      >
        <v-icon size="40" color="medium-emphasis" class="mb-3">mdi-bell-check-outline</v-icon>
        <div class="text-body-2 text-medium-emphasis">
          {{ filter === "unread" ? "No new notifications." : "No notifications yet." }}
        </div>
      </div>

      <div v-if="hasNextPage" class="d-flex justify-center mt-4">
        <v-btn
          color="primary"
          variant="tonal"
          class="rounded-pill px-4"
          :loading="loadingMore"
          @click="loadPage(true)"
        >
          Load more
        </v-btn>
      </div>
    </v-card-text>
  </v-card>
</template>

<style scoped>
.notification-history-list {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  overflow: hidden;
}

.notification-history-list :deep(.v-list) {
  border-radius: 0;
}

.notification-history-item {
  position: relative;
  overflow: hidden;
  border-radius: 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: inherit;
  padding-top: 10px;
  padding-bottom: 10px;
}

.notification-history-item::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 0;
  background-color: rgba(var(--v-theme-info), 0.12);
  transition: width 0.4s ease-in-out;
  z-index: 0;
  pointer-events: none;
}

.notification-history-item:hover::before,
.notification-history-item.v-list-item--active::before,
.notification-history-item.v-list-item--active:hover::before {
  width: 100%;
}

.notification-history-item::after {
  display: none;
}

.notification-history-item :deep(.v-list-item__overlay),
.notification-history-item:hover :deep(.v-list-item__overlay),
.notification-history-item:focus :deep(.v-list-item__overlay),
.notification-history-item:focus-visible :deep(.v-list-item__overlay),
.notification-history-item.v-list-item--active :deep(.v-list-item__overlay),
.notification-history-item.v-list-item--active:hover :deep(.v-list-item__overlay),
.notification-history-item.v-list-item--active:focus :deep(.v-list-item__overlay),
.notification-history-item.v-list-item--active:focus-visible :deep(.v-list-item__overlay) {
  opacity: 0 !important;
}

.notification-history-item :deep(.v-ripple__container) {
  display: none;
}

.notification-history-item :deep(.v-list-item__prepend),
.notification-history-item :deep(.v-list-item__content) {
  position: relative;
  z-index: 1;
}

.notification-history-item :deep(.v-list-item__content) {
  min-width: 0;
}

.notification-history-item :deep(.v-list-item-title) {
  font-size: 0.875rem;
  line-height: 1.25;
}

.notification-history-item :deep(.v-list-item-subtitle) {
  display: block;
  -webkit-line-clamp: unset;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 2px;
  font-size: 0.75rem;
  line-height: 1.25;
}

.notification-history-meta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-shrink: 0;
  padding-top: 4px;
}

.notification-history-time {
  text-align: right;
  white-space: nowrap;
  font-size: 0.6875rem;
  line-height: 1.2;
  letter-spacing: 0.02em;
}

.notification-history-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: rgb(var(--v-theme-primary));
  flex-shrink: 0;
}
</style>
