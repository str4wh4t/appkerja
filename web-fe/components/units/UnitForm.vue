<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  createUnit,
  getUnitById,
  getUnitsPaginated,
  updateUnitById,
  type UnitRow,
} from "@/services/graphql/units.service";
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
const pageTitle = computed(() => (isCreate.value ? "Create Unit" : "Update Unit"));
const pageSubtitle = computed(() =>
  isCreate.value
    ? "Add a unit in the active tenant. Code is unique within the tenant."
    : "Update this unit's code, name, parent, and active state.",
);
const breadcrumbs = computed(() => [
  { title: "Units", to: "/units", disabled: false },
  { title: isCreate.value ? "Create" : "Update", disabled: true },
]);

const UNITS_LIST_PENDING_KEY = "blackpearl:units-list-pending";
const UNITS_LIST_NOTICE_KEY = "blackpearl:units-notice";

const isLoading = ref(false);
const isSaving = ref(false);
const formReady = ref(false);
const formError = ref("");
const successSnackbar = ref(false);
const successMessage = ref("");
const saveErrorDialog = ref(false);
const saveErrorTitle = ref("Failed to save changes");
const saveErrorMessage = ref("");
const parentOptionsError = ref("");
const parentSearchLoading = ref(false);
const parentSearchQuery = ref("");
const parentSelectItems = ref<Array<{ title: string; value: string }>>([]);
let parentSearchTimer: ReturnType<typeof setTimeout> | null = null;

const formRef = ref<{
  validate: () => Promise<{ valid: boolean }>;
  resetValidation: () => void;
} | null>(null);
const allowed = ref(true);
const canView = ref(false);

type UnitFormState = {
  code: string;
  name: string;
  description: string;
  parentId: string | null;
  isActive: boolean;
};

const cloneForm = (source: UnitFormState): UnitFormState => ({ ...source });

const form = ref<UnitFormState>({
  code: "",
  name: "",
  description: "",
  parentId: null,
  isActive: true,
});
const baseline = ref<UnitFormState>(cloneForm(form.value));

const rememberBaseline = () => {
  baseline.value = cloneForm(form.value);
};

const resetForm = async () => {
  form.value = cloneForm(baseline.value);
  formError.value = "";
  parentSearchQuery.value = "";
  await nextTick();
  formRef.value?.resetValidation();
  await refreshParentItems("");
};

const codeRules = [
  (v: string) => !!String(v || "").trim() || "Code is required",
  (v: string) => String(v || "").trim().length <= 50 || "Code must be at most 50 characters",
  (v: string) =>
    /^[A-Za-z0-9.-]+$/.test(String(v || "").trim()) ||
    "Only letters, numbers, dots, and hyphens. Spaces are not allowed",
];
const nameRules = [
  (v: string) => !!String(v || "").trim() || "Name is required",
  (v: string) => String(v || "").trim().length <= 100 || "Name must be at most 100 characters",
];
const returnToList = async (notice?: string) => {
  if (import.meta.client) {
    sessionStorage.setItem(UNITS_LIST_PENDING_KEY, "1");
    if (notice) sessionStorage.setItem(UNITS_LIST_NOTICE_KEY, notice);
  }
  await router.push("/units");
};

const goView = async () => {
  const id = String(props.recordId || "").trim();
  if (!id || isCreate.value || !canView.value) return;
  await router.push(`/units/${id}`);
};

const effectiveParentApiSearch = (raw: string) => {
  const query = String(raw ?? "").trim();
  if (!query || !form.value.parentId) return query;
  const known = parentSelectItems.value.find((item) => item.value === form.value.parentId)?.title;
  if (known && query === known) return "";
  return query;
};

const refreshParentItems = async (search: string) => {
  parentOptionsError.value = "";
  parentSearchLoading.value = true;
  const query = String(search ?? "").trim();
  const excludeUnitId = isCreate.value ? undefined : props.recordId;
  const preserve = form.value.parentId;
  try {
    const res = await getUnitsPaginated(1, 100, query, "code", false, false);
    const fromApi = (res.data?.unitsFindAllPaginated?.data ?? []) as UnitRow[];
    const items = fromApi
      .filter((unit) => unit?.id && String(unit.id) !== String(excludeUnitId || ""))
      .sort((a, b) =>
        String(a.code || "").localeCompare(String(b.code || ""), undefined, { sensitivity: "base" }),
      )
      .map((unit) => ({
        title: `${unit.code} — ${unit.name}`,
        value: String(unit.id),
      }));

    if (
      preserve &&
      String(preserve) !== String(excludeUnitId || "") &&
      !items.some((item) => item.value === preserve)
    ) {
      try {
        const one = await getUnitById(preserve);
        const unit = one.data?.unitsFindOne as UnitRow | undefined;
        if (unit?.id && String(unit.id) !== String(excludeUnitId || "")) {
          items.unshift({
            title: `${unit.code} — ${unit.name}`,
            value: String(unit.id),
          });
        }
      } catch {
        // Keep the list when the selected parent cannot be loaded.
      }
    }
    parentSelectItems.value = items;
  } catch (error: any) {
    parentOptionsError.value = error?.message || "Failed to load parent list.";
    parentSelectItems.value = [];
  } finally {
    parentSearchLoading.value = false;
  }
};

