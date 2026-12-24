<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import DeleteRecordSummary from "@/components/common/DeleteRecordSummary.vue";
import {
  getUserStatuses,
  getUsersPaginated,
  forceDeleteUserById,
  deleteUserById,
  restoreUserById,
} from "@/services/graphql/users.service";
import { impersonateUser } from "@/services/graphql/auth.service";
import { getRoles } from "@/services/graphql/roles.service";
import {
  getCurrentUserPermissionCodes,
  hasAnyPermission,
  hasPermission,
  isSessionImpersonating,
  isSuperAdminPermissionSet,
  readSessionUserId,
} from "@/services/graphql/user-permissions.service";
import { isAllowedPageSize } from "@/utils/page-size";

definePageMeta({
  middleware: ["auth"],
});

const router = useRouter();
const USERS_LIST_STATE_KEY = "appkerja:users-list";
const USERS_LIST_PENDING_KEY = "appkerja:users-list-pending";
const USERS_LIST_NOTICE_KEY = "appkerja:users-notice";

type UserRow = {
  id?: string;
  username?: string;
  email?: string;
  isEmailVerified?: boolean;
  fullname?: string | null;
  phone?: string | null;
  isEmailVerified?: boolean;
  lastLoginAt?: string | null;
  status?: { name?: string | null } | null;
  roles?: Array<{ id?: number; name?: string; code?: string }> | null;
};

const isLoading = ref(false);
const scopeLoading = ref(false);
const errorMessage = ref("");
const rows = ref<UserRow[]>([]);
const page = ref(1);
const limit = ref(10);
const total = ref(0);
const tableSearch = ref("");
const selectedRoleFilterIds = ref<number[]>([]);
const selectedUserStatusFilterIds = ref<number[]>([]);
const sortBy = ref("createdAt");
const descending = ref(true);
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const actionLoading = ref(false);
const actionError = ref("");
const successSnackbar = ref(false);
const successMessage = ref("");
const skipScopeReload = ref(false);
const deleteDialog = ref(false);
const forceDeleteDialog = ref(false);
const selectedUser = ref<UserRow | null>(null);
const roleOptions = ref<Array<{ title: string; value: number }>>([]);
const statusOptions = ref<Array<{ title: string; value: number }>>([]);
const headers = ref([
  { title: "Actions", key: "actions", sortable: false, align: "center" as const, width: 72 },
  { title: "Name", key: "fullname" },
  { title: "Username", key: "username" },
  { title: "Email", key: "email" },
  { title: "Email verified", key: "isEmailVerified", sortable: false },
  { title: "Status", key: "statusName" },
  { title: "Roles", key: "rolesText", sortable: false },
]);
const activeFilterCount = computed(
  () =>
    (selectedRoleFilterIds.value.length > 0 ? 1 : 0) +
    (selectedUserStatusFilterIds.value.length > 0 ? 1 : 0),
);

/** `active` = not soft-deleted; `deleted` = trashed (soft-deleted). */
const userListScope = ref<"active" | "deleted">("active");
const isDeletedUserList = computed(() => userListScope.value === "deleted");
const permissionCodes = ref<Set<string>>(new Set());
const sessionUserId = ref(readSessionUserId());
const sessionImpersonating = ref(isSessionImpersonating());
const isOwnRecord = (id?: string | null) => {
  const own = sessionUserId.value.trim();
  const target = String(id || "").trim();
  return own !== "" && own === target;
};
const canCreate = computed(() => hasPermission(permissionCodes.value, "users.create"));
const canUpdate = computed(() => hasPermission(permissionCodes.value, "users.update"));
const canDelete = computed(() => hasPermission(permissionCodes.value, "users.delete"));
const canRestore = computed(() => hasPermission(permissionCodes.value, "users.restore"));
const canForceDelete = computed(() =>
  hasPermission(permissionCodes.value, "users.force_delete"),
);
const canImpersonate = computed(() =>
  hasPermission(permissionCodes.value, "users.impersonate") && !sessionImpersonating.value,
);
const canImpersonateRow = (id?: string | null) =>
  canImpersonate.value && !isOwnRecord(id);
