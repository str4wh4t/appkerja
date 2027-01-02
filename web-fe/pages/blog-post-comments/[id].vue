<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import InfoList, { type InfoListItem } from "@/components/common/InfoList.vue";
import {
  approveBlogPostComment,
  getBlogPostCommentById,
  replyBlogPostComment,
  updateBlogPostComment,
  type BlogPostCommentRow,
} from "@/services/graphql/blog-post-comments.service";
import { getCurrentUserPermissionCodes, hasPermission } from "@/services/graphql/user-permissions.service";
import { requireBlogAccess } from "@/composables/useBlogAccess";
import { refreshNotificationBell } from "@/components/lc/Full/vertical-header/NotificationDD.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const router = useRouter();
const LIST_PENDING_KEY = "blackpearl:blog-post-comments-list-pending";
const BODY_MAX = 2000;

const id = computed(() => String(route.params.id || ""));
const loading = ref(true);
const saving = ref(false);
const error = ref("");
const success = ref(false);
const successText = ref("");
const body = ref("");
const replyBody = ref("");
const record = ref<BlogPostCommentRow | null>(null);
const canUpdate = ref(false);
const canApprove = ref(false);
const canReply = ref(false);
const formRef = ref<{ validate: () => Promise<{ valid: boolean }> } | null>(null);
const replyFormRef = ref<{ validate: () => Promise<{ valid: boolean }> } | null>(null);

const breadcrumbs = [
  { title: "Comments", to: "/blog-post-comments", disabled: false },
  { title: "View", disabled: true },
];

const pageSubtitle = computed(() => record.value?.authorName?.trim() || "Comment");
const isTrashed = computed(() => Boolean(record.value?.deletedAt));

const formatWhen = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

const items = computed<InfoListItem[]>(() => [
  { label: "Author", value: record.value?.authorName?.trim() || "—" },
  { label: "Email", value: record.value?.authorEmail?.trim() || "—" },
  { label: "IP address", value: record.value?.ipAddress?.trim() || "—" },
  { label: "Post", value: record.value?.postTitle?.trim() || "—" },
  { label: "Status", value: record.value?.status === "approved" ? "Approved" : "Pending" },
  { label: "Depth", value: record.value?.depth != null ? String(record.value.depth) : "—" },
  { label: "In reply to", value: record.value?.parentAuthorName?.trim() || "—" },
  { label: "Date", value: formatWhen(record.value?.createdAt) },
]);

const bodyRules = [
  (value: string) => !!String(value || "").trim() || "Comment is required",
  (value: string) => String(value || "").trim().length <= BODY_MAX || `Comment must be at most ${BODY_MAX} characters`,
];

const load = async () => {
  loading.value = true;
  error.value = "";
  try {
    const response = await getBlogPostCommentById(id.value);
    record.value = response.data?.blogPostCommentsFindOne ?? null;
    body.value = record.value?.body || "";
    if (!record.value) error.value = "Comment not found.";
    else await refreshNotificationBell();
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : "Failed to load comment.";
  } finally {
    loading.value = false;
  }
};

const returnToList = async () => {
  if (import.meta.client) sessionStorage.setItem(LIST_PENDING_KEY, "1");
  await router.push("/blog-post-comments");
};

const saveBody = async () => {
  if (!canUpdate.value || !record.value) return;
  const validation = await formRef.value?.validate();
  if (validation && !validation.valid) return;
  saving.value = true;
  error.value = "";
  try {
    const response = await updateBlogPostComment(record.value.id, body.value.trim());
    record.value = response.data?.blogPostCommentsUpdate ?? record.value;
    body.value = record.value.body;
    successText.value = "Comment has been updated.";
    success.value = true;
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : "Update failed.";
  } finally {
    saving.value = false;
  }
};

