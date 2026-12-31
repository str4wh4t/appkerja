<script setup lang="ts">
import type { Language } from "../../i18n";

export type RecentPostItem = {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  publishedAt?: string | null;
  imageAlt?: string | null;
  squareUrl?: string | null;
  thumbnailUrl?: string | null;
  imageUrl?: string | null;
};

const props = withDefaults(
  defineProps<{
    posts: RecentPostItem[];
    lang: Language;
    emptyLabel: string;
    loading?: boolean;
    loadingLabel?: string;
    interceptClick?: boolean;
  }>(),
  {
    loading: false,
    loadingLabel: "",
    interceptClick: false,
  },
);

const emit = defineEmits<{
  select: [post: RecentPostItem];
}>();

const postPath = (slug: string) => `/blog/posts/${encodeURIComponent(slug)}/`;

function excerptPreview(value?: string | null) {
  const words = value?.trim().split(/\s+/).filter(Boolean) ?? [];
  return words.length > 50 ? `${words.slice(0, 50).join(" ")}…` : words.join(" ");
}

function dateLabel(value?: string | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat(props.lang, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function imageSrc(post: RecentPostItem) {
  return post.squareUrl || post.thumbnailUrl || post.imageUrl || "";
}

function onSelect(event: MouseEvent, post: RecentPostItem) {
  if (!props.interceptClick) return;
  event.preventDefault();
  emit("select", post);
}
</script>

<template>
  <ol class="recent-posts">
    <li v-for="post in posts" :key="post.id">
      <a :href="postPath(post.slug)" @click="onSelect($event, post)">
        <span class="recent-head">
          <span class="recent-thumb">
            <img
              v-if="imageSrc(post)"
              :src="imageSrc(post)"
              :alt="post.imageAlt || post.title"
              width="64"
              height="64"
              loading="lazy"
            />
            <span v-else class="icon-[lucide--image]" aria-hidden="true"></span>
          </span>
          <strong>{{ post.title }}</strong>
        </span>
        <span v-if="post.excerpt" class="recent-excerpt">{{ excerptPreview(post.excerpt) }}</span>
        <time v-if="post.publishedAt" :datetime="post.publishedAt">{{ dateLabel(post.publishedAt) }}</time>
      </a>
    </li>
    <li v-if="loading && !posts.length && loadingLabel" class="recent-empty">{{ loadingLabel }}</li>
    <li v-else-if="!posts.length && !loading" class="recent-empty">{{ emptyLabel }}</li>
  </ol>
</template>

<style scoped>
.recent-posts {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.recent-posts a {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  color: var(--text);
  text-decoration: none;
}
.recent-posts a:hover strong {
  color: var(--accent);
}
.recent-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}
.recent-thumb {
  display: grid;
  width: 52px;
  height: 52px;
  flex: 0 0 52px;
  overflow: hidden;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 5px;
  background: var(--surface-soft);
  color: var(--muted);
}
.recent-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.recent-thumb > span {
  font-size: 20px;
}
.recent-posts strong {
  min-width: 0;
  font-size: 14px;
  line-height: 1.4;
  font-weight: 600;
}
.recent-excerpt {
  display: block;
  width: 100%;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.45;
}
.recent-posts time {
  display: block;
  width: 100%;
  color: var(--muted);
  font-size: 12px;
}
.recent-empty {
  color: var(--muted);
  font-size: 13px;
}
</style>
