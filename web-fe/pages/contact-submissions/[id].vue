<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import InfoList, { type InfoListItem } from '@/components/common/InfoList.vue';
import {
  getContactSubmissionById,
  replyContactSubmission,
  type ContactSubmissionRow,
} from '@/services/graphql/contact-submissions.service';
import { getCurrentUserPermissionCodes, hasPermission } from '@/services/graphql/user-permissions.service';
import { refreshNotificationBell } from '@/components/lc/Full/vertical-header/NotificationDD.vue';

definePageMeta({ middleware: ['auth'] });

const route = useRoute();
const router = useRouter();
const LIST_PENDING_KEY = 'blackpearl:contact-submissions-list-pending';
const REPLY_MAX = 10000;

const id = computed(() => String(route.params.id || ''));
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const success = ref(false);
const successText = ref('');
const replyBody = ref('');
const record = ref<ContactSubmissionRow | null>(null);
const canReply = ref(false);
const formRef = ref<{ validate: () => Promise<{ valid: boolean }> } | null>(null);

const breadcrumbs = [
  { title: 'Contact submissions', to: '/contact-submissions', disabled: false },
  { title: 'View', disabled: true },
];

const pageSubtitle = computed(() => record.value?.subject?.trim() || 'Contact submission');

const formatWhen = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
};

const replyStatusLabel = computed(() => {
  if (!record.value?.replyBody) return '—';
  if (record.value.replyEmailStatus === 'sent') return 'Sent';
  if (record.value.replyEmailStatus === 'failed') return 'Failed';
  if (record.value.replyEmailStatus === 'queued') return 'Queued';
  return 'Replied';
});

const items = computed<InfoListItem[]>(() => [
  { label: 'Name', value: record.value?.submitterName?.trim() || '—' },
  { label: 'Email', value: record.value?.submitterEmail?.trim() || '—' },
  { label: 'Subject', value: record.value?.subject?.trim() || '—' },
  { label: 'Received', value: formatWhen(record.value?.createdAt) },
  { label: 'Attachment', value: record.value?.attachmentFileName?.trim() || '—' },
  { label: 'Reply status', value: replyStatusLabel.value },
]);

const replyRules = [
  (value: string) => !!String(value || '').trim() || 'Reply is required',
  (value: string) => String(value || '').trim().length <= REPLY_MAX || `Reply must be at most ${REPLY_MAX} characters`,
];

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const response = await getContactSubmissionById(id.value);
    record.value = response.data?.contactSubmissionsFindOne ?? null;
    if (!record.value) error.value = 'Submission not found.';
    else await refreshNotificationBell();
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Failed to load submission.';
  } finally {
    loading.value = false;
  }
};

const returnToList = async () => {
  if (import.meta.client) sessionStorage.setItem(LIST_PENDING_KEY, '1');
  await router.push('/contact-submissions');
};

const sendReply = async () => {
  if (!canReply.value || !record.value) return;
  const validation = await formRef.value?.validate();
  if (validation && !validation.valid) return;
  saving.value = true;
  error.value = '';
  try {
    const response = await replyContactSubmission(record.value.id, replyBody.value.trim());
    record.value = response.data?.contactSubmissionsReply ?? record.value;
    replyBody.value = '';
    successText.value = 'Reply has been queued.';
    success.value = true;
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Reply failed.';
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  const codes = await getCurrentUserPermissionCodes();
  const canRead = hasPermission(codes, 'contact_submissions.read');
  canReply.value = hasPermission(codes, 'contact_submissions.reply');
  if (!canRead) {
    await router.replace('/dashboards/dashboard');
    return;
  }
  await load();
});
</script>

<template>
  <v-card elevation="10">
    <div class="d-flex align-center justify-space-between flex-wrap ga-3 pa-6 border-b">
      <div class="min-width-0">
        <h3 class="text-h5 font-weight-bold mb-1">Contact submission</h3>
        <p class="text-subtitle-1 text-medium-emphasis mb-0">{{ pageSubtitle }}</p>
      </div>
      <v-breadcrumbs :items="breadcrumbs" class="record-form-crumbs pa-0 flex-shrink-0" density="compact">
        <template #divider>
          <span class="text-medium-emphasis">/</span>
        </template>
      </v-breadcrumbs>
    </div>
    <v-card-text class="pa-6">
      <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mb-4" rounded="md">{{ error }}</v-alert>
      <v-skeleton-loader v-if="loading" type="article" />
      <template v-else-if="record">
        <InfoList :items="items" />
        <section class="mt-6">
          <div class="text-subtitle-1 font-weight-bold mb-2">Message</div>
          <div class="contact-submission-message">{{ record.message }}</div>
        </section>
        <p v-if="record.attachmentDownloadUrl" class="mt-4 mb-0">
          <a :href="record.attachmentDownloadUrl" target="_blank" rel="noopener">{{ record.attachmentFileName || 'Attachment' }}</a>
        </p>
        <section v-if="record.replyBody" class="mt-6">
          <div class="text-subtitle-1 font-weight-bold mb-2">Reply</div>
          <div class="contact-submission-message">{{ record.replyBody }}</div>
          <p class="text-caption text-medium-emphasis mt-2 mb-0">{{ formatWhen(record.repliedAt) }}</p>
        </section>
        <v-form v-if="canReply" id="contact-submission-reply-form" ref="formRef" class="mt-6" validate-on="input lazy" @submit.prevent="sendReply">
          <v-textarea
            v-model="replyBody"
            label="Reply"
            color="primary"
            variant="outlined"
            density="compact"
            hide-details="auto"
            rows="5"
            :rules="replyRules"
          />
        </v-form>
      </template>
    </v-card-text>
    <v-card-actions v-if="!loading" class="pa-5 border-t ga-2">
      <v-btn variant="tonal" color="secondary" class="rounded-pill px-4" @click="returnToList">Back</v-btn>
      <v-spacer />
      <v-btn
        v-if="canReply && record"
        type="submit"
        form="contact-submission-reply-form"
        variant="tonal"
        color="success"
        class="rounded-pill px-4"
        :loading="saving"
      >
        Send reply
      </v-btn>
    </v-card-actions>
  </v-card>
  <v-snackbar v-model="success" location="top right" color="success" rounded="pill" timeout="2500">
    <div class="d-flex align-center ga-2">
      <v-icon size="18">mdi-check-circle-outline</v-icon>
      <span>{{ successText }}</span>
    </div>
  </v-snackbar>
</template>

<style scoped>
.record-form-crumbs :deep(.v-breadcrumbs-item) { padding: 0; font-size: 0.875rem; }
.record-form-crumbs :deep(.v-breadcrumbs-divider) { padding: 0 6px; }
.contact-submission-message {
  white-space: pre-wrap;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  padding: 16px;
  background: rgba(var(--v-theme-on-surface), 0.02);
}
</style>
