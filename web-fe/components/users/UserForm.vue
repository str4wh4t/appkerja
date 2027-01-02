<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import { faInstagram, faXTwitter, faFacebook, faYoutube, faTiktok } from "@fortawesome/free-brands-svg-icons";
import EntityFormSectionHeader from "@/components/common/EntityFormSectionHeader.vue";
import {
  assignUserRolesById,
  createUser,
  getUserById,
  getUserStatuses,
  resetUserPasswordById,
  updateUserById,
} from "@/services/graphql/users.service";
import { getRoles } from "@/services/graphql/roles.service";
import {
  getCurrentUserPermissionCodes,
  hasPermission,
  isSuperAdminPermissionSet,
  readSessionUserId,
} from "@/services/graphql/user-permissions.service";

const props = defineProps<{
  mode: "create" | "edit";
  recordId?: string;
}>();

const router = useRouter();
const isCreate = computed(() => props.mode === "create");
const pageTitle = computed(() => (isCreate.value ? "Create User" : "Update User"));
const pageSubtitle = computed(() =>
  isCreate.value
    ? "Add a user in the active tenant and assign roles."
    : "Update this user's name, phone, status, and roles.",
);
const breadcrumbs = computed(() => [
  { title: "Users", to: "/users", disabled: false },
  { title: isCreate.value ? "Create" : "Update", disabled: true },
]);
const USERS_LIST_PENDING_KEY = "blackpearl:users-list-pending";
const USERS_LIST_NOTICE_KEY = "blackpearl:users-notice";

const isLoading = ref(false);
const isSaving = ref(false);
const formReady = ref(false);
const formError = ref("");
const successSnackbar = ref(false);
const successMessage = ref("");
const saveErrorDialog = ref(false);
const saveErrorTitle = ref("Failed to update user");
const saveErrorMessage = ref("");
const formRef = ref<{
  validate: () => Promise<{ valid: boolean }>;
  resetValidation: () => void;
} | null>(null);
const allowed = ref(true);
const canView = ref(false);
const canAssignAdmin = ref(false);
const preservedAdminRoleName = ref("");
const roleOptions = ref<Array<{ title: string; value: number }>>([]);
const statusOptions = ref<Array<{ title: string; value: number }>>([]);

type UserFormState = {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  authorProfileUrl: string;
  authorBio: string;
  authorInstagramHandle: string;
  authorXHandle: string;
  authorFacebookHandle: string;
  authorYouTubeHandle: string;
  authorTikTokHandle: string;
  statusId: number;
  roleIds: number[];
};

const cloneForm = (source: UserFormState): UserFormState => ({
  username: source.username,
  email: source.email,
  firstName: source.firstName,
  lastName: source.lastName,
  phone: source.phone,
  authorProfileUrl: source.authorProfileUrl,
  authorBio: source.authorBio,
  authorInstagramHandle: source.authorInstagramHandle,
  authorXHandle: source.authorXHandle,
  authorFacebookHandle: source.authorFacebookHandle,
  authorYouTubeHandle: source.authorYouTubeHandle,
  authorTikTokHandle: source.authorTikTokHandle,
  statusId: source.statusId,
  roleIds: [...source.roleIds],
});

const form = ref<UserFormState>({
  username: "",
  email: "",
  firstName: "",
  lastName: "",
  phone: "",
  authorProfileUrl: "",
  authorBio: "",
  authorInstagramHandle: "",
  authorXHandle: "",
  authorFacebookHandle: "",
  authorYouTubeHandle: "",
  authorTikTokHandle: "",
  statusId: 1,
  roleIds: [],
});
const baseline = ref<UserFormState>(cloneForm(form.value));

const rememberBaseline = () => {
  baseline.value = cloneForm(form.value);
};

const resetForm = async () => {
  form.value = cloneForm(baseline.value);
  formError.value = "";
  await nextTick();
  formRef.value?.resetValidation();
};

