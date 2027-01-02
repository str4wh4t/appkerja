<script setup lang="ts">
import { onMounted, ref } from "vue";
import {
  exportOneRolePermissions,
  exportRolePermissions,
  getRoles,
  importOneRolePermissions,
  importRolePermissions,
} from "@/services/graphql/roles.service";
import {
  getCurrentUserPermissionCodes,
  hasPermission,
  isSuperAdminPermissionSet,
} from "@/services/graphql/user-permissions.service";

const ROLES_LIST_NOTICE_KEY = "blackpearl:roles-notice";

definePageMeta({
  middleware: ["auth"],
});

type RoleRow = {
  id?: number;
  code?: string;
  name?: string;
  description?: string | null;
  isActive?: boolean;
};

const router = useRouter();
const isLoading = ref(false);
const isSuperAdmin = ref(false);
const canViewPermissions = ref(false);
const isExporting = ref(false);
const isImporting = ref(false);
const importDialog = ref(false);
const pendingImportPayload = ref("");
const pendingImportRole = ref<RoleRow | null>(null);
const importError = ref("");
const importFileInput = ref<HTMLInputElement | null>(null);
const errorMessage = ref("");
const rows = ref<RoleRow[]>([]);
/** Plain table headers: sorting disabled (`rolesFindAll` is not paginated). */
const headers = ref([
  { title: "Actions", key: "actions", sortable: false, align: "center" as const, width: 72 },
  { title: "Code", key: "code", sortable: false },
  { title: "Name", key: "name", sortable: false },
  { title: "Description", key: "description", sortable: false },
  { title: "Status", key: "status", sortable: false },
]);

const successSnackbar = ref(false);
const successMessage = ref("");

const loadRoles = async () => {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const response = await getRoles();
    rows.value = response.data?.rolesFindAll ?? [];
  } catch (error: any) {
    errorMessage.value = error?.message || "Failed to load roles.";
  } finally {
    isLoading.value = false;
  }
};

const goAssign = (row: RoleRow) => {
  const id = Number(row.id);
  if (!Number.isFinite(id) || !canViewPermissions.value) return;
  router.push(`/roles/${id}/permissions`);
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
  if (!isSuperAdmin.value) return;
  isExporting.value = true;
  errorMessage.value = "";
  try {
    const response = await exportRolePermissions();
    const payload = response.data?.rolesExportPermissions;
    if (!payload) {
      throw new Error("Failed to export role permissions.");
    }
    let tenantCode = "tenant";
    try {
      const parsed = JSON.parse(payload) as { tenantCode?: string };
      if (parsed.tenantCode?.trim()) tenantCode = parsed.tenantCode.trim();
    } catch {
      tenantCode = "tenant";
    }
    downloadJson(`role-permissions-${tenantCode}.json`, payload);
    successMessage.value = "Role permissions have been exported.";
    successSnackbar.value = true;
  } catch (error: any) {
    errorMessage.value = error?.message || "Failed to export role permissions.";
  } finally {
    isExporting.value = false;
  }
};

const openImportPicker = () => {
  if (!isSuperAdmin.value || isImporting.value) return;
  pendingImportRole.value = null;
  importFileInput.value?.click();
};

const openRoleImportPicker = (row: RoleRow) => {
  const id = Number(row.id);
  if (!Number.isFinite(id) || !isSuperAdmin.value || isImporting.value) return;
  pendingImportRole.value = row;
  importFileInput.value?.click();
};

const exportRoleRow = async (row: RoleRow) => {
  const id = Number(row.id);
  if (!Number.isFinite(id) || !isSuperAdmin.value) return;
  isExporting.value = true;
  errorMessage.value = "";
  try {
    const response = await exportOneRolePermissions(id);
    const payload = response.data?.rolesExportRolePermissions;
    if (!payload) {
      throw new Error("Failed to export role permissions.");
    }
    let tenantCode = "tenant";
    let roleCode = String(row.code || "role");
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
    errorMessage.value = error?.message || "Failed to export role permissions.";
  } finally {
    isExporting.value = false;
  }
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
    errorMessage.value = "Failed to read the permission backup file.";
  }
};

const confirmImport = async () => {
  if (!pendingImportPayload.value) {
    importError.value = "Failed to import role permissions.";
    return;
  }
  isImporting.value = true;
  importError.value = "";
  try {
    const roleId = Number(pendingImportRole.value?.id);
    if (Number.isFinite(roleId)) {
      const response = await importOneRolePermissions(roleId, pendingImportPayload.value);
      if (!response.data?.rolesImportRolePermissions) {
        throw new Error("Failed to import role permissions.");
      }
      successMessage.value = "Role permissions have been imported for the active tenant.";
    } else {
      const response = await importRolePermissions(pendingImportPayload.value);
      if (!response.data?.rolesImportPermissions) {
        throw new Error("Failed to import role permissions.");
      }
      successMessage.value = "Role permissions have been imported for the active tenant.";
    }
    importDialog.value = false;
    pendingImportPayload.value = "";
    pendingImportRole.value = null;
    importError.value = "";
    successSnackbar.value = true;
    await loadRoles();
  } catch (error: any) {
    importError.value = error?.message || "Failed to import role permissions.";
  } finally {
    isImporting.value = false;
  }
};

