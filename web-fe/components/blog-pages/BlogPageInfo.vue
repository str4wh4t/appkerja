<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import InfoList, { type InfoListItem } from '@/components/common/InfoList.vue';
import EntityFormSectionHeader from '@/components/common/EntityFormSectionHeader.vue';
import { generateBlogPageImages, getBlogPageById, publishBlogPageById, unpublishBlogPageById, type BlogPageRow } from '@/services/graphql/blog-pages.service';
import { getCurrentUserPermissionCodes, hasPermission } from '@/services/graphql/user-permissions.service';
import { requireBlogAccess } from '@/composables/useBlogAccess';
import { blogBodyToHtml } from '@/utils/blog-body';

const props = defineProps<{ recordId: string; trashed?: boolean }>();
const router = useRouter();
const record = ref<BlogPageRow | null>(null);
const isLoading = ref(true);
const formError = ref('');
const actionError = ref('');
const actionSubmitting = ref(false);
const actionKind = ref<'publish' | 'unpublish' | ''>('');
const actionSuccess = ref(false);
const actionSuccessText = ref('');
const canUpdate = ref(false);
const canPublish = ref(false);
const viewTab = ref('content');
const previewImage = ref<{ url: string; label: string; kind: string } | null>(null);
const isPreviewDetailsOpen = ref(false);
const generateError = ref('');
const generateSubmitting = ref(false);
let generatePollTimer: ReturnType<typeof setInterval> | null = null;
const bodyHtml = computed(() => blogBodyToHtml(record.value?.content || ''));
const canManagePublication = computed(() => !props.trashed && canPublish.value && !!record.value);
const pageSubtitle = computed(() => record.value?.title?.trim() || 'Page details');
const generateStatus = computed(() => String(record.value?.imageGenerateStatus || 'idle'));
const isGenerating = computed(() => generateStatus.value === 'queued' || generateStatus.value === 'running');
const canGenerate = computed(() => canUpdate.value && !!record.value?.imageUrl && !isGenerating.value && !generateSubmitting.value);
const generateAlert = computed(() => generateError.value || (generateStatus.value === 'failed' ? record.value?.imageGenerateError || 'Page images could not be generated.' : ''));
const derivedImages = computed(() => {
  const row = record.value;
  if (!row) return [];
  return [
    { kind: 'youtube', label: 'YouTube', size: '1280×720', url: row.youtubeUrl },
    { kind: 'seo', label: 'Cover', size: '1200×630', url: row.seoImageUrl },
    { kind: 'thumbnail', label: 'Thumbnail', size: '600×315', url: row.thumbnailUrl },
    { kind: 'square', label: 'Instagram square', size: '1080×1080', url: row.squareUrl },
    { kind: 'portrait', label: 'Instagram portrait', size: '1080×1350', url: row.portraitUrl },
    { kind: 'story', label: 'Story, Reels, TikTok', size: '1080×1920', url: row.storyUrl },
    { kind: 'landscape43', label: 'Article landscape (4:3)', size: '1200×900', url: row.landscape43Url },
  ];
});
const isPreviewOpen = computed({
  get: () => previewImage.value != null,
  set: (open: boolean) => { if (!open) closePreview(); },
});
const previewImageRow = computed(() => (record.value?.images || []).find((row) => row.kind === previewImage.value?.kind) || null);
const previewDimensionLabel = computed(() => {
  if (previewImage.value?.kind === 'pageImage') return '3840 × 2160';
  const image = previewImageRow.value;
  return image?.width && image?.height ? `${image.width} × ${image.height}` : '—';
});
const previewSizeLabel = computed(() => {
  const bytes = previewImageRow.value?.sizeBytes;
  if (previewImage.value?.kind === 'pageImage' || !bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
});
const breadcrumbs = [
  { title: 'Pages', to: '/blog-pages', disabled: false },
  { title: 'View', disabled: true },
];

const formatWhen = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
};

