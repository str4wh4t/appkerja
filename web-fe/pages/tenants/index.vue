<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import DeleteRecordSummary from "@/components/common/DeleteRecordSummary.vue";
import {
  forceDeleteTenantById,
  getTenantsFindAll,
  deleteTenantById,
  restoreTenantById,
  type TenantRow,
} from "@/services/graphql/tenants.service";
import {
  getCurrentUserPermissionCodes,
  hasPermission,
} from "@/services/graphql/user-permissions.service";

definePageMeta({
  middleware: ["auth"],
});

const isLoading = ref(false);
const scopeLoading = ref(false);
const errorMessage = ref("");
const rows = ref<TenantRow[]>([]);
const DEFAULT_TENANT_CODE = "default";
const isProtectedDefaultTenant = (tenant?: Pick<TenantRow, "code"> | null) =>
  tenant?.code === DEFAULT_TENANT_CODE;
const actionLoading = ref(false);
const successSnackbar = ref(false);
const successMessage = ref("");
const errorSnackbar = ref(false);
const errorSnackTitle = ref("");
const errorSnackDescription = ref("");

const showErrorSnack = (title: string, description?: string | null) => {
  errorSnackTitle.value = (title || "Something went wrong").trim();
  errorSnackDescription.value = String(description ?? "").trim();
  errorSnackbar.value = true;
};

const deleteDialog = ref(false);
const forceDeleteDialog = ref(false);
const selectedTenant = ref<TenantRow | null>(null);
const router = useRouter();
const TENANTS_LIST_STATE_KEY = "appkerja:tenants-list";
const TENANTS_LIST_PENDING_KEY = "appkerja:tenants-list-pending";
const TENANTS_LIST_NOTICE_KEY = "appkerja:tenants-notice";
const skipScopeReload = ref(false);

const headers = ref([
  { title: "Actions", key: "actions", sortable: false, align: "center" as const, width: 72 },
  { title: "Code", key: "code", sortable: false },
  { title: "Name", key: "name", sortable: false },
  { title: "Address", key: "address", sortable: false },
  { title: "Description", key: "description", sortable: false },
  { title: "Created", key: "createdAt", sortable: false },
]);

const tenantListScope = ref<"active" | "deleted">("active");
const isDeletedTenantList = computed(() => tenantListScope.value === "deleted");
const permissionCodes = ref<Set<string>>(new Set());
const canCreate = computed(() => hasPermission(permissionCodes.value, "tenants.create"));
const canUpdate = computed(() => hasPermission(permissionCodes.value, "tenants.update"));
const canDelete = computed(() => hasPermission(permissionCodes.value, "tenants.delete"));
const canRestore = computed(() => hasPermission(permissionCodes.value, "tenants.restore"));
const canForceDelete = computed(() =>
  hasPermission(permissionCodes.value, "tenants.force_delete"),
);
const loadTenants = async () => {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const res = await getTenantsFindAll(isDeletedTenantList.value);
    rows.value = (res.data?.tenantsFindAll ?? []) as TenantRow[];
  } catch (error: any) {
    errorMessage.value = error?.message || "Failed to load tenants.";
  } finally {
    isLoading.value = false;
  }
};

const captureTenantsListState = () => {
  if (!import.meta.client) return;
  sessionStorage.setItem(
    TENANTS_LIST_STATE_KEY,
    JSON.stringify({
      scope: tenantListScope.value,
    }),
  );
};

const restoreTenantsListState = () => {
  if (!import.meta.client) return;
  if (sessionStorage.getItem(TENANTS_LIST_PENDING_KEY) !== "1") return;
  sessionStorage.removeItem(TENANTS_LIST_PENDING_KEY);
  try {
    const saved = JSON.parse(sessionStorage.getItem(TENANTS_LIST_STATE_KEY) || "{}") as {
      scope?: "active" | "deleted";
    };
    if (saved.scope === "active" || saved.scope === "deleted") {
      if (saved.scope !== tenantListScope.value) skipScopeReload.value = true;
      tenantListScope.value = saved.scope;
    }
  } catch {
    // Keep the default list when stored state is unreadable.
  }
};

restoreTenantsListState();

watch(tenantListScope, async () => {
  if (skipScopeReload.value) {
    skipScopeReload.value = false;
    return;
  }
  scopeLoading.value = true;
  try {
    await loadTenants();
  } finally {
    scopeLoading.value = false;
  }
});

const goView = (id: string) => {
  if (!id) return;
  captureTenantsListState();
  router.push({
    path: `/tenants/${id}`,
    query: isDeletedTenantList.value ? { trashed: "1" } : undefined,
  });
};

const goCreate = () => {
  captureTenantsListState();
  router.push("/tenants/create");
};

const handleEdit = (id: string) => {
  if (!id) return;
  captureTenantsListState();
  router.push(`/tenants/${id}/edit`);
};

