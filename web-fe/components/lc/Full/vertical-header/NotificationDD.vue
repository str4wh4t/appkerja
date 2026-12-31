<script lang="ts">
const notificationPollListeners = new Set<() => void | Promise<void>>();
let stopNotificationPoll: (() => void) | null = null;

const pollNotificationListeners = async () => {
  await Promise.all(
    [...notificationPollListeners].map((listener) => listener()),
  );
};

export const refreshNotificationBell = () => pollNotificationListeners();
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import {
  getUnreadNotificationCount,
  getUnreadNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type NotificationRow,
} from "@/services/graphql/notifications.service";
import { registerAppPoll } from "@/composables/useAppPolling";

const router = useRouter();
const menuOpen = ref(false);
const actionLoading = ref(false);
const readLoadingId = ref<string | null>(null);
const loading = ref(false);
const error = ref("");
const items = ref<NotificationRow[]>([]);
const unreadCount = ref(0);

const badgeLabel = computed(() => {
  const count = unreadCount.value;
  if (count <= 0) return "";
  return count > 99 ? "99+" : String(count);
});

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

const pollNotifications = async () => {
  await refreshCount();
  if (menuOpen.value) await loadItems();
};

const refreshCount = async () => {
  try {
    const result = await getUnreadNotificationCount({ silent: true });
    unreadCount.value = result.data?.notificationsCountUnread ?? 0;
  } catch {
    // Keep the last known count when a poll fails.
  }
};

const loadItems = async () => {
  loading.value = true;
  error.value = "";
  try {
    const result = await getUnreadNotifications();
    items.value = result.data?.notificationsFindAllPaginated.data ?? [];
    unreadCount.value =
      result.data?.notificationsFindAllPaginated.total ?? items.value.length;
  } catch (err: any) {
    error.value = err?.message || "Failed to load notifications.";
  } finally {
    loading.value = false;
  }
};

const onMarkAllRead = async () => {
  actionLoading.value = true;
  try {
    await markAllNotificationsAsRead();
    items.value = [];
    unreadCount.value = 0;
  } catch (err: any) {
    error.value = err?.message || "Failed to mark notifications as read.";
  } finally {
    actionLoading.value = false;
  }
};

const openHistory = async () => {
  menuOpen.value = false;
  await router.push("/notifications");
};

const openNotification = async (item: NotificationRow) => {
  readLoadingId.value = item.id;
  try {
    menuOpen.value = false;
    if (item.actionPath) {
      await router.push(item.actionPath);
    } else {
      await markNotificationAsRead(item.id);
      items.value = items.value.filter((row) => row.id !== item.id);
      unreadCount.value = Math.max(unreadCount.value - 1, 0);
    }
  } catch (err: any) {
    error.value = err?.message || "Failed to open the notification.";
  } finally {
    readLoadingId.value = null;
  }
};

watch(menuOpen, (open) => {
  if (open) loadItems();
});

onMounted(() => {
  refreshCount();
  notificationPollListeners.add(pollNotifications);
  if (notificationPollListeners.size === 1) {
    stopNotificationPoll = registerAppPoll(
      "notifications",
      30000,
      pollNotificationListeners,
    );
  }
});

onBeforeUnmount(() => {
  notificationPollListeners.delete(pollNotifications);
  if (notificationPollListeners.size === 0) {
    stopNotificationPoll?.();
    stopNotificationPoll = null;
  }
});
</script>