const loadRecord = async () => {
  if (!props.recordId) {
    formError.value = "Unit not found.";
    return;
  }
  const response = await getUnitById(props.recordId);
  const detail = response.data?.unitsFindOne as UnitRow | undefined;
  if (!detail) {
    formError.value = "Unit not found.";
    return;
  }
  form.value = {
    code: detail.code || "",
    name: detail.name || "",
    description: detail.description || "",
    parentId: detail.parentId ? String(detail.parentId) : null,
    isActive: Boolean(detail.isActive),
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
      await createUnit({
        code: form.value.code.trim(),
        name: form.value.name.trim(),
        description: form.value.description.trim() || undefined,
        parentId: form.value.parentId || undefined,
        isActive: form.value.isActive,
      });
      await returnToList("Unit has been created.");
      return;
    }
    if (!props.recordId) return;
    await updateUnitById(props.recordId, {
      code: form.value.code.trim() || undefined,
      name: form.value.name.trim() || undefined,
      description: form.value.description.trim() || undefined,
      parentId: form.value.parentId ?? null,
      isActive: form.value.isActive,
    });
    try {
      await loadRecord();
      await refreshParentItems("");
      rememberBaseline();
    } catch (reloadError: any) {
      formError.value = reloadError?.message || "Failed to load unit form.";
    }
    successMessage.value = "Unit has been updated.";
    successSnackbar.value = true;
  } catch (error: any) {
    const message = error?.message || (isCreate.value ? "Failed to create unit." : "Failed to save changes.");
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

watch(parentSearchQuery, () => {
  if (!formReady.value) return;
  if (parentSearchTimer) clearTimeout(parentSearchTimer);
  parentSearchTimer = setTimeout(() => {
    void refreshParentItems(effectiveParentApiSearch(parentSearchQuery.value));
  }, 350);
});

onMounted(async () => {
  isLoading.value = true;
  formError.value = "";
  try {
    const codes = await getCurrentUserPermissionCodes();
    const needed = isCreate.value ? "units.create" : "units.update";
    allowed.value = hasPermission(codes, needed);
    canView.value = hasPermission(codes, "units.read");
    if (!allowed.value) {
      formError.value = "You do not have permission for this action.";
      return;
    }
    if (!isCreate.value) await loadRecord();
    formReady.value = !formError.value;
    if (formReady.value) {
      await refreshParentItems("");
      rememberBaseline();
    }
  } catch (error: any) {
    formError.value = error?.message || "Failed to load unit form.";
  } finally {
    isLoading.value = false;
  }
});

onBeforeUnmount(() => {
  if (parentSearchTimer) clearTimeout(parentSearchTimer);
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
        id="unit-form"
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
              hint="Required, max 50 characters. Letters, numbers, . and - only (unique per tenant)"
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
              hint="Required, max 100 characters"
              persistent-hint
              :rules="nameRules"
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
              hint="Optional"
              persistent-hint
              rows="2"
            />
          </v-col>
          <v-col cols="12">
            <v-alert
              v-if="parentOptionsError"
              type="warning"
              variant="tonal"
              density="compact"
              class="mb-3"
            >
              {{ parentOptionsError }}
            </v-alert>
            <v-autocomplete
              v-model="form.parentId"
              v-model:search="parentSearchQuery"
              label="Parent unit"
              :items="parentSelectItems"
              item-title="title"
              item-value="value"
              placeholder="Search code, name, or description…"
              color="primary"
              variant="outlined"
              density="compact"
              clearable
              hide-details="auto"
              hide-no-data
              no-filter
              hint="Optional — leave empty for a root unit"
              persistent-hint
              :loading="parentSearchLoading"
            />
          </v-col>
          <v-col cols="12" md="6" class="d-flex align-center">
            <fieldset class="form-switch-fieldset form-switch-fieldset--compact">
              <legend>Active</legend>
              <div class="form-switch-fieldset__row">
                <v-switch
                  v-model="form.isActive"
                  color="primary"
                  density="compact"
                  hide-details
                  inset
                  :ripple="false"
                  class="form-switch-fieldset__switch"
                />
                <span class="form-switch-fieldset__state">{{ form.isActive ? "Yes" : "No" }}</span>
              </div>
            </fieldset>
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
        form="unit-form"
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
