<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { getPermissionsFindAll, type PermissionRow } from "@/services/graphql/permissions.service";
import {
  getCurrentUserPermissionCodes,
  hasPermission,
  isSuperAdminPermissionSet,
} from "@/services/graphql/user-permissions.service";
import {
  assignRolePermissions,
  assignRolePermissionsForAllTenants,
  exportOneRolePermissions,
  getRoleById,
  importOneRolePermissions,
} from "@/services/graphql/roles.service";

const props = defineProps<{
  recordId: string;
}>();

const router = useRouter();
const ROLES_LIST_NOTICE_KEY = "appkerja:roles-notice";
const canManage = ref(false);

const pageTitle = computed(() => (canManage.value ? "Assign permissions" : "View permissions"));
const breadcrumbs = computed(() => [
  { title: "Roles", to: "/roles", disabled: false },
  { title: canManage.value ? "Assign permissions" : "View permissions", disabled: true },
]);

type RoleDetail = {
  id?: number;
  code?: string;
  name?: string;
};

const ACTION_ORDER = ["create", "read", "update", "delete", "restore"];

const isLoading = ref(true);
const isSaving = ref(false);
const saveAllDialog = ref(false);
const saveAllError = ref("");
const isExporting = ref(false);
const isImporting = ref(false);
const importDialog = ref(false);
const pendingImportPayload = ref("");
const importError = ref("");
const importFileInput = ref<HTMLInputElement | null>(null);
const formReady = ref(false);
const formError = ref("");
const successSnackbar = ref(false);
const successMessage = ref("");
const saveErrorDialog = ref(false);
const saveErrorTitle = ref("Failed to save permissions");
const saveErrorMessage = ref("");
const role = ref<RoleDetail | null>(null);
const allPermissions = ref<PermissionRow[]>([]);
const selectedIds = ref<number[]>([]);
const baselineIds = ref<number[]>([]);
const assignTab = ref<"resources" | "pages" | "widgets" | "other">("resources");

const pageSubtitle = computed(() => {
  const name = role.value?.name?.trim();
  const code = role.value?.code?.trim();
  const roleLabel = name && code ? `${name} (${code})` : name || "this role";
  if (!canManage.value) {
    return `Permissions for ${roleLabel} on the active tenant.`;
  }
  return `Choose permissions for ${roleLabel}. Save updates the active tenant. Save for all tenants updates every tenant. Export and Import use the active tenant.`;
});

const isPagePermission = (p: PermissionRow) =>
  p.resource === "pages" || /^page[_-]/i.test(p.resource);

const isWidgetPermission = (p: PermissionRow) => /widget/i.test(p.resource);

const isOtherPermission = (p: PermissionRow) =>
  p.action === "impersonate" || p.code.includes(".impersonate");

const actionSortIndex = (action: string) => {
  const i = ACTION_ORDER.indexOf(action);
  return i >= 0 ? i : 100 + action.localeCompare("");
};

const countDistinctResources = (predicate: (p: PermissionRow) => boolean) => {
  const keys = new Set<string>();
  for (const p of allPermissions.value) {
    if (predicate(p)) keys.add(p.resource);
  }
  return keys.size;
};

const tabCounts = computed(() => {
  const inResources = (p: PermissionRow) =>
    !isPagePermission(p) && !isWidgetPermission(p) && !isOtherPermission(p);
  return {
    resources: countDistinctResources(inResources),
    pages: countDistinctResources(isPagePermission),
    widgets: countDistinctResources(isWidgetPermission),
    other: countDistinctResources(isOtherPermission),
  };
});

const permissionsForActiveTab = computed(() => {
  const all = allPermissions.value;
  if (assignTab.value === "pages") return all.filter(isPagePermission);
  if (assignTab.value === "widgets") return all.filter(isWidgetPermission);
  if (assignTab.value === "other") return all.filter(isOtherPermission);
  return all.filter(
    (p) => !isPagePermission(p) && !isWidgetPermission(p) && !isOtherPermission(p),
  );
});