const canMoveTenant = computed(() => isSuperAdminPermissionSet(permissionCodes.value));
const canMoveRow = (id?: string | null) => canMoveTenant.value && !isOwnRecord(id);
const hasAnyActiveAction = computed(
  () =>
    hasAnyPermission(permissionCodes.value, [
      "users.read",
      "users.update",
      "users.delete",
    ]) || canImpersonate.value,
);
const hasAnyDeletedAction = computed(() =>
  hasAnyPermission(permissionCodes.value, [
    "users.read",
    "users.restore",
    "users.force_delete",
  ]),
);

const tableRows = computed(() =>
  rows.value.map((user) => ({
    ...user,
    statusName: user.status?.name || "-",
    rolesText: (user.roles || []).map((r) => r.name || "-").join(", ") || "-",
  })),
);

const loadUsers = async () => {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const response = await getUsersPaginated(
      page.value,
      limit.value,
      String(tableSearch.value || "").trim(),
      sortBy.value,
      descending.value,
      selectedRoleFilterIds.value,
      selectedUserStatusFilterIds.value,
      isDeletedUserList.value,
    );
    const payload = response.data?.usersFindAllPaginated;
    rows.value = payload?.data ?? [];
    total.value = payload?.total ?? 0;
  } catch (error: any) {
    errorMessage.value = error?.message || "Failed to load users.";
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
    await loadUsers();
  }, 350);
};

const sanitizeFilterIds = (ids: number[] | null | undefined) =>
  Array.from(
    new Set(
      (ids || [])
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0),
    ),
  );

const onStatusFilterChange = async (value: number[] | null) => {
  selectedUserStatusFilterIds.value = sanitizeFilterIds(value);
  page.value = 1;
  await loadUsers();
};

const onRoleFilterChange = async (value: number[] | null) => {
  selectedRoleFilterIds.value = sanitizeFilterIds(value);
  page.value = 1;
  await loadUsers();
};

const resetFilters = async () => {
  selectedRoleFilterIds.value = [];
  selectedUserStatusFilterIds.value = [];
  page.value = 1;
  await loadUsers();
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
  const nextSortBy = firstSort?.key || "createdAt";
  const nextDescending = firstSort?.order === "desc";
  if (nextSortBy !== sortBy.value || nextDescending !== descending.value) {
    sortBy.value = nextSortBy;
    descending.value = nextDescending;
    shouldReload = true;
  }

  if (shouldReload) {
    await loadUsers();
  }
};

const goView = (id: string) => {
  if (!id) return;
  captureUsersListState();
  router.push({
    path: `/users/${id}`,
    query: isDeletedUserList.value ? { trashed: "1" } : undefined,
  });
};

const goCreate = () => {
  captureUsersListState();
  router.push("/users/create");
};

const handleEdit = (id: string) => {
  if (!id) return;
  captureUsersListState();
  router.push(`/users/${id}/edit`);
};

const handleMoveTenant = (id: string) => {
  if (!id) return;
  captureUsersListState();
  router.push(`/users/${id}/move-tenant`);
};

const canEditRow = (item: UserRow & { statusName?: string | null }) => {
  const statusName = String(item?.statusName ?? item?.status?.name ?? "").trim().toLowerCase();
  return canUpdate.value && statusName !== "inactive" && !isOwnRecord(item?.id);
};

const handleDelete = (id: string) => {
  selectedUser.value = rows.value.find((u) => String(u.id) === id) ?? null;
  actionError.value = "";
  deleteDialog.value = true;
};

const handleForceDeleteOpen = (id: string) => {
  selectedUser.value = rows.value.find((u) => String(u.id) === id) ?? null;
  actionError.value = "";
  forceDeleteDialog.value = true;
};

const captureUsersListState = () => {
  if (!import.meta.client) return;
  sessionStorage.setItem(
    USERS_LIST_STATE_KEY,
    JSON.stringify({
      page: page.value,
      limit: limit.value,
      search: tableSearch.value,
      sortBy: sortBy.value,
      descending: descending.value,
      roleIds: selectedRoleFilterIds.value,
      statusIds: selectedUserStatusFilterIds.value,
      scope: userListScope.value,
    }),
  );
};

