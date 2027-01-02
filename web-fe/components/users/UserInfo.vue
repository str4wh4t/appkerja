<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import InfoList, { type InfoListItem, type InfoListSection } from "@/components/common/InfoList.vue";
import EntityFormSectionHeader from "@/components/common/EntityFormSectionHeader.vue";
import { impersonateUser } from "@/services/graphql/auth.service";
import { getUserById, resetUserPasswordById, sendUserActivationById } from "@/services/graphql/users.service";
import {
  getCurrentUserPermissionCodes,
  hasPermission,
  isSessionImpersonating,
  isSuperAdminPermissionSet,
  readSessionUserId,
} from "@/services/graphql/user-permissions.service";

const props = defineProps<{
  recordId: string;
  trashed?: boolean;
}>();

const router = useRouter();
const USERS_LIST_PENDING_KEY = "blackpearl:users-list-pending";

type UserDetail = {
  id?: string;
  username?: string;
  email?: string;
  fullname?: string | null;
  phone?: string | null;
  authorProfileUrl?: string | null;
  authorBio?: string | null;
  authorInstagramHandle?: string | null;
  authorXHandle?: string | null;
  authorFacebookHandle?: string | null;
  authorYouTubeHandle?: string | null;
  authorTikTokHandle?: string | null;
  isEmailVerified?: boolean;
  activationEmailSentAt?: string | null;
  lastLoginAt?: string | null;
  status?: { name?: string | null } | null;
  roles?: Array<{ name?: string }> | null;
};

const isLoading = ref(true);
const busyAction = ref<"" | "reset" | "activation" | "impersonate">("");
const formError = ref("");
const permissionCodes = ref<Set<string>>(new Set());
const sessionUserId = ref(readSessionUserId());
const sessionImpersonating = ref(isSessionImpersonating());
const isOwnRecord = computed(() => {
  const own = sessionUserId.value.trim();
  const target = String(record.value?.id || props.recordId || "").trim();
  return own !== "" && own === target;
});
const record = ref<UserDetail | null>(null);
const successSnackbar = ref(false);
const successMessage = ref("");
const errorSnackbar = ref(false);
const errorSnackTitle = ref("");
const errorSnackDescription = ref("");

const pageSubtitle = computed(() => record.value?.username?.trim() || "User details");

const breadcrumbs = [
  { title: "Users", to: "/users", disabled: false },
  { title: "View", disabled: true },
];

const formatWhen = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

const showActionError = (title: string, error: any) => {
  errorSnackTitle.value = title;
  errorSnackDescription.value = error?.message || "Please try again later.";
  errorSnackbar.value = true;
};

const sections = computed<InfoListSection[]>(() => {
  const user = record.value;
  const statusName = user?.status?.name?.trim() || "";
  const account: InfoListItem[] = [
    { label: "Username", value: user?.username?.trim() || "—" },
    { label: "Email", value: user?.email?.trim() || "—" },
    { label: "Full name", value: user?.fullname?.trim() || "—" },
    { label: "Phone", value: user?.phone?.trim() || "—" },
    {
      label: "Email verified",
      value: user?.isEmailVerified ? "Yes" : "No",
      success: Boolean(user?.isEmailVerified),
    },
    {
      label: "Status",
      value: statusName || "—",
      success: statusName.toLowerCase() === "active",
    },
    { label: "Last login", value: formatWhen(user?.lastLoginAt) },
  ];
  const roles = (user?.roles || []).map((role) => role.name?.trim() || "").filter(Boolean);
  const authorProfile: InfoListItem[] = [
    { label: "Profile URL", value: user?.authorProfileUrl?.trim() || "—" },
    { label: "Author bio", value: user?.authorBio?.trim() || "—" },
    { label: "Instagram", value: user?.authorInstagramHandle?.trim() || "—" },
    { label: "X", value: user?.authorXHandle?.trim() || "—" },
    { label: "Facebook", value: user?.authorFacebookHandle?.trim() || "—" },
    { label: "YouTube", value: user?.authorYouTubeHandle?.trim() || "—" },
    { label: "TikTok", value: user?.authorTikTokHandle?.trim() || "—" },
  ];
  return [
    { title: "Account", items: account },
    { title: "Public author profile", items: authorProfile },
    { title: "Roles", chips: roles },
  ];
});