const statusLabel = (value?: string | null) => {
  const labels: Record<string, string> = {
    draft: 'Draft',
    scheduled: 'Scheduled',
    published: 'Published',
    archived: 'Archived',
  };
  return labels[String(value || '')] || '—';
};

const items = computed<InfoListItem[]>(() => [
  { label: 'Title', value: record.value?.title?.trim() || '—' },
  { label: 'Slug', value: record.value?.slug?.trim() || '—' },
  { label: 'Path', value: record.value?.path?.trim() || '—' },
  { label: 'Parent page', value: record.value?.parent?.title?.trim() || '—' },
  { label: 'Status', value: statusLabel(record.value?.status) },
  {
    label: 'Show in public navigation',
    value: record.value?.showInNavigation ? 'Yes' : 'No',
    success: record.value?.showInNavigation === true,
  },
  {
    label: 'Navigation order',
    value: record.value?.navigationOrder == null ? '—' : String(record.value.navigationOrder),
  },
  { label: 'Author', value: record.value?.authorName?.trim() || '—' },
  { label: 'Image alt text', value: record.value?.imageAlt?.trim() || '—' },
  { label: 'Publish date', value: formatWhen(record.value?.publishedAt) },
  { label: 'SEO title', value: record.value?.seoTitle?.trim() || '—' },
  { label: 'SEO description', value: record.value?.seoDescription?.trim() || '—' },
  { label: 'Created', value: formatWhen(record.value?.createdAt) },
  { label: 'Updated', value: formatWhen(record.value?.updatedAt) },
]);

const loadPage = async (silent = false) => {
  if (!props.recordId.trim()) {
    formError.value = 'Page not found.';
    isLoading.value = false;
    return;
  }
  if (!silent) isLoading.value = true;
  try {
    const response = await getBlogPageById(props.recordId.trim(), Boolean(props.trashed));
    const detail = response.data?.blogPagesFindOne;
    if (!detail) throw new Error('Page not found.');
    record.value = detail;
    if (detail.imageGenerateStatus === 'queued' || detail.imageGenerateStatus === 'running') startGeneratePoll();
    else stopGeneratePoll();
  } catch (error: any) {
    if (!silent) formError.value = error?.message || 'Failed to load page details.';
  } finally {
    if (!silent) isLoading.value = false;
  }
};

const startGeneratePoll = () => {
  if (generatePollTimer) return;
  generatePollTimer = setInterval(() => { void loadPage(true); }, 2000);
};
const stopGeneratePoll = () => {
  if (!generatePollTimer) return;
  clearInterval(generatePollTimer);
  generatePollTimer = null;
};
const openPreview = (url: string | null | undefined, label: string, kind: string) => {
  if (!url) return;
  previewImage.value = { url, label, kind };
  isPreviewDetailsOpen.value = false;
};
const closePreview = () => {
  previewImage.value = null;
  isPreviewDetailsOpen.value = false;
};
const togglePreviewDetails = () => { isPreviewDetailsOpen.value = !isPreviewDetailsOpen.value; };
const queueGenerate = async () => {
  if (!record.value || !canGenerate.value) return;
  generateError.value = '';
  generateSubmitting.value = true;
  try {
    const response = await generateBlogPageImages([record.value.id]);
    const result = response.data?.blogPagesImagesGenerate;
    if (!result || result.queuedCount < 1) {
      generateError.value = 'Page image is required to generate images.';
      return;
    }
    await loadPage(true);
  } catch (error: any) {
    generateError.value = error?.message || 'Page images could not be generated.';
  } finally {
    generateSubmitting.value = false;
  }
};

const returnToList = async () => { await router.push('/blog-pages'); };
const goEdit = () => {
  if (!props.recordId.trim()) return;
  void router.push(`/blog-pages/${props.recordId}/edit`);
};

