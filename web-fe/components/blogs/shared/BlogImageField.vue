<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { assertBlogJpegFile, BLOG_IMAGE_HEIGHT, BLOG_IMAGE_WIDTH } from "@/utils/blog-image";

const props = withDefaults(
  defineProps<{
    label: string;
    imageUrl: string;
    modelValue: File | null;
    removeLabel: string;
    hint?: string;
    disabled?: boolean;
  }>(),
  {
    disabled: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [File | null];
  remove: [];
}>();

const inputRef = ref<HTMLInputElement | null>(null);
const localUrl = ref("");
const error = ref("");
const dragging = ref(false);

const previewUrl = computed(() => localUrl.value || props.imageUrl);
const hasPreview = computed(() => !!previewUrl.value);

const clearLocalUrl = () => {
  if (!localUrl.value) return;
  URL.revokeObjectURL(localUrl.value);
  localUrl.value = "";
};

watch(
  () => props.modelValue,
  (file) => {
    clearLocalUrl();
    if (file) localUrl.value = URL.createObjectURL(file);
  },
);

onBeforeUnmount(clearLocalUrl);

const openPicker = () => {
  if (props.disabled) return;
  inputRef.value?.click();
};

const acceptFile = async (file: File | null) => {
  error.value = "";
  if (!file) return;
  try {
    await assertBlogJpegFile(file, props.label);
    emit("update:modelValue", file);
  } catch (err: any) {
    emit("update:modelValue", null);
    error.value = err?.message || `${props.label} must be a JPEG or JPG file.`;
  }
};

const onInput = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] ?? null;
  input.value = "";
  await acceptFile(file);
};

const onDragOver = (event: DragEvent) => {
  event.preventDefault();
  if (props.disabled) return;
  dragging.value = true;
};

const onDragLeave = (event: DragEvent) => {
  const current = event.currentTarget as HTMLElement;
  const related = event.relatedTarget as Node | null;
  if (related && current.contains(related)) return;
  dragging.value = false;
};

const onDrop = async (event: DragEvent) => {
  event.preventDefault();
  dragging.value = false;
  if (props.disabled) return;
  await acceptFile(event.dataTransfer?.files?.[0] ?? null);
};

const onDelete = () => {
  error.value = "";
  if (props.modelValue) {
    emit("update:modelValue", null);
    return;
  }
  emit("remove");
};
</script>

<template>
  <div class="blog-image-field">
    <div class="blog-image-field__label">{{ label }}</div>
    <input
      ref="inputRef"
      class="blog-image-field__input"
      type="file"
      accept="image/jpeg,.jpg,.jpeg"
      :aria-label="label"
      :disabled="disabled"
      @change="onInput"
    />
    <div
      v-if="!hasPreview"
      class="blog-image-zone blog-image-zone--empty"
      :class="{ 'blog-image-zone--active': dragging }"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <v-icon icon="mdi-image-outline" size="48" color="secondary" />
      <div class="text-h6 mt-3">No image yet</div>
      <p class="text-body-2 text-medium-emphasis mb-0 mt-1 text-center">
        You can leave this empty.
      </p>
      <v-btn
        color="info"
        variant="elevated"
        class="mt-4"
        prepend-icon="mdi-upload"
        :disabled="disabled"
        @click="openPicker"
      >
        Upload image
      </v-btn>
    </div>
    <div
      v-else
      class="blog-image-zone blog-image-zone--filled"
      :class="{ 'blog-image-zone--active': dragging }"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <div class="blog-image-tile">
        <img :src="previewUrl" :alt="label" class="blog-image-tile__preview" :width="BLOG_IMAGE_WIDTH" :height="BLOG_IMAGE_HEIGHT" />
      </div>
      <div class="blog-image-zone__actions">
        <v-btn
          icon
          size="small"
          color="info"
          variant="elevated"
          :disabled="disabled"
          aria-label="Upload image"
          @click.stop="openPicker"
        >
          <v-icon icon="mdi-upload" size="18" />
        </v-btn>
        <v-btn
          icon
          size="small"
          color="error"
          variant="elevated"
          :disabled="disabled"
          :aria-label="modelValue ? 'Clear selection' : removeLabel"
          @click.stop="onDelete"
        >
          <v-icon icon="mdi-delete-outline" size="18" />
        </v-btn>
      </div>
    </div>
    <div class="blog-image-field__hint">{{ hint || `JPEG or JPG, exactly 3840×2160. The ${label.toLowerCase()} is optional.` }}</div>
    <div v-if="error" class="blog-image-field__error">{{ error }}</div>
  </div>
</template>

<style scoped>
.blog-image-field__label {
  margin-bottom: 8px;
  font-size: 0.875rem;
  font-weight: 600;
}

.blog-image-field__input {
  display: none;
}

.blog-image-zone {
  border: 1px dashed rgba(var(--v-theme-on-surface), var(--v-border-opacity));
  border-radius: 8px;
}

.blog-image-zone--empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-block-size: 16rem;
  padding: 2rem 1.5rem;
}

.blog-image-zone--filled {
  position: relative;
  width: fit-content;
  max-width: 100%;
  padding: 1.25rem;
}

.blog-image-zone--active {
  border-color: rgb(var(--v-theme-info));
  background: rgba(var(--v-theme-info), 0.04);
}

.blog-image-tile {
  position: relative;
  overflow: hidden;
  border-radius: 8px;
  max-width: 100%;
}

.blog-image-tile__preview {
  display: block;
  width: auto;
  max-width: 100%;
  height: auto;
}

.blog-image-zone__actions {
  position: absolute;
  z-index: 1;
  display: flex;
  inset-block-start: 12px;
  inset-inline-end: 12px;
  gap: 4px;
}

.blog-image-zone__actions :deep(.v-btn) {
  inline-size: 32px;
  block-size: 32px;
  border: 2px solid #fff !important;
  box-shadow: 0 1px 4px rgb(0 0 0 / 35%);
}

.blog-image-field__hint {
  margin-top: 8px;
  color: rgb(var(--v-theme-grey100));
  font-size: 0.75rem;
}

.blog-image-field__error {
  margin-top: 8px;
  color: rgb(var(--v-theme-error));
  font-size: 0.75rem;
}
</style>