const firstNameRules = [
  (v: string) => !!String(v || "").trim() || "First name is required",
  (v: string) =>
    String(v || "").trim().length <= 255 || "First name must be at most 255 characters",
];
const lastNameRules = [
  (v: string) =>
    String(v || "").trim().length <= 255 || "Last name must be at most 255 characters",
];
const phoneRules = [
  (v: string) => !!String(v || "").trim() || "Phone is required",
  (v: string) =>
    String(v || "").trim().length >= 8 || "Phone must be at least 8 characters",
  (v: string) =>
    String(v || "").trim().length <= 20 || "Phone must be at most 20 characters",
  (v: string) =>
    /^\+?[0-9][0-9\s-]{7,19}$/.test(String(v || "").trim()) || "Invalid phone number",
];
const authorUrlRules = (label: string) => [(value: string) => {
  const url = String(value || '').trim();
  if (!url) return true;
  try { return ['http:', 'https:'].includes(new URL(url).protocol) || `${label} must use HTTP or HTTPS`; }
  catch { return `${label} must be a valid URL`; }
}];
const authorBioRules = [
  (value: string) => String(value || "").trim().length <= 500 || "Author bio must be at most 500 characters",
];
const authorHandleRules = (label: string, maxLength: number, pattern: RegExp) => [(value: string) => {
  const handle = String(value || '').trim();
  if (!handle) return true;
  if (handle.length > maxLength) return `${label} must be at most ${maxLength} characters`;
  return pattern.test(handle) || `${label} handle is not valid`;
}];
const usernameRules = [
  (v: string) => !!String(v || "").trim() || "Username is required",
  (v: string) =>
    String(v || "").trim().length >= 3 || "Username must be at least 3 characters",
  (v: string) =>
    String(v || "").trim().length <= 100 || "Username must be at most 100 characters",
  (v: string) =>
    /^[a-zA-Z0-9._-]+$/.test(String(v || "").trim()) ||
    "Only letters, numbers, dot, underscore, hyphen",
];
const emailRules = [
  (v: string) => !!String(v || "").trim() || "Email is required",
  (v: string) =>
    String(v || "").trim().length <= 255 || "Email must be at most 255 characters",
  (v: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim()) ||
    "Enter a valid email address",
];

const sanitizedRoleIds = () =>
  Array.from(
    new Set(
      (form.value.roleIds || [])
        .map((roleId) => Number(roleId))
        .filter((roleId) => Number.isFinite(roleId) && roleId > 0),
    ),
  );

const returnToList = async (notice?: string) => {
  if (import.meta.client) {
    sessionStorage.setItem(USERS_LIST_PENDING_KEY, "1");
    if (notice) sessionStorage.setItem(USERS_LIST_NOTICE_KEY, notice);
  }
  await router.push("/users");
};

const goView = async () => {
  const id = String(props.recordId || "").trim();
  if (!id || isCreate.value || !canView.value) return;
  await router.push(`/users/${id}`);
};

const loadOptions = async () => {
  const [rolesResponse, statusesResponse] = await Promise.all([
    getRoles(),
    getUserStatuses(),
  ]);
  roleOptions.value = (rolesResponse.data?.rolesFindAll || [])
    .filter((role) => role.isActive)
    .filter((role) => canAssignAdmin.value || String(role.code || "").toLowerCase() !== "admin")
    .map((role) => ({
      title: role.name || "-",
      value: Number(role.id),
    }));
  statusOptions.value = (statusesResponse.data?.usersStatusesFindAll || [])
    .filter((status) => status.isActive)
    .map((status) => ({
      title: status.name || "-",
      value: Number(status.id),
    }));
  if (isCreate.value) {
    form.value.statusId = statusOptions.value[0]?.value || 1;
  }
};

const loadRecord = async () => {
  if (!props.recordId) {
    formError.value = "User not found.";
    return;
  }
  const response = await getUserById(props.recordId);
  const detail = response.data?.usersFindOne;
  if (!detail) {
    formError.value = "User not found.";
    return;
  }
  const assigned = detail.roles || [];
  const lockedAdmin = canAssignAdmin.value
    ? undefined
    : assigned.find((role) => String(role.code || "").toLowerCase() === "admin");
  preservedAdminRoleName.value = lockedAdmin ? lockedAdmin.name?.trim() || "Admin" : "";
  form.value = {
    username: detail.username || "",
    email: detail.email || "",
    firstName: detail.firstName || "",
    lastName: detail.lastName || "",
    phone: detail.phone || "",
    authorProfileUrl: detail.authorProfileUrl || "",
    authorBio: detail.authorBio || "",
    authorInstagramHandle: detail.authorInstagramHandle || "",
    authorXHandle: detail.authorXHandle || "",
    authorFacebookHandle: detail.authorFacebookHandle || "",
    authorYouTubeHandle: detail.authorYouTubeHandle || "",
    authorTikTokHandle: detail.authorTikTokHandle || "",
    statusId: detail.statusId || detail.status?.id || statusOptions.value[0]?.value || 1,
    roleIds: assigned
      .filter((role) => canAssignAdmin.value || String(role.code || "").toLowerCase() !== "admin")
      .map((role) => Number(role.id))
      .filter((roleId) => Number.isFinite(roleId) && roleId > 0),
  };
};