const changePublication = async () => {
  const row = record.value;
  if (!row || !canManagePublication.value || actionSubmitting.value) return;
  actionError.value = '';
  actionSuccess.value = false;
  const shouldPublish = row.status !== 'published';
  actionKind.value = shouldPublish ? 'publish' : 'unpublish';
  actionSubmitting.value = true;
  try {
    if (shouldPublish) await publishBlogPageById(row.id);
    else await unpublishBlogPageById(row.id);
    await loadPage(true);
    actionSuccessText.value = shouldPublish ? 'Page has been published.' : 'Page has been unpublished.';
    actionSuccess.value = true;
  } catch (error: any) {
    actionError.value = error?.message || (shouldPublish ? 'Page could not be published.' : 'Page could not be unpublished.');
  } finally {
    actionSubmitting.value = false;
    actionKind.value = '';
  }
};

onMounted(async () => {
  try {
    const blogAccessAllowed = await requireBlogAccess();
    if (!blogAccessAllowed) return;
    const codes = await getCurrentUserPermissionCodes();
    if (!hasPermission(codes, 'blog_pages.read')) {
      formError.value = 'You do not have permission for this action.';
      return;
    }
    canUpdate.value = !props.trashed && hasPermission(codes, 'blog_pages.update');
    canPublish.value = hasPermission(codes, 'blog_pages.publish');
    await loadPage();
  } catch (error: any) {
    formError.value = error?.message || 'Failed to load page details.';
  } finally {
    isLoading.value = false;
  }
});

onBeforeUnmount(stopGeneratePoll);
</script>