const accountSections = computed(() =>
  sections.value.filter((section) => section.title === "Account"),
);
const authorProfileItems = computed(
  () => sections.value.find((section) => section.title === "Public author profile")?.items || [],
);
const roleSections = computed(() =>
  sections.value.filter((section) => section.title === "Roles"),
);

const statusName = computed(() => record.value?.status?.name?.trim().toLowerCase() || "");
const canReset = computed(
  () =>
    !props.trashed &&
    !!record.value &&
    !isOwnRecord.value &&
    hasPermission(permissionCodes.value, "users.update"),
);
const canUpdate = computed(
  () => canReset.value && statusName.value !== "inactive",
);
const canSendActivation = computed(
  () => canReset.value && record.value?.isEmailVerified === false,
);
const activationActionLabel = computed(() =>
  record.value?.activationEmailSentAt ? "Resend Activation" : "Send Activation",
);
const canImpersonate = computed(
  () =>
    !props.trashed &&
    !!record.value &&
    !isOwnRecord.value &&
    !sessionImpersonating.value &&
    hasPermission(permissionCodes.value, "users.impersonate"),
);
const canMoveTenant = computed(
  () =>
    !props.trashed &&
    !!record.value &&
    !isOwnRecord.value &&
    isSuperAdminPermissionSet(permissionCodes.value),
);

const returnToList = async () => {
  if (import.meta.client) sessionStorage.setItem(USERS_LIST_PENDING_KEY, "1");
  await router.push("/users");
};

const goEdit = () => {
  if (!props.recordId.trim()) return;
  router.push(`/users/${props.recordId}/edit`);
};

const goMoveTenant = () => {
  if (!props.recordId.trim()) return;
  if (import.meta.client) sessionStorage.setItem(USERS_LIST_PENDING_KEY, "1");
  router.push(`/users/${props.recordId}/move-tenant`);
};

const impersonate = async () => {
  if (!record.value?.id || busyAction.value) return;
  busyAction.value = "impersonate";
  formError.value = "";
  try {
    const response = await impersonateUser(String(record.value.id));
    const auth = response.data?.usersImpersonate;
    if (!auth?.access_token || !auth?.refresh_token) {
      throw new Error("Impersonation token is invalid.");
    }
    localStorage.setItem("accessToken", auth.access_token);
    localStorage.setItem("refreshToken", auth.refresh_token);
    window.location.reload();
  } catch (error: any) {
    formError.value = error?.message || "Failed to impersonate user.";
    busyAction.value = "";
  }
};

const resetPassword = async () => {
  if (!record.value?.id || busyAction.value) return;
  busyAction.value = "reset";
  formError.value = "";
  try {
    await resetUserPasswordById(String(record.value.id));
    successMessage.value = "Password reset email has been queued for delivery.";
    successSnackbar.value = true;
  } catch (error: any) {
    showActionError("Could not send password reset email", error);
  } finally {
    busyAction.value = "";
  }
};

const sendActivation = async () => {
  if (!record.value?.id || busyAction.value) return;
  busyAction.value = "activation";
  formError.value = "";
  try {
    await sendUserActivationById(String(record.value.id));
    successMessage.value = "Activation email has been queued for delivery.";
    successSnackbar.value = true;
  } catch (error: any) {
    showActionError("Could not send activation email", error);
  } finally {
    busyAction.value = "";
  }
};

