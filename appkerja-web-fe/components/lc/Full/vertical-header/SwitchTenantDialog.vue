<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  getAuthMyTenants,
  getUserMe,
  setActiveTenant,
} from "@/services/graphql/auth.service";

type TenantRow = {
  id: string;
  code: string;
  name: string;
};

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
}>();

const tenants = ref<TenantRow[]>([]);
const activeTenantId = ref<string | null>(null);
const search = ref("");
const appliedSearch = ref("");
const loading = ref(false);
const switchingId = ref<string | null>(null);
const errorMessage = ref("");

const headers = [
  {
    title: "Actions",
    key: "actions",
    sortable: false,
    align: "center" as const,
    width: 120,
  },
  { title: "Code", key: "code", sortable: false },
  { title: "Name", key: "name", sortable: false },
];

const tenantIdOf = (item: { id?: string; raw?: { id?: string } } | undefined) =>
  String(item?.id || item?.raw?.id || "");

const isActiveTenant = (tenantId: string) =>
  Boolean(tenantId) && tenantId === activeTenantId.value;

const listedTenants = computed(() => {
  const rows = [...tenants.value];
  rows.sort((left, right) => {
    const leftActive = isActiveTenant(left.id) ? 0 : 1;
    const rightActive = isActiveTenant(right.id) ? 0 : 1;
    if (leftActive !== rightActive) return leftActive - rightActive;
    return left.code.localeCompare(right.code);
  });
  return rows;
});

const filteredTenants = computed(() => {
  const query = appliedSearch.value.trim().toLowerCase();
  if (!query) return listedTenants.value;
  return listedTenants.value.filter((tenant) => {
    const code = tenant.code.toLowerCase();
    const name = tenant.name.toLowerCase();
    return code.includes(query) || name.includes(query);
  });
});

const noDataText = computed(() =>
  appliedSearch.value.trim()
    ? "No matching tenant."
    : "No tenant is available.",
);

const close = () => {
  if (switchingId.value) return;
  emit("update:modelValue", false);
};

const onDialogUpdate = (open: boolean) => {
  if (!open && switchingId.value) return;
  emit("update:modelValue", open);
};

const applySearch = () => {
  appliedSearch.value = search.value;
};

const onSearchInput = (value: string | null) => {
  if (!String(value || "").trim()) {
    appliedSearch.value = "";
  }
};

const loadTenants = async () => {
  loading.value = true;
  errorMessage.value = "";
  search.value = "";
  appliedSearch.value = "";
  try {
    const [tenantsRes, meRes] = await Promise.all([getAuthMyTenants(), getUserMe()]);
    tenants.value = (tenantsRes.data?.authMyTenants ?? [])
      .filter(
        (
          tenant,
        ): tenant is {
          id: string;
          code: string;
          name: string;
        } => Boolean(tenant?.id && tenant?.code && tenant?.name),
      )
      .map((tenant) => ({
        id: String(tenant.id),
        code: String(tenant.code),
        name: String(tenant.name),
      }));
    const meId = meRes.data?.usersMe?.activeTenantId;
    activeTenantId.value = meId != null && meId !== "" ? String(meId) : null;
  } catch (error) {
    tenants.value = [];
    activeTenantId.value = null;
    errorMessage.value =
      error instanceof Error ? error.message : "Failed to load tenant list.";
  } finally {
    loading.value = false;
  }
};

const enterTenant = async (tenantId: string) => {
  if (!tenantId || switchingId.value || isActiveTenant(tenantId)) return;
  switchingId.value = tenantId;
  errorMessage.value = "";
  try {
    const res = await setActiveTenant(tenantId);
    const auth = res.data?.authSetActiveTenant;
    if (!auth?.access_token || !auth?.refresh_token) {
      throw new Error("Invalid token response.");
    }
    localStorage.setItem("accessToken", auth.access_token);
    localStorage.setItem("refreshToken", auth.refresh_token);
    window.location.reload();
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : "Failed to switch active tenant.";
    switchingId.value = null;
  }
};

const onRowClick = (
  _event: Event,
  row: { item: { id?: string; raw?: { id?: string } } },
) => {
  const tenantId = tenantIdOf(row.item);
  if (isActiveTenant(tenantId)) return;
  void enterTenant(tenantId);
};

const rowProps = ({
  item,
}: {
  item: { id?: string; raw?: { id?: string } };
}) => {
  const current = isActiveTenant(tenantIdOf(item));
  return {
    class: current
      ? "switch-tenant-row--current"
      : "switch-tenant-row--selectable",
  };
};

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      void loadTenants();
    }
  },
);
</script>

<template>
  <v-dialog
    :model-value="props.modelValue"
    max-width="920"
    scrollable
    :persistent="Boolean(switchingId)"
    @update:model-value="onDialogUpdate"
  >
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white d-flex align-center justify-space-between">
        <span>Switch tenant</span>
        <v-btn
          icon
          variant="text"
          size="small"
          class="text-white"
          aria-label="Close"
          :disabled="Boolean(switchingId)"
          @click="close"
        >
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </v-card-title>
      <v-card-text class="pa-5">
        <div class="list-toolbar-row mb-4">
          <v-text-field
            v-model="search"
            prepend-inner-icon="mdi-magnify"
            label="Search code or name"
            hide-details
            density="compact"
            variant="outlined"
            clearable
            class="list-search-field flex-grow-1"
            :disabled="Boolean(switchingId)"
            @update:model-value="onSearchInput"
            @keyup.enter="applySearch"
          />
          <v-btn
            color="primary"
            variant="tonal"
            height="40"
            :disabled="Boolean(switchingId)"
            @click="applySearch"
          >
            Search
          </v-btn>
        </div>

        <v-alert
          v-if="errorMessage"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-4"
        >
          {{ errorMessage }}
        </v-alert>

        <v-data-table
          class="border rounded-md"
          :headers="headers"
          :items="filteredTenants"
          :loading="loading || Boolean(switchingId)"
          item-value="id"
          hover
          density="compact"
          :items-per-page="10"
          :no-data-text="noDataText"
          :row-props="rowProps"
          @click:row="onRowClick"
        >
          <template #item.actions="{ item }">
            <div class="d-flex align-center justify-center">
              <v-chip
                v-if="isActiveTenant(tenantIdOf(item))"
                size="small"
                color="info"
                variant="tonal"
              >
                Current
              </v-chip>
              <v-btn
                v-else
                size="small"
                variant="tonal"
                color="darkgreen"
                class="mobile-icon-btn"
                prepend-icon="mdi-swap-horizontal"
                aria-label="Switch"
                :loading="switchingId === tenantIdOf(item)"
                :disabled="Boolean(switchingId)"
                @click.stop="enterTenant(tenantIdOf(item))"
              >
                Switch
              </v-btn>
            </div>
          </template>
        </v-data-table>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<style scoped>
:deep(.v-data-table tbody tr.switch-tenant-row--selectable) {
  cursor: pointer;
}

:deep(.v-data-table tbody tr.switch-tenant-row--current) {
  cursor: default;
}
</style>