<template>
  <v-card elevation="10">
    <div class="d-flex align-center justify-space-between flex-wrap ga-3 pa-6 border-b">
      <div class="min-width-0">
        <h3 class="text-h5 font-weight-bold mb-1">Pages</h3>
        <p class="text-subtitle-1 text-medium-emphasis mb-0">{{ pageSubtitle }}</p>
      </div>
      <v-breadcrumbs :items="breadcrumbs" class="record-form-crumbs pa-0 flex-shrink-0" density="compact">
        <template #divider><span class="text-medium-emphasis">/</span></template>
      </v-breadcrumbs>
    </div>

    <div v-if="formError || isLoading" class="pa-6">
      <v-alert v-if="formError" type="error" variant="tonal" density="compact" class="mb-4" rounded="md">{{ formError }}</v-alert>
      <v-skeleton-loader v-if="isLoading" type="article" />
    </div>

    <template v-else-if="record">
      <v-alert v-if="actionError" type="error" variant="tonal" density="compact" class="mx-6 mt-4" rounded="md">{{ actionError }}</v-alert>
      <v-tabs v-model="viewTab" bg-color="transparent" min-height="70" height="70" color="primary">
        <v-tab value="content" class="text-none">Content</v-tab>
        <v-tab value="meta" class="text-none">Meta</v-tab>
        <v-tab value="images" class="text-none">Images</v-tab>
      </v-tabs>
      <v-divider />
      <v-card-text class="pa-6">
        <v-window v-model="viewTab">
          <v-window-item value="content">
            <div class="page-seo-preview mb-4">
              <div class="page-image-stage page-image-stage--seo">
                <img v-if="record.seoImageUrl" :src="record.seoImageUrl" alt="Cover" class="page-image-preview" role="button" tabindex="0" @click="openPreview(record.seoImageUrl, 'Cover', 'seo')" @keydown.enter.prevent="openPreview(record.seoImageUrl, 'Cover', 'seo')" @keydown.space.prevent="openPreview(record.seoImageUrl, 'Cover', 'seo')" />
                <div v-else class="page-image-placeholder">
                  <v-icon icon="mdi-image-outline" size="32" />
                  <span>No cover yet</span>
                  <v-btn v-if="canUpdate" color="info" variant="tonal" class="rounded-pill px-4" prepend-icon="mdi-image-multiple-outline" :disabled="!canGenerate" :loading="generateSubmitting" @click="queueGenerate">Generate images</v-btn>
                </div>
              </div>
            </div>
            <v-alert v-if="generateAlert" type="error" variant="tonal" density="compact" class="mb-4" rounded="md">{{ generateAlert }}</v-alert>
            <div class="page-body-preview" v-html="bodyHtml" />
          </v-window-item>
          <v-window-item value="meta"><InfoList :items="items" /></v-window-item>
          <v-window-item value="images">
            <div class="page-image-card page-image-card--master mb-6">
              <div class="d-flex align-center justify-space-between ga-3 mb-2">
                <div><div class="text-body-2 font-weight-medium">Page image</div><div class="text-caption text-medium-emphasis">3840×2160</div></div>
              </div>
              <div class="page-image-stage page-image-stage--master">
                <img v-if="record.imageUrl" :src="record.imageUrl" alt="Page image" class="page-image-preview" role="button" tabindex="0" @click="openPreview(record.imageUrl, 'Page image', 'pageImage')" @keydown.enter.prevent="openPreview(record.imageUrl, 'Page image', 'pageImage')" @keydown.space.prevent="openPreview(record.imageUrl, 'Page image', 'pageImage')" />
                <div v-else class="page-image-placeholder"><v-icon icon="mdi-image-outline" size="32" /><span>No page image yet. Add the page image on the edit page.</span></div>
              </div>
            </div>
            <EntityFormSectionHeader title="Generated Images" hint="Variants generated from the master image for common layouts and social platforms." />
            <div v-if="canUpdate" class="d-flex justify-center mb-4">
              <v-btn color="info" variant="tonal" class="rounded-pill px-4" prepend-icon="mdi-image-multiple-outline" :disabled="!canGenerate" :loading="generateSubmitting" @click="queueGenerate">Generate images</v-btn>
            </div>
            <v-alert v-if="generateAlert" type="error" variant="tonal" density="compact" class="mb-4" rounded="md">{{ generateAlert }}</v-alert>
            <v-row>
              <v-col v-for="image in derivedImages" :key="image.label" cols="12" sm="6" md="4">
                <div class="page-image-card">
                  <div class="d-flex align-center justify-space-between ga-2 mb-2">
                    <div class="min-width-0"><div class="text-body-2 font-weight-medium text-truncate">{{ image.label }}</div><div class="text-caption text-medium-emphasis">{{ image.size }}</div></div>
                  </div>
                  <div class="page-image-stage page-image-stage--derived">
                    <v-skeleton-loader v-if="isGenerating" type="image" class="page-image-skeleton" />
                    <img v-else-if="image.url" :src="image.url" :alt="image.label" class="page-image-preview" role="button" tabindex="0" @click="openPreview(image.url, image.label, image.kind)" @keydown.enter.prevent="openPreview(image.url, image.label, image.kind)" @keydown.space.prevent="openPreview(image.url, image.label, image.kind)" />
                    <div v-else class="page-image-placeholder"><v-icon icon="mdi-image-outline" size="28" /><span>Not generated yet</span></div>
                  </div>
                </div>
              </v-col>
            </v-row>
          </v-window-item>
        </v-window>
      </v-card-text>
    </template>

    <v-card-actions v-if="!isLoading" class="pa-5 border-t ga-2">
      <v-btn variant="tonal" color="secondary" class="rounded-pill px-4" @click="returnToList">Back</v-btn>
      <v-spacer />
      <v-btn v-if="canManagePublication && record" variant="tonal" :color="record.status === 'published' ? 'error' : 'success'" class="rounded-pill px-4" :prepend-icon="record.status === 'published' ? 'mdi-eye-off-outline' : 'mdi-eye-outline'" :disabled="actionSubmitting" :loading="actionKind === (record.status === 'published' ? 'unpublish' : 'publish')" @click="changePublication">
        {{ record.status === 'published' ? 'Unpublish' : 'Publish' }}
      </v-btn>
      <v-btn v-if="canUpdate && record" variant="tonal" color="warning" class="rounded-pill px-4" prepend-icon="mdi-pencil" @click="goEdit">Update</v-btn>
    </v-card-actions>
  </v-card>

  <v-snackbar v-model="actionSuccess" location="top right" color="success" rounded="pill" timeout="2500">{{ actionSuccessText }}</v-snackbar>
  <v-overlay v-model="isPreviewOpen" class="align-center justify-center" scrim="#000" opacity="0.88" :z-index="3000">
    <div class="page-image-preview-toolbar">
      <v-btn icon :color="isPreviewDetailsOpen ? 'info' : 'secondary'" variant="elevated" :aria-label="isPreviewDetailsOpen ? 'Hide details' : 'Show details'" @click.stop="togglePreviewDetails"><v-icon icon="mdi-information-outline" /></v-btn>
      <v-btn icon color="secondary" variant="elevated" aria-label="Close" @click="closePreview"><v-icon icon="mdi-close" /></v-btn>
    </div>
    <v-card v-if="isPreviewDetailsOpen && previewImage" class="page-image-preview-details" @click.stop>
      <v-card-text class="pa-4">
        <div class="text-caption text-medium-emphasis">Label</div><div class="text-body-2 mb-3">{{ previewImage.label }}</div>
        <div class="text-caption text-medium-emphasis">Size</div><div class="text-body-2 mb-3">{{ previewSizeLabel }}</div>
        <div class="text-caption text-medium-emphasis">Dimensions</div><div class="text-body-2">{{ previewDimensionLabel }}</div>
      </v-card-text>
    </v-card>
    <img v-if="previewImage" :src="previewImage.url" :alt="previewImage.label" class="page-image-preview-full" />
  </v-overlay>
