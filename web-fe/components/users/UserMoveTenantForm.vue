<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import InfoList, { type InfoListItem, type InfoListSection } from "@/components/common/InfoList.vue";
import { getUserMe } from "@/services/graphql/auth.service";
import { getRoles } from "@/services/graphql/roles.service";
import { getTenantsFindAll } from "@/services/graphql/tenants.service";
import { getUserById, moveUserTenantById } from "@/services/graphql/users.service";
import {
  getCurrentUserPermissionCodes,
  isSuperAdminPermissionSet,
  readSessionUserId,
} from "@/services/graphql/user-permissions.service";

const props = defineProps<{
  recordId: string;
}>();

const router = useRouter();
const pageTitle = "Move tenant";
const pageSubtitle = "Move this user to another tenant and assign starting roles.";
const breadcrumbs = [
  { title: "Users", to: "/users", disabled: false },
  { title: "Move tenant", disabled: true },
];
const USERS_LIST_PENDING_KEY = "blackpearl:users-list-pending";
const USERS_LIST_NOTICE_KEY = "blackpearl:users-notice";

const isLoading = ref(false);
const isSaving = ref(false);
const formReady = ref(false);
const formError = ref("");
const allowed = ref(true);
const formRef = ref<{
  validate: () => Promise<{ valid: boolean }>;
  resetValidation: () => void;
} | null>(null);
const userDetail = ref<{
  username?: string;
  email?: string;
  fullname?: string | null;
  phone?: string | null;
  status?: { name?: string | null } | null;
  roles?: Array<{ name?: string }> | null;
  tenants?: Array<{ id: string }> | null;
} | null>(null);
const tenantOptions = ref<Array<{ title: string; value: string }>>([]);
const roleOptions = ref<Array<{ title: string; value: number }>>([]);

const userSections = computed<InfoListSection[]>(() => {
  const user = userDetail.value;
  const statusName = user?.status?.name?.trim() || "";
  const account: InfoListItem[] = [
    { label: "Username", value: user?.username?.trim() || "—" },
    { label: "Email", value: user?.email?.trim() || "—" },
    { label: "Full name", value: user?.fullname?.trim() || "—" },
    { label: "Phone", value: user?.phone?.trim() || "—" },
    {
      label: "Status",
      value: statusName || "—",
      success: statusName.toLowerCase() === "active",
    },
  ];
  const roles = (user?.roles || []).map((role) => role.name?.trim() || "").filter(Boolean);
  return [
    { title: "Account", items: account },
    { title: "Roles", chips: roles },
  ];
});

type MoveFormState = {
  destinationTenantId: string;
  roleIds: number[];
  removeSourceTenant: boolean;
};

const cloneForm = (source: MoveFormState): MoveFormState => ({
  destinationTenantId: source.destinationTenantId,
  roleIds: [...source.roleIds],
  removeSourceTenant: source.removeSourceTenant,
});

const form = ref<MoveFormState>({
  destinationTenantId: "",
  roleIds: [],
  removeSourceTenant: true,
});
const baseline = ref<MoveFormState>(cloneForm(form.value));

const rememberBaseline = () => {
  baseline.value = cloneForm(form.value);
};

const resetForm = async () => {
  form.value = cloneForm(baseline.value);
  formError.value = "";
  await nextTick();
  formRef.value?.resetValidation();
};

const tenantRules = [
  (v: string) => !!String(v || "").trim() || "Destination tenant is required",
];
const roleRules = [
  (v: unknown) => {
    const ids = Array.isArray(v) ? v : v == null || v === "" ? [] : [v];
    return ids.length > 0 || "Select at least one role";
  },
];

const sourceHint = computed(() =>
  form.value.removeSourceTenant
    ? "The user leaves the current tenant. Roles and unit scopes on that tenant are removed."
    : "The user keeps the current tenant and is also added to the destination tenant.",
);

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

const submit = async () => {
  formError.value = "";
  const roleIds = sanitizedRoleIds();
  const formEl = formRef.value;
  if (formEl) {
    const { valid } = await formEl.validate();
    if (!valid) return;
  }
  if (!roleIds.length) {
    formError.value = "Select at least one role.";
    return;
  }

  isSaving.value = true;
  formError.value = "";
  try {
    await moveUserTenantById({
      userId: props.recordId,
      destinationTenantId: form.value.destinationTenantId,
      roleIds,
      removeSourceTenant: form.value.removeSourceTenant,
    });
    await returnToList(
      form.value.removeSourceTenant
        ? "User has been moved to the destination tenant."
        : "User has been added to the destination tenant.",
    );
  } catch (error: any) {
    formError.value = error?.message || "Failed to move user.";
  } finally {
    isSaving.value = false;
  }
};

