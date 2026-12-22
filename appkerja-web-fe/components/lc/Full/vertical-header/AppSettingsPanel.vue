<script setup lang="ts">
import { computed } from "vue";
import { useCustomizerStore, type ThemeMode } from "@/stores/customizer";

const customizer = useCustomizerStore();
const runtimeConfig = useRuntimeConfig();

const themeModeModel = computed({
  get: () => customizer.themeMode,
  set: (v: ThemeMode) => customizer.SET_THEME_MODE(v),
});

const appVersion = computed(() => String(runtimeConfig.public.appVersion ?? "-"));
const buildCommit = computed(() => String(runtimeConfig.public.buildCommit ?? "-"));

const closeDrawer = () => {
  customizer.SET_APP_SETTINGS_DRAWER(false);
};
</script>

<template>
  <div class="app-settings-panel d-flex flex-column h-100">
    <div class="drawer-header drawer-header-primary d-flex align-center justify-space-between pa-4 border-b">
      <span class="text-h6 font-weight-semibold text-white">Settings</span>
      <v-btn icon variant="text" density="comfortable" @click="closeDrawer">
        <v-icon size="22" icon="mdi-close" />
      </v-btn>
    </div>

    <div class="drawer-body pa-4 flex-grow-1 overflow-y-auto">
      <div class="text-subtitle-2 text-medium-emphasis mb-1">Theme</div>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Light, dark, or follow the system setting.
      </p>
      <v-radio-group v-model="themeModeModel" hide-details density="compact" color="primary">
        <v-radio value="light" class="settings-radio">
          <template #label>
            <span class="d-inline-flex align-center ga-2">
              <v-icon size="20" icon="mdi-white-balance-sunny" />
              Light
            </span>
          </template>
        </v-radio>
        <v-radio value="dark" class="settings-radio">
          <template #label>
            <span class="d-inline-flex align-center ga-2">
              <v-icon size="20" icon="mdi-weather-night" />
              Dark
            </span>
          </template>
        </v-radio>
        <v-radio value="system" class="settings-radio">
          <template #label>
            <span class="d-inline-flex align-center ga-2">
              <v-icon size="20" icon="mdi-monitor" />
              System
            </span>
          </template>
        </v-radio>
      </v-radio-group>
    </div>

    <div class="drawer-footer pa-4">
      <div class="text-subtitle-2 text-medium-emphasis mb-2">Software information</div>
      <v-sheet class="software-info-panel pa-3 rounded-lg" rounded="lg">
        <div class="info-row">
          <v-icon icon="mdi-tag-outline" class="info-icon" size="18" />
          <div>
            <div class="text-caption text-medium-emphasis">Version</div>
            <div class="text-body-2 font-weight-medium">{{ appVersion }}</div>
          </div>
        </div>
        <div class="info-row mt-3">
          <v-icon icon="mdi-source-commit" class="info-icon" size="18" />
          <div>
            <div class="text-caption text-medium-emphasis">Build</div>
            <div class="text-body-2 font-mono text-truncate">{{ buildCommit }}</div>
          </div>
        </div>
      </v-sheet>
    </div>
  </div>
</template>

<style scoped>
.drawer-header {
  flex: 0 0 auto;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.drawer-header-primary {
  background-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}

.drawer-header-primary :deep(.v-btn) {
  color: rgb(var(--v-theme-on-primary));
}

.drawer-footer {
  flex: 0 0 auto;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.settings-radio :deep(.v-selection-control) {
  min-height: 40px;
}

.software-info-panel {
  background-color: rgba(var(--v-theme-on-surface), 0.04);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}

.info-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.info-icon {
  flex-shrink: 0;
  margin-top: 2px;
  opacity: 0.75;
}
</style>
