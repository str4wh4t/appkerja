<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import DeleteRecordSummary from "@/components/common/DeleteRecordSummary.vue";
import {
  forceDeleteUnitById,
  getUnitsPaginated,
  deleteUnitById,
  restoreUnitById,
  type UnitRow,
} from "@/services/graphql/units.service";
import {
  getCurrentUserPermissionCodes,
  hasAnyPermission,
  hasPermission,
} from "@/services/graphql/user-permissions.service";
import { isAllowedPageSize } from "@/utils/page-size";

definePageMeta({
  middleware: ["auth"],
});

const isLoading = ref(false);
const scopeLoading = ref(false);
const errorMessage = ref("");
const rows = ref<UnitRow[]>([]);
const page = ref(1);
const limit = ref(10);
const total = ref(0);
const tableSearch = ref("");
const sortBy = ref("createdAt");
const descending = ref(true);
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const actionLoading = ref(false);
const router = useRouter();
const UNITS_LIST_STATE_KEY = "appkerja:units-list";
const UNITS_LIST_PENDING_KEY = "appkerja:units-list-pending";
const UNITS_LIST_NOTICE_KEY = "appkerja:units-notice";
const skipScopeReload = ref(false);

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
const selectedUnit = ref<UnitRow | null>(null);

const codeByUnitId = ref<Record<string, string>>({});

const headers = ref([
  { title: "Actions", key: "actions", sortable: false, align: "center" as const, width: 72 },
  { title: "Code", key: "code" },
  { title: "Name", key: "name" },
  { title: "Parent", key: "parentLabel", sortable: false },
  { title: "Active", key: "isActive", sortable: false },
]);

const unitListScope = ref<"active" | "deleted">("active");
const isDeletedUnitList = computed(() => unitListScope.value === "deleted");
const permissionCodes = ref<Set<string>>(new Set());
const canCreate = computed(() => hasPermission(permissionCodes.value, "units.create"));
const canUpdate = computed(() => hasPermission(permissionCodes.value, "units.update"));
const canDelete = computed(() => hasPermission(permissionCodes.value, "units.delete"));
const canRestore = computed(() => hasPermission(permissionCodes.value, "units.restore"));
const canForceDelete = computed(() =>
  hasPermission(permissionCodes.value, "units.force_delete"),
);
const hasAnyActiveAction = computed(() =>
  hasAnyPermission(permissionCodes.value, ["units.read", "units.update", "units.delete"]),
);
const hasAnyDeletedAction = computed(() =>
  hasAnyPermission(permissionCodes.value, [
    "units.read",
    "units.restore",
    "units.force_delete",
  ]),
);

const mergeCodesFromUnits = (units: UnitRow[]) => {
  const next = { ...codeByUnitId.value };
  for (const u of units) {
    if (u?.id) next[u.id] = u.code || "";
  }
  codeByUnitId.value = next;
};

const refreshParentCodes = async () => {
  try {
    const res = await getUnitsPaginated(1, 100, "", "code", false, false);
    const fromApi = (res.data?.unitsFindAllPaginated?.data ?? []) as UnitRow[];
    mergeCodesFromUnits(fromApi);
  } catch {
    // Parent labels fall back to codes already known from the current page.
  }
};

const parentLabel = (row: UnitRow) => {
  if (!row.parentId) return "—";
  return codeByUnitId.value[row.parentId] || "—";
};

const tableRows = computed(() =>
  rows.value.map((u) => ({
    ...u,
    parentLabel: parentLabel(u),
  })),
);

const loadUnits = async () => {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const response = await getUnitsPaginated(
      page.value,
      limit.value,
      String(tableSearch.value || "").trim(),
      sortBy.value,
      descending.value,
      isDeletedUnitList.value,
    );
    const payload = response.data?.unitsFindAllPaginated;
    rows.value = (payload?.data ?? []) as UnitRow[];
    total.value = payload?.total ?? 0;
    mergeCodesFromUnits(rows.value);
  } catch (error: any) {
    errorMessage.value = error?.message || "Failed to load units.";
  } finally {
    isLoading.value = false;
  }
};

const triggerServerSearch = () => {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
  }
  searchDebounceTimer = setTimeout(async () => {
    page.value = 1;
    await loadUnits();
  }, 350);
};

const onTableOptionsUpdate = async (options: {
  page: number;
  itemsPerPage: number;
  sortBy?: Array<{ key: string; order?: "asc" | "desc" }>;
}) => {
  let shouldReload = false;

  const nextPage = Number(options.page || 1);
  if (nextPage !== page.value) {
    page.value = nextPage;
    shouldReload = true;
  }

  const nextLimit = Number(options.itemsPerPage || limit.value);
  if (isAllowedPageSize(nextLimit) && nextLimit !== limit.value) {
    limit.value = nextLimit;
    page.value = 1;
    shouldReload = true;
  }

  const firstSort = options.sortBy?.[0];
  const allowed = ["createdAt", "updatedAt", "code", "name"];
  const rawKey = firstSort?.key || "createdAt";
  const nextSortBy = allowed.includes(rawKey) ? rawKey : "createdAt";
  const nextDescending = firstSort?.order === "desc";
  if (nextSortBy !== sortBy.value || nextDescending !== descending.value) {
    sortBy.value = nextSortBy;
    descending.value = nextDescending;
    shouldReload = true;
  }

  if (shouldReload) {
    await loadUnits();
  }
};

