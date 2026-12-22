<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { MailIcon } from "vue-tabler-icons";
import { profileDD } from "@/_mockApis/headerData";
import { Icon } from "@iconify/vue";
import { isAccessTokenExpired, isAuthFailureMessage } from "@/composables/useSessionProfile";

const { logoutClient: handleLogout } = useClientAuthLogout();
const {
  userName,
  userEmail,
  avatarUrl,
  activeRoleCode,
  activeRoleName,
  activeRoleLabel,
  activeUnitId,
  activeUnitLabel,
  roles,
  tenantName,
  tenantAddress,
  isImpersonating,
  canSwitchRole,
  refresh,
  switchActiveRole,
  exitImpersonationSession,
} = useSessionProfile();

const menu = computed(() =>
  profileDD.filter((item) => !["My Notes", "My Tasks"].includes(item.title)),
);

const menuOpen = ref(false);
const roleDialogOpen = ref(false);
const roleDialogFromOnboarding = ref(false);
const switchRoleLoading = ref(false);
const switchRoleError = ref("");
const exitImpersonateLoading = ref(false);
const exitImpersonateError = ref("");
const avatarImageFailed = ref(false);

watch(avatarUrl, () => {
  avatarImageFailed.value = false;
});

const userInitials = computed(() => {
  const source = (userName.value || "User").trim();
  if (!source) return "U";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
});

const showAvatarImage = computed(
  () => Boolean(avatarUrl.value?.trim()) && !avatarImageFailed.value,
);

const rolePill = computed(() => activeRoleLabel.value || "Authenticated User");

const exitButtonLabel = computed(() =>
  isImpersonating.value ? "Exit Impersonate" : "Logout",
);

const exitButtonIcon = computed(() =>
  isImpersonating.value ? "mdi-incognito" : "mdi-logout",
);

const isActiveOption = (option: { code: string; unitId: string | null }) => {
  const code = activeRoleCode.value?.toLowerCase() || "";
  if (!code || option.code.toLowerCase() !== code) return false;
  return (option.unitId || "") === (activeUnitId.value || "");
};

const openRoleDialog = () => {
  switchRoleError.value = "";
  roleDialogFromOnboarding.value = false;
  menuOpen.value = false;
  roleDialogOpen.value = true;
};

const maybeOpenOnboardingRolePicker = () => {
  if (!import.meta.client) return;
  if (sessionStorage.getItem("postLoginOverlay") !== "1") return;
  sessionStorage.removeItem("postLoginOverlay");
  if (isImpersonating.value) return;
  if (roles.value.length < 2) return;
  switchRoleError.value = "";
  roleDialogFromOnboarding.value = true;
  roleDialogOpen.value = true;
};

const handleExitImpersonate = async () => {
  exitImpersonateError.value = "";
  exitImpersonateLoading.value = true;
  try {
    await exitImpersonationSession();
  } catch (error: any) {
    const message = error?.message || "Failed to exit impersonate.";
    if (isAccessTokenExpired() || isAuthFailureMessage(message)) {
      await handleLogout();
      return;
    }
    exitImpersonateError.value = message;
    exitImpersonateLoading.value = false;
  }
};

const handlePrimaryAction = async () => {
  if (isImpersonating.value) {
    if (isAccessTokenExpired()) {
      await handleLogout();
      return;
    }
    await handleExitImpersonate();
    return;
  }
  await handleLogout();
};

const handleSwitchRole = async (option: {
  code: string;
  unitId: string | null;
}) => {
  if (switchRoleLoading.value) return;
  if (isActiveOption(option)) {
    roleDialogOpen.value = false;
    return;
  }
  switchRoleError.value = "";
  switchRoleLoading.value = true;
  try {
    await switchActiveRole(option.code, option.unitId);
  } catch (error: any) {
    switchRoleError.value = error?.message || "Failed to switch role.";
    switchRoleLoading.value = false;
  }
};

watch(roleDialogOpen, (open) => {
  if (!open) roleDialogFromOnboarding.value = false;
});

onMounted(async () => {
  await refresh();
  maybeOpenOnboardingRolePicker();
});
</script>

