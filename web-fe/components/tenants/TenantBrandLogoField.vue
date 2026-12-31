<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';

const props = withDefaults(defineProps<{
  imageUrl: string;
  modelValue: File | null;
  disabled?: boolean;
  variant?: 'square' | 'horizontal';
}>(), { disabled: false, variant: 'square' });

const emit = defineEmits<{
  'update:modelValue': [File | null];
  'validation-error': [string];
  remove: [];
}>();

const isHorizontal = computed(() => props.variant === 'horizontal');
const expectedWidth = computed(() => (isHorizontal.value ? 1200 : 512));
const expectedHeight = computed(() => (isHorizontal.value ? 300 : 512));
const sizeLabel = computed(() => `${expectedWidth.value}×${expectedHeight.value}`);
const formatError = computed(() => `Logo${isHorizontal.value ? ' horizontal' : ''} must be a PNG image exactly ${sizeLabel.value} pixels.`);
const validError = computed(() => `Logo${isHorizontal.value ? ' horizontal' : ''} must be a valid PNG image exactly ${sizeLabel.value} pixels.`);
const fieldLabel = computed(() => (isHorizontal.value ? 'Site logo horizontal' : 'Site logo'));
const hint = computed(() =>
  isHorizontal.value
    ? 'PNG, exactly 1200×300 px. Compressed horizontal-logo files are generated at 320×80, 640×160, 960×240, and 1200×300 px.'
    : 'PNG, exactly 512×512 px. Compressed logo and favicon files are generated at 16, 32, 48, 180, 192, and 512 px.',
);

const inputRef = ref<HTMLInputElement | null>(null);
const localUrl = ref('');
const error = ref('');
const dragging = ref(false);
const previewUrl = computed(() => localUrl.value || props.imageUrl);
const hasPreview = computed(() => Boolean(previewUrl.value));

const clearLocalUrl = () => {
  if (!localUrl.value) return;
  URL.revokeObjectURL(localUrl.value);
  localUrl.value = '';
};

watch(() => props.modelValue, (file) => {
  clearLocalUrl();
  if (file) localUrl.value = URL.createObjectURL(file);
});
onBeforeUnmount(clearLocalUrl);

const openPicker = () => {
  if (!props.disabled) inputRef.value?.click();
};

const acceptFile = async (file: File | null) => {
  error.value = '';
  emit('validation-error', '');
  if (!file) return;
  if (file.type !== 'image/png') {
    error.value = formatError.value;
  } else {
    try {
      const image = await createImageBitmap(file);
      const matches = image.width === expectedWidth.value && image.height === expectedHeight.value;
      image.close();
      if (!matches) error.value = formatError.value;
    } catch {
      error.value = validError.value;
    }
  }
  if (error.value) {
    emit('update:modelValue', null);
    emit('validation-error', error.value);
    return;
  }
  emit('update:modelValue', file);
};

const onInput = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] ?? null;
  input.value = '';
  await acceptFile(file);
};

const onDragOver = (event: DragEvent) => {
  event.preventDefault();
  if (!props.disabled) dragging.value = true;
};
const onDragLeave = (event: DragEvent) => {
  const current = event.currentTarget as HTMLElement;
  const related = event.relatedTarget as Node | null;
  if (!related || !current.contains(related)) dragging.value = false;
};
const onDrop = async (event: DragEvent) => {
  event.preventDefault();
  dragging.value = false;
  if (!props.disabled) await acceptFile(event.dataTransfer?.files?.[0] ?? null);
};

const onDelete = () => {
  error.value = '';
  emit('validation-error', '');
  if (props.modelValue) {
    emit('update:modelValue', null);
    return;
  }
  emit('remove');
};
</script>

