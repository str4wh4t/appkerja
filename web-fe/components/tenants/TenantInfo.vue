<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import InfoList, { type InfoListItem } from "@/components/common/InfoList.vue";
import EntityFormSectionHeader from "@/components/common/EntityFormSectionHeader.vue";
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
const TENANTS_LIST_PENDING_KEY = "blackpearl:tenants-list-pending";

type TenantDetail = {
  code?: string;
  name?: string;
  description?: string | null;
  publicContactPhone?: string | null;
  publicContactEmail?: string | null;
  publicContactAddress?: string | null;
  siteName?: string | null;
  siteDescription?: string | null;
  logoUrl?: string | null;
  faviconRenditions?: Array<{ size: number; url: string }>;
  logoHorizontalUrl?: string | null;
  logoHorizontalRenditions?: Array<{ width: number; height: number; url: string }>;
  siteInstagramHandle?: string | null;
  siteXHandle?: string | null;
  siteFacebookHandle?: string | null;
  siteYouTubeHandle?: string | null;
  siteTikTokHandle?: string | null;
  createdAt?: string;
};

const isLoading = ref(true);
const formError = ref("");
const canUpdate = ref(false);
const record = ref<TenantDetail | null>(null);
const previewAsset = ref<{ url: string; label: string; width: number; height: number; kind: "logo" | "favicon" | "horizontal" } | null>(null);
const isPreviewDetailsOpen = ref(false);
const isAssetPreviewOpen = computed({
  get: () => previewAsset.value !== null,
  set: (open: boolean) => {
    if (!open) closeAssetPreview();
  },
});

const openAssetPreview = (
  url: string | null | undefined,
  label: string,
  width: number,
  height: number,
  kind: "logo" | "favicon" | "horizontal" = "logo",
) => {
  if (!url) return;
  previewAsset.value = { url, label, width, height, kind };
  isPreviewDetailsOpen.value = false;
};

const closeAssetPreview = () => {
  previewAsset.value = null;
  isPreviewDetailsOpen.value = false;
};

const faviconPreviewSize = (size: number) =>
  size <= 48 ? size : Math.min(Math.round(size * 0.45), 96);