<template>
  <v-menu
    v-model="menuOpen"
    :close-on-content-click="false"
    class="profile_popup"
  >
    <template #activator="{ props }">
      <div class="cursor-pointer d-inline-flex" v-bind="props">
        <v-avatar size="42" color="primary" variant="tonal" class="font-weight-bold text-body-1">
          <v-img
            v-if="showAvatarImage"
            :src="avatarUrl || ''"
            cover
            alt=""
            @error="avatarImageFailed = true"
          />
          <span v-else>{{ userInitials }}</span>
        </v-avatar>
      </div>
    </template>
    <v-sheet rounded="lg" elevation="10" class="mt-5 profile-menu-sheet">
      <div class="px-5 pt-5 pb-3">
        <section class="profile-summary" aria-label="User profile">
          <div class="profile-summary__top">
            <div class="profile-summary__eyebrow">
              <v-icon icon="mdi-account-circle-outline" size="17" />
              <span>User Profile</span>
            </div>
            <v-btn
              icon
              variant="tonal"
              color="primary"
              density="comfortable"
              size="small"
              aria-label="Close profile menu"
              @click="menuOpen = false"
            >
              <v-icon icon="mdi-close" size="18" />
            </v-btn>
          </div>

          <div class="profile-summary__identity">
            <v-avatar
              size="56"
              color="primary"
              variant="tonal"
              class="profile-summary__avatar font-weight-bold"
            >
              <v-img
                v-if="showAvatarImage"
                :src="avatarUrl || ''"
                cover
                alt=""
                @error="avatarImageFailed = true"
              />
              <span v-else>{{ userInitials }}</span>
            </v-avatar>

            <div class="profile-summary__details">
              <h6 class="profile-summary__name">{{ userName }}</h6>
              <span class="profile-summary__role">{{ rolePill }}</span>
              <span v-if="activeUnitLabel" class="profile-summary__unit">{{ activeUnitLabel }}</span>
              <div class="profile-summary__email">
                <MailIcon size="17" stroke-width="1.7" />
                <span>{{ userEmail }}</span>
              </div>
              <div class="profile-summary__tenant">
                <span>{{ tenantName }}</span>
                <span>{{ tenantAddress }}</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <perfect-scrollbar style="height: calc(100vh - 240px); max-height: 200px">
        <v-list class="py-0 theme-list" lines="two">
          <v-list-item
            v-for="item in menu"
            :key="item.title"
            class="py-4 px-8 custom-text-primary"
            :to="item.href"
            @click="menuOpen = false"
          >
            <template #prepend>
              <v-avatar size="40" class="rounded-lg" :class="'bg-light' + item.bgcolor">
                <v-icon
                  v-if="item.href === '/account/profile'"
                  icon="mdi-card-account-details-outline"
                  size="25"
                  :class="'text-' + item.bgcolor"
                />
                <Icon
                  v-else
                  :icon="'solar:' + item.avatar"
                  width="25"
                  height="25"
                  :class="'text-' + item.bgcolor"
                />
              </v-avatar>
            </template>
            <div>
              <h6 class="text-h6 font-weight-medium mb-1 custom-title">{{ item.title }}</h6>
            </div>
            <p class="text-subtitle-1 font-weight-regular text-grey100">{{ item.subtitle }}</p>
          </v-list-item>
        </v-list>
      </perfect-scrollbar>
      <div v-if="exitImpersonateError" class="px-8 pb-2">
        <v-alert type="error" variant="tonal" density="compact">{{ exitImpersonateError }}</v-alert>
      </div>
      <div class="pb-6 px-8 text-center d-flex flex-column ga-3">
        <v-btn
          v-if="canSwitchRole"
          color="primary"
          variant="tonal"
          size="large"
          rounded="pill"
          block
          :disabled="exitImpersonateLoading || switchRoleLoading"
          @click="openRoleDialog"
        >
          <v-icon start icon="mdi-account-switch-outline" />
          Switch Role
        </v-btn>
        <v-btn
          :color="isImpersonating ? 'warning' : 'error'"
          variant="tonal"
          size="large"
          rounded="pill"
          block
          :loading="exitImpersonateLoading"
          :disabled="switchRoleLoading"
          @click="handlePrimaryAction"
        >
          <v-icon start :icon="exitButtonIcon" />
          {{ exitButtonLabel }}
        </v-btn>
      </div>
    </v-sheet>
  </v-menu>

  <v-dialog v-model="roleDialogOpen" max-width="480" persistent>
    <v-card rounded="lg">
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white d-flex align-center justify-space-between">
        <span>Select Role</span>
        <v-btn
          icon
          variant="text"
          size="small"
          class="text-white"
          aria-label="Close"
          :disabled="switchRoleLoading"
          @click="roleDialogOpen = false"
        >
          <v-icon icon="mdi-close" />
        </v-btn>
      </v-card-title>
      <v-card-text class="pa-5">
        <p class="text-body-2 text-medium-emphasis mb-4">
          <template v-if="roleDialogFromOnboarding && activeRoleName">
            Your account has more than one role. You are signed in as
            <strong class="text-high-emphasis">{{ activeRoleName }}</strong>.
            <span v-if="activeUnitLabel" class="d-block mt-2">
              Unit: <strong class="text-high-emphasis">{{ activeUnitLabel }}</strong>
            </span>
            <span class="d-block mt-2">
              Choose another role to use for this session, or close to keep this one.
            </span>
          </template>
          <template v-else-if="roleDialogFromOnboarding">
            Your account has more than one role. Choose a role for this session, or close to keep the current one.
          </template>
          <template v-else>
            Current role:
            <strong class="text-high-emphasis">{{ rolePill }}</strong>.
            <span v-if="activeUnitLabel" class="d-block mt-2">
              Unit: <strong class="text-high-emphasis">{{ activeUnitLabel }}</strong>
            </span>
            <span class="d-block mt-2">
              Choosing a role replaces the permissions for this session with that role.
            </span>
          </template>
        </p>

        <v-alert
          v-if="switchRoleError"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-4"
        >
          {{ switchRoleError }}
        </v-alert>

        <div class="role-grid">
          <button
            v-for="roleOption in roles"
            :key="roleOption.key"
            type="button"
            class="role-item"
            :class="{ 'role-item--active': isActiveOption(roleOption) }"
            :disabled="switchRoleLoading"
            @click="handleSwitchRole(roleOption)"
          >
            <span class="role-item__text">
              <span class="role-item__name text-truncate">{{ roleOption.name }}</span>
              <span v-if="roleOption.unitLabel" class="role-item__unit text-truncate">
                {{ roleOption.unitLabel }}
              </span>
            </span>
            <v-icon
              v-if="isActiveOption(roleOption)"
              icon="mdi-check-circle"
              color="primary"
              size="20"
              class="flex-shrink-0"
            />
            <v-progress-circular
              v-else-if="switchRoleLoading"
              indeterminate
              size="16"
              width="2"
              color="primary"
              class="flex-shrink-0"
            />
          </button>
        </div>
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn
          color="secondary"
          variant="tonal"
          class="px-4 rounded-pill"
          :disabled="switchRoleLoading"
          @click="roleDialogOpen = false"
        >
          Close
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.profile-menu-sheet {
  width: min(385px, calc(100vw - 24px));
  max-width: calc(100vw - 24px);
}