const submit = async () => {
  const formEl = formRef.value;
  if (formEl) {
    const { valid } = await formEl.validate();
    if (!valid) return;
  }

  const roleIds = sanitizedRoleIds();

  isSaving.value = true;
  formError.value = "";
  saveErrorDialog.value = false;
  try {
    if (isCreate.value) {
      await createUser({
        username: form.value.username.trim(),
        email: form.value.email.trim(),
        firstName: form.value.firstName.trim(),
        lastName: form.value.lastName.trim() || undefined,
        phone: form.value.phone.trim(),
        authorProfileUrl: form.value.authorProfileUrl.trim() || null,
        authorBio: form.value.authorBio.trim() || null,
        authorInstagramHandle: form.value.authorInstagramHandle.trim() || null,
        authorXHandle: form.value.authorXHandle.trim() || null,
        authorFacebookHandle: form.value.authorFacebookHandle.trim() || null,
        authorYouTubeHandle: form.value.authorYouTubeHandle.trim() || null,
        authorTikTokHandle: form.value.authorTikTokHandle.trim() || null,
        statusId: Number(form.value.statusId) || undefined,
        roleIds: roleIds.length ? roleIds : undefined,
      });
      await returnToList("User has been created. Send the activation email from the user details when ready.");
      return;
    }

    if (!props.recordId) return;
    await updateUserById(props.recordId, {
      firstName: form.value.firstName.trim(),
      lastName: form.value.lastName.trim() || undefined,
      phone: form.value.phone.trim(),
      authorProfileUrl: form.value.authorProfileUrl.trim() || null,
      authorBio: form.value.authorBio.trim() || null,
      authorInstagramHandle: form.value.authorInstagramHandle.trim() || null,
      authorXHandle: form.value.authorXHandle.trim() || null,
      authorFacebookHandle: form.value.authorFacebookHandle.trim() || null,
      authorYouTubeHandle: form.value.authorYouTubeHandle.trim() || null,
      authorTikTokHandle: form.value.authorTikTokHandle.trim() || null,
      statusId: Number(form.value.statusId) || undefined,
    });
    await assignUserRolesById(props.recordId, roleIds);
    try {
      await loadRecord();
      rememberBaseline();
    } catch (reloadError: any) {
      formError.value = reloadError?.message || "Failed to load user form.";
    }
    successMessage.value = "User has been updated.";
    successSnackbar.value = true;
  } catch (error: any) {
    const message = error?.message || (isCreate.value ? "Failed to create user." : "Failed to update user.");
    if (isCreate.value) {
      formError.value = message;
      return;
    }
    saveErrorTitle.value = "Failed to update user";
    saveErrorMessage.value = message;
    saveErrorDialog.value = true;
  } finally {
    isSaving.value = false;
  }
};

const resetPassword = async () => {
  if (!props.recordId) return;
  isSaving.value = true;
  formError.value = "";
  try {
    await resetUserPasswordById(props.recordId);
    successMessage.value = "Password reset email has been queued for delivery.";
    successSnackbar.value = true;
  } catch (error: any) {
    formError.value = error?.message || "Failed to reset user password.";
  } finally {
    isSaving.value = false;
  }
};