onMounted(async () => {
  sessionUserId.value = readSessionUserId();
  sessionImpersonating.value = isSessionImpersonating();
  const id = props.recordId.trim();
  if (!id) {
    formError.value = "User not found.";
    isLoading.value = false;
    return;
  }
  try {
    permissionCodes.value = await getCurrentUserPermissionCodes();
    if (!hasPermission(permissionCodes.value, "users.read")) {
      formError.value = "You do not have permission for this action.";
      return;
    }
    const response = await getUserById(id, props.trashed);
    const detail = response.data?.usersFindOne;
    if (!detail) throw new Error("User not found.");
    record.value = detail;
  } catch (error: any) {
    formError.value = error?.message || "Failed to load user details.";
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <v-card elevation="10">
    <div class="d-flex align-center justify-space-between flex-wrap ga-3 pa-6 border-b">
      <div class="min-width-0">
        <h3 class="text-h5 font-weight-bold mb-1">User</h3>
        <p class="text-subtitle-1 text-medium-emphasis mb-0">{{ pageSubtitle }}</p>
      </div>
      <v-breadcrumbs :items="breadcrumbs" class="record-form-crumbs pa-0 flex-shrink-0" density="compact">
        <template #divider>
          <span class="text-medium-emphasis">/</span>
        </template>
      </v-breadcrumbs>
    </div>

    <v-card-text class="pa-6">
      <v-alert v-if="formError" type="error" variant="tonal" density="compact" class="mb-4" rounded="md">
        {{ formError }}
      </v-alert>
      <v-skeleton-loader v-if="isLoading" type="article" />
      <template v-else-if="record">
        <InfoList :sections="accountSections" />
        <EntityFormSectionHeader
          title="Public author profile"
          hint="Used by the public website when this account is the author of a post."
          class="mt-6"
        />
        <InfoList :items="authorProfileItems" />
        <InfoList :sections="roleSections" />
      </template>
    </v-card-text>

    <v-card-actions v-if="!isLoading" class="pa-5 border-t ga-2">
      <v-btn
        variant="tonal"
        color="secondary"
        class="rounded-pill px-4"
        :disabled="!!busyAction"
        @click="returnToList"
      >
        Back
      </v-btn>
      <v-spacer />
      <v-btn
        v-if="canImpersonate"
        variant="tonal"
        color="primary"
        class="rounded-pill px-4 mobile-icon-btn"
        prepend-icon="mdi-account-lock-open-outline"
        aria-label="Impersonate"
        :loading="busyAction === 'impersonate'"
        :disabled="!!busyAction"
        @click="impersonate"
      >
        Impersonate
      </v-btn>
      <v-btn
        v-if="canUpdate"
        variant="tonal"
        color="warning"
        class="rounded-pill px-4"
        prepend-icon="mdi-pencil"
        :disabled="!!busyAction"
        @click="goEdit"
      >
        Update
      </v-btn>
      <v-btn
        v-if="canMoveTenant"
        variant="tonal"
        color="darkgreen"
        class="rounded-pill px-4 mobile-icon-btn"
        prepend-icon="mdi-swap-horizontal"
        aria-label="Move tenant"
        :disabled="!!busyAction"
        @click="goMoveTenant"
      >
        Move tenant
      </v-btn>
      <v-btn
        v-if="canSendActivation"
        variant="tonal"
        color="info"
        class="rounded-pill px-4"
        :loading="busyAction === 'activation'"
        :disabled="!!busyAction"
        @click="sendActivation"
      >
        {{ activationActionLabel }}
      </v-btn>
      <v-btn
        v-if="canReset"
        variant="tonal"
        color="warning"
        class="rounded-pill px-4"
        :loading="busyAction === 'reset'"
        :disabled="!!busyAction"
        @click="resetPassword"
      >
        Reset Password
      </v-btn>
    </v-card-actions>
  </v-card>

  <v-snackbar v-model="successSnackbar" location="top right" color="success" rounded="pill" timeout="2500">
    <div class="d-flex align-center ga-2">
      <v-icon size="18">mdi-check-circle-outline</v-icon>
      <span>{{ successMessage }}</span>
    </div>
  </v-snackbar>
  <v-snackbar v-model="errorSnackbar" location="top right" color="error" rounded="lg" timeout="4000" max-width="420">
    <div class="d-flex align-start ga-3">
      <v-icon size="20">mdi-alert-circle-outline</v-icon>
      <div>
        <div class="text-body-1 font-weight-medium">{{ errorSnackTitle }}</div>
        <div v-if="errorSnackDescription" class="text-body-2 text-medium-emphasis mt-1">{{ errorSnackDescription }}</div>
      </div>
    </div>
  </v-snackbar>
</template>

<style scoped>
.record-form-crumbs :deep(.v-breadcrumbs-item) {
  padding: 0;
  font-size: 0.875rem;
}

.record-form-crumbs :deep(.v-breadcrumbs-divider) {
  padding: 0 6px;
}
</style>