const handleDelete = (id: string) => {
  selectedTenant.value = rows.value.find((r) => String(r.id) === id) ?? null;
  deleteDialog.value = true;
};

const handleForceDeleteOpen = (id: string) => {
  selectedTenant.value = rows.value.find((r) => String(r.id) === id) ?? null;
  forceDeleteDialog.value = true;
};

const handleRestore = async (id: string) => {
  if (!id) return;
  actionLoading.value = true;
  try {
    const res = await restoreTenantById(id);
    if (!res.data?.tenantsRestore?.id) {
      throw new Error("Failed to restore tenant.");
    }
    successMessage.value = "Tenant has been restored.";
    successSnackbar.value = true;
    await loadTenants();
  } catch (error: any) {
    showErrorSnack("Failed to restore tenant", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

const confirmDelete = async () => {
  if (!selectedTenant.value?.id) return;
  actionLoading.value = true;
  try {
    await deleteTenantById(String(selectedTenant.value.id));
    deleteDialog.value = false;
    successMessage.value = "Tenant has been deleted.";
    successSnackbar.value = true;
    await loadTenants();
  } catch (error: any) {
    showErrorSnack("Failed to delete tenant", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

const confirmForceDelete = async () => {
  if (!selectedTenant.value?.id) return;
  actionLoading.value = true;
  try {
    const res = await forceDeleteTenantById(String(selectedTenant.value.id));
    if (!res.data?.tenantsForceDelete) {
      throw new Error("Failed to force delete tenant.");
    }
    forceDeleteDialog.value = false;
    successMessage.value = "Tenant has been permanently deleted.";
    successSnackbar.value = true;
    await loadTenants();
  } catch (error: any) {
    showErrorSnack("Failed to force delete tenant", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

onMounted(async () => {
  if (import.meta.client) {
    const notice = sessionStorage.getItem(TENANTS_LIST_NOTICE_KEY);
    if (notice) {
      sessionStorage.removeItem(TENANTS_LIST_NOTICE_KEY);
      successMessage.value = notice;
      successSnackbar.value = true;
    }
  }
  permissionCodes.value = await getCurrentUserPermissionCodes();
  await loadTenants();
});
</script>

<template>
  <v-row>
    <v-col cols="12">
      <v-card elevation="10">
        <div class="pa-6 border-b">
          <h3 class="text-h4 font-weight-bold mb-1">Tenants</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">
            Full list from <code>tenantsFindAll</code> — no pagination, search, or sorting in the UI.
          </p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">
            {{ errorMessage }}
          </v-alert>

          <div class="d-flex flex-wrap align-center justify-center ga-3 mb-4">
            <v-btn-toggle
              v-model="tenantListScope"
              class="list-scope-toggle"
              mandatory
              variant="outlined"
              color="primary"
            >
              <v-btn value="active" :loading="scopeLoading && tenantListScope === 'active'"> All </v-btn>
              <v-btn
                value="deleted"
                prepend-icon="mdi-delete-outline"
                :loading="scopeLoading && tenantListScope === 'deleted'"
              >
                Trashed
              </v-btn>
            </v-btn-toggle>
          </div>

          <v-data-table
            class="border rounded-md crud-tbl"
            :headers="headers"
            :items="rows"
            :loading="isLoading"
            item-value="id"
            :items-per-page="-1"
            hide-default-footer
          >
            <template #top>
              <v-toolbar flat elevation="0" class="border-bottom px-2 list-toolbar">
                <v-btn
                  v-if="!isDeletedTenantList && canCreate"
                  color="success"
                  class="mobile-icon-btn"
                  prepend-icon="mdi-plus"
                  variant="tonal"
                  density="compact"
                  height="40"
                  aria-label="Create Record"
                  @click="goCreate"
                >
                  Create Record
                </v-btn>
              </v-toolbar>
            </template>

            <template #item.code="{ item }">
              <span
                v-if="hasPermission(permissionCodes, 'tenants.read')"
                class="list-record-link"
                @click="goView(String(item.id || ''))"
              >
                {{ item.code || "—" }}
              </span>
              <span v-else>{{ item.code || "—" }}</span>
            </template>

            <template #item.address="{ item }">
              {{ item.address || "—" }}
            </template>
            <template #item.description="{ item }">
              {{ item.description || "—" }}
            </template>
            <template #item.createdAt="{ item }">
              {{ item.createdAt ? new Date(item.createdAt).toLocaleString() : "—" }}
            </template>

            <template #item.actions="{ item }">
              <div class="d-flex align-center justify-center">
                <v-menu
                  v-if="
                    (isDeletedTenantList && (hasPermission(permissionCodes, 'tenants.read') || canRestore || (canForceDelete && !isProtectedDefaultTenant(item)))) ||
                    (!isDeletedTenantList && (hasPermission(permissionCodes, 'tenants.read') || (canUpdate && !isProtectedDefaultTenant(item)) || (canDelete && !isProtectedDefaultTenant(item))))
                  "
                  location="bottom end"
                >
                  <template #activator="{ props }">
                    <v-btn icon size="small" variant="text" color="error" v-bind="props">
                      <v-icon size="18">mdi-dots-vertical</v-icon>
                    </v-btn>
                  </template>
                  <v-list density="compact" min-width="168" class="action-menu-compact">
                    <template v-if="isDeletedTenantList">
                      <v-list-item
                        v-if="hasPermission(permissionCodes, 'tenants.read')"
                        density="compact"
                        min-height="30"
                        @click="goView(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template>
                        <v-list-item-title>View</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canRestore" density="compact" min-height="30" @click="handleRestore(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="success">mdi-restore</v-icon></template>
                        <v-list-item-title>Restore</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canForceDelete && !isProtectedDefaultTenant(item)" density="compact" min-height="30" @click="handleForceDeleteOpen(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="error">mdi-delete-forever</v-icon></template>
                        <v-list-item-title>Force Delete</v-list-item-title>
                      </v-list-item>
                    </template>
                    <template v-else>
                      <v-list-item
                        v-if="hasPermission(permissionCodes, 'tenants.read')"
                        density="compact"
                        min-height="30"
                        @click="goView(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template>
                        <v-list-item-title>View</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canUpdate && !isProtectedDefaultTenant(item)" density="compact" min-height="30" @click="handleEdit(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="warning">mdi-pencil</v-icon></template>
                        <v-list-item-title>Update</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canDelete && !isProtectedDefaultTenant(item)" density="compact" min-height="30" @click="handleDelete(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="error">mdi-delete</v-icon></template>
                        <v-list-item-title>Delete</v-list-item-title>
                      </v-list-item>
                    </template>
                  </v-list>
                </v-menu>
              </div>
            </template>

            <template #no-data>
              <div class="text-medium-emphasis py-4">No tenants to display.</div>
            </template>
          </v-data-table>

          <v-dialog v-model="deleteDialog" max-width="460">
            <v-card>
              <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Delete Tenant</v-card-title>
              <v-card-text class="pa-5">
                <p class="mb-0">Are you sure you want to delete this item?</p>
                <DeleteRecordSummary
                  class="mt-4"
                  :item="{ label: 'Code', value: selectedTenant?.code || '—' }"
                />
              </v-card-text>
              <v-card-actions class="pa-5 border-t">
                <v-spacer />
                <v-btn
                  color="warning"
                  variant="tonal"
                  class="px-4 rounded-pill"
                  :loading="actionLoading"
                  @click="confirmDelete"
                >
                  Delete
                </v-btn>
                <v-btn
                  color="secondary"
                  variant="tonal"
                  class="px-4 rounded-pill"
                  :disabled="actionLoading"
                  @click="deleteDialog = false"
                >
                  Close
                </v-btn>
              </v-card-actions>
            </v-card>
          </v-dialog>

          <v-dialog v-model="forceDeleteDialog" max-width="560" scrollable>
            <v-card>
              <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Force Delete</v-card-title>
              <v-card-text class="pa-5">
                <p class="mb-0">Are you sure you want to delete this item?</p>
                <DeleteRecordSummary
                  class="mt-4 mb-3"
                  :item="{ label: 'Code', value: selectedTenant?.code || '—' }"
                />
                <p class="text-body-2 text-medium-emphasis mb-0">
                  Data will be removed permanently. Other records referencing this row may be removed
                  if the database uses ON DELETE CASCADE, or the server may reject the operation if
                  references still exist with RESTRICT.
                </p>
              </v-card-text>
              <v-card-actions class="pa-5 border-t">
                <v-spacer />
                <v-btn
                  color="error"
                  variant="tonal"
                  class="px-4 rounded-pill"
                  :loading="actionLoading"
                  @click="confirmForceDelete"
                >
                  Force Delete
                </v-btn>
                <v-btn
                  color="secondary"
                  variant="tonal"
                  class="px-4 rounded-pill"
                  :disabled="actionLoading"
                  @click="forceDeleteDialog = false"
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

          <v-snackbar
            v-model="errorSnackbar"
            location="top right"
            color="error"
            rounded="lg"
            timeout="4000"
            max-width="420"
          >
            <div class="d-flex align-start ga-3">
              <v-icon size="20" class="mt-0">mdi-alert-circle-outline</v-icon>
              <div class="snackbar-error-text">
                <div class="text-body-1 font-weight-medium">{{ errorSnackTitle }}</div>
                <div
                  v-if="errorSnackDescription"
                  class="text-body-2 text-medium-emphasis mt-1"
                >
                  {{ errorSnackDescription }}
                </div>
              </div>
            </div>
          </v-snackbar>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>
</template>

<style scoped>
.snackbar-error-text {
  max-width: 340px;
  word-break: break-word;
}

.action-menu-compact :deep(.v-list-item-title) {
  font-size: 0.8125rem;
  line-height: 1.2;
}
</style>
