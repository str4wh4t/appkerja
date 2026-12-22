<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import InfoList, { type InfoListItem } from "@/components/common/InfoList.vue";
import { getTenantById } from "@/services/graphql/tenants.service";
import {
  getCurrentUserPermissionCodes,
  hasPermission,
} from "@/services/graphql/user-permissions.service";

const props = defineProps<{
  recordId: string;
  trashed?: boolean;
}>();

const router = useRouter();
const TENANTS_LIST_PENDING_KEY = "appkerja:tenants-list-pending";

type TenantDetail = {
  code?: string;
  name?: string;
  address?: string | null;
  description?: string | null;
  createdAt?: string;
};

const isLoading = ref(true);
const formError = ref("");
const canUpdate = ref(false);
const record = ref<TenantDetail | null>(null);

const pageSubtitle = computed(() => {
  const code = record.value?.code?.trim();
  const name = record.value?.name?.trim();
  if (code && name) return `${code} — ${name}`;
  return code || name || "Tenant details";
});

const breadcrumbs = [
  { title: "Tenants", to: "/tenants", disabled: false },
  { title: "View", disabled: true },
];

const formatWhen = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

const items = computed<InfoListItem[]>(() => [
  { label: "Code", value: record.value?.code?.trim() || "—" },
  { label: "Name", value: record.value?.name?.trim() || "—" },
  { label: "Address", value: record.value?.address?.trim() || "—" },
  { label: "Description", value: record.value?.description?.trim() || "—" },
  { label: "Created", value: formatWhen(record.value?.createdAt) },
]);

const returnToList = async () => {
  if (import.meta.client) sessionStorage.setItem(TENANTS_LIST_PENDING_KEY, "1");
  await router.push("/tenants");
};

const goEdit = () => {
  if (!props.recordId.trim()) return;
  router.push(`/tenants/${props.recordId}/edit`);
};

onMounted(async () => {
  const id = props.recordId.trim();
  if (!id) {
    formError.value = "Tenant not found.";
    isLoading.value = false;
    return;
  }
  try {
    const codes = await getCurrentUserPermissionCodes();
    if (!hasPermission(codes, "tenants.read")) {
      formError.value = "You do not have permission for this action.";
      return;
    }
    canUpdate.value = !props.trashed && hasPermission(codes, "tenants.update");
    const response = await getTenantById(id, props.trashed);
    const detail = response.data?.tenantsFindOne;
    if (!detail) throw new Error("Tenant not found.");
    record.value = detail;
  } catch (error: any) {
    formError.value = error?.message || "Failed to load tenant details.";
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <v-card elevation="10">
    <div class="d-flex align-center justify-space-between flex-wrap ga-3 pa-6 border-b">
      <div class="min-width-0">
        <h3 class="text-h5 font-weight-bold mb-1">Tenant</h3>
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
      <InfoList v-else-if="record" :items="items" />
    </v-card-text>

    <v-card-actions v-if="!isLoading" class="pa-5 border-t ga-2">
      <v-btn variant="tonal" color="secondary" class="rounded-pill px-4" @click="returnToList">
        Back
      </v-btn>
      <v-spacer />
      <v-btn
        v-if="canUpdate && record"
        variant="tonal"
        color="warning"
        class="rounded-pill px-4"
        prepend-icon="mdi-pencil"
        @click="goEdit"
      >
        Update
      </v-btn>
    </v-card-actions>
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
