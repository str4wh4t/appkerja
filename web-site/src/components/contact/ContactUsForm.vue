<script setup lang="ts">
import { onMounted, ref } from "vue";

const props = defineProps<{
  endpoint: string;
  tenantCode: string;
  labels: {
    name: string;
    email: string;
    subject: string;
    message: string;
    attachment: string;
    attachmentHint: string;
    attachmentChoose: string;
    submit: string;
    success: string;
    error: string;
  };
}>();

const name = ref("");
const email = ref("");
const subject = ref("");
const message = ref("");
const companyWebsite = ref("");
const file = ref<File | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const maxBytes = ref(2 * 1024 * 1024);
const loadingLimits = ref(true);
const submitting = ref(false);
const error = ref("");
const success = ref(false);

const loadLimits = async () => {
  loadingLimits.value = true;
  try {
    const response = await fetch(props.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: `query ContactSubmissionAttachmentLimits {
          contactSubmissionsAttachmentLimits { maxBytes maxCount }
        }`,
      }),
    });
    const result = await response.json();
    const limits = result.data?.contactSubmissionsAttachmentLimits;
    if (limits?.maxBytes) maxBytes.value = limits.maxBytes;
  } catch {
    /* keep env defaults */
  } finally {
    loadingLimits.value = false;
  }
};

const onFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const selected = input.files?.[0] ?? null;
  error.value = "";
  if (!selected) {
    file.value = null;
    return;
  }
  if (selected.size > maxBytes.value) {
    error.value = props.labels.error;
    input.value = "";
    file.value = null;
    return;
  }
  file.value = selected;
};

const submit = async () => {
  if (submitting.value) return;
  error.value = "";
  success.value = false;
  if (companyWebsite.value.trim()) return;
  submitting.value = true;
  try {
    const operations = {
      query: `mutation ContactSubmissionsCreate($contactSubmissionCreateInput: ContactSubmissionCreateInput!, $file: Upload) {
        contactSubmissionsCreate(contactSubmissionCreateInput: $contactSubmissionCreateInput, file: $file) { id }
      }`,
      variables: {
        contactSubmissionCreateInput: {
          tenantCode: props.tenantCode,
          submitterName: name.value.trim(),
          submitterEmail: email.value.trim(),
          subject: subject.value.trim(),
          message: message.value.trim(),
          companyWebsite: companyWebsite.value.trim() || null,
        },
        file: null,
      },
    };
    const form = new FormData();
    form.append("operations", JSON.stringify(operations));
    if (file.value) {
      form.append("map", JSON.stringify({ "0": ["variables.file"] }));
      form.append("0", file.value, file.value.name);
    } else {
      form.append("map", JSON.stringify({}));
    }
    const response = await fetch(props.endpoint, { method: "POST", body: form });
    const result = await response.json();
    if (result.errors?.length) throw new Error(result.errors[0]?.message || props.labels.error);
    if (!result.data?.contactSubmissionsCreate?.id) throw new Error(props.labels.error);
    success.value = true;
    name.value = "";
    email.value = "";
    subject.value = "";
    message.value = "";
    file.value = null;
    if (fileInput.value) fileInput.value.value = "";
  } catch {
    error.value = props.labels.error;
  } finally {
    submitting.value = false;
  }
};

onMounted(() => {
  void loadLimits();
});
</script>

<template>
  <form class="contact-form" @submit.prevent="submit">
    <div class="hp-field" aria-hidden="true">
      <label>
        Company website
        <input v-model="companyWebsite" type="text" tabindex="-1" autocomplete="off" />
      </label>
    </div>
    <label>
      {{ labels.name }}
      <input v-model="name" type="text" required maxlength="100" autocomplete="name" />
    </label>
    <label>
      {{ labels.email }}
      <input v-model="email" type="email" required maxlength="255" autocomplete="email" />
    </label>
    <label>
      {{ labels.subject }}
      <input v-model="subject" type="text" required maxlength="200" />
    </label>
    <label>
      {{ labels.message }}
      <textarea v-model="message" required rows="6" maxlength="5000" />
    </label>
    <label class="attachment-field">
      {{ labels.attachment }}
      <span class="attachment-control">
        <span class="icon-[lucide--paperclip]" aria-hidden="true"></span>
        <span class="attachment-name">{{ file?.name || labels.attachmentChoose }}</span>
        <input
          ref="fileInput"
          type="file"
          :disabled="loadingLimits"
          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
          @change="onFileChange"
        />
      </span>
      <span class="field-hint">{{ labels.attachmentHint }}</span>
    </label>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <p v-if="success" class="form-success" role="status">{{ labels.success }}</p>
    <button
      type="submit"
      class="contact-submit"
      :class="{ 'btn-busy': submitting }"
      :disabled="submitting || loadingLimits"
      :aria-busy="submitting"
    >
      <span :class="{ 'btn-busy-label-hidden': submitting }">{{ labels.submit }}</span>
      <span v-if="submitting" class="btn-busy-spinner" aria-hidden="true"></span>
    </button>
  </form>
</template>

<style scoped>
.contact-form {
  display: grid;
  gap: 1rem;
}
.contact-form label {
  display: grid;
  gap: 0.35rem;
  font-size: 0.9rem;
  font-weight: 500;
}
.contact-form input,
.contact-form textarea {
  width: 100%;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--bg);
  color: var(--text);
  font: inherit;
}
.field-hint {
  font-size: 0.8rem;
  font-weight: 400;
  color: var(--muted);
}
.attachment-control {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 43px;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--bg);
  color: var(--text);
  font-weight: 400;
  cursor: pointer;
}
.attachment-control > span:first-child {
  flex: 0 0 auto;
  color: var(--accent);
  font-size: 16px;
}
.attachment-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.attachment-control input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.attachment-control:has(input:disabled) {
  opacity: 0.6;
  cursor: not-allowed;
}
.attachment-control:has(input:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.hp-field {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}
.form-error {
  color: #c62828;
  margin: 0;
}
.form-success {
  color: #2e7d32;
  margin: 0;
}
.contact-submit {
  justify-self: start;
  padding: 0.55rem 1.25rem;
  border: 0;
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
.contact-submit:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.contact-submit.btn-busy:disabled {
  opacity: 1;
}
</style>