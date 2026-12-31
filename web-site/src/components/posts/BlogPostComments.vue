<script setup lang="ts">
import { computed, ref, watch } from "vue";
import BlogPostCommentNode, { type PublicComment } from "./BlogPostCommentNode.vue";

const props = defineProps<{
  endpoint: string;
  tenantCode: string;
  postSlug: string;
}>();

const commentsEnabled = ref(true);
const maxDepth = ref(3);
const comments = ref<PublicComment[]>([]);
const loading = ref(false);
const error = ref("");
const success = ref("");
const replyTo = ref<string | null>(null);
const name = ref("");
const email = ref("");
const body = ref("");
const replyBody = ref("");
const companyWebsite = ref("");
const submitting = ref(false);

const canComment = computed(() => commentsEnabled.value);

const COMMENT_FIELDS = `
  id parentId authorName body createdAt depth
  children {
    id parentId authorName body createdAt depth
    children {
      id parentId authorName body createdAt depth
      children {
        id parentId authorName body createdAt depth
        children { id parentId authorName body createdAt depth }
      }
    }
  }
`;

const load = async () => {
  if (!props.postSlug) return;
  loading.value = true;
  error.value = "";
  try {
    const response = await fetch(props.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: `query BlogPostCommentsFindPublicByPostSlug($tenantCode: String!, $slug: String!) {
          blogPostCommentsFindPublicByPostSlug(tenantCode: $tenantCode, slug: $slug) {
            commentsEnabled
            maxDepth
            comments { ${COMMENT_FIELDS} }
          }
        }`,
        variables: { tenantCode: props.tenantCode, slug: props.postSlug },
      }),
    });
    const result = await response.json();
    if (result.errors?.length) throw new Error("Comments could not be loaded.");
    const thread = result.data?.blogPostCommentsFindPublicByPostSlug;
    commentsEnabled.value = thread?.commentsEnabled !== false;
    maxDepth.value = Number(thread?.maxDepth) || 3;
    comments.value = thread?.comments ?? [];
  } catch {
    error.value = "Comments could not be loaded.";
    comments.value = [];
  } finally {
    loading.value = false;
  }
};

const submit = async (parentId: string | null) => {
  if (submitting.value) return;
  error.value = "";
  success.value = "";
  if (companyWebsite.value.trim()) return;
  const commentBody = parentId ? replyBody.value.trim() : body.value.trim();
  if (!name.value.trim() || !email.value.trim() || !commentBody) {
    error.value = "Name, email, and comment are required.";
    return;
  }
  submitting.value = true;
  try {
    const response = await fetch(props.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: `mutation BlogPostCommentsCreate($blogPostCommentCreateInput: BlogPostCommentCreateInput!) {
          blogPostCommentsCreate(blogPostCommentCreateInput: $blogPostCommentCreateInput) { id }
        }`,
        variables: {
          blogPostCommentCreateInput: {
            tenantCode: props.tenantCode,
            postSlug: props.postSlug,
            parentId,
            authorName: name.value.trim(),
            authorEmail: email.value.trim(),
            body: commentBody,
            companyWebsite: companyWebsite.value.trim() || null,
          },
        },
      }),
    });
    const result = await response.json();
    if (result.errors?.length) throw new Error(result.errors[0]?.message || "Unable to submit this comment.");
    if (!result.data?.blogPostCommentsCreate?.id) throw new Error("Unable to submit this comment.");
    success.value = "Your comment was submitted and is awaiting approval.";
    if (parentId) {
      replyBody.value = "";
      replyTo.value = null;
    } else {
      body.value = "";
    }
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : "Unable to submit this comment.";
  } finally {
    submitting.value = false;
  }
};

watch(
  () => props.postSlug,
  () => {
    replyTo.value = null;
    success.value = "";
    error.value = "";
    void load();
  },
  { immediate: true },
);
</script>

<template>
  <section class="post-comments" aria-labelledby="post-comments-title">
    <h2 id="post-comments-title">Comments</h2>
    <p v-if="loading" class="comments-muted">Loading comments…</p>
    <p v-else-if="!comments.length" class="comments-muted">No comments yet.</p>
    <ol v-else class="comment-list">
      <BlogPostCommentNode
        v-for="comment in comments"
        :key="comment.id"
        :comment="comment"
        :comments-enabled="canComment"
        :max-depth="maxDepth"
        :reply-to="replyTo"
        :name="name"
        :email="email"
        :reply-body="replyBody"
        :company-website="companyWebsite"
        :submitting="submitting"
        @toggle-reply="replyTo = replyTo === $event ? null : $event"
        @submit-reply="submit"
        @update:name="name = $event"
        @update:email="email = $event"
        @update:reply-body="replyBody = $event"
        @update:company-website="companyWebsite = $event"
      />
    </ol>

    <form v-if="canComment" class="comment-form" @submit.prevent="submit(null)">
      <h3>Leave a comment</h3>
      <div class="hp-field" aria-hidden="true">
        <label>Company website <input v-model="companyWebsite" type="text" tabindex="-1" autocomplete="off" /></label>
      </div>
      <label>Name <input v-model="name" type="text" required maxlength="200" autocomplete="name" /></label>
      <label>Email <input v-model="email" type="email" required maxlength="255" autocomplete="email" /></label>
      <p class="comments-muted">Your email is stored for moderation and is not shown publicly.</p>
      <label>Comment <textarea v-model="body" required rows="5" maxlength="2000" /></label>
      <button
        type="submit"
        class="comment-submit"
        :class="{ 'btn-busy': submitting }"
        :disabled="submitting"
        :aria-busy="submitting"
      >
        <span :class="{ 'btn-busy-label-hidden': submitting }">Send comment</span>
        <span v-if="submitting" class="btn-busy-spinner" aria-hidden="true"></span>
      </button>
    </form>
    <p v-if="success" class="comment-success" role="status">{{ success }}</p>
    <p v-if="error" class="comment-error" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped>
.post-comments { margin-top: 28px; padding-top: 8px; }
.post-comments h2 { margin: 0 0 12px; font-size: 1.25rem; }
.post-comments h3 { margin: 0 0 8px; font-size: 1.05rem; }
.comments-muted { color: var(--muted); font-size: 14px; }
.comment-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
.comment-form { display: grid; gap: 10px; margin-top: 16px; }
.comment-form label { display: grid; gap: 4px; font-size: 0.9rem; font-weight: 500; }
.comment-form input, .comment-form textarea {
  width: 100%;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--bg);
  color: var(--text);
  font: inherit;
}
.comment-submit {
  justify-self: start;
  padding: 8px 14px;
  border: 1px solid var(--accent);
  border-radius: 6px;
  background: var(--accent);
  color: var(--card);
  font: inherit;
  cursor: pointer;
}
.comment-submit.btn-busy:disabled {
  opacity: 1;
}
.comment-success { color: var(--accent); }
.comment-error { color: var(--danger, #d32f2f); }
.hp-field { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
</style>
