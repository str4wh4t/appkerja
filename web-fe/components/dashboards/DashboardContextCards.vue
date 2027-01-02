<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useClientAuthLogout } from "@/composables/useClientAuthLogout";

const JAKARTA = "Asia/Jakarta";

const runtimeConfig = useRuntimeConfig();
const { logoutClient } = useClientAuthLogout();
const { userName, userEmail, activeRoleLabel, refresh } = useSessionProfile();

const now = ref(new Date());
const logoutLoading = ref(false);
let clockTimer: ReturnType<typeof setInterval> | null = null;

const appName = computed(() => String(runtimeConfig.public.appName || "BlackPearl"));
const appVersion = computed(() => {
  const version = String(runtimeConfig.public.appVersion || "").trim();
  if (!version) return "";
  return version.startsWith("v") ? version : `v${version}`;
});
const roleLabel = computed(() => activeRoleLabel.value.trim() || "Authenticated User");

const userInitials = computed(() => {
  const source = (userName.value || "User").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
});

const dateLabel = computed(() =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now.value),
);

const dayLabel = computed(() =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA,
    weekday: "long",
  }).format(now.value),
);

const timeLabel = computed(() =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now.value),
);

const handleSignOut = async () => {
  logoutLoading.value = true;
  await logoutClient();
};

onMounted(() => {
  void refresh();
  clockTimer = setInterval(() => {
    now.value = new Date();
  }, 1000);
});

onUnmounted(() => {
  if (clockTimer) clearInterval(clockTimer);
});
</script>

<template>
  <div class="dash-widget-grid">
    <div class="dash-widget-grid__app">
      <v-card class="dash-card h-100" elevation="0">
        <v-card-text class="pa-5">
          <div class="text-uppercase text-h5 font-weight-bold">{{ appName }}</div>
          <div v-if="appVersion" class="text-body-2 text-medium-emphasis mt-1">
            {{ appVersion }}
          </div>
        </v-card-text>
      </v-card>
    </div>

    <div class="dash-widget-grid__user">
      <v-card class="dash-card h-100" elevation="0">
        <v-card-text class="pa-5 dash-user-card">
          <div class="d-flex align-center ga-4 min-w-0">
            <v-avatar size="48" color="primary" variant="tonal" class="font-weight-bold">
              {{ userInitials }}
            </v-avatar>
            <div class="min-w-0">
              <div class="text-subtitle-1 font-weight-bold text-truncate">{{ userName }}</div>
              <div class="text-body-2 text-medium-emphasis text-truncate">{{ roleLabel }}</div>
              <div class="text-caption text-medium-emphasis text-truncate">{{ userEmail }}</div>
            </div>
          </div>
          <v-btn
            color="error"
            variant="tonal"
            class="mobile-icon-btn"
            prepend-icon="mdi-logout"
            aria-label="Sign out"
            :loading="logoutLoading"
            @click="handleSignOut"
          >
            Sign out
          </v-btn>
        </v-card-text>
      </v-card>
    </div>

    <div class="dash-widget-grid__metric">
      <v-card class="dash-card h-100" elevation="0">
        <v-card-text class="pa-5">
          <div class="d-flex align-center ga-2 text-medium-emphasis mb-2">
            <v-icon icon="mdi-calendar-blank-outline" size="20" />
            <span class="text-body-2">Date</span>
          </div>
          <div class="text-h5 font-weight-bold">{{ dateLabel }}</div>
        </v-card-text>
      </v-card>
    </div>

    <div class="dash-widget-grid__metric">
      <v-card class="dash-card h-100" elevation="0">
        <v-card-text class="pa-5">
          <div class="d-flex align-center ga-2 text-medium-emphasis mb-2">
            <v-icon icon="mdi-star-four-points-outline" size="20" />
            <span class="text-body-2">Day</span>
          </div>
          <div class="text-h5 font-weight-bold">{{ dayLabel }}</div>
        </v-card-text>
      </v-card>
    </div>

    <div class="dash-widget-grid__metric">
      <v-card class="dash-card h-100" elevation="0">
        <v-card-text class="pa-5">
          <div class="d-flex align-center ga-2 text-medium-emphasis mb-2">
            <v-icon icon="mdi-clock-outline" size="20" />
            <span class="text-body-2">Time (WIB)</span>
          </div>
          <div class="text-h5 font-weight-bold font-tabular">{{ timeLabel }}</div>
        </v-card-text>
      </v-card>
    </div>
  </div>
</template>

<style scoped>
.dash-widget-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: minmax(0, 1fr);
}

.dash-widget-grid > * {
  min-width: 0;
}

.dash-user-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-width: 0;
}

@media (max-width: 599.98px) {
  .dash-user-card {
    flex-direction: column;
    align-items: stretch;
  }

  .dash-user-card .v-btn {
    align-self: flex-end;
    width: auto;
  }
}

@media (min-width: 600px) {
  .dash-widget-grid {
    grid-template-columns: repeat(12, minmax(0, 1fr));
  }

  .dash-widget-grid__app,
  .dash-widget-grid__user {
    grid-column: span 12;
  }

  .dash-widget-grid__metric {
    grid-column: span 4;
  }
}

@media (min-width: 960px) {
  .dash-widget-grid__app {
    grid-column: span 5;
  }

  .dash-widget-grid__user {
    grid-column: span 7;
  }
}

.dash-card {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.1);
  border-radius: 16px !important;
  background: rgb(var(--v-theme-surface));
}

.min-w-0 {
  min-width: 0;
}

.font-tabular {
  font-variant-numeric: tabular-nums;
}
</style>