.role-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.profile-summary {
  position: relative;
  overflow: hidden;
  padding: 16px;
  border: 1px solid rgba(var(--v-theme-primary), 0.18);
  border-radius: 16px;
  background:
    radial-gradient(circle at 100% 0%, rgba(var(--v-theme-primary), 0.12), transparent 42%),
    linear-gradient(135deg, rgba(var(--v-theme-primary), 0.075), rgba(var(--v-theme-surface), 0.98) 72%);
}

.profile-summary__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.profile-summary__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: rgb(var(--v-theme-primary));
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.075em;
  text-transform: uppercase;
}

.profile-summary__identity {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  margin-top: 14px;
}

.profile-summary__avatar {
  flex: 0 0 auto;
  border: 3px solid rgba(var(--v-theme-surface), 0.95);
  box-shadow: 0 3px 12px rgba(var(--v-theme-primary), 0.16);
}

.profile-summary__details {
  min-width: 0;
}

.profile-summary__name {
  overflow: hidden;
  margin: 0;
  color: rgb(var(--v-theme-on-surface));
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-summary__role {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  margin-top: 4px;
  padding: 2px 9px;
  border: 1px solid rgba(var(--v-theme-primary), 0.14);
  border-radius: 999px;
  background: rgba(var(--v-theme-surface), 0.78);
  color: rgb(var(--v-theme-primary));
  font-size: 0.76rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-summary__email,
.profile-summary__tenant {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  margin-top: 8px;
  color: rgba(var(--v-theme-on-surface), 0.62);
  font-size: 0.82rem;
}

.profile-summary__email span,
.profile-summary__tenant span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-summary__tenant {
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  margin-top: 6px;
  font-size: 0.75rem;
}

.role-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  margin: 0;
  padding: 12px 14px;
  border: 1.5px solid rgba(var(--v-theme-on-surface), 0.28);
  border-radius: 10px;
  background: rgb(var(--v-theme-surface));
  color: inherit;
  cursor: pointer;
  min-height: 52px;
  text-align: left;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    box-shadow 0.15s ease;
}

.role-item:hover:not(:disabled) {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.04);
  box-shadow: 0 0 0 1px rgba(var(--v-theme-primary), 0.2);
}

.role-item:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.role-item--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.06);
  box-shadow: 0 0 0 1px rgba(var(--v-theme-primary), 0.18);
}

.role-item__text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.role-item__name {
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.25;
}

.role-item__unit,
.profile-summary__unit {
  display: block;
  max-width: 100%;
  overflow: hidden;
  color: rgba(var(--v-theme-on-surface), 0.62);
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-summary__unit {
  margin-top: 4px;
}
</style>