<template>
  <v-menu
    v-model="menuOpen"
    :close-on-content-click="false"
    class="notification_popup"
  >
    <template #activator="{ props }">
      <v-btn icon variant="text" v-bind="props" size="small" class="custom-hover-primary notification-bell" :class="{ 'notification-bell--active': menuOpen }" aria-label="Notifications">
        <div class="position-relative">
          <Icon icon="solar:bell-bing-line-duotone" class="notification-bell-outline" width="24" height="24" />
          <span v-if="badgeLabel" class="notif-badge">{{ badgeLabel }}</span>
        </div>
      </v-btn>
    </template>

    <v-sheet rounded="lg" max-width="380" width="100%" elevation="10" class="mt-5 dropdown-box notif-dropdown">
      <div class="px-5 pb-3 pt-5">
        <div class="d-flex align-center justify-space-between ga-2 flex-wrap">
          <div class="d-flex align-center ga-2 min-w-0">
            <h6 class="text-h5 font-weight-semibold mb-0 text-truncate">Notifications</h6>
            <v-chip
              v-if="unreadCount > 0"
              color="primary"
              variant="flat"
              size="x-small"
              class="text-white flex-shrink-0"
              rounded="xl"
            >
              {{ badgeLabel }}
            </v-chip>
          </div>
          <v-btn
            v-if="unreadCount > 0"
            size="small"
            variant="text"
            color="primary"
            class="text-none flex-shrink-0"
            :loading="actionLoading"
            @click="onMarkAllRead"
          >
            Mark all as read
          </v-btn>
        </div>
      </div>

      <v-progress-linear v-if="loading" indeterminate color="primary" height="2" />

      <v-alert
        v-if="error && !loading"
        type="error"
        variant="tonal"
        density="compact"
        class="ma-4"
      >
        {{ error }}
      </v-alert>

      <div class="notif-scroll">
        <v-list v-if="items.length" class="py-0 theme-list notif-list">
          <v-list-item
            v-for="item in items"
            :key="item.id"
            class="notif-item notif-unread"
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
                <div class="font-weight-bold notif-title">
                  {{ item.title }}
                </div>
                <div
                  v-if="item.body"
                  class="text-medium-emphasis notif-body"
                >
                  {{ item.body }}
                </div>
                <div
                  v-if="item.createdAt"
                  class="text-medium-emphasis notif-time"
                >
                  {{ formatNotificationTime(item.createdAt) }}
                </div>
              </div>
              <span class="notif-dot mt-1" />
            </div>
          </v-list-item>
        </v-list>

        <div
          v-else-if="!loading"
          class="d-flex flex-column align-center justify-center text-center px-6 py-10"
        >
          <v-icon size="40" color="medium-emphasis" class="mb-3">mdi-bell-check-outline</v-icon>
          <div class="text-body-2 text-medium-emphasis">No new notifications.</div>
        </div>
      </div>

      <div class="px-5 py-3 border-t text-center">
        <v-btn
          variant="text"
          color="primary"
          class="text-none"
          @click="openHistory"
        >
          See all notifications
        </v-btn>
      </div>
    </v-sheet>
  </v-menu>
</template>

<style scoped>
.notification-bell:hover,
.notification-bell--active {
  background-color: rgb(var(--v-theme-lightprimary));
}

.notification-bell:hover :deep(.iconify),
.notification-bell--active :deep(.iconify) {
  color: rgb(var(--v-theme-primary)) !important;
}

.notification-bell-outline {
  display: block;
}

.position-relative {
  position: relative;
  width: 24px;
  height: 24px;
}

.notif-dropdown {
  overflow: hidden;
  max-width: min(380px, calc(100vw - 24px));
}

.notif-scroll {
  max-height: 320px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.notif-scroll::-webkit-scrollbar {
  width: 6px;
}

.notif-scroll::-webkit-scrollbar-thumb {
  background: rgba(var(--v-theme-on-surface), 0.2);
  border-radius: 999px;
}

.notif-list :deep(.v-list-item) {
  overflow: hidden;
}

.notif-item {
  position: relative;
  overflow: hidden;
  border-radius: 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: inherit;
  padding-top: 8px;
  padding-bottom: 8px;
}

.notif-item :deep(.v-list-item__content) {
  overflow: hidden;
  min-width: 0;
}

.notif-title,
.notif-body {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.25;
}

.notif-title {
  font-size: 0.875rem;
}

.notif-body {
  margin-top: 2px;
  font-size: 0.75rem;
}

.notif-badge {
  position: absolute;
  top: -4px;
  right: -6px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: rgb(var(--v-theme-error));
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
}

.notif-unread {
  background: rgba(var(--v-theme-primary), 0.04);
}

.notif-time {
  display: block;
  margin-top: 2px;
  text-align: left;
  white-space: nowrap;
  font-size: 0.6875rem;
  line-height: 1.2;
  letter-spacing: 0.02em;
}

.notif-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: rgb(var(--v-theme-primary));
  flex-shrink: 0;
}
</style>