const restoreUsersListState = () => {
  if (!import.meta.client) return;
  if (sessionStorage.getItem(USERS_LIST_PENDING_KEY) !== "1") return;
  sessionStorage.removeItem(USERS_LIST_PENDING_KEY);
  try {
    const saved = JSON.parse(sessionStorage.getItem(USERS_LIST_STATE_KEY) || "{}") as {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      descending?: boolean;
      roleIds?: number[];
      statusIds?: number[];
      scope?: "active" | "deleted";
    };
    const nextPage = Number(saved.page || 1);
    const nextLimit = Number(saved.limit || limit.value);
    if (Number.isFinite(nextPage) && nextPage > 0) page.value = nextPage;
    if (isAllowedPageSize(nextLimit)) limit.value = nextLimit;
    if (typeof saved.search === "string") tableSearch.value = saved.search;
    if (saved.sortBy) sortBy.value = saved.sortBy;
    if (typeof saved.descending === "boolean") descending.value = saved.descending;
    if (Array.isArray(saved.roleIds)) selectedRoleFilterIds.value = saved.roleIds.map(Number);
    if (Array.isArray(saved.statusIds)) {
      selectedUserStatusFilterIds.value = saved.statusIds.map(Number);
    }
    if (saved.scope === "active" || saved.scope === "deleted") {
      if (saved.scope !== userListScope.value) skipScopeReload.value = true;
      userListScope.value = saved.scope;
    }
  } catch {
    // Keep the default list when stored state is unreadable.
  }
};

restoreUsersListState();

watch(userListScope, async () => {
  if (skipScopeReload.value) {
    skipScopeReload.value = false;
    return;
  }
  page.value = 1;
  scopeLoading.value = true;
  try {
    await loadUsers();
  } finally {
    scopeLoading.value = false;
  }
});

const handleRestoreUser = async (id: string) => {
  if (!id) return;
  actionLoading.value = true;
  actionError.value = "";
  try {
    const res = await restoreUserById(id);
    if (!res.data?.usersRestore?.id) {
      throw new Error("Failed to restore user.");
    }
    successMessage.value = "User has been restored.";
    successSnackbar.value = true;
    await loadUsers();
  } catch (error: any) {
    actionError.value = error?.message || "Failed to restore user.";
  } finally {
    actionLoading.value = false;
  }
};

const handleImpersonate = async (id: string) => {
  if (!id) return;
  actionLoading.value = true;
  actionError.value = "";
  try {
    const response = await impersonateUser(id);
    const auth = response.data?.usersImpersonate;
    if (!auth?.access_token || !auth?.refresh_token) {
      throw new Error("Impersonation token is invalid.");
    }
    localStorage.setItem("accessToken", auth.access_token);
    localStorage.setItem("refreshToken", auth.refresh_token);
    successMessage.value = "User impersonation started.";
    successSnackbar.value = true;
    window.location.reload();
  } catch (error: any) {
    actionError.value = error?.message || "Failed to impersonate user.";
  } finally {
    actionLoading.value = false;
  }
};

const loadRoleOptions = async () => {
  try {
    const response = await getRoles();
    const roles = response.data?.rolesFindAll || [];
    roleOptions.value = roles
      .filter((role) => role.isActive)
      .map((role) => ({
        title: role.name || "-",
        value: Number(role.id),
      }));
  } catch (error) {
    roleOptions.value = [];
  }
};

const loadStatusOptions = async () => {
  try {
    const response = await getUserStatuses();
    const statuses = response.data?.usersStatusesFindAll || [];
    statusOptions.value = statuses
      .filter((status) => status.isActive)
      .map((status) => ({
        title: status.name || "-",
        value: Number(status.id),
      }));
  } catch (error) {
    statusOptions.value = [];
  }
};

const confirmDelete = async () => {
  if (!selectedUser.value?.id) return;
  actionLoading.value = true;
  actionError.value = "";
  try {
    await deleteUserById(String(selectedUser.value.id));
    deleteDialog.value = false;
    await loadUsers();
  } catch (error: any) {
    actionError.value = error?.message || "Failed to delete user.";
  } finally {
    actionLoading.value = false;
  }
};

const confirmForceDelete = async () => {
  if (!selectedUser.value?.id) return;
  actionLoading.value = true;
  actionError.value = "";
  try {
    const res = await forceDeleteUserById(String(selectedUser.value.id));
    if (!res.data?.usersForceDelete) {
      throw new Error("Failed to force delete user.");
    }
    forceDeleteDialog.value = false;
    successMessage.value = "User has been permanently deleted.";
    successSnackbar.value = true;
    await loadUsers();
  } catch (error: any) {
    actionError.value = error?.message || "Failed to force delete user.";
  } finally {
    actionLoading.value = false;
  }
};