<template>
  <div class="tenant-brand-logo-field" :class="{ 'tenant-brand-logo-field--horizontal': isHorizontal }">
    <div class="tenant-brand-logo-field__label">{{ fieldLabel }}</div>
    <input ref="inputRef" class="tenant-brand-logo-field__input" type="file" accept="image/png" :disabled="disabled" @change="onInput" />
    <div
      v-if="!hasPreview"
      class="tenant-brand-logo-zone tenant-brand-logo-zone--empty"
      :class="{ 'tenant-brand-logo-zone--active': dragging }"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <v-icon icon="mdi-image-outline" size="48" color="secondary" />
      <div class="text-h6 mt-3">{{ isHorizontal ? 'No horizontal logo yet' : 'No logo yet' }}</div>
      <p class="text-body-2 text-medium-emphasis mb-0 mt-1 text-center">You can leave this empty.</p>
      <v-btn color="info" variant="elevated" class="mt-4" prepend-icon="mdi-upload" :disabled="disabled" @click="openPicker">
        {{ isHorizontal ? 'Upload horizontal logo' : 'Upload logo' }}
      </v-btn>
    </div>
    <div
      v-else
      class="tenant-brand-logo-zone tenant-brand-logo-zone--filled"
      :class="{ 'tenant-brand-logo-zone--active': dragging }"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <div class="tenant-brand-logo-tile">
        <img :src="previewUrl" :alt="isHorizontal ? 'Tenant site logo horizontal preview' : 'Tenant site logo preview'" class="tenant-brand-logo-tile__preview" :width="expectedWidth" :height="expectedHeight" />
      </div>
      <div class="tenant-brand-logo-zone__actions">
        <v-btn icon size="small" color="info" variant="elevated" :disabled="disabled" :aria-label="isHorizontal ? 'Upload another horizontal logo' : 'Upload another logo'" @click.stop="openPicker">
          <v-icon icon="mdi-upload" size="18" />
        </v-btn>
        <v-btn icon size="small" color="error" variant="elevated" :disabled="disabled" :aria-label="modelValue ? 'Clear selection' : (isHorizontal ? 'Remove site logo horizontal' : 'Remove site logo')" @click.stop="onDelete">
          <v-icon icon="mdi-delete-outline" size="18" />
        </v-btn>
      </div>
    </div>
    <div class="tenant-brand-logo-field__hint">{{ hint }}</div>
    <div v-if="error" class="tenant-brand-logo-field__error">{{ error }}</div>
  </div>
</template>

<style scoped>
.tenant-brand-logo-field__label { margin-bottom: 8px; font-size: 0.875rem; font-weight: 600; }
.tenant-brand-logo-field__input { display: none; }
.tenant-brand-logo-zone { border: 1px dashed rgba(var(--v-theme-on-surface), var(--v-border-opacity)); border-radius: 8px; }
.tenant-brand-logo-zone--empty { display: flex; min-block-size: 16rem; flex-direction: column; align-items: center; justify-content: center; padding: 2rem 1.5rem; }
.tenant-brand-logo-zone--filled { position: relative; width: fit-content; max-width: 100%; padding: 1.25rem; }
.tenant-brand-logo-zone--active { border-color: rgb(var(--v-theme-info)); background: rgba(var(--v-theme-info), 0.04); }
.tenant-brand-logo-tile { position: relative; overflow: hidden; border-radius: 8px; max-width: 100%; }
.tenant-brand-logo-tile__preview { display: block; width: auto; max-width: 100%; height: auto; background: transparent; }
.tenant-brand-logo-zone__actions { position: absolute; z-index: 1; display: flex; gap: 4px; inset-block-start: 12px; inset-inline-end: 12px; }
.tenant-brand-logo-zone__actions :deep(.v-btn) { inline-size: 32px; block-size: 32px; border: 2px solid #fff !important; box-shadow: 0 1px 4px rgb(0 0 0 / 35%); }
.tenant-brand-logo-field__hint, .tenant-brand-logo-field__error { margin-top: 8px; font-size: 0.75rem; }
.tenant-brand-logo-field__hint { color: rgb(var(--v-theme-grey100)); }
.tenant-brand-logo-field__error { color: rgb(var(--v-theme-error)); }
</style>