const groupedByResource = computed(() => {
  const map = new Map<string, PermissionRow[]>();
  for (const p of permissionsForActiveTab.value) {
    const list = map.get(p.resource) ?? [];
    list.push(p);
    map.set(p.resource, list);
  }
  for (const list of map.values()) {
    list.sort((a, b) => actionSortIndex(a.action) - actionSortIndex(b.action));
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
});

const emptyTabMessage = computed(() => {
  if (assignTab.value === "pages") return "No page-type permissions yet.";
  if (assignTab.value === "widgets") return "No widget permissions yet.";
  if (assignTab.value === "other") return "No additional permissions.";
  return "No permissions in this category.";
});

const resourceTitle = (resource: string) =>
  resource
    .split(/[_-]/g)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

const actionLabel = (action: string) =>
  action
    .split(/[_-]/g)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

const permissionLabel = (p: PermissionRow) =>
  assignTab.value === "other" ? p.name : actionLabel(p.action);

const isSelected = (id: number) => selectedIds.value.includes(id);

const togglePermission = (id: number, checked: boolean | null) => {
  if (!canManage.value) return;
  const on = Boolean(checked);
  const set = new Set(selectedIds.value);
  if (on) set.add(id);
  else set.delete(id);
  selectedIds.value = [...set];
};

const allSelectedForResource = (list: PermissionRow[]) => {
  const ids = list.map((p) => p.id);
  return ids.length > 0 && ids.every((id) => selectedIds.value.includes(id));
};

const toggleSelectAllResource = (list: PermissionRow[]) => {
  if (!canManage.value) return;
  const ids = list.map((p) => p.id);
  const allOn = allSelectedForResource(list);
  const set = new Set(selectedIds.value);
  if (allOn) {
    for (const id of ids) set.delete(id);
  } else {
    for (const id of ids) set.add(id);
  }
  selectedIds.value = [...set];
};

const returnToList = async (notice?: string) => {
  if (import.meta.client && notice) {
    sessionStorage.setItem(ROLES_LIST_NOTICE_KEY, notice);
  }
  await router.push("/roles");
};

const resetForm = () => {
  selectedIds.value = [...baselineIds.value];
  formError.value = "";
};

const applyLoadedPermissions = (detail: { permissions?: Array<{ id?: number }> | null }) => {
  selectedIds.value = [
    ...new Set(
      (detail.permissions ?? [])
        .map((p) => p.id)
        .filter((permissionId): permissionId is number => typeof permissionId === "number"),
    ),
  ];
  baselineIds.value = [...selectedIds.value];
};

const downloadJson = (filename: string, payload: string) => {
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const exportPermissions = async () => {
  const id = Number(role.value?.id);
  if (!Number.isFinite(id)) return;
  isExporting.value = true;
  formError.value = "";
  try {
    const response = await exportOneRolePermissions(id);
    const payload = response.data?.rolesExportRolePermissions;
    if (!payload) {
      throw new Error("Failed to export role permissions.");
    }
    let tenantCode = "tenant";
    let roleCode = String(role.value?.code || "role");
    try {
      const parsed = JSON.parse(payload) as { tenantCode?: string; roleCode?: string };
      if (parsed.tenantCode?.trim()) tenantCode = parsed.tenantCode.trim();
      if (parsed.roleCode?.trim()) roleCode = parsed.roleCode.trim();
    } catch {
      tenantCode = "tenant";
    }
    downloadJson(`role-permissions-${tenantCode}-${roleCode}.json`, payload);
    successMessage.value = "Role permissions have been exported.";
    successSnackbar.value = true;
  } catch (error: any) {
    formError.value = error?.message || "Failed to export role permissions.";
  } finally {
    isExporting.value = false;
  }
};

const openImportPicker = () => {
  if (isImporting.value) return;
  importFileInput.value?.click();
};

const onImportFile = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  try {
    pendingImportPayload.value = await file.text();
    importError.value = "";
    importDialog.value = true;
  } catch {
    formError.value = "Failed to read the permission backup file.";
  }
};

const confirmImport = async () => {
  const id = Number(role.value?.id);
  if (!Number.isFinite(id) || !pendingImportPayload.value) {
    importError.value = "Failed to import role permissions.";
    return;
  }
  isImporting.value = true;
  importError.value = "";
  try {
    const response = await importOneRolePermissions(id, pendingImportPayload.value);
    if (!response.data?.rolesImportRolePermissions) {
      throw new Error("Failed to import role permissions.");
    }
    const roleRes = await getRoleById(id);
    const detail = roleRes.data?.rolesFindOne;
    if (!detail) {
      throw new Error("Role not found.");
    }
    applyLoadedPermissions(detail);
    importDialog.value = false;
    pendingImportPayload.value = "";
    importError.value = "";
    successMessage.value = "Role permissions have been imported for the active tenant.";
    successSnackbar.value = true;
  } catch (error: any) {
    importError.value = error?.message || "Failed to import role permissions.";
  } finally {
    isImporting.value = false;
  }
};

const reloadSavedPermissions = async (id: number) => {
  const roleRes = await getRoleById(id);
  const detail = roleRes.data?.rolesFindOne;
  if (!detail) {
    throw new Error("Role not found.");
  }
  applyLoadedPermissions(detail);
};

const save = async () => {
  const id = Number(role.value?.id);
  if (!Number.isFinite(id)) return;
  isSaving.value = true;
  formError.value = "";
  saveErrorDialog.value = false;
  try {
    const res = await assignRolePermissions(id, selectedIds.value);
    if (!res.data?.rolesAssignPermissions?.id) {
      throw new Error("Failed to save role permissions.");
    }
    try {
      await reloadSavedPermissions(id);
    } catch (reloadError: any) {
      formError.value = reloadError?.message || "Failed to load permissions.";
      baselineIds.value = [...selectedIds.value];
    }
    successMessage.value = "Role permissions have been updated for the active tenant.";
    successSnackbar.value = true;
  } catch (error: any) {
    saveErrorTitle.value = "Failed to save permissions";
    saveErrorMessage.value = error?.message || "Failed to save permissions.";
    saveErrorDialog.value = true;
  } finally {
    isSaving.value = false;
  }
};

const openSaveAllDialog = () => {
  if (isSaving.value) return;
  saveAllError.value = "";
  saveAllDialog.value = true;
};

const confirmSaveAll = async () => {
  const id = Number(role.value?.id);
  if (!Number.isFinite(id)) {
    saveAllError.value = "Failed to save role permissions.";
    return;
  }
  isSaving.value = true;
  saveAllError.value = "";
  try {
    const res = await assignRolePermissionsForAllTenants(id, selectedIds.value);
    if (!res.data?.rolesAssignPermissionsForAllTenants?.id) {
      throw new Error("Failed to save role permissions.");
    }
    saveAllDialog.value = false;
    try {
      await reloadSavedPermissions(id);
    } catch (reloadError: any) {
      formError.value = reloadError?.message || "Failed to load permissions.";
      baselineIds.value = [...selectedIds.value];
    }
    successMessage.value = "Role permissions have been updated for every tenant.";
    successSnackbar.value = true;
  } catch (error: any) {
    saveAllError.value = error?.message || "Failed to save permissions.";
  } finally {
    isSaving.value = false;
  }
};

onMounted(async () => {
  const id = Number(props.recordId);
  if (!Number.isFinite(id)) {
    formError.value = "Role not found.";
    isLoading.value = false;
    return;
  }
  try {
    const codes = await getCurrentUserPermissionCodes();
    canManage.value = isSuperAdminPermissionSet(codes);
    if (!canManage.value && !hasPermission(codes, "permissions.read")) {
      formError.value = "You do not have permission to view role permissions.";
      return;
    }
    const [permRes, roleRes] = await Promise.all([getPermissionsFindAll(), getRoleById(id)]);
    const detail = roleRes.data?.rolesFindOne;
    if (!detail) {
      throw new Error("Role not found.");
    }
    role.value = detail;
    allPermissions.value = (permRes.data?.permissionsFindAll ?? []) as PermissionRow[];
    applyLoadedPermissions(detail);
    formReady.value = true;
  } catch (error: any) {
    formError.value = error?.message || "Failed to load permissions.";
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
      <v-breadcrumbs :items="breadcrumbs" class="record-form-crumbs pa-0 flex-shrink-0" density="compact">
        <template #divider>
          <span class="text-medium-emphasis">/</span>
        </template>
      </v-breadcrumbs>
    </div>

    <v-card-text class="pa-0">
      <input
        ref="importFileInput"
        type="file"
        accept="application/json,.json"
        class="d-none"
        @change="onImportFile"
      />
      <div class="pa-6 pb-0">
        <v-alert v-if="formError" type="error" variant="tonal" density="compact" class="mb-4" rounded="md">
          {{ formError }}
        </v-alert>
        <v-skeleton-loader v-if="isLoading" type="article, actions" />
      </div>

      <template v-if="!isLoading && formReady">
        <v-tabs
          v-model="assignTab"
          bg-color="transparent"
          min-height="70"
          height="70"
          color="primary"
          show-arrows
        >
          <v-tab value="resources" class="text-none">
            <v-icon class="mr-2" size="20">mdi-folder-outline</v-icon>
            Resources ({{ tabCounts.resources }})
          </v-tab>
          <v-tab value="pages" class="text-none">
            <v-icon class="mr-2" size="20">mdi-file-document-outline</v-icon>
            Pages ({{ tabCounts.pages }})
          </v-tab>
          <v-tab value="widgets" class="text-none">
            <v-icon class="mr-2" size="20">mdi-widgets-outline</v-icon>
            Widgets ({{ tabCounts.widgets }})
          </v-tab>
          <v-tab value="other" class="text-none">
            <v-icon class="mr-2" size="20">mdi-shield-account-outline</v-icon>
            Other permissions ({{ tabCounts.other }})
          </v-tab>
        </v-tabs>
        <v-divider />

        <div class="pa-sm-6 pa-4">
          <div v-if="groupedByResource.length === 0" class="text-medium-emphasis py-8 text-center">
            {{ emptyTabMessage }}
          </div>
          <v-row v-else dense>
            <v-col v-for="[resKey, perms] in groupedByResource" :key="resKey" cols="12" md="6">
              <v-sheet border rounded="lg" class="h-100 d-flex flex-column overflow-hidden">
                <div class="px-4 py-3 bg-surface border-b">
                  <div class="text-subtitle-1 font-weight-semibold text-truncate">
                    {{ resourceTitle(resKey) }}
                  </div>
                </div>
                <div class="px-4 py-3 flex-grow-1">
                  <button
                    v-if="canManage"
                    type="button"
                    class="text-primary text-body-2 font-weight-medium mb-3 text-decoration-underline bg-transparent border-0 pa-0 cursor-pointer"
                    @click="toggleSelectAllResource(perms)"
                  >
                    {{ allSelectedForResource(perms) ? "Clear all" : "Select all" }}
                  </button>
                  <v-row dense>
                    <v-col v-for="p in perms" :key="p.id" cols="12" sm="6" md="4">
                      <v-checkbox
                        density="compact"
                        hide-details
                        color="primary"
                        :model-value="isSelected(p.id)"
                        :label="permissionLabel(p)"
                        :disabled="!canManage"
                        @update:model-value="(v) => togglePermission(p.id, v as boolean)"
                      />
                    </v-col>
                  </v-row>
                </div>
              </v-sheet>
            </v-col>
          </v-row>
        </div>
      </template>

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
    </v-card-text>

    <v-card-actions v-if="!isLoading" class="pa-5 border-t">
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
        v-if="formReady && canManage"
        variant="tonal"
        color="primary"
        class="rounded-pill px-4"
        :loading="isExporting"
        :disabled="isSaving || isImporting"
        @click="exportPermissions"
      >
        Export
      </v-btn>
      <v-btn
        v-if="formReady && canManage"
        variant="tonal"
        color="primary"
        class="rounded-pill px-4"
        :disabled="isSaving || isExporting || isImporting"
        @click="openImportPicker"
      >
        Import
      </v-btn>
      <v-btn
        v-if="formReady && canManage"
        variant="tonal"
        color="success"
        class="rounded-pill px-4"
        :loading="isSaving && !saveAllDialog"
        :disabled="isSaving || isExporting || isImporting"
        @click="save"
      >
        Save
      </v-btn>
      <v-btn
        v-if="formReady && canManage"
        variant="tonal"
        color="warning"
        class="rounded-pill px-4"
        :disabled="isSaving || isExporting || isImporting"
        @click="openSaveAllDialog"
      >
        Save for all tenants
      </v-btn>
      <v-btn
        v-if="formReady && canManage"
        variant="tonal"
        color="secondary"
        class="rounded-pill px-4"
        :disabled="isSaving"
        @click="resetForm"
      >
        Cancel
      </v-btn>
    </v-card-actions>

    <v-dialog v-model="saveAllDialog" max-width="520">
      <v-card>
        <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">
          Save for all tenants
        </v-card-title>
        <v-card-text class="pa-5">
          <v-alert
            v-if="saveAllError"
            type="error"
            variant="tonal"
            density="compact"
            class="mb-4"
            rounded="md"
          >
            {{ saveAllError }}
          </v-alert>
          This writes the selected permissions for
          <strong>{{ role?.name || role?.code || "this role" }}</strong>
          to every tenant.
        </v-card-text>
        <v-card-actions class="pa-5 border-t">
          <v-spacer />
          <v-btn
            color="warning"
            variant="tonal"
            class="px-4 rounded-pill"
            :loading="isSaving"
            @click="confirmSaveAll"
          >
            Save for all tenants
          </v-btn>
          <v-btn
            color="secondary"
            variant="tonal"
            class="px-4 rounded-pill"
            :disabled="isSaving"
            @click="saveAllDialog = false"
          >
            Close
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="importDialog" max-width="520">
      <v-card>
        <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">
          Import permissions
        </v-card-title>
        <v-card-text class="pa-5">
          <v-alert
            v-if="importError"
            type="error"
            variant="tonal"
            density="compact"
            class="mb-4"
            rounded="md"
          >
            {{ importError }}
          </v-alert>
          This replaces permissions for
          <strong>{{ role?.name || role?.code || "this role" }}</strong>
          on the active tenant.
        </v-card-text>
        <v-card-actions class="pa-5 border-t">
          <v-spacer />
          <v-btn
            color="warning"
            variant="tonal"
            class="px-4 rounded-pill"
            :loading="isImporting"
            @click="confirmImport"
          >
            Import
          </v-btn>
          <v-btn
            color="secondary"
            variant="tonal"
            class="px-4 rounded-pill"
            :disabled="isImporting"
            @click="importDialog = false"
          >
            Close
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <CommonSaveErrorDialog
      v-model="saveErrorDialog"
      :title="saveErrorTitle"
      :message="saveErrorMessage"
    />
  </v-card>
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