</template>

<style scoped>
.record-form-crumbs :deep(.v-breadcrumbs-item) { padding: 0; font-size: 0.875rem; }
.record-form-crumbs :deep(.v-breadcrumbs-divider) { padding: 0 6px; }
.page-body-preview { border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)); border-radius: 8px; padding: 16px; }
.page-body-preview :deep(p) { margin: 0 0 0.75rem; }
.page-body-preview :deep(h2), .page-body-preview :deep(h3) { margin: 0 0 0.75rem; font-weight: 700; }
.page-body-preview :deep(ul), .page-body-preview :deep(ol) { margin: 0 0 0.75rem; padding-left: 1.25rem; }
.page-body-preview :deep(blockquote) { margin: 0 0 0.75rem; padding-left: 12px; border-left: 3px solid rgba(var(--v-theme-primary), 0.45); }
.page-body-preview :deep(a) { color: rgb(var(--v-theme-primary)); text-decoration: underline; }
.page-body-preview :deep(hr) { margin: 1rem 0; border: 0; border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)); }
.page-body-preview :deep(img) { max-width: 100%; height: auto; }
.page-image-card { min-width: 0; height: 100%; padding: 12px; border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)); border-radius: 8px; background: rgba(var(--v-theme-on-surface), 0.02); }
.page-image-stage { display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 8px; background: rgba(var(--v-theme-on-surface), 0.04); }
.page-image-stage--seo { width: 100%; aspect-ratio: 1200 / 630; }
.page-image-stage--master { width: 100%; aspect-ratio: 16 / 9; }
.page-image-stage--derived { height: 200px; }
.page-image-preview { display: block; width: 100%; height: 100%; object-fit: contain; cursor: zoom-in; }
.page-image-placeholder { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 100%; min-height: 180px; padding: 16px; color: rgba(var(--v-theme-on-surface), 0.6); text-align: center; border: 1px dashed rgba(var(--v-border-color), var(--v-border-opacity)); border-radius: 8px; }
.page-image-preview-toolbar { position: fixed; z-index: 3001; display: flex; inset-block-start: 16px; inset-inline-end: 16px; gap: 8px; }
.page-image-preview-toolbar :deep(.v-btn) { border: 2px solid #fff !important; }
.page-image-preview-details { position: fixed; z-index: 3001; inset-block-start: 68px; inset-inline-end: 16px; inline-size: min(20rem, calc(100vw - 32px)); }
.page-image-preview-full { display: block; max-width: 90vw; max-height: 90vh; width: auto; height: auto; object-fit: contain; }
.page-image-skeleton, .page-image-skeleton :deep(.v-skeleton-loader__image) { width: 100%; height: 100%; }
</style>
