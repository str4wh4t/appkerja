<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { EditorContent, useEditor } from "@tiptap/vue-3";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import EditorMenu from "@/components/forms/plugins/editor/EditorMenu.vue";
import "@/components/forms/plugins/editor/EditorMenubar.vue";
import {
  blogBodyToEditorContent,
  stringifyBlogBody,
} from "@/utils/blog-body";

const props = defineProps<{
  modelValue: string;
  error?: string;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
  blur: [];
  ready: [];
}>();

const linkDialog = ref(false);
const linkUrl = ref("");
const linkError = ref("");

const editor = useEditor({
  extensions: [
    StarterKit,
    Link.configure({
      openOnClick: false,
      autolink: true,
      defaultProtocol: "https",
      HTMLAttributes: {
        rel: "noopener noreferrer",
        target: "_blank",
      },
    }),
  ],
  content: blogBodyToEditorContent(props.modelValue),
  editorProps: {
    attributes: {
      class: "blog-body-editor__surface",
    },
  },
  onCreate: ({ editor: instance }) => {
    emit("update:modelValue", stringifyBlogBody(instance.getJSON()));
    emit("ready");
  },
  onUpdate: ({ editor: instance }) => {
    emit("update:modelValue", stringifyBlogBody(instance.getJSON()));
  },
  onBlur: () => {
    emit("blur");
  },
});

const isEmpty = computed(() => editor.value?.isEmpty ?? true);

watch(
  () => props.modelValue,
  (value) => {
    const instance = editor.value;
    if (!instance) return;
    const next = stringifyBlogBody(instance.getJSON());
    if (next === String(value || "")) return;
    instance.commands.setContent(blogBodyToEditorContent(value), false);
  },
);

onBeforeUnmount(() => {
  editor.value?.destroy();
});

const normalizeLinkUrl = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

const openLinkDialog = () => {
  const instance = editor.value;
  if (!instance) return;
  linkUrl.value = String(instance.getAttributes("link").href || "");
  linkError.value = "";
  linkDialog.value = true;
};

const closeLinkDialog = () => {
  linkDialog.value = false;
  linkError.value = "";
  editor.value?.chain().focus().run();
};

const applyLink = () => {
  const instance = editor.value;
  if (!instance) return;
  const href = normalizeLinkUrl(linkUrl.value);
  if (!href) {
    instance.chain().focus().extendMarkRange("link").unsetLink().run();
    closeLinkDialog();
    return;
  }
  if (!/^(https?:\/\/|mailto:)/i.test(href)) {
    linkError.value = "Enter a valid http, https, or mailto link.";
    return;
  }
  instance.chain().focus().extendMarkRange("link").setLink({ href }).run();
  closeLinkDialog();
};

const removeLink = () => {
  editor.value?.chain().focus().extendMarkRange("link").unsetLink().run();
};
</script>