const pageSubtitle = computed(() => {
  const code = record.value?.code?.trim();
  const name = record.value?.name?.trim();
  if (code && name) return `${code} — ${name}`;
  return code || name || "Tenant";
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

const coreItems = computed<InfoListItem[]>(() => [
  { label: "Code", value: record.value?.code?.trim() || "—", md: 6 },
  { label: "Name", value: record.value?.name?.trim() || "—", md: 6 },
  { label: "Description", value: record.value?.description?.trim() || "—", md: 12 },
  { label: "Created", value: formatWhen(record.value?.createdAt), md: 6 },
]);

const sections = computed<Array<{ title: string; hint: string; items: InfoListItem[] }>>(() => [
  {
    title: "Public site identity",
    hint: "Public fields used by the tenant website. Site name falls back to the tenant name; a blank site description stays unset.",
    items: [
      { label: "Site name", value: record.value?.siteName?.trim() || "Uses tenant name", md: 6 },
      { label: "Site description", value: record.value?.siteDescription?.trim() || "—", md: 12 },
    ],
  },
  {
    title: "Public contact",
    hint: "Optional phone, email, and address shown on the public Contact Us page.",
    items: [
      { label: "Public phone", value: record.value?.publicContactPhone?.trim() || "—", md: 4 },
      { label: "Public email", value: record.value?.publicContactEmail?.trim() || "—", md: 4 },
      { label: "Public address", value: record.value?.publicContactAddress?.trim() || "—", md: 12 },
    ],
  },
  {
    title: "Brand assets",
    hint: "Public square logo, optional horizontal logo, and generated sizes.",
    items: [],
  },
  {
    title: "Social media",
    hint: "Tenant social profiles.",
    items: [
      { label: "Instagram", value: record.value?.siteInstagramHandle?.trim() || "—", md: 6 },
      { label: "X", value: record.value?.siteXHandle?.trim() || "—", md: 6 },
      { label: "Facebook", value: record.value?.siteFacebookHandle?.trim() || "—", md: 6 },
      { label: "YouTube", value: record.value?.siteYouTubeHandle?.trim() || "—", md: 6 },
      { label: "TikTok", value: record.value?.siteTikTokHandle?.trim() || "—", md: 6 },
    ],
  },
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
      <div v-else-if="record">
        <InfoList :items="coreItems" />
        <section v-for="section in sections" :key="section.title" class="tenant-info-section">
          <EntityFormSectionHeader :title="section.title" :hint="section.hint" />
          <template v-if="section.title === 'Brand assets'">
            <div class="tenant-brand-image-card mb-4">
              <div class="d-flex align-center justify-space-between ga-3 mb-2">
                <div>
                  <div class="text-body-2 font-weight-medium">Site logo</div>
                  <div class="text-caption text-medium-emphasis">512×512</div>
                </div>
              </div>
              <div class="tenant-brand-image-stage tenant-brand-image-stage--master">
                <img
                  v-if="record.logoUrl"
                  :src="record.logoUrl"
                  alt="Tenant site logo"
                  role="button"
                  tabindex="0"
                  @click="openAssetPreview(record.logoUrl, 'Site logo', 512, 512)"
                  @keydown.enter.prevent="openAssetPreview(record.logoUrl, 'Site logo', 512, 512)"
                  @keydown.space.prevent="openAssetPreview(record.logoUrl, 'Site logo', 512, 512)"
                />
                <div v-else class="tenant-brand-image-placeholder">
                  <v-icon icon="mdi-image-outline" size="24" />
                  <span>No site logo yet</span>
                </div>
              </div>
            </div>
            <div class="tenant-brand-image-card mb-4">
              <div class="d-flex align-center justify-space-between ga-3 mb-2">
                <div>
                  <div class="text-body-2 font-weight-medium">Site logo horizontal</div>
                  <div class="text-caption text-medium-emphasis">1200×300</div>
                </div>
              </div>
              <div class="tenant-brand-image-stage tenant-brand-image-stage--horizontal">
                <img
                  v-if="record.logoHorizontalUrl"
                  :src="record.logoHorizontalUrl"
                  alt="Tenant site logo horizontal"
                  role="button"
                  tabindex="0"
                  @click="openAssetPreview(record.logoHorizontalUrl, 'Site logo horizontal', 1200, 300)"
                  @keydown.enter.prevent="openAssetPreview(record.logoHorizontalUrl, 'Site logo horizontal', 1200, 300)"
                  @keydown.space.prevent="openAssetPreview(record.logoHorizontalUrl, 'Site logo horizontal', 1200, 300)"
                />
                <div v-else class="tenant-brand-image-placeholder">
                  <v-icon icon="mdi-image-outline" size="24" />
                  <span>No horizontal logo yet</span>
                </div>
              </div>
            </div>
            <EntityFormSectionHeader
              title="Generated favicons"
              hint="Favicons are generated automatically from the site logo when it is saved."
            />
            <v-row>
              <v-col
                v-for="favicon in record.faviconRenditions || []"
                :key="favicon.size"
                cols="6"
                sm="4"
                md="3"
                lg="2"
              >
                <div class="tenant-brand-image-card">
                  <div class="mb-2">
                    <div class="text-body-2 font-weight-medium">Favicon</div>
                    <div class="text-caption text-medium-emphasis">{{ favicon.size }}×{{ favicon.size }}</div>
                  </div>
                  <div class="tenant-brand-image-stage tenant-brand-image-stage--favicon">
                    <img
                      :src="favicon.url"
                      :alt="`${favicon.size} pixel favicon`"
                      role="button"
                      tabindex="0"
                      :style="{ width: `${faviconPreviewSize(favicon.size)}px`, height: `${faviconPreviewSize(favicon.size)}px` }"
                      @click="openAssetPreview(favicon.url, 'Favicon', favicon.size, favicon.size, 'favicon')"
                      @keydown.enter.prevent="openAssetPreview(favicon.url, 'Favicon', favicon.size, favicon.size, 'favicon')"
                      @keydown.space.prevent="openAssetPreview(favicon.url, 'Favicon', favicon.size, favicon.size, 'favicon')"
                    />
                  </div>
                </div>
              </v-col>
              <v-col v-if="!record.faviconRenditions?.length" cols="12">
                <div class="tenant-brand-image-placeholder tenant-brand-image-placeholder--empty">
                  <v-icon icon="mdi-image-multiple-outline" size="24" />
                  <span>No favicon variants generated yet</span>
                </div>
              </v-col>
            </v-row>
            <EntityFormSectionHeader
              title="Generated horizontal logos"
              hint="Horizontal-logo sizes are generated automatically from the horizontal logo when it is saved."
            />
            <v-row>
              <v-col
                v-for="rendition in record.logoHorizontalRenditions || []"
                :key="`${rendition.width}x${rendition.height}`"
                cols="12"
                sm="6"
                md="3"
              >
                <div class="tenant-brand-image-card">
                  <div class="mb-2">
                    <div class="text-body-2 font-weight-medium">Horizontal logo</div>
                    <div class="text-caption text-medium-emphasis">{{ rendition.width }}×{{ rendition.height }}</div>
                  </div>
                  <div class="tenant-brand-image-stage tenant-brand-image-stage--horizontal-rendition">
                    <img
                      :src="rendition.url"
                      :alt="`${rendition.width} by ${rendition.height} horizontal logo`"
                      role="button"
                      tabindex="0"
                      @click="openAssetPreview(rendition.url, 'Horizontal logo', rendition.width, rendition.height, 'horizontal')"
                      @keydown.enter.prevent="openAssetPreview(rendition.url, 'Horizontal logo', rendition.width, rendition.height, 'horizontal')"
                      @keydown.space.prevent="openAssetPreview(rendition.url, 'Horizontal logo', rendition.width, rendition.height, 'horizontal')"
                    />
                  </div>
                </div>
              </v-col>
              <v-col v-if="!record.logoHorizontalRenditions?.length" cols="12">
                <div class="tenant-brand-image-placeholder tenant-brand-image-placeholder--empty">
                  <v-icon icon="mdi-image-multiple-outline" size="24" />
                  <span>No horizontal-logo variants generated yet</span>
                </div>
              </v-col>
            </v-row>
          </template>
          <InfoList v-else :items="section.items" />
        </section>
      </div>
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

  <v-overlay
    v-model="isAssetPreviewOpen"
    class="align-center justify-center"
    scrim="#000"
    opacity="0.88"
    :z-index="3000"
  >
    <div class="tenant-brand-preview-toolbar">
      <v-btn
        icon
        :color="isPreviewDetailsOpen ? 'info' : 'secondary'"
        variant="elevated"
        :aria-label="isPreviewDetailsOpen ? 'Hide details' : 'Show details'"
        @click.stop="isPreviewDetailsOpen = !isPreviewDetailsOpen"
      >
        <v-icon icon="mdi-information-outline" />
      </v-btn>
      <v-btn icon color="secondary" variant="elevated" aria-label="Close" @click="closeAssetPreview">
        <v-icon icon="mdi-close" />
      </v-btn>
    </div>
    <v-card v-if="isPreviewDetailsOpen && previewAsset" class="tenant-brand-preview-details" @click.stop>
      <v-card-text class="pa-4">
        <div class="text-caption text-medium-emphasis">Asset</div>
        <div class="text-body-2 mb-3">{{ previewAsset.label }}</div>
        <div class="text-caption text-medium-emphasis">Dimensions</div>
        <div class="text-body-2">{{ previewAsset.width }} × {{ previewAsset.height }}</div>
      </v-card-text>
    </v-card>
    <img
      v-if="previewAsset"
      :src="previewAsset.url"
      :alt="previewAsset.label"
      class="tenant-brand-preview-full"
      :class="{
        'tenant-brand-preview-full--favicon': previewAsset.kind === 'favicon',
        'tenant-brand-preview-full--horizontal': previewAsset.kind === 'horizontal',
      }"
      @click.stop
    />
  </v-overlay>
</template>

<style scoped>
.record-form-crumbs :deep(.v-breadcrumbs-item) {
  padding: 0;
  font-size: 0.875rem;
}

.record-form-crumbs :deep(.v-breadcrumbs-divider) {
  padding: 0 6px;
}

.tenant-info-section {
  margin-top: 24px;
}

.tenant-brand-image-card {
  height: 100%;
  padding: 10px 12px;
  border: thin solid rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.02);
}

.tenant-brand-image-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.04);
}

