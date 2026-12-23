<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import {
  createTenant,
  getTenantById,
  updateTenantById,
  type TenantRow,
} from "@/services/graphql/tenants.service";
import {
  getCurrentUserPermissionCodes,
  hasPermission,
} from "@/services/graphql/user-permissions.service";

const props = defineProps<{
  mode: "create" | "edit";
  recordId?: string;
}>();

const router = useRouter();
const isCreate = computed(() => props.mode === "create");
const pageTitle = computed(() => (isCreate.value ? "Create Tenant" : "Update Tenant"));
const pageSubtitle = computed(() =>
  isCreate.value
    ? "Add a tenant. Code is unique in the system."
    : "Update this tenant's code, name, address, and description.",
);
const breadcrumbs = computed(() => [
  { title: "Tenants", to: "/tenants", disabled: false },
  { title: isCreate.value ? "Create" : "Update", disabled: true },
]);

const TENANTS_LIST_PENDING_KEY = "appkerja:tenants-list-pending";
const TENANTS_LIST_NOTICE_KEY = "appkerja:tenants-notice";

const isLoading = ref(false);
const isSaving = ref(false);
const formReady = ref(false);
const formError = ref("");
const successSnackbar = ref(false);
const successMessage = ref("");
const saveErrorDialog = ref(false);
const saveErrorTitle = ref("Failed to save changes");
const saveErrorMessage = ref("");
const allowed = ref(true);
const canView = ref(false);
const formRef = ref<{
  validate: () => Promise<{ valid: boolean }>;
  resetValidation: () => void;
} | null>(null);

type TenantFormState = {
  code: string;
  name: string;
  address: string;
  description: string;
};

const cloneForm = (source: TenantFormState): TenantFormState => ({ ...source });

const form = ref<TenantFormState>({
  code: "",
  name: "",
  address: "",
  description: "",
});
const baseline = ref<TenantFormState>(cloneForm(form.value));

const rememberBaseline = () => {
  baseline.value = cloneForm(form.value);
};

const resetForm = async () => {
  form.value = cloneForm(baseline.value);
  formError.value = "";
  await nextTick();
  formRef.value?.resetValidation();
};

const codeRules = [
  (v: string) => !!String(v || "").trim() || "Code is required",
  (v: string) => String(v || "").trim().length <= 100 || "Code must be at most 100 characters",
  (v: string) =>
    /^[A-Za-z0-9.-]+$/.test(String(v || "").trim()) ||
    "Only letters, numbers, dots, and hyphens. Spaces are not allowed",
];
const nameRules = [
  (v: string) => !!String(v || "").trim() || "Name is required",
  (v: string) => String(v || "").trim().length <= 255 || "Name must be at most 255 characters",
];
const addressRules = [
  (v: string) => String(v || "").trim().length <= 255 || "Address must be at most 255 characters",
];
const descriptionRules = [
  (v: string) =>
    String(v || "").trim().length <= 255 || "Description must be at most 255 characters",
];

const returnToList = async (notice?: string) => {
  if (import.meta.client) {
    sessionStorage.setItem(TENANTS_LIST_PENDING_KEY, "1");
    if (notice) sessionStorage.setItem(TENANTS_LIST_NOTICE_KEY, notice);
  }
  await router.push("/tenants");
};

const goView = async () => {
  const id = String(props.recordId || "").trim();
  if (!id || isCreate.value || !canView.value) return;
  await router.push(`/tenants/${id}`);
};

const loadRecord = async () => {
  if (!props.recordId) {
    formError.value = "Tenant not found.";
    return;
  }
  const response = await getTenantById(props.recordId);
  const detail = response.data?.tenantsFindOne as TenantRow | undefined;
  if (!detail) {
    formError.value = "Tenant not found.";
    return;
  }
  form.value = {
    code: detail.code || "",
    name: detail.name || "",
    address: detail.address || "",
    description: detail.description || "",
  };
};

const submit = async () => {
  const formEl = formRef.value;
  if (formEl) {
    const { valid } = await formEl.validate();
    if (!valid) return;
  }
  isSaving.value = true;
  formError.value = "";
  saveErrorDialog.value = false;
  try {
    if (isCreate.value) {
      await createTenant({
        code: form.value.code.trim(),
        name: form.value.name.trim(),
        address: form.value.address.trim() || undefined,
        description: form.value.description.trim() || undefined,
      });
      await returnToList("Tenant has been created.");
      return;
    }
    if (!props.recordId) return;
    await updateTenantById(props.recordId, {
      code: form.value.code.trim() || undefined,
      name: form.value.name.trim() || undefined,
      address: form.value.address.trim() || undefined,
      description: form.value.description.trim() || undefined,
    });
    try {
      await loadRecord();
      rememberBaseline();
    } catch (reloadError: any) {
      formError.value = reloadError?.message || "Failed to load tenant form.";
    }
    successMessage.value = "Tenant has been updated.";
    successSnackbar.value = true;
  } catch (error: any) {
    const message =
      error?.message || (isCreate.value ? "Failed to create tenant." : "Failed to save changes.");
    if (isCreate.value) {
      formError.value = message;
      return;
    }
    saveErrorTitle.value = "Failed to save changes";
    saveErrorMessage.value = message;
    saveErrorDialog.value = true;
  } finally {
    isSaving.value = false;
  }
};

onMounted(async () => {
  isLoading.value = true;
  formError.value = "";
  try {
    const codes = await getCurrentUserPermissionCodes();
    const needed = isCreate.value ? "tenants.create" : "tenants.update";
    allowed.value = hasPermission(codes, needed);
    canView.value = hasPermission(codes, "tenants.read");
    if (!allowed.value) {
      formError.value = "You do not have permission for this action.";
      return;
    }
    if (!isCreate.value) await loadRecord();
    formReady.value = !formError.value;
    if (formReady.value) rememberBaseline();
  } catch (error: any) {
    formError.value = error?.message || "Failed to load tenant form.";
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

    <v-card-text class="pa-6">
      <v-alert v-if="formError" type="error" variant="tonal" density="compact" class="mb-4" rounded="md">
        {{ formError }}
      </v-alert>
      <v-skeleton-loader v-if="isLoading" type="article, actions" />
      <v-form
        v-else-if="allowed && formReady"
        id="tenant-form"
        ref="formRef"
        validate-on="input lazy"
        @submit.prevent="submit"
      >
        <v-row dense>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.code"
              label="Code"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              hint="Required, max 100 characters. Letters, numbers, . and - only (unique in the system)"
              persistent-hint
              :rules="codeRules"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.name"
              label="Name"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              hint="Required, max 255 characters"
              persistent-hint
              :rules="nameRules"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.address"
              label="Address"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              hint="Optional, max 255 characters"
              persistent-hint
              :rules="addressRules"
            />
          </v-col>
          <v-col cols="12">
            <v-textarea
              v-model="form.description"
              label="Description"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              hint="Optional, max 255 characters"
              persistent-hint
              :rules="descriptionRules"
              rows="2"
            />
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
        form="tenant-form"
        variant="tonal"
        color="success"
        class="rounded-pill px-4"
        :loading="isSaving"
      >
        Save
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
.record-form-crumbs :deep(.v-breadcrumbs-item) {
  padding: 0;
  font-size: 0.875rem;
}

.record-form-crumbs :deep(.v-breadcrumbs-divider) {
  padding: 0 6px;
}
</style>
