<script setup lang="ts">
import { computed, ref, onBeforeMount, onMounted } from "vue";
import { useCustomizerStore } from "@/stores/customizer";
import { Icon } from "@iconify/vue";
import { DotsIcon } from "vue-tabler-icons";

const customizer = useCustomizerStore();
const isDev = import.meta.dev;
const { isImpersonating, activeRoleLabel, tenantName, refresh } = useSessionProfile();
const priority = ref(customizer.setHorizontalLayout ? 0 : 0);
const switchTenantOpen = ref(false);
const showActiveRoleChip = computed(() => Boolean(activeRoleLabel.value.trim()));
const showActiveTenantChip = computed(() => {
  const name = tenantName.value.trim();
  return Boolean(name) && name !== "-";
});
const openSwitchTenant = () => {
  switchTenantOpen.value = true;
};

onBeforeMount(() => {
  window.addEventListener("scroll", handleScroll);
});
onMounted(() => {
  refresh();
});
const stickyHeader = ref(false);
function handleScroll() {
  if (window.pageYOffset) {
    stickyHeader.value = true;
  } else {
    stickyHeader.value = false;
  }
}
</script>

<template>
  <v-app-bar
    elevation="0"
    :priority="priority"
    height="75"
    color="containerBg"
    id="top"
    :class="stickyHeader ? 'sticky' : ''"
  >
    <v-btn
      class="hidden-md-and-down custom-hover-primary"
      icon
      variant="text"
      size="small"
      @click.stop="customizer.SET_MINI_SIDEBAR(!customizer.mini_sidebar)"
    >
      <Icon icon="solar:list-bold-duotone" height="24" width="24" />
    </v-btn>
    <v-btn
      class="hidden-lg-and-up custom-hover-primary"
      icon
      variant="text"
      @click.stop="customizer.SET_SIDEBAR_DRAWER"
      size="small"
    >
      <Icon icon="solar:list-bold-duotone" height="24" width="24" />
    </v-btn>

    <v-spacer class="hidden-sm-and-down" />

    <div class="hidden-md-and-up">
      <LcFullLogo />
    </div>

    <!-- Keep hide and flex on separate nodes. Vuetify d-flex sets display:flex !important and overrides hidden-sm-and-down. -->
    <div class="hidden-sm-and-down">
      <div class="me-sm-4 me-4 d-flex align-center ga-2">
        <v-chip
          v-if="isDev"
          size="small"
          color="error"
          variant="tonal"
          class="font-weight-bold"
        >
          Development
        </v-chip>
        <v-chip
          v-if="showActiveRoleChip"
          size="small"
          color="error"
          variant="outlined"
          class="font-weight-bold text-uppercase navbar-context-chip"
          prepend-icon="mdi-shield-account-outline"
        >
          {{ activeRoleLabel }}
        </v-chip>
        <v-chip
          v-if="showActiveTenantChip"
          size="small"
          color="info"
          variant="outlined"
          class="font-weight-bold navbar-context-chip navbar-tenant-chip"
          role="button"
          tabindex="0"
          @click="openSwitchTenant"
          @keydown.enter.prevent="openSwitchTenant"
          @keydown.space.prevent="openSwitchTenant"
        >
          {{ tenantName }}
          <template #append>
            <span class="navbar-tenant-chip__mark">
              <v-icon icon="mdi-open-in-new" size="11" />
            </span>
          </template>
        </v-chip>
        <v-chip
          v-if="isImpersonating"
          size="small"
          color="warning"
          variant="tonal"
          prepend-icon="mdi-incognito"
          class="font-weight-bold"
        >
          Impersonating
        </v-chip>
      </div>
    </div>

    <div class="me-sm-4 me-0 d-inline-flex align-center">
      <LcFullVerticalHeaderAppSettingsToolbarButton />
    </div>

    <div class="hidden-sm-and-down me-sm-4 me-4">
      <LcFullVerticalHeaderNotificationDD />
    </div>
    <div class="hidden-sm-and-down">
      <LcFullVerticalHeaderProfileDD />
    </div>

    <v-menu :close-on-content-click="false" class="mobile_popup">
      <template v-slot:activator="{ props }">
        <v-btn
          icon
          class="bg-lightprimary hidden-md-and-up custom-hover-primary"
          flat
          v-bind="props"
          size="small"
        >
          <DotsIcon stroke-width="2" size="24" class="text-primary" />
        </v-btn>
      </template>
      <v-sheet
        rounded="lg"
        elevation="10"
        class="mt-2 dropdown-box mobile-overflow-sheet px-4 py-3"
      >
        <div
          v-if="showActiveRoleChip || showActiveTenantChip || isImpersonating"
          class="mobile-overflow-badges"
        >
          <v-chip
            v-if="showActiveRoleChip"
            size="small"
            color="error"
            variant="outlined"
            class="font-weight-bold text-uppercase navbar-context-chip"
            prepend-icon="mdi-shield-account-outline"
          >
            {{ activeRoleLabel }}
          </v-chip>
          <v-chip
            v-if="showActiveTenantChip"
            size="small"
            color="info"
            variant="outlined"
            class="font-weight-bold navbar-context-chip navbar-tenant-chip"
            role="button"
            tabindex="0"
            @click="openSwitchTenant"
            @keydown.enter.prevent="openSwitchTenant"
            @keydown.space.prevent="openSwitchTenant"
          >
            {{ tenantName }}
            <template #append>
              <span class="navbar-tenant-chip__mark">
                <v-icon icon="mdi-open-in-new" size="11" />
              </span>
            </template>
          </v-chip>
          <v-chip
            v-if="isImpersonating"
            size="small"
            color="warning"
            variant="tonal"
            prepend-icon="mdi-incognito"
            class="font-weight-bold"
          >
            Impersonating
          </v-chip>
        </div>
        <div class="mobile-overflow-actions">
          <LcFullVerticalHeaderNotificationDD />
          <LcFullVerticalHeaderProfileDD />
        </div>
      </v-sheet>
    </v-menu>
    <LcFullVerticalHeaderSwitchTenantDialog v-model="switchTenantOpen" />
  </v-app-bar>
</template>

<style scoped>
.navbar-context-chip {
  letter-spacing: 0.02em;
}

.navbar-tenant-chip {
  cursor: pointer;
  padding-inline-end: 5px;
}

.navbar-tenant-chip :deep(.v-chip__append) {
  margin-inline-start: 8px;
}

.navbar-tenant-chip__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: rgb(var(--v-theme-info));
  color: #fff;
}

.navbar-tenant-chip__mark :deep(.v-icon) {
  color: #fff;
}

.mobile-overflow-badges {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: flex-start;
  gap: 8px;
}

.mobile-overflow-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}
</style>
