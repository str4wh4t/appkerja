<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import DeleteRecordSummary from '@/components/common/DeleteRecordSummary.vue';
import { listMedia, mediaUrl, createMediaFolder, deleteMedia, uploadMedia, type MediaObject } from '@/services/graphql/media.service';
import { getCurrentUserPermissionCodes, hasPermission } from '@/services/graphql/user-permissions.service';

definePageMeta({ middleware: ['auth'] });
const loading = ref(true);
const busy = ref(false);
const notice = ref('');
const showNotice = ref(false);
const errorSnackbar = ref(false);
const errorSnackTitle = ref('');
const errorSnackDescription = ref('');
const permissions = ref(new Set<string>());
const canUpload = computed(() => hasPermission(permissions.value, 'media.upload'));
const canCreate = computed(() => hasPermission(permissions.value, 'media.create'));
const canDelete = computed(() => hasPermission(permissions.value, 'media.delete'));
const emptyFolderHint = computed(() => {
  if (!managedFolder.value) return 'There are no files or folders here yet.';
  if (canUpload.value && canCreate.value) return 'Upload a file or create a folder to get started.';
  if (canUpload.value) return 'Upload a file to get started.';
  if (canCreate.value) return 'Create a folder to get started.';
  return 'There are no files or folders here yet.';
});
const objects = ref<MediaObject[]>([]);
const root = ref({ bucket: '', root: '' });
const bucket = ref('');
const prefix = ref('');
const search = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
const folderDialog = ref(false);
const deleteDialog = ref(false);
const previewDialog = ref(false);
const folderName = ref('');
const folderForm = ref<{ validate: () => Promise<{ valid: boolean }>; resetValidation: () => void } | null>(null);
const nameRules = [
  (value: string) => !!String(value || '').trim() || 'Name is required',
  (value: string) => String(value || '').trim().length <= 160 || 'Name must be at most 160 characters',
  (value: string) => !['.', '..'].includes(String(value || '').trim()) || 'Name cannot be . or ..',
  (value: string) => !/[\/\\\x00-\x1f]/.test(String(value || '').trim()) || 'Name cannot contain slashes or control characters',
];
const selected = ref<MediaObject | null>(null);
const selectedName = computed(() => selected.value?.fileName || selected.value?.key.split('/').filter(Boolean).pop() || '—');
const selectedIsFolder = computed(() => Boolean(selected.value?.key.endsWith('/')));
const preview = ref('');
const page = ref(1);
const pageSize = 24;