<template>
  <div
    class="blog-body-editor"
    :class="{ 'blog-body-editor--error': !!error }"
  >
    <perfect-scrollbar
      v-if="editor"
      class="d-flex align-center cursor-pointer menuBar"
    >
      <EditorMenu
        icon="bold"
        title="Bold"
        :action="() => editor?.chain().focus().toggleBold().run()"
        :is-active="() => !!editor?.isActive('bold')"
      />
      <EditorMenu
        icon="italic"
        title="Italic"
        :action="() => editor?.chain().focus().toggleItalic().run()"
        :is-active="() => !!editor?.isActive('italic')"
      />
      <EditorMenu
        icon="strikethrough"
        title="Strike"
        :action="() => editor?.chain().focus().toggleStrike().run()"
        :is-active="() => !!editor?.isActive('strike')"
      />
      <div class="divider" />
      <EditorMenu
        icon="h-2"
        title="Heading 2"
        :action="() => editor?.chain().focus().toggleHeading({ level: 2 }).run()"
        :is-active="() => !!editor?.isActive('heading', { level: 2 })"
      />
      <EditorMenu
        icon="h-3"
        title="Heading 3"
        :action="() => editor?.chain().focus().toggleHeading({ level: 3 }).run()"
        :is-active="() => !!editor?.isActive('heading', { level: 3 })"
      />
      <EditorMenu
        icon="paragraph"
        title="Paragraph"
        :action="() => editor?.chain().focus().setParagraph().run()"
        :is-active="() => !!editor?.isActive('paragraph')"
      />
      <EditorMenu
        icon="list-unordered"
        title="Bullet List"
        :action="() => editor?.chain().focus().toggleBulletList().run()"
        :is-active="() => !!editor?.isActive('bulletList')"
      />
      <EditorMenu
        icon="list-ordered"
        title="Ordered List"
        :action="() => editor?.chain().focus().toggleOrderedList().run()"
        :is-active="() => !!editor?.isActive('orderedList')"
      />
      <div class="divider" />
      <EditorMenu
        icon="double-quotes-l"
        title="Blockquote"
        :action="() => editor?.chain().focus().toggleBlockquote().run()"
        :is-active="() => !!editor?.isActive('blockquote')"
      />
      <EditorMenu
        icon="separator"
        title="Horizontal Rule"
        :action="() => editor?.chain().focus().setHorizontalRule().run()"
      />
      <div class="divider" />
      <EditorMenu
        icon="link"
        title="Link"
        :action="openLinkDialog"
        :is-active="() => !!editor?.isActive('link')"
      />
      <EditorMenu
        icon="link-unlink"
        title="Remove link"
        :action="removeLink"
      />
      <EditorMenu
        icon="text-wrap"
        title="Hard Break"
        :action="() => editor?.chain().focus().setHardBreak().run()"
      />
      <EditorMenu
        icon="format-clear"
        title="Clear Format"
        :action="() => editor?.chain().focus().clearNodes().unsetAllMarks().run()"
      />
      <div class="divider" />
      <EditorMenu
        icon="arrow-go-back-line"
        title="Undo"
        :action="() => editor?.chain().focus().undo().run()"
      />
      <EditorMenu
        icon="arrow-go-forward-line"
        title="Redo"
        :action="() => editor?.chain().focus().redo().run()"
      />
    </perfect-scrollbar>
    <div class="blog-body-editor__body">
      <div v-if="isEmpty" class="blog-body-editor__placeholder">Write the blog content</div>
      <EditorContent :editor="editor" class="blog-body-editor__content" />
    </div>
  </div>
  <div v-if="error" class="text-caption text-error mt-1">{{ error }}</div>
  <div v-else class="text-caption text-medium-emphasis mt-1">Required</div>

  <v-dialog v-model="linkDialog" max-width="480" persistent>
    <v-card>
      <v-card-title class="bg-primary text-white d-flex align-center justify-space-between">
        <span>Link</span>
        <v-btn icon variant="text" color="white" aria-label="Close" @click="closeLinkDialog">
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </v-card-title>
      <v-card-text class="pa-5">
        <v-text-field
          v-model="linkUrl"
          label="URL"
          color="primary"
          variant="outlined"
          density="compact"
          hide-details="auto"
          hint="https, http, or mailto"
          persistent-hint
          :error-messages="linkError"
          @keyup.enter="applyLink"
        />
      </v-card-text>
      <v-card-actions class="pa-5 pt-0">
        <v-spacer />
        <v-btn variant="tonal" color="success" class="rounded-pill px-4" @click="applyLink">
          Apply
        </v-btn>
        <v-btn variant="tonal" color="secondary" class="rounded-pill px-4" @click="closeLinkDialog">
          Close
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.blog-body-editor {
  border: 1px solid rgb(var(--v-theme-inputBorder));
  border-radius: 7px;
  overflow: hidden;
}

.blog-body-editor:focus-within {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-primary));
}

.blog-body-editor :deep(.menuBar) {
  border: 0;
  border-bottom: 1px solid rgb(var(--v-theme-inputBorder));
  border-radius: 0;
}

.blog-body-editor__body {
  position: relative;
}

.blog-body-editor__placeholder {
  position: absolute;
  top: 20px;
  left: 20px;
  color: rgba(var(--v-theme-on-surface), 0.45);
  pointer-events: none;
}

.blog-body-editor__content :deep(.blog-body-editor__surface) {
  min-height: 240px;
  border: 0;
  border-radius: 0;
  outline: none;
}

.blog-body-editor__content :deep(.blog-body-editor__surface a) {
  color: rgb(var(--v-theme-primary));
  text-decoration: underline;
}

.blog-body-editor--error,
.blog-body-editor--error:hover,
.blog-body-editor--error:focus-within {
  border-color: rgb(var(--v-theme-error));
}

.blog-body-editor--error:focus-within {
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-error));
}
</style>