const captureUnitsListState = () => {
  if (!import.meta.client) return;
  sessionStorage.setItem(
    UNITS_LIST_STATE_KEY,
    JSON.stringify({
      page: page.value,
      limit: limit.value,
      search: tableSearch.value,
      sortBy: sortBy.value,
      descending: descending.value,
      scope: unitListScope.value,
    }),
  );
};

const restoreUnitsListState = () => {
  if (!import.meta.client) return;
  if (sessionStorage.getItem(UNITS_LIST_PENDING_KEY) !== "1") return;
  sessionStorage.removeItem(UNITS_LIST_PENDING_KEY);
  try {
    const saved = JSON.parse(sessionStorage.getItem(UNITS_LIST_STATE_KEY) || "{}") as {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      descending?: boolean;
      scope?: "active" | "deleted";
    };
    const nextPage = Number(saved.page || 1);
    const nextLimit = Number(saved.limit || limit.value);
    if (Number.isFinite(nextPage) && nextPage > 0) page.value = nextPage;
    if (isAllowedPageSize(nextLimit)) limit.value = nextLimit;
    if (typeof saved.search === "string") tableSearch.value = saved.search;
    if (saved.sortBy) sortBy.value = saved.sortBy;
    if (typeof saved.descending === "boolean") descending.value = saved.descending;
    if (saved.scope === "active" || saved.scope === "deleted") {
      if (saved.scope !== unitListScope.value) skipScopeReload.value = true;
      unitListScope.value = saved.scope;
    }
  } catch {
    // Keep the default list when stored state is unreadable.
  }
};

restoreUnitsListState();

watch(unitListScope, async () => {
  if (skipScopeReload.value) {
    skipScopeReload.value = false;
    return;
  }
  page.value = 1;
  scopeLoading.value = true;
  try {
    await loadUnits();
  } finally {
    scopeLoading.value = false;
  }
});

const goView = (id: string) => {
  if (!id) return;
  captureUnitsListState();
  router.push({
    path: `/units/${id}`,
    query: isDeletedUnitList.value ? { trashed: "1" } : undefined,
  });
};

const goCreate = () => {
  captureUnitsListState();
  router.push("/units/create");
};

const handleEdit = (id: string) => {
  if (!id) return;
  captureUnitsListState();
  router.push(`/units/${id}/edit`);
};

const handleDelete = (id: string) => {
  selectedUnit.value = rows.value.find((u) => String(u.id) === id) ?? null;
  deleteDialog.value = true;
};

const handleForceDeleteOpen = (id: string) => {
  selectedUnit.value = rows.value.find((u) => String(u.id) === id) ?? null;
  forceDeleteDialog.value = true;
};