const managedFolder = computed(() => bucket.value === root.value.bucket && prefix.value.startsWith(root.value.root));
const buckets = computed(() => [...new Set([root.value.bucket, ...objects.value.map((item) => item.bucket)].filter(Boolean))]);
const entries = computed(() => {
  const folders = new Map<string, { name: string; key: string; folder: true; object?: MediaObject }>();
  const files: { name: string; key: string; folder: false; object: MediaObject }[] = [];
  for (const item of objects.value) {
    if (item.bucket !== bucket.value || !item.key.startsWith(prefix.value) || item.key === prefix.value) continue;
    const rest = item.key.slice(prefix.value.length);
    const slash = rest.indexOf('/');
    if (slash >= 0) {
      const name = rest.slice(0, slash);
      const key = `${prefix.value}${name}/`;
      if (!name) continue;
      const previous = folders.get(key);
      folders.set(key, { name, key, folder: true, object: item.key === key ? item : previous?.object });
    } else if (rest) files.push({ name: item.fileName || rest, key: item.key, folder: false, object: item });
  }
  const q = search.value.trim().toLowerCase();
  return [...folders.values(), ...files].filter((item) => !q || item.name.toLowerCase().includes(q)).sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name));
});
const pages = computed(() => Math.max(1, Math.ceil(entries.value.length / pageSize)));
const visible = computed(() => entries.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const fileIcon = (name: string) => {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf') return { icon: 'mdi-file-pdf-box', color: 'error' };
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'avif', 'heic', 'tif', 'tiff'].includes(ext)) return { icon: 'mdi-file-image-outline', color: 'primary' };
  if (['mp4', 'mov', 'avi', 'mkv', 'webm', 'm4v', 'mpeg', 'mpg'].includes(ext)) return { icon: 'mdi-file-video-outline', color: 'purple' };
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus'].includes(ext)) return { icon: 'mdi-file-music-outline', color: 'success' };
  if (['doc', 'docx', 'docm', 'dot', 'dotx'].includes(ext)) return { icon: 'mdi-file-word-outline', color: 'primary' };
  if (['xls', 'xlsx', 'xlsm', 'xlsb', 'xlt', 'xltx'].includes(ext)) return { icon: 'mdi-file-excel-outline', color: 'success' };
  if (['ppt', 'pptx', 'pptm', 'pot', 'potx', 'pps', 'ppsx'].includes(ext)) return { icon: 'mdi-file-powerpoint-outline', color: 'warning' };
  return { icon: 'mdi-file-document-outline', color: 'secondary' };
};
const crumbs = computed(() => {
  const parts = prefix.value.split('/').filter(Boolean); let value = '';
  return parts.map((part) => { value += `${part}/`; return { title: part, value }; });
});
const formatBytes = (bytes: number) => bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
const folderStats = computed(() => {
  const stats = new Map<string, number>();
  for (const item of objects.value) {
    if (item.bucket !== bucket.value || !item.key.startsWith(prefix.value)) continue;
    const rest = item.key.slice(prefix.value.length);
    const slash = rest.indexOf('/');
    if (slash <= 0) continue;
    const key = `${prefix.value}${rest.slice(0, slash)}/`;
    const child = rest.slice(slash + 1);
    if (child && !child.includes('/')) stats.set(key, (stats.get(key) || 0) + 1);
  }
  return stats;
});
const folderFileCount = (folderKey: string) => {
  const count = folderStats.value.get(folderKey) || 0;
  if (count === 0) return 'Folder';
  return `Folder · ${count} ${count === 1 ? 'file' : 'files'}`;
};
const go = (nextBucket: string, nextPrefix: string) => { bucket.value = nextBucket; prefix.value = nextPrefix; search.value = ''; page.value = 1; };
const refresh = async () => {
  const response = await listMedia();
  if (!response.data) throw new Error('Could not load media.');
  objects.value = response.data.mediaFindAll;
  root.value = response.data.mediaContext;
  if (!bucket.value) go(root.value.bucket, root.value.root);
  page.value = Math.min(page.value, pages.value);
};
const perform = async (action: () => Promise<unknown>, message: string, failureTitle: string) => {
  if (busy.value) return;
  busy.value = true;
  try {
    await action();
    if (message) { notice.value = message; showNotice.value = true; }
    try { await refresh(); }
    catch (refreshError: any) {
      errorSnackTitle.value = 'Failed to refresh media';
      errorSnackDescription.value = refreshError?.message || 'Please reload the page.';
      errorSnackbar.value = true;
    }
  }
  catch (err: any) {
    const message = err?.message || 'Could not complete this action.';
    folderDialog.value = false;
    deleteDialog.value = false;
    errorSnackTitle.value = failureTitle;
    errorSnackDescription.value = message;
    errorSnackbar.value = true;
  }
  finally { busy.value = false; }
};
const submitFolder = async () => {
  if (!(await folderForm.value?.validate())?.valid) return;
  await perform(async () => { await createMediaFolder(prefix.value, folderName.value); folderDialog.value = false; folderName.value = ''; }, 'Folder created.', 'Failed to create folder');
};
const onUpload = async (event: Event) => {
  const input = event.target as HTMLInputElement; const file = input.files?.[0]; input.value = '';
  if (file) await perform(() => uploadMedia(prefix.value, file), 'File uploaded.', 'Failed to upload file');
};
const submitDelete = async () => {
  if (!selected.value) return;
  await perform(async () => { await deleteMedia(selected.value!.key); deleteDialog.value = false; }, 'Item deleted.', 'Failed to delete item');
};
const openFile = async (item: MediaObject) => {
  if (busy.value) return;
  busy.value = true;
  try {
    const response = await mediaUrl(item.bucket, item.key);
    preview.value = response.data?.mediaFindUrl || '';
    selected.value = item;
    previewDialog.value = true;
  } catch (err: any) {
    errorSnackTitle.value = 'Failed to open file';
    errorSnackDescription.value = err?.message || 'Could not open file.';
    errorSnackbar.value = true;
  } finally {
    busy.value = false;
  }
};
const previewName = computed(() => selected.value?.fileName || selected.value?.key.split('/').pop() || 'Preview file');
const previewKind = computed(() => /\.pdf$/i.test(previewName.value) ? 'pdf' : /\.(jpe?g|png|webp|gif)$/i.test(previewName.value) ? 'image' : 'other');
onMounted(async () => {
  try {
    permissions.value = await getCurrentUserPermissionCodes();
    if (!hasPermission(permissions.value, 'media.read')) { await navigateTo('/dashboards/dashboard'); return; }
    await refresh();
  } catch (err: any) {
    errorSnackTitle.value = 'Failed to load media';
    errorSnackDescription.value = err?.message || 'Could not load media.';
    errorSnackbar.value = true;
  }
  finally { loading.value = false; }
});
</script>