onMounted(async () => {
  sessionUserId.value = readSessionUserId();
  sessionImpersonating.value = isSessionImpersonating();
  if (import.meta.client) {
    const notice = sessionStorage.getItem(USERS_LIST_NOTICE_KEY);
    if (notice) {
      sessionStorage.removeItem(USERS_LIST_NOTICE_KEY);
      successMessage.value = notice;
      successSnackbar.value = true;
    }
  }
  permissionCodes.value = await getCurrentUserPermissionCodes();
  await Promise.all([loadUsers(), loadRoleOptions(), loadStatusOptions()]);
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
          <h3 class="text-h4 font-weight-bold mb-1">Users</h3>
          <p class="text-subtitle-1 text-medium-emphasis mb-0">
            Users for the active tenant context, including roles.
          </p>
        </div>
        <v-card-text class="py-6 px-6">
          <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">
            {{ errorMessage }}
          </v-alert>
          <v-alert
            v-if="actionError"
            type="error"
            variant="tonal"
            class="mb-4"
          >
            {{ actionError }}
          </v-alert>

          <div class="d-flex flex-wrap align-center justify-center ga-3 mb-4">
            <v-btn-toggle
              v-model="userListScope"
              class="list-scope-toggle"
              mandatory
              variant="outlined"
              color="primary"
            >
              <v-btn value="active" :loading="scopeLoading && userListScope === 'active'"> All </v-btn>
              <v-btn
                value="deleted"
                prepend-icon="mdi-delete-outline"
                :loading="scopeLoading && userListScope === 'deleted'"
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
                <v-menu :close-on-content-click="false" location="bottom end" offset="8">
                  <template #activator="{ props: menuProps, isActive }">
                    <v-btn
                      v-bind="menuProps"
                      icon
                      variant="outlined"
                      density="comfortable"
                      class="users-filter-btn"
                      :class="{
                        'users-filter-btn--active': isActive || activeFilterCount > 0,
                      }"
                    >
                      <v-badge
                        v-if="activeFilterCount > 0"
                        :content="String(activeFilterCount)"
                        color="warning"
                        floating
                      >
                        <v-icon size="20">mdi-filter-outline</v-icon>
                      </v-badge>
                      <v-icon v-else size="20">mdi-filter-outline</v-icon>
                    </v-btn>
                  </template>
                  <v-card class="users-filter-panel" rounded="lg" elevation="8" min-width="280">
                    <div class="d-flex align-center justify-space-between px-4 pt-4 pb-2">
                      <span class="text-subtitle-1 font-weight-bold">Filters</span>
                      <button type="button" class="users-filter-reset" @click="resetFilters">
                        Reset
                      </button>
                    </div>
                    <div class="px-4 pb-4">
                      <div class="text-body-2 font-weight-medium mb-1">Status</div>
                      <v-select
                        v-model="selectedUserStatusFilterIds"
                        :items="statusOptions"
                        item-title="title"
                        item-value="value"
                        placeholder="All"
                        hide-details
                        density="compact"
                        variant="outlined"
                        rounded="lg"
                        multiple
                        clearable
                        class="mb-3"
                        @update:model-value="onStatusFilterChange"
                      />
                      <div class="text-body-2 font-weight-medium mb-1">Roles</div>
                      <v-select
                        v-model="selectedRoleFilterIds"
                        :items="roleOptions"
                        item-title="title"
                        item-value="value"
                        placeholder="All"
                        hide-details
                        density="compact"
                        variant="outlined"
                        rounded="lg"
                        multiple
                        clearable
                        @update:model-value="onRoleFilterChange"
                      />
                    </div>
                  </v-card>
                </v-menu>
                <v-btn
                  v-if="!isDeletedUserList && canCreate"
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
            <template #item.fullname="{ item }">
              <span
                v-if="hasPermission(permissionCodes, 'users.read')"
                class="list-record-link"
                @click="goView(String(item.id || ''))"
              >
                {{ item.fullname || "-" }}
              </span>
              <span v-else>{{ item.fullname || "-" }}</span>
            </template>
            <template #item.statusName="{ item }">
              <span
                class="font-weight-medium"
                :class="{
                  'text-success': item.statusName?.toLowerCase() === 'active',
                }"
              >
                {{ item.statusName || "-" }}
              </span>
            </template>
            <template #item.isEmailVerified="{ item }">
              <span
                class="font-weight-medium"
                :class="item.isEmailVerified ? 'text-success' : 'text-warning'"
              >
                {{ item.isEmailVerified ? "Verified" : "Not verified" }}
              </span>
            </template>
            <template #item.actions="{ item }">
              <div class="d-flex align-center justify-center">
                <v-menu
                  v-if="
                    (isDeletedUserList && hasAnyDeletedAction) ||
                    (!isDeletedUserList && hasAnyActiveAction)
                  "
                  location="bottom end"
                >
                  <template #activator="{ props }">
                    <v-btn icon size="small" variant="text" color="error" v-bind="props">
                      <v-icon size="18">mdi-dots-vertical</v-icon>
                    </v-btn>
                  </template>
                  <v-list density="compact" min-width="168" class="action-menu-compact">
                    <template v-if="isDeletedUserList">
                      <v-list-item
                        v-if="hasPermission(permissionCodes, 'users.read')"
                        density="compact"
                        min-height="30"
                        @click="goView(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template>
                        <v-list-item-title>View</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canRestore && !isOwnRecord(item.id)" density="compact" min-height="30" @click="handleRestoreUser(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="success">mdi-restore</v-icon></template>
                        <v-list-item-title>Restore</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canForceDelete && !isOwnRecord(item.id)" density="compact" min-height="30" @click="handleForceDeleteOpen(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="error">mdi-delete-forever</v-icon></template>
                        <v-list-item-title>Force Delete</v-list-item-title>
                      </v-list-item>
                    </template>
                    <template v-else>
                      <v-list-item
                        v-if="hasPermission(permissionCodes, 'users.read')"
                        density="compact"
                        min-height="30"
                        @click="goView(String(item.id || ''))"
                      >
                        <template #prepend><v-icon size="16" color="info">mdi-eye</v-icon></template>
                        <v-list-item-title>View</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canEditRow(item)" density="compact" min-height="30" @click="handleEdit(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="warning">mdi-pencil</v-icon></template>
                        <v-list-item-title>Update</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canMoveRow(item.id)" density="compact" min-height="30" @click="handleMoveTenant(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="darkgreen">mdi-swap-horizontal</v-icon></template>
                        <v-list-item-title>Move tenant</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canImpersonateRow(item.id)" density="compact" min-height="30" @click="handleImpersonate(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="primary">mdi-account-lock-open-outline</v-icon></template>
                        <v-list-item-title>Impersonate</v-list-item-title>
                      </v-list-item>
                      <v-list-item v-if="canDelete && !isOwnRecord(item.id)" density="compact" min-height="30" @click="handleDelete(String(item.id || ''))">
                        <template #prepend><v-icon size="16" color="error">mdi-delete</v-icon></template>
                        <v-list-item-title>Delete</v-list-item-title>
                      </v-list-item>
                    </template>
                  </v-list>
                </v-menu>
              </div>
            </template>
            <template #no-data>
              <div class="text-medium-emphasis py-4">No users to display.</div>
            </template>
          </v-data-table-server>

          <v-dialog v-model="deleteDialog" max-width="460">
            <v-card>
              <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Delete User</v-card-title>
              <v-card-text class="pa-5">
                <p class="mb-0">Are you sure you want to delete this item?</p>
                <DeleteRecordSummary
                  class="mt-4"
                  :item="{ label: 'Username', value: selectedUser?.username || '—' }"
                />
              </v-card-text>
              <v-card-actions class="pa-5 border-t">
                <v-spacer />
                <v-btn color="warning" variant="tonal" class="px-4 rounded-pill" :loading="actionLoading" @click="confirmDelete">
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
                  :item="{ label: 'Username', value: selectedUser?.username || '—' }"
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
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>
</template>

<style scoped>

.users-filter-btn {
  border-color: rgba(var(--v-theme-on-surface), 0.22) !important;
  color: rgba(var(--v-theme-on-surface), 0.7);
}

.users-filter-btn--active {
  border-color: rgb(var(--v-theme-primary)) !important;
  color: rgb(var(--v-theme-primary));
}

.users-filter-panel {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}

.users-filter-reset {
  border: 0;
  background: transparent;
  color: rgb(var(--v-theme-error));
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}

.users-filter-reset:hover {
  text-decoration: underline;
}
</style>
