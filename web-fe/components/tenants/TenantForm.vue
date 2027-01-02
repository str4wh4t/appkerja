<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import { faInstagram, faXTwitter, faFacebook, faYoutube, faTiktok } from "@fortawesome/free-brands-svg-icons";
import EntityFormSectionHeader from "@/components/common/EntityFormSectionHeader.vue";
import {
  createTenant,
  deleteTenantBrandLogo,
  deleteTenantBrandLogoHorizontal,
  getTenantById,
  updateTenantById,
  uploadTenantBrandLogo,
  uploadTenantBrandLogoHorizontal,
  type TenantRow,
} from "@/services/graphql/tenants.service";
import TenantBrandLogoField from "@/components/tenants/TenantBrandLogoField.vue";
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
    : "Update this tenant's name, description, and public site identity. Tenant code is immutable.",
);
const breadcrumbs = computed(() => [
  { title: "Tenants", to: "/tenants", disabled: false },
  { title: isCreate.value ? "Create" : "Update", disabled: true },
]);

const TENANTS_LIST_PENDING_KEY = "blackpearl:tenants-list-pending";
const TENANTS_LIST_NOTICE_KEY = "blackpearl:tenants-notice";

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
  description: string;
  siteName: string;
  siteDescription: string;
  siteInstagramHandle: string;
  siteXHandle: string;
  siteFacebookHandle: string;
  siteYouTubeHandle: string;
  siteTikTokHandle: string;
  publicContactPhone: string;
  publicContactEmail: string;
  publicContactAddress: string;
};

const cloneForm = (source: TenantFormState): TenantFormState => ({ ...source });

const form = ref<TenantFormState>({
  code: "",
  name: "",
  description: "",
  siteName: "",
  siteDescription: "",
  siteInstagramHandle: "",
  siteXHandle: "",
  siteFacebookHandle: "",
  siteYouTubeHandle: "",
  siteTikTokHandle: "",
  publicContactPhone: "",
  publicContactEmail: "",
  publicContactAddress: "",
});
const runtimeConfig = useRuntimeConfig();
const brandLogoFile = ref<File | null>(null);
const brandLogoFileError = ref("");
const brandLogoUrl = ref<string | null>(null);
const removeBrandLogoPending = ref(false);
const faviconRenditions = ref<Array<{ size: number; url: string }>>([]);
const brandLogoHorizontalFile = ref<File | null>(null);
const brandLogoHorizontalFileError = ref("");
const brandLogoHorizontalUrl = ref<string | null>(null);
const removeBrandLogoHorizontalPending = ref(false);
const logoHorizontalRenditions = ref<Array<{ width: number; height: number; url: string }>>([]);
const createdTenantId = ref<string | null>(null);
const baseline = ref<TenantFormState>(cloneForm(form.value));

const rememberBaseline = () => {
  baseline.value = cloneForm(form.value);
};