onMounted(async () => {
  if (readSessionUserId() === String(props.recordId)) {
    await router.replace("/account/profile");
    return;
  }
  isLoading.value = true;
  formError.value = "";
  try {
    const codes = await getCurrentUserPermissionCodes();
    allowed.value = isSuperAdminPermissionSet(codes);
    if (!allowed.value) {
      formError.value = "You do not have permission for this action.";
      return;
    }

    const [meResponse, userResponse, tenantsResponse, rolesResponse] = await Promise.all([
      getUserMe(),
      getUserById(props.recordId),
      getTenantsFindAll(),
      getRoles(),
    ]);
    const activeTenantId = String(meResponse.data?.usersMe?.activeTenantId || "").trim();
    const detail = userResponse.data?.usersFindOne;
    if (!detail) {
      formError.value = "User not found.";
      return;
    }
    userDetail.value = detail;
    const ownedTenantIds = new Set(
      (detail.tenants || []).map((tenant) => String(tenant.id)).filter(Boolean),
    );
    if (activeTenantId) ownedTenantIds.add(activeTenantId);
    tenantOptions.value = (tenantsResponse.data?.tenantsFindAll || [])
      .filter((tenant) => !ownedTenantIds.has(String(tenant.id)))
      .map((tenant) => ({
        title: `${tenant.code} — ${tenant.name}`,
        value: tenant.id,
      }));
    roleOptions.value = (rolesResponse.data?.rolesFindAll || [])
      .filter((role) => role.isActive)
      .map((role) => ({
        title: role.name || "-",
        value: Number(role.id),
      }));
    formReady.value = true;
    rememberBaseline();
  } catch (error: any) {
    formError.value = error?.message || "Failed to load move tenant form.";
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

      <template v-else-if="allowed && formReady">
        <v-card variant="outlined" class="mb-6">
          <v-card-text class="pa-4">
            <InfoList :sections="userSections" />
          </v-card-text>
        </v-card>

        <v-form
          id="user-move-tenant-form"
          ref="formRef"
          validate-on="input lazy"
          @submit.prevent="submit"
        >
          <v-row dense>
            <v-col cols="12" md="6">
              <v-select
                v-model="form.destinationTenantId"
                label="Destination tenant"
                :items="tenantOptions"
                item-title="title"
                item-value="value"
                :rules="tenantRules"
                color="primary"
                variant="outlined"
                density="compact"
                hide-details="auto"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-select
                v-model="form.roleIds"
                label="Roles"
                :items="roleOptions"
                item-title="title"
                item-value="value"
                :rules="roleRules"
                color="primary"
                variant="outlined"
                density="compact"
                hide-details="auto"
                hint="Select at least one role."
                persistent-hint
                multiple
                chips
                closable-chips
              />
            </v-col>
            <v-col cols="12" md="6">
              <fieldset class="form-switch-fieldset form-switch-fieldset--compact">
                <legend>Remove current tenant</legend>
                <div class="form-switch-fieldset__row">
                  <v-switch
                    v-model="form.removeSourceTenant"
                    color="primary"
                    density="compact"
                    hide-details
                    inset
                    :ripple="false"
                    class="form-switch-fieldset__switch"
                  />
                  <span class="form-switch-fieldset__state">{{ form.removeSourceTenant ? "Yes" : "No" }}</span>
                </div>
              </fieldset>
              <p class="text-body-2 text-medium-emphasis mt-2 mb-0">{{ sourceHint }}</p>
            </v-col>
          </v-row>
        </v-form>
      </template>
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
        form="user-move-tenant-form"
        variant="tonal"
        color="success"
        class="rounded-pill px-4"
        :loading="isSaving"
      >
        Save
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
</template>

<style scoped>
.user-form-crumbs :deep(.v-breadcrumbs-item) {
  padding: 0;
  font-size: 0.875rem;
}

.user-form-crumbs :deep(.v-breadcrumbs-divider) {
  padding: 0 6px;
}
</style>