<template>
  <v-card elevation="10">
    <div class="pa-6 border-b d-flex align-center justify-space-between flex-wrap ga-3">
      <div><h2 class="text-h4 font-weight-bold mb-1">Media Library</h2><p class="text-subtitle-1 text-medium-emphasis mb-0">Browse and manage stored files.</p></div>
    </div>
    <v-card-text class="pa-6">
      <v-skeleton-loader v-if="loading" type="article" />
      <template v-else>
        <div class="d-flex flex-wrap align-center ga-3 mb-4">
          <v-select :model-value="bucket" :items="buckets" label="Bucket" variant="outlined" density="compact" hide-details style="max-width: 280px; min-width: 200px" @update:model-value="go($event, '')" />
          <v-btn variant="tonal" color="primary" @click="go(root.bucket, root.root)">My media</v-btn>
          <v-spacer />
          <v-text-field v-model="search" label="Search this folder" prepend-inner-icon="mdi-magnify" variant="outlined" density="compact" hide-details style="max-width: 300px; min-width: 200px" @update:model-value="page = 1" />
          <v-btn v-if="canCreate && managedFolder" color="info" variant="tonal" class="rounded-pill" prepend-icon="mdi-folder-plus-outline" @click="folderDialog = true">New folder</v-btn>
          <v-btn v-if="canUpload && managedFolder" color="success" variant="tonal" class="rounded-pill" prepend-icon="mdi-upload" :loading="busy" @click="fileInput?.click()">Upload</v-btn>
          <input ref="fileInput" type="file" hidden @change="onUpload" />
        </div>
        <nav class="media-path mb-4" aria-label="Folder path">
          <div class="media-path__row">
            <v-icon icon="mdi-database-outline" size="18" class="media-path__icon" />
            <v-btn size="small" variant="text" class="media-path__button" :aria-current="!prefix ? 'location' : undefined" @click="go(bucket, '')">{{ bucket }}</v-btn>
          </div>
          <div v-for="(crumb, index) in crumbs" :key="crumb.value" class="media-path__row" :style="{ '--path-depth': Math.min(index + 1, 5) }">
            <v-icon icon="mdi-subdirectory-arrow-right" size="18" class="media-path__icon" />
            <v-btn size="small" variant="text" class="media-path__button" :aria-current="crumb.value === prefix ? 'location' : undefined" @click="go(bucket, crumb.value)">{{ crumb.title }}</v-btn>
          </div>
        </nav>
        <div v-if="!entries.length" class="media-empty" role="status">
          <div class="media-empty__icon">
            <v-icon :icon="search.trim() ? 'mdi-magnify' : 'mdi-folder-open-outline'" size="32" />
          </div>
          <div class="media-empty__title">{{ search.trim() ? 'No matching items' : 'This folder is empty' }}</div>
          <p class="media-empty__hint">
            {{ search.trim() ? 'Try a different search term.' : emptyFolderHint }}
          </p>
        </div>
        <v-row v-else>
          <v-col v-for="item in visible" :key="item.key" cols="12" sm="6" md="4" lg="3">
            <v-card
              variant="outlined"
              class="pa-4 h-100 media-item"
              :class="{ 'media-item--disabled': busy }"
              role="button"
              :tabindex="busy ? -1 : 0"
              :aria-label="`${item.folder ? 'Open folder' : 'Open file'}: ${item.name}`"
              :aria-disabled="busy"
              @click="!busy && (item.folder ? go(bucket, item.key) : openFile(item.object))"
              @keydown.enter.prevent="!busy && (item.folder ? go(bucket, item.key) : openFile(item.object))"
              @keydown.space.prevent="!busy && (item.folder ? go(bucket, item.key) : openFile(item.object))"
            >
              <div class="d-flex align-center ga-3">
                <v-icon :icon="item.folder ? 'mdi-folder-outline' : fileIcon(item.name).icon" :color="item.folder ? 'warning' : fileIcon(item.name).color" size="30" />
                <div class="flex-grow-1" style="min-width:0"><div class="text-body-2 font-weight-medium text-truncate" :title="item.name">{{ item.name }}</div><div class="text-caption text-medium-emphasis">{{ item.folder ? folderFileCount(item.key) : formatBytes(item.object.size) }}</div></div>
                <v-btn v-if="item.object?.managed && canDelete" icon="mdi-delete-outline" color="error" variant="text" size="small" :disabled="busy" :aria-label="`Delete ${item.name}`" @click.stop="selected = item.object; deleteDialog = true" @keydown.enter.stop @keydown.space.stop />
              </div>
              <div v-if="!item.folder && item.object.referenced" class="text-caption text-medium-emphasis mt-2">Used by {{ item.object.kind }}</div>
              <div v-else-if="!item.folder && !item.object.managed" class="text-caption text-medium-emphasis mt-2">Protected file</div>
            </v-card>
          </v-col>
        </v-row>
        <v-pagination v-if="pages > 1" v-model="page" :length="pages" class="mt-4" />
      </template>
    </v-card-text>
  </v-card>
  <v-dialog v-model="folderDialog" max-width="480" :persistent="busy" @after-leave="folderName = ''; folderForm?.resetValidation()">
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">New folder</v-card-title>
      <v-card-text class="pa-5">
        <v-form id="media-folder-form" ref="folderForm" validate-on="input lazy" @submit.prevent="submitFolder">
          <v-text-field v-model="folderName" :rules="nameRules" label="Folder name" color="primary" variant="outlined" density="compact" hide-details="auto" />
        </v-form>
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn type="submit" form="media-folder-form" color="success" variant="tonal" class="px-4 rounded-pill" :loading="busy">Save</v-btn>
        <v-btn color="secondary" variant="tonal" class="px-4 rounded-pill" :disabled="busy" @click="folderDialog = false">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog v-model="deleteDialog" max-width="480" :persistent="busy">
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">Delete item</v-card-title>
      <v-card-text class="pa-5">
        <p class="mb-0">Are you sure you want to delete this item?</p>
        <DeleteRecordSummary
          class="mt-4"
          :item="{ label: selectedIsFolder ? 'Folder name' : 'File name', value: selectedName }"
        />
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn color="error" variant="tonal" class="px-4 rounded-pill" :loading="busy" @click="submitDelete">Delete</v-btn>
        <v-btn color="secondary" variant="tonal" class="px-4 rounded-pill" :disabled="busy" @click="deleteDialog = false">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog v-model="previewDialog" max-width="1120" scrollable @after-leave="preview = ''">
    <v-card class="media-attachment-preview">
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">{{ previewName }}</v-card-title>
      <v-card-text class="pa-0 media-attachment-preview__content">
        <iframe v-if="previewKind === 'pdf' && preview" :src="preview" :title="`Preview ${previewName}`" class="media-attachment-preview__frame" />
        <div v-else-if="previewKind === 'image' && preview" class="media-attachment-preview__image-wrap">
          <img :src="preview" :alt="previewName" class="media-attachment-preview__image" />
        </div>
        <div v-else class="pa-5 text-body-2 text-medium-emphasis">This file cannot be previewed here. Use Open in new tab to view it.</div>
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn v-if="preview" :href="preview" target="_blank" rel="noopener noreferrer" color="primary" variant="tonal" class="rounded-pill px-4" prepend-icon="mdi-open-in-new">Open in new tab</v-btn>
        <v-btn color="secondary" variant="tonal" class="rounded-pill px-4" @click="previewDialog = false">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-snackbar v-model="showNotice" location="top right" color="success">{{ notice }}</v-snackbar>
  <v-snackbar v-model="errorSnackbar" location="top right" color="error" rounded="lg" timeout="4000" max-width="420">
    <div class="d-flex align-start ga-3">
      <v-icon size="20">mdi-alert-circle-outline</v-icon>
      <div class="snackbar-error-text">
        <div class="text-body-1 font-weight-medium">{{ errorSnackTitle }}</div>
        <div v-if="errorSnackDescription" class="text-body-2 text-medium-emphasis mt-1">{{ errorSnackDescription }}</div>
      </div>
    </div>
  </v-snackbar>