.tenant-brand-image-stage--master,
.tenant-brand-image-stage--horizontal {
  width: 100%;
  padding: 20px;
}

.tenant-brand-image-stage--favicon,
.tenant-brand-image-stage--horizontal-rendition {
  height: 96px;
  padding: 8px;
}

.tenant-brand-image-stage--master,
.tenant-brand-image-stage--horizontal,
.tenant-brand-image-stage--favicon,
.tenant-brand-image-stage--horizontal-rendition {
  background-color: rgba(var(--v-theme-on-surface), 0.04);
}

.tenant-brand-image-stage img {
  display: block;
  flex: 0 0 auto;
  object-fit: contain;
  background: transparent;
}

.tenant-brand-image-stage--master img {
  width: min(100%, 280px);
  aspect-ratio: 1;
  height: auto;
  cursor: zoom-in;
}

.tenant-brand-image-stage--horizontal img {
  width: min(100%, 480px);
  aspect-ratio: 4 / 1;
  height: auto;
  cursor: zoom-in;
}

.tenant-brand-image-stage--favicon img,
.tenant-brand-image-stage--horizontal-rendition img {
  cursor: zoom-in;
}

.tenant-brand-image-stage--horizontal-rendition img {
  width: min(100%, 240px);
  height: auto;
  aspect-ratio: 4 / 1;
}