const handleRestore = async (id: string) => {
  if (!id) return;
  actionLoading.value = true;
  try {
    const res = await restoreUnitById(id);
    if (!res.data?.unitsRestore?.id) {
      throw new Error("Failed to restore unit.");
    }
    successMessage.value = "Unit has been restored.";
    successSnackbar.value = true;
    await loadUnits();
    await refreshParentCodes();
  } catch (error: any) {
    showErrorSnack("Failed to restore unit", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

const confirmDelete = async () => {
  if (!selectedUnit.value?.id) return;
  actionLoading.value = true;
  try {
    await deleteUnitById(String(selectedUnit.value.id));
    deleteDialog.value = false;
    successMessage.value = "Unit has been deleted.";
    successSnackbar.value = true;
    await loadUnits();
    await refreshParentCodes();
  } catch (error: any) {
    showErrorSnack("Failed to delete unit", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

const confirmForceDelete = async () => {
  if (!selectedUnit.value?.id) return;
  actionLoading.value = true;
  try {
    const res = await forceDeleteUnitById(String(selectedUnit.value.id));
    if (!res.data?.unitsForceDelete) {
      throw new Error("Failed to force delete unit.");
    }
    forceDeleteDialog.value = false;
    successMessage.value = "Unit has been permanently deleted.";
    successSnackbar.value = true;
    await loadUnits();
    await refreshParentCodes();
  } catch (error: any) {
    showErrorSnack("Failed to force delete unit", error?.message);
  } finally {
    actionLoading.value = false;
  }
};

onMounted(async () => {
  if (import.meta.client) {
    const notice = sessionStorage.getItem(UNITS_LIST_NOTICE_KEY);
    if (notice) {
      sessionStorage.removeItem(UNITS_LIST_NOTICE_KEY);
      successMessage.value = notice;
      successSnackbar.value = true;
    }
  }
  permissionCodes.value = await getCurrentUserPermissionCodes();
  await Promise.all([loadUnits(), refreshParentCodes()]);
});

onBeforeUnmount(() => {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
  }
});
</script>

<template>
  <v-row>
    <v-col cols="12">
      <v-card elevation="10">
        <div class="pa-6 border-b">
          <h3 class="text-h4 font-weight-bold mb-1">Units</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">
            Units per tenant: unique code, optional parent hierarchy, and soft delete.
          </p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">
            {{ errorMessage }}
          </v-alert>

          <div class="d-flex flex-wrap align-center justify-center ga-3 mb-4">
            <v-btn-toggle
              v-model="unitListScope"
              class="list-scope-toggle"
              mandatory
              variant="outlined"
              color="primary"
            >
              <v-btn value="active" :loading="scopeLoading && unitListScope === 'active'"> All </v-btn>
              <v-btn
                value="deleted"
                prepend-icon="mdi-delete-outline"
                :loading="scopeLoading && unitListScope === 'deleted'"
              >
                Trashed
              </v-btn>
            </v-btn-toggle>
          </div>

          <v-data-table-server
            class="border rounded-md crud-tbl"
            :headers="headers"
            :items="tableRows"
            :items-length="total"
            :loading="isLoading"
            :items-per-page="limit"
            :page="page"
            item-value="id"
            @update:options="onTableOptionsUpdate"
          >
            <template #top>
              <v-toolbar flat elevation="0" class="border-bottom px-2 list-toolbar">
                <v-text-field
                  v-model="tableSearch"
                  prepend-inner-icon="mdi-magnify"
                  label="Search"
                  single-line
                  hide-details
                  density="compact"
                  variant="outlined"
                  class="list-search-field"
                  clearable
                  @update:model-value="triggerServerSearch"
                />
                <v-btn
                  v-if="!isDeletedUnitList && canCreate"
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
                v-if="hasPermission(permissionCodes, 'units.read')"
                class="list-record-link"
                @click="goView(String(item.id || ''))"
              >
                {{ item.code || "—" }}
              </span>
              <span v-else>{{ item.code || "—" }}</span>
            </template>

            <template #item.isActive="{ item }">
              <span
                class="font-weight-medium"
                :class="{
                  'text-success': item.isActive === true,
                }"
              >
                {{ item.isActive ? "Yes" : "No" }}
              </span>
            </template>

            <template #item.actions="{ item }">
              <div class="d-flex align-center justify-center">
                <v-menu
                  v-if="
                    (isDeletedUnitList && hasAnyDeletedAction) ||
                    (!isDeletedUnitList && hasAnyActiveAction)
                  "
                  location="bottom end"
                >
                  <template #activator="{ props }">
                    <v-btn icon size="small" variant="text" color="error" v-bind="props">
                      <v-icon size="18">mdi-dots-vertical</v-icon>
                    </v-btn>
                  </template>
                  <v-list density="compact" min-width="168" class="action-menu-compact">
                    <template v-if="isDeletedUnitList">
                      <v-list-item
                        v-if="hasPermission(permissionCodes, 'units.read')"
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
                      <v-list-item v-if="canForceDelete" density="compact" min-height="30" @click="handleForceDeleteOpen(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="error">mdi-delete-forever</v-icon></template>
                        <v-list-item-title>Force Delete</v-list-item-title>
                      </v-list-item>
                    </template>
                    <template v-else>
                      <v-list-item
                        v-if="hasPermission(permissionCodes, 'units.read')"
                        density="compact"
                        min-height="30"
                        @click="goView(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template>
                        <v-list-item-title>View</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canUpdate" density="compact" min-height="30" @click="handleEdit(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="warning">mdi-pencil</v-icon></template>
                        <v-list-item-title>Update</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canDelete" density="compact" min-height="30" @click="handleDelete(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="error">mdi-delete</v-icon></template>
                        <v-list-item-title>Delete</v-list-item-title>
                      </v-list-item>
                    </template>
                  </v-list>
                </v-menu>
              </div>
            </template>

            <template #no-data>
              <div class="text-medium-emphasis py-4">No units to display.</div>
            </template>
          </v-data-table-server>

          <v-dialog v-model="deleteDialog" max-width="460">
            <v-card>
              <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Delete Unit</v-card-title>
              <v-card-text class="pa-5">
                <p class="mb-0">Are you sure you want to delete this item?</p>
                <DeleteRecordSummary
                  class="mt-4"
                  :item="{ label: 'Code', value: selectedUnit?.code || '—' }"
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
                  :item="{ label: 'Code', value: selectedUnit?.code || '—' }"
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