</template>

<style scoped>
.media-attachment-preview { overflow: hidden; }
.media-attachment-preview__content { min-height: min(70vh, 720px); background: rgba(var(--v-theme-on-surface), 0.03); }
.media-attachment-preview__frame { display: block; width: 100%; height: min(70vh, 720px); border: 0; background: #fff; }
.media-attachment-preview__image-wrap { display: flex; align-items: center; justify-content: center; min-height: min(70vh, 720px); padding: 20px; }
.media-attachment-preview__image { display: block; max-width: 100%; max-height: min(65vh, 680px); object-fit: contain; }
.media-item { cursor: pointer; }
.media-item:focus-visible { outline: 2px solid rgb(var(--v-theme-primary)); outline-offset: 2px; }
.media-item--disabled { cursor: wait; }
.media-empty { display: flex; min-height: 220px; flex-direction: column; align-items: center; justify-content: center; padding: 32px 20px; border: 1px dashed rgb(var(--v-theme-inputBorder)); border-radius: 12px; background: rgba(var(--v-theme-on-surface), 0.02); text-align: center; }
.media-empty__icon { display: flex; align-items: center; justify-content: center; width: 64px; height: 64px; margin-bottom: 16px; border-radius: 50%; color: rgb(var(--v-theme-primary)); background: rgba(var(--v-theme-primary), 0.08); }
.media-empty__title { color: rgb(var(--v-theme-on-surface)); font-size: 1rem; font-weight: 600; }
.media-empty__hint { margin: 6px 0 0; color: rgba(var(--v-theme-on-surface), 0.6); font-size: 0.875rem; }
.media-path__row { display: flex; align-items: center; min-width: 0; padding-inline-start: calc(var(--path-depth, 0) * 16px); }
.media-path__icon { flex: none; color: rgba(var(--v-theme-on-surface), 0.55); }
.media-path__button { min-width: 0; max-width: calc(100% - 18px); height: auto !important; min-height: 32px; text-transform: none; letter-spacing: normal; }
.media-path__button :deep(.v-btn__content) { overflow-wrap: anywhere; white-space: normal; text-align: start; }
.snackbar-error-text { max-width: 340px; word-break: break-word; }
</style>