.tenant-brand-image-placeholder {
  display: flex;
  min-height: 96px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 12px;
  color: rgba(var(--v-theme-on-surface), 0.6);
  text-align: center;
}

.tenant-brand-image-placeholder--empty {
  min-height: 72px;
  border: 1px dashed rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.04);
}

.tenant-brand-image-stage--master .tenant-brand-image-placeholder,
.tenant-brand-image-stage--horizontal .tenant-brand-image-placeholder {
  width: 100%;
  min-height: 160px;
}

.tenant-brand-image-stage--favicon .tenant-brand-image-placeholder {
  width: 100%;
  height: 100%;
  min-height: 96px;
}

.tenant-brand-preview-toolbar {
  position: fixed;
  z-index: 3001;
  inset-block-start: 16px;
  inset-inline-end: 16px;
  display: flex;
  gap: 8px;
}

.tenant-brand-preview-toolbar :deep(.v-btn) {
  border: 2px solid #fff !important;
}

.tenant-brand-preview-full {
  display: block;
  max-width: 90vw;
  max-height: 90vh;
  width: auto;
  height: auto;
  object-fit: contain;
}

.tenant-brand-preview-full--favicon {
  width: min(90vw, 90vh, 512px);
  height: auto;
  image-rendering: pixelated;
}

.tenant-brand-preview-full--horizontal {
  width: min(90vw, 960px);
  height: auto;
}

.tenant-brand-preview-details {
  position: fixed;
  z-index: 3001;
  inset-block-start: 68px;
  inset-inline-end: 16px;
  inline-size: min(20rem, calc(100vw - 32px));
}
</style>
