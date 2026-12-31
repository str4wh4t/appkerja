<script setup lang="ts">
export type PublicComment = {
  id: string;
  parentId?: string | null;
  authorName: string;
  body: string;
  createdAt: string;
  depth: number;
  children?: PublicComment[];
};

defineProps<{
  comment: PublicComment;
  commentsEnabled: boolean;
  maxDepth: number;
  replyTo: string | null;
  name: string;
  email: string;
  replyBody: string;
  companyWebsite: string;
  submitting: boolean;
}>();

const emit = defineEmits<{
  toggleReply: [id: string];
  submitReply: [id: string];
  "update:name": [value: string];
  "update:email": [value: string];
  "update:replyBody": [value: string];
  "update:companyWebsite": [value: string];
}>();

const formatWhen = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
};
</script>

<template>
  <li class="comment-item">
    <article>
      <header>
        <strong>{{ comment.authorName }}</strong>
        <time :datetime="comment.createdAt">{{ formatWhen(comment.createdAt) }}</time>
      </header>
      <p class="comment-body">{{ comment.body }}</p>
      <button
        v-if="commentsEnabled && comment.depth < maxDepth && replyTo !== comment.id"
        type="button"
        class="comment-reply"
        @click="emit('toggleReply', comment.id)"
      >
        Reply
      </button>
      <form
        v-if="commentsEnabled && replyTo === comment.id"
        class="comment-form comment-reply-form"
        @submit.prevent="emit('submitReply', comment.id)"
      >
        <h3>Reply to {{ comment.authorName }}</h3>
        <div class="hp-field" aria-hidden="true">
          <label>
            Company website
            <input
              :value="companyWebsite"
              type="text"
              tabindex="-1"
              autocomplete="off"
              @input="emit('update:companyWebsite', ($event.target as HTMLInputElement).value)"
            />
          </label>
        </div>
        <label>
          Name
          <input
            :value="name"
            type="text"
            required
            maxlength="200"
            autocomplete="name"
            @input="emit('update:name', ($event.target as HTMLInputElement).value)"
          />
        </label>
        <label>
          Email
          <input
            :value="email"
            type="email"
            required
            maxlength="255"
            autocomplete="email"
            @input="emit('update:email', ($event.target as HTMLInputElement).value)"
          />
        </label>
        <label>
          Reply
          <textarea
            :value="replyBody"
            required
            rows="4"
            maxlength="2000"
            @input="emit('update:replyBody', ($event.target as HTMLTextAreaElement).value)"
          />
        </label>
        <div class="comment-form-actions">
          <button
            type="submit"
            class="comment-submit"
            :class="{ 'btn-busy': submitting }"
            :disabled="submitting"
            :aria-busy="submitting"
          >
            <span :class="{ 'btn-busy-label-hidden': submitting }">Send reply</span>
            <span v-if="submitting" class="btn-busy-spinner" aria-hidden="true"></span>
          </button>
          <button type="button" class="comment-cancel" @click="emit('toggleReply', comment.id)">Cancel</button>
        </div>
      </form>
    </article>
    <ol v-if="comment.children?.length" class="comment-list nested">
      <BlogPostCommentNode
        v-for="child in comment.children"
        :key="child.id"
        :comment="child"
        :comments-enabled="commentsEnabled"
        :max-depth="maxDepth"
        :reply-to="replyTo"
        :name="name"
        :email="email"
        :reply-body="replyBody"
        :company-website="companyWebsite"
        :submitting="submitting"
        @toggle-reply="emit('toggleReply', $event)"
        @submit-reply="emit('submitReply', $event)"
        @update:name="emit('update:name', $event)"
        @update:email="emit('update:email', $event)"
        @update:reply-body="emit('update:replyBody', $event)"
        @update:company-website="emit('update:companyWebsite', $event)"
      />
    </ol>
  </li>
</template>

<style scoped>
.comment-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
.comment-list.nested { margin: 12px 0 0 18px; padding-left: 12px; border-left: 1px solid var(--line); }
.comment-item article { padding: 12px 0; }
.comment-item header { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: baseline; }
.comment-item time { color: var(--muted); font-size: 13px; }
.comment-body { margin: 8px 0; white-space: pre-wrap; }
.comment-reply { border: 0; background: transparent; color: var(--accent); cursor: pointer; padding: 0; font: inherit; font-size: 13px; }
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
.comment-reply-form {
  margin-top: 12px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-left: 3px solid var(--accent);
  border-radius: 8px;
  background: var(--accent-soft);
  min-width: 0;
}
.comment-reply-form h3 {
  margin: 0;
  color: var(--accent);
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.35;
}
.comment-form-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.comment-submit {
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
.comment-cancel {
  padding: 8px 14px;
  border: 1px solid var(--line-strong);
  border-radius: 6px;
  background: transparent;
  color: var(--text);
  font: inherit;
  cursor: pointer;
}
.comment-cancel:hover { border-color: var(--accent); color: var(--accent); }
.hp-field { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
</style>