const resetForm = async () => {
  form.value = cloneForm(baseline.value);
  brandLogoFile.value = null;
  brandLogoFileError.value = "";
  removeBrandLogoPending.value = false;
  brandLogoHorizontalFile.value = null;
  brandLogoHorizontalFileError.value = "";
  removeBrandLogoHorizontalPending.value = false;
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
const descriptionRules = [
  (v: string) =>
    String(v || "").trim().length <= 255 || "Description must be at most 255 characters",
];
const socialHandleRules = (platform: string, maxLength: number, pattern: RegExp) => [
  (value: string) => {
    const handle = String(value || '').trim();
    return !handle || handle.length <= maxLength || `${platform} username must be at most ${maxLength} characters`;
  },
  (value: string) => {
    const handle = String(value || '').trim();
    return !handle || pattern.test(handle) || `Enter a valid ${platform} username`;
  },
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
  brandLogoUrl.value = detail.logoUrl || null;
  removeBrandLogoPending.value = false;
  faviconRenditions.value = detail.faviconRenditions || [];
  brandLogoHorizontalUrl.value = detail.logoHorizontalUrl || null;
  removeBrandLogoHorizontalPending.value = false;
  logoHorizontalRenditions.value = detail.logoHorizontalRenditions || [];
  form.value = {
    code: detail.code || "",
    name: detail.name || "",
    description: detail.description || "",
    siteName: detail.siteName || "",
    siteDescription: detail.siteDescription || "",
    siteInstagramHandle: detail.siteInstagramHandle || "",
    siteXHandle: detail.siteXHandle || "",
    siteFacebookHandle: detail.siteFacebookHandle || "",
    siteYouTubeHandle: detail.siteYouTubeHandle || "",
    siteTikTokHandle: detail.siteTikTokHandle || "",
    publicContactPhone: detail.publicContactPhone || "",
    publicContactEmail: detail.publicContactEmail || "",
    publicContactAddress: detail.publicContactAddress || "",
  };
};

const uploadBrandLogo = async (id: string) => {
  if (!brandLogoFile.value) return;
  const endpoint = String(runtimeConfig.public.graphqlEndpoint ?? "").trim();
  if (!endpoint) throw new Error("GraphQL endpoint is not configured.");
  const token = import.meta.client ? localStorage.getItem("accessToken") : null;
  const result = await uploadTenantBrandLogo(endpoint, token, id, brandLogoFile.value);
  const data = result.data?.tenantsBrandLogoUpload;
  if (!data) throw new Error("The tenant logo upload did not return an updated tenant.");
  brandLogoUrl.value = data.logoUrl;
  faviconRenditions.value = data.faviconRenditions;
  brandLogoFile.value = null;
  removeBrandLogoPending.value = false;
};

const deleteBrandLogo = async (id: string) => {
  if (!removeBrandLogoPending.value) return;
  const result = await deleteTenantBrandLogo(id);
  const data = result.data?.tenantsBrandLogoDelete;
  if (!data) throw new Error("The tenant logo could not be removed.");
  brandLogoUrl.value = data.logoUrl;
  faviconRenditions.value = data.faviconRenditions;
  removeBrandLogoPending.value = false;
};

const uploadBrandLogoHorizontal = async (id: string) => {
  if (!brandLogoHorizontalFile.value) return;
  const endpoint = String(runtimeConfig.public.graphqlEndpoint ?? "").trim();
  if (!endpoint) throw new Error("GraphQL endpoint is not configured.");
  const token = import.meta.client ? localStorage.getItem("accessToken") : null;
  const result = await uploadTenantBrandLogoHorizontal(endpoint, token, id, brandLogoHorizontalFile.value);
  const data = result.data?.tenantsBrandLogoHorizontalUpload;
  if (!data) throw new Error("The tenant horizontal logo upload did not return an updated tenant.");
  brandLogoHorizontalUrl.value = data.logoHorizontalUrl;
  logoHorizontalRenditions.value = data.logoHorizontalRenditions;
  brandLogoHorizontalFile.value = null;
  removeBrandLogoHorizontalPending.value = false;
};

const deleteBrandLogoHorizontal = async (id: string) => {
  if (!removeBrandLogoHorizontalPending.value) return;
  const result = await deleteTenantBrandLogoHorizontal(id);
  const data = result.data?.tenantsBrandLogoHorizontalDelete;
  if (!data) throw new Error("The tenant horizontal logo could not be removed.");
  brandLogoHorizontalUrl.value = data.logoHorizontalUrl;
  logoHorizontalRenditions.value = data.logoHorizontalRenditions;
  removeBrandLogoHorizontalPending.value = false;
};

const submit = async () => {
  if (brandLogoFileError.value || brandLogoHorizontalFileError.value) {
    formError.value = brandLogoFileError.value || brandLogoHorizontalFileError.value;
    saveErrorDialog.value = true;
    return;
  }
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
      if (!createdTenantId.value) {
        const created = await createTenant({
          code: form.value.code.trim(),
          name: form.value.name.trim(),
          description: form.value.description.trim() || undefined,
          siteName: form.value.siteName.trim() || null,
          siteDescription: form.value.siteDescription.trim() || null,
          siteInstagramHandle: form.value.siteInstagramHandle.trim() || null,
          siteXHandle: form.value.siteXHandle.trim() || null,
          siteFacebookHandle: form.value.siteFacebookHandle.trim() || null,
          siteYouTubeHandle: form.value.siteYouTubeHandle.trim() || null,
          siteTikTokHandle: form.value.siteTikTokHandle.trim() || null,
        });
        createdTenantId.value = created.data?.tenantsCreate?.id ?? null;
        if (!createdTenantId.value) throw new Error("Tenant was created without returning its ID.");
      }
      await uploadBrandLogo(createdTenantId.value);
      await uploadBrandLogoHorizontal(createdTenantId.value);
      await returnToList("Tenant has been created.");
      return;
    }
    if (!props.recordId) return;
    await updateTenantById(props.recordId, {
      name: form.value.name.trim() || undefined,
      description: form.value.description.trim() || undefined,
      siteName: form.value.siteName.trim() || null,
      siteDescription: form.value.siteDescription.trim() || null,
      siteInstagramHandle: form.value.siteInstagramHandle.trim() || null,
      siteXHandle: form.value.siteXHandle.trim() || null,
      siteFacebookHandle: form.value.siteFacebookHandle.trim() || null,
      siteYouTubeHandle: form.value.siteYouTubeHandle.trim() || null,
      siteTikTokHandle: form.value.siteTikTokHandle.trim() || null,
      publicContactPhone: form.value.publicContactPhone.trim() || null,
      publicContactEmail: form.value.publicContactEmail.trim() || null,
      publicContactAddress: form.value.publicContactAddress.trim() || null,
    });
    if (brandLogoFile.value) await uploadBrandLogo(props.recordId);
    else await deleteBrandLogo(props.recordId);
    if (brandLogoHorizontalFile.value) await uploadBrandLogoHorizontal(props.recordId);
    else await deleteBrandLogoHorizontal(props.recordId);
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
              :disabled="!isCreate"
              :rules="isCreate ? codeRules : []"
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
          <v-col cols="12"><EntityFormSectionHeader title="Public site identity" hint="Public fields used by the tenant website. Site name falls back to the tenant name; a blank site description stays unset." /></v-col>
          <v-col cols="12" md="6"><v-text-field v-model="form.siteName" label="Site name" variant="outlined" density="compact" maxlength="120" hint="Optional, max 120 characters" persistent-hint /></v-col>
          <v-col cols="12"><v-textarea v-model="form.siteDescription" label="Site description" variant="outlined" density="compact" maxlength="500" rows="2" hint="Optional, max 500 characters" persistent-hint /></v-col>
          <v-col cols="12" class="mt-3"><EntityFormSectionHeader title="Public contact" hint="Optional phone, email, and address shown on the public Contact Us page." /></v-col>
          <v-col cols="12" md="4"><v-text-field v-model="form.publicContactPhone" label="Public phone" variant="outlined" density="compact" maxlength="50" hide-details="auto" /></v-col>
          <v-col cols="12" md="4"><v-text-field v-model="form.publicContactEmail" label="Public email" variant="outlined" density="compact" maxlength="255" hide-details="auto" type="email" /></v-col>
          <v-col cols="12"><v-textarea v-model="form.publicContactAddress" label="Public address" variant="outlined" density="compact" maxlength="500" rows="2" hide-details="auto" /></v-col>
          <v-col cols="12" class="mt-3"><EntityFormSectionHeader title="Brand assets" hint="Upload the tenant's square public logo and optional horizontal logo. Favicon sizes are generated from the square logo. Horizontal-logo sizes are generated from the horizontal logo." /></v-col>
          <v-col cols="12">
            <TenantBrandLogoField
              v-model="brandLogoFile"
              :image-url="removeBrandLogoPending ? '' : brandLogoUrl || ''"
              :disabled="isSaving"
              @validation-error="brandLogoFileError = $event"
              @remove="removeBrandLogoPending = true"
            />
            <div v-if="faviconRenditions.length && !removeBrandLogoPending" class="text-caption text-medium-emphasis mt-1">Generated favicon sizes: {{ faviconRenditions.map((item) => item.size).join(', ') }} px</div>
          </v-col>
          <v-col cols="12">
            <TenantBrandLogoField
              v-model="brandLogoHorizontalFile"
              variant="horizontal"
              :image-url="removeBrandLogoHorizontalPending ? '' : brandLogoHorizontalUrl || ''"
              :disabled="isSaving"
              @validation-error="brandLogoHorizontalFileError = $event"
              @remove="removeBrandLogoHorizontalPending = true"
            />
            <div v-if="logoHorizontalRenditions.length && !removeBrandLogoHorizontalPending" class="text-caption text-medium-emphasis mt-1">Generated horizontal-logo sizes: {{ logoHorizontalRenditions.map((item) => `${item.width}×${item.height}`).join(', ') }} px</div>
          </v-col>
          <v-col cols="12" class="mt-3"><EntityFormSectionHeader title="Social media" hint="Enter a username for each tenant social profile. You may include or omit @." /></v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.siteInstagramHandle" label="Instagram username" hint="Example: @creativejournal" persistent-hint variant="outlined" density="compact" maxlength="31" placeholder="@creativejournal" :rules="socialHandleRules('Instagram', 31, /^@?[A-Za-z0-9._]{1,30}$/)">
              <template #prepend-inner><span class="social-prefix-icon"><FontAwesomeIcon :icon="faInstagram" aria-hidden="true" /></span></template>
            </v-text-field>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.siteXHandle" label="X username" hint="Example: @jhon_doe" persistent-hint variant="outlined" density="compact" maxlength="16" placeholder="@jhon_doe" :rules="socialHandleRules('X', 16, /^@?[A-Za-z0-9_]{1,15}$/)">
              <template #prepend-inner><span class="social-prefix-icon"><FontAwesomeIcon :icon="faXTwitter" aria-hidden="true" /></span></template>
            </v-text-field>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.siteFacebookHandle" label="Facebook username" hint="Example: creator.page" persistent-hint variant="outlined" density="compact" maxlength="51" placeholder="creator.page" :rules="socialHandleRules('Facebook', 51, /^@?[A-Za-z0-9.]{1,50}$/)">
              <template #prepend-inner><span class="social-prefix-icon"><FontAwesomeIcon :icon="faFacebook" aria-hidden="true" /></span></template>
            </v-text-field>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.siteYouTubeHandle" label="YouTube channel username" hint="Example: @learnwithmaya" persistent-hint variant="outlined" density="compact" maxlength="31" placeholder="@learnwithmaya" :rules="socialHandleRules('YouTube', 31, /^@?[A-Za-z0-9._-]{3,30}$/)">
              <template #prepend-inner><span class="social-prefix-icon"><FontAwesomeIcon :icon="faYoutube" aria-hidden="true" /></span></template>
            </v-text-field>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.siteTikTokHandle" label="TikTok username" hint="Example: @brightideas" persistent-hint variant="outlined" density="compact" maxlength="25" placeholder="@brightideas" :rules="socialHandleRules('TikTok', 25, /^@?[A-Za-z0-9._]{2,24}$/)">
              <template #prepend-inner><span class="social-prefix-icon"><FontAwesomeIcon :icon="faTiktok" aria-hidden="true" /></span></template>
            </v-text-field>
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

.social-prefix-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 1.25rem;
  padding-inline-end: 0.75rem;
  margin-inline-end: 0.25rem;
  border-inline-end: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.social-prefix-icon :deep(svg) {
  width: 1rem;
  height: 1rem;
}
</style>