onMounted(async () => {
  if (
    !isCreate.value &&
    props.recordId &&
    readSessionUserId() === String(props.recordId)
  ) {
    await router.replace("/account/profile");
    return;
  }
  isLoading.value = true;
  formError.value = "";
  try {
    const codes = await getCurrentUserPermissionCodes();
    canAssignAdmin.value = isSuperAdminPermissionSet(codes);
    const needed = isCreate.value ? "users.create" : "users.update";
    allowed.value = hasPermission(codes, needed);
    canView.value = hasPermission(codes, "users.read");
    if (!allowed.value) {
      formError.value = "You do not have permission for this action.";
      return;
    }
    await loadOptions();
    if (!isCreate.value) await loadRecord();
    formReady.value = !formError.value;
    if (formReady.value) rememberBaseline();
  } catch (error: any) {
    formError.value = error?.message || "Failed to load user form.";
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <v-card elevation="10">
    <div class="d-flex align-center justify-space-between flex-wrap ga-3 pa-6 border-b">
      <div class="min-width-0">
        <h3 class="text-h5 font-weight-bold mb-1">{{ pageTitle }}</h3>
        <p class="text-subtitle-1 text-medium-emphasis mb-0">{{ pageSubtitle }}</p>
      </div>
      <v-breadcrumbs :items="breadcrumbs" class="user-form-crumbs pa-0 flex-shrink-0" density="compact">
        <template #divider>
          <span class="text-medium-emphasis">/</span>
        </template>
      </v-breadcrumbs>
    </div>

    <v-card-text class="pa-6">
      <v-alert
        v-if="formError"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-4"
        rounded="md"
      >
        {{ formError }}
      </v-alert>

      <v-skeleton-loader v-if="isLoading" type="article, actions" />

      <v-form
        v-else-if="allowed && formReady"
        id="user-form"
        ref="formRef"
        validate-on="input lazy"
        @submit.prevent="submit"
      >
        <v-row dense>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.username"
              label="Username"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              autocomplete="username"
              hint="3–100 characters: letters, numbers, . _ -"
              persistent-hint
              :disabled="!isCreate"
              :rules="isCreate ? usernameRules : []"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.email"
              label="Email"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              type="email"
              autocomplete="email"
              :hint="isCreate ? 'Required, max 255 characters' : undefined"
              :persistent-hint="isCreate"
              :disabled="!isCreate"
              :rules="isCreate ? emailRules : []"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.firstName"
              label="First name"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              autocomplete="given-name"
              hint="Required"
              persistent-hint
              :rules="firstNameRules"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.lastName"
              label="Last name"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              autocomplete="family-name"
              :rules="lastNameRules"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.phone"
              label="Phone"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              autocomplete="tel"
              hint="Required, at least 8 characters"
              persistent-hint
              :rules="phoneRules"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-select
              v-model="form.statusId"
              label="Status"
              :items="statusOptions"
              item-title="title"
              item-value="value"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
            />
          </v-col>
          <v-col cols="12">
            <v-select
              v-model="form.roleIds"
              label="Roles"
              :items="roleOptions"
              item-title="title"
              item-value="value"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              multiple
              chips
              closable-chips
            />
            <p v-if="preservedAdminRoleName" class="text-body-2 text-medium-emphasis mt-2 mb-0">
              {{ preservedAdminRoleName }} stays assigned. Only a superadmin can change that role.
            </p>
          </v-col>
          <v-col cols="12" class="mt-3"><EntityFormSectionHeader title="Public author profile" hint="These fields are stored on the user and can be used by the public website for author information." /></v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.authorProfileUrl" label="Author profile URL" variant="outlined" density="compact" maxlength="2048" :rules="authorUrlRules('Profile URL')">
              <template #prepend-inner><span class="social-prefix-icon"><v-icon size="16" aria-hidden="true">mdi-web</v-icon></span></template>
            </v-text-field>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.authorInstagramHandle" label="Instagram username" hint="Example: @creativejournal" persistent-hint variant="outlined" density="compact" maxlength="31" placeholder="@creativejournal" :rules="authorHandleRules('Instagram', 31, /^@?[A-Za-z0-9._]{1,30}$/)">
              <template #prepend-inner><span class="social-prefix-icon"><FontAwesomeIcon :icon="faInstagram" aria-hidden="true" /></span></template>
            </v-text-field>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.authorXHandle" label="X username" hint="Example: @jhon_doe" persistent-hint variant="outlined" density="compact" maxlength="16" placeholder="@jhon_doe" :rules="authorHandleRules('X', 16, /^@?[A-Za-z0-9_]{1,15}$/)">
              <template #prepend-inner><span class="social-prefix-icon"><FontAwesomeIcon :icon="faXTwitter" aria-hidden="true" /></span></template>
            </v-text-field>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.authorFacebookHandle" label="Facebook username" hint="Example: creator.page" persistent-hint variant="outlined" density="compact" maxlength="51" placeholder="creator.page" :rules="authorHandleRules('Facebook', 51, /^@?[A-Za-z0-9.]{1,50}$/)">
              <template #prepend-inner><span class="social-prefix-icon"><FontAwesomeIcon :icon="faFacebook" aria-hidden="true" /></span></template>
            </v-text-field>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.authorYouTubeHandle" label="YouTube channel username" hint="Example: @learnwithmaya" persistent-hint variant="outlined" density="compact" maxlength="31" placeholder="@learnwithmaya" :rules="authorHandleRules('YouTube', 31, /^@?[A-Za-z0-9._-]{3,30}$/)">
              <template #prepend-inner><span class="social-prefix-icon"><FontAwesomeIcon :icon="faYoutube" aria-hidden="true" /></span></template>
            </v-text-field>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.authorTikTokHandle" label="TikTok username" hint="Example: @brightideas" persistent-hint variant="outlined" density="compact" maxlength="25" placeholder="@brightideas" :rules="authorHandleRules('TikTok', 25, /^@?[A-Za-z0-9._]{2,24}$/)">
              <template #prepend-inner><span class="social-prefix-icon"><FontAwesomeIcon :icon="faTiktok" aria-hidden="true" /></span></template>
            </v-text-field>
          </v-col>
          <v-col cols="12">
            <v-textarea v-model="form.authorBio" label="Author bio" variant="outlined" density="compact" maxlength="500" rows="3" hint="Optional, max 500 characters" persistent-hint :rules="authorBioRules" />
          </v-col>
        </v-row>
      </v-form>
    </v-card-text>

    <v-card-actions v-if="!isLoading && allowed && formReady" class="pa-5 border-t">
      <v-btn
        variant="tonal"
        color="secondary"
        class="rounded-pill px-4"
        :disabled="isSaving"
        @click="returnToList()"
      >
        Back
      </v-btn>
      <v-spacer />
      <v-btn
        type="submit"
        form="user-form"
        variant="tonal"
        color="success"
        class="rounded-pill px-4"
        :loading="isSaving"
      >
        Save
      </v-btn>
      <v-btn
        v-if="!isCreate"
        variant="tonal"
        color="warning"
        class="rounded-pill px-4"
        :loading="isSaving"
        @click="resetPassword"
      >
        Reset Password
      </v-btn>
      <v-btn
        v-if="!isCreate && canView"
        variant="tonal"
        color="info"
        class="rounded-pill px-4"
        prepend-icon="mdi-eye"
        :disabled="isSaving"
        @click="goView"
      >
        View
      </v-btn>
      <v-btn
        variant="tonal"
        color="secondary"
        class="rounded-pill px-4"
        :disabled="isSaving"
        @click="resetForm"
      >
        Cancel
      </v-btn>
    </v-card-actions>
  </v-card>

  <v-snackbar
    v-model="successSnackbar"
    location="top right"
    color="success"
    rounded="pill"
    timeout="2500"
  >
    <div class="d-flex align-center ga-2">
      <v-icon size="18">mdi-check-circle-outline</v-icon>
      <span>{{ successMessage }}</span>
    </div>
  </v-snackbar>

  <CommonSaveErrorDialog
    v-model="saveErrorDialog"
    :title="saveErrorTitle"
    :message="saveErrorMessage"
  />
</template>

<style scoped>
.user-form-crumbs :deep(.v-breadcrumbs-item) {
  padding: 0;
  font-size: 0.875rem;
}

.user-form-crumbs :deep(.v-breadcrumbs-divider) {
  padding: 0 6px;
}

.social-prefix-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 1.25rem;
  padding-inline-end: 0.75rem;
  margin-inline-end: 0.25rem;
  border-inline-end: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.social-prefix-icon :deep(svg),
.social-prefix-icon :deep(.v-icon) {
  width: 1rem;
  height: 1rem;
  font-size: 1rem;
}
</style>