onMounted(async () => {
  if (import.meta.client) {
    const notice = sessionStorage.getItem(ROLES_LIST_NOTICE_KEY);
    if (notice) {
      sessionStorage.removeItem(ROLES_LIST_NOTICE_KEY);
      successMessage.value = notice;
      successSnackbar.value = true;
    }
  }
  try {
    const codes = await getCurrentUserPermissionCodes();
    isSuperAdmin.value = isSuperAdminPermissionSet(codes);
    canViewPermissions.value = isSuperAdmin.value || hasPermission(codes, "permissions.read");
  } catch {
    isSuperAdmin.value = false;
    canViewPermissions.value = false;
  }
  await loadRoles();
});
</script>

<template>
  <v-row>
    <v-col cols="12">
      <v-card elevation="10">
        <div class="pa-6 border-b">
          <h3 class="text-h4 font-weight-bold mb-1">Roles</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">
            Global roles list.
            <template v-if="isSuperAdmin">
              Manage permissions per role via Assign permissions. Save updates the active tenant. Save for all tenants updates every tenant. Export and Import use the active tenant, for every role or for one role.
            </template>
            <template v-else-if="canViewPermissions">
              View permissions per role. Only a superadmin can change them.
            </template>
            <template v-else>
              Role permissions can be viewed with the permissions.read permission.
            </template>
          </p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">
            {{ errorMessage }}
          </v-alert>

          <input
            ref="importFileInput"
            type="file"
            accept="application/json,.json"
            class="d-none"
            @change="onImportFile"
          />
          <v-data-table
            class="border rounded-md crud-tbl"
            :headers="headers"
            :items="rows"
            :loading="isLoading"
            item-value="id"
            hide-default-footer
            disable-sort
          >
            <template v-if="isSuperAdmin" #top>
              <v-toolbar flat elevation="0" class="border-bottom px-2 list-toolbar">
                <v-btn
                  color="primary"
                  class="mobile-icon-btn"
                  prepend-icon="mdi-download"
                  variant="tonal"
                  density="compact"
                  height="40"
                  aria-label="Export"
                  :loading="isExporting"
                  :disabled="isImporting"
                  @click="exportPermissions"
                >
                  Export
                </v-btn>
                <v-btn
                  color="primary"
                  class="mobile-icon-btn"
                  prepend-icon="mdi-upload"
                  variant="tonal"
                  density="compact"
                  height="40"
                  aria-label="Import"
                  :disabled="isExporting || isImporting"
                  @click="openImportPicker"
                >
                  Import
                </v-btn>
              </v-toolbar>
            </template>
            <template #item.description="{ item }">
              {{ item.description || "-" }}
            </template>
            <template #item.status="{ item }">
              <span
                class="font-weight-medium"
                :class="{
                  'text-success': Boolean(item.isActive),
                }"
              >
                {{ item.isActive ? "Active" : "Inactive" }}
              </span>
            </template>
            <template #item.actions="{ item }">
              <div class="d-flex align-center justify-center">
                <v-menu v-if="canViewPermissions && item.id" location="bottom end">
                  <template #activator="{ props }">
                    <v-btn icon size="small" variant="text" color="error" v-bind="props">
                      <v-icon size="18">mdi-dots-vertical</v-icon>
                    </v-btn>
                  </template>
                  <v-list density="compact" min-width="168" class="action-menu-compact">
                    <v-list-item density="compact" min-height="30" @click="goAssign(item as RoleRow)">
                      <template #prepend><v-icon size="16" color="primary">mdi-account-details</v-icon></template>
                      <v-list-item-title>{{ isSuperAdmin ? "Assign permissions" : "View permissions" }}</v-list-item-title>
                    </v-list-item>
                    <v-list-item
                      v-if="isSuperAdmin"
                      density="compact"
                      min-height="30"
                      @click="exportRoleRow(item as RoleRow)"
                    >
                      <template #prepend><v-icon size="16" color="primary">mdi-download</v-icon></template>
                      <v-list-item-title>Export</v-list-item-title>
                    </v-list-item>
                    <v-list-item
                      v-if="isSuperAdmin"
                      density="compact"
                      min-height="30"
                      @click="openRoleImportPicker(item as RoleRow)"
                    >
                      <template #prepend><v-icon size="16" color="primary">mdi-upload</v-icon></template>
                      <v-list-item-title>Import</v-list-item-title>
                    </v-list-item>
                  </v-list>
                </v-menu>
                <v-btn
                  v-else
                  icon
                  size="small"
                  variant="text"
                  color="primary"
                  disabled
                  title="You do not have permission to view role permissions"
                >
                  <v-icon size="20">mdi-account-details</v-icon>
                </v-btn>
              </div>
            </template>
            <template #no-data>
              <div class="text-medium-emphasis py-4">No roles to display.</div>
            </template>
          </v-data-table>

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
                <template v-if="pendingImportRole">
                  This replaces permissions for
                  <strong>{{ pendingImportRole.name || pendingImportRole.code || "this role" }}</strong>
                  on the active tenant.
                </template>
                <template v-else>
                  This replaces permissions for the roles listed in the file on the active tenant.
                  Roles that are not in the file stay unchanged.
                </template>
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
      </v-card>
    </v-col>
  </v-row>
</template>