const setApproved = async (approved: boolean) => {
  if (!canApprove.value || !record.value) return;
  saving.value = true;
  error.value = "";
  try {
    const response = await approveBlogPostComment(record.value.id, approved);
    record.value = response.data?.blogPostCommentsApprove ?? record.value;
    successText.value = approved ? "Comment has been approved." : "Comment is pending again.";
    success.value = true;
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : "Approval failed.";
  } finally {
    saving.value = false;
  }
};

const sendReply = async () => {
  if (!canReply.value || !record.value) return;
  const validation = await replyFormRef.value?.validate();
  if (validation && !validation.valid) return;
  saving.value = true;
  error.value = "";
  try {
    await replyBlogPostComment(record.value.id, replyBody.value.trim());
    replyBody.value = "";
    successText.value = "Reply has been published.";
    success.value = true;
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : "Reply failed.";
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  const blogAccessAllowed = await requireBlogAccess();
  if (!blogAccessAllowed) return;
  const codes = await getCurrentUserPermissionCodes();
  const canRead = hasPermission(codes, "blog_post_comments.read");
  canUpdate.value = hasPermission(codes, "blog_post_comments.update");
  canApprove.value = hasPermission(codes, "blog_post_comments.approve");
  canReply.value = hasPermission(codes, "blog_post_comments.reply");
  if (!canRead) {
    await router.replace("/dashboards/dashboard");
    return;
  }
  await load();
});
</script>

<template>
  <v-card elevation="10">
    <div class="d-flex align-center justify-space-between flex-wrap ga-3 pa-6 border-b">
      <div class="min-width-0">
        <h3 class="text-h5 font-weight-bold mb-1">Comment</h3>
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
          <div class="text-subtitle-1 font-weight-bold mb-2">Comment</div>
          <div v-if="!canUpdate || isTrashed" class="comment-body">{{ record.body }}</div>
          <v-form v-else id="blog-post-comment-form" ref="formRef" validate-on="input lazy" @submit.prevent="saveBody">
            <v-textarea
              v-model="body"
              label="Comment"
              color="primary"
              variant="outlined"
              density="compact"
              hide-details="auto"
              rows="5"
              :rules="bodyRules"
            />
          </v-form>
        </section>
        <v-form
          v-if="canReply && record.status === 'approved' && !isTrashed"
          id="blog-post-comment-reply-form"
          ref="replyFormRef"
          class="mt-6"
          validate-on="input lazy"
          @submit.prevent="sendReply"
        >
          <v-textarea
            v-model="replyBody"
            label="Reply"
            color="primary"
            variant="outlined"
            density="compact"
            hide-details="auto"
            rows="4"
            :rules="bodyRules"
          />
        </v-form>
      </template>
    </v-card-text>
    <v-card-actions v-if="!loading" class="pa-5 border-t ga-2">
      <v-btn variant="tonal" color="secondary" class="rounded-pill px-4" @click="returnToList">Back</v-btn>
      <v-spacer />
      <v-btn
        v-if="canApprove && record && record.status !== 'approved' && !isTrashed"
        variant="tonal"
        color="success"
        class="rounded-pill px-4"
        :loading="saving"
        @click="setApproved(true)"
      >
        Approve
      </v-btn>
      <v-btn
        v-if="canApprove && record && record.status === 'approved' && !isTrashed"
        variant="tonal"
        color="warning"
        class="rounded-pill px-4"
        :loading="saving"
        @click="setApproved(false)"
      >
        Unapprove
      </v-btn>
      <v-btn
        v-if="canUpdate && record && !isTrashed"
        type="submit"
        form="blog-post-comment-form"
        variant="tonal"
        color="primary"
        class="rounded-pill px-4"
        :loading="saving"
      >
        Save
      </v-btn>
      <v-btn
        v-if="canReply && record && record.status === 'approved' && !isTrashed"
        type="submit"
        form="blog-post-comment-reply-form"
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
.comment-body {
  white-space: pre-wrap;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  padding: 16px;
  background: rgba(var(--v-theme-on-surface), 0.02);
}
</style>
