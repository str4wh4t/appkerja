<script setup lang="ts">
import {
  formatDate,
  localizePath,
  useTranslations,
  type Language,
} from "../../i18n";
import { categoryLabel } from "../../data/post-options";
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from "vue";
import type { PostSummary } from "../../lib/posts";
type PublicBlogResult = {
  id: string;
  title: string;
  slug: string;
  publishedAt?: string | null;
  categoryName?: string | null;
  tags?: string[];
};
const props = defineProps<{
  posts: PostSummary[];
  lang: Language;
  pathname: string;
  blogEndpoint: string;
  blogTenantCode: string;
}>();
const t = useTranslations(props.lang);
const postsPath = localizePath(props.lang, "/posts/");
const normalizedPath = props.pathname.replace(/\/$/, "");
const blogMode = normalizedPath === "/blogs" || normalizedPath.startsWith("/blogs/");
const dialog = ref<HTMLDialogElement>();
const input = ref<HTMLInputElement>();
const query = ref("");
const blogResults = ref<PublicBlogResult[]>([]);
const blogSearchError = ref(false);
const blogSearchLoading = ref(false);
const results = computed(() => {
  const terms = query.value
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!terms.length) return props.posts.slice(0, 4);
  return props.posts.filter((p) =>
    terms.every((term) =>
      [
        p.title,
        p.description,
        p.category,
        categoryLabel(props.lang, p.category),
        ...p.tags,
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(term),
    ),
  );
});
let searchTimer: ReturnType<typeof setTimeout> | undefined;

async function searchBlogs() {
  blogSearchLoading.value = true;
  blogSearchError.value = false;
  try {
    const response = await fetch(props.blogEndpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: `query SearchPublicBlogs($tenantCode: String!, $page: Int!, $limit: Int!, $search: String) {
          blogsFindPublicPublishedPaginated(tenantCode: $tenantCode, page: $page, limit: $limit, search: $search) {
            data { id title slug publishedAt categoryName tags }
          }
        }`,
        variables: {
          tenantCode: props.blogTenantCode,
          page: 1,
          limit: 4,
          search: query.value.trim() || null,
        },
      }),
    });
    if (!response.ok) throw new Error("Blog search failed");
    const result = await response.json();
    if (result.errors?.length) throw new Error("Blog search failed");
    blogResults.value = result.data.blogsFindPublicPublishedPaginated.data;
  } catch {
    blogResults.value = [];
    blogSearchError.value = true;
  } finally {
    blogSearchLoading.value = false;
  }
}

watch(query, () => {
  if (!blogMode || !dialog.value?.open) return;
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => void searchBlogs(), 180);
});
let opener: HTMLElement | null = null;
const open = async () => {
  if (dialog.value?.open) return;
  opener = document.activeElement as HTMLElement | null;
  query.value = "";
  dialog.value?.showModal();
  document.body.style.overflow = "hidden";
  if (blogMode) void searchBlogs();
  await nextTick();
  input.value?.focus();
};
const selectBlog = (blog: PublicBlogResult) => {
  window.dispatchEvent(
    new CustomEvent("site:blog-search-select", {
      detail: { title: blog.title, slug: blog.slug },
    }),
  );
  close();
};
const close = () => {
  dialog.value?.close();
};
const afterClose = () => {
  document.body.style.overflow = "";
  opener?.focus();
};
const keydown = (e: KeyboardEvent) => {
  if (e.key === "Escape" && dialog.value?.open) {
    e.preventDefault();
    close();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    open();
  }
};
onMounted(() => {
  window.addEventListener("site:search", open);
  window.addEventListener("keydown", keydown, true);
});
onUnmounted(() => {
  window.removeEventListener("site:search", open);
  window.removeEventListener("keydown", keydown, true);
  if (searchTimer) clearTimeout(searchTimer);
  document.body.style.overflow = "";
});
</script>
<template>
  <dialog
    ref="dialog"
    class="search-dialog"
    aria-labelledby="search-title"
    @close="afterClose"
    @click="
      (e) => {
        if (e.target === dialog) close();
      }
    "
  >
    <h2 id="search-title" class="sr-only">{{ t("search.title") }}</h2>
    <div class="search-field">
      <span class="icon-[lucide--search]" aria-hidden="true"></span
      ><input
        ref="input"
        v-model="query"
        type="search"
        :placeholder="blogMode ? 'Search blogs, categories, or tags…' : t('search.placeholder')"
        :aria-label="t('search.keywords')"
      /><button
        class="search-close"
        :aria-label="t('search.close')"
        @click="close"
      >
        ESC
      </button>
    </div>
    <div class="search-body">
      <p class="search-meta" aria-live="polite" v-if="!blogMode">
        {{
          query.trim()
            ? t("search.results", { count: results.length })
            : t("search.recent")
        }}
      </p>
      <div class="search-results">
        <button
          v-if="blogMode"
          v-for="blog in blogResults"
          :key="blog.id"
          type="button"
          class="search-result"
          @click="selectBlog(blog)"
        >
          <span class="result-icon" aria-hidden="true"><span class="icon-[lucide--file-text]"></span></span>
          <div>
            <strong>{{ blog.title }}</strong>
            <p>{{ blog.categoryName || "Blog" }}<template v-if="blog.publishedAt"> · {{ formatDate(props.lang, blog.publishedAt) }}</template></p>
            <p v-if="blog.tags?.length" class="result-tags">
              <span v-for="tag in blog.tags" :key="tag"># {{ tag }}</span>
            </p>
          </div>
          <span class="result-arrow icon-[lucide--corner-down-left]" aria-hidden="true"></span>
        </button>
        <a
          v-if="!blogMode"
          v-for="post in results"
          :key="post.id"
          :href="`${postsPath}${post.id}/`"
          class="search-result"
          ><span class="result-icon" aria-hidden="true"
            ><span class="icon-[lucide--file-text]"></span
          ></span>
          <div>
            <strong>{{ post.title }}</strong>
            <p>
              {{ categoryLabel(lang, post.category) }} ·
              {{ formatDate(lang, post.date) }}
            </p>
          </div>
          <span
            class="result-arrow icon-[lucide--corner-down-left]"
            aria-hidden="true"
          ></span
        ></a>
        <div v-if="blogMode && !blogSearchLoading && !blogSearchError && !blogResults.length" class="empty-state">
          <span class="icon-[lucide--search-x]"></span>
          <h3>{{ t("search.emptyTitle") }}</h3>
          <p>{{ query.trim() ? "No matching blogs. Try another keyword." : "No published blogs yet." }}</p>
        </div>
        <div v-if="!blogMode && !results.length" class="empty-state">
          <span class="icon-[lucide--search-x]"></span>
          <h3>{{ t("search.emptyTitle") }}</h3>
          <p>{{ t("search.emptyHint") }}</p>
        </div>
      </div>
    </div>
    <div class="search-footer">
      <span>{{ blogMode ? "Search blogs by title, category, or tag" : t("search.footer") }}</span>
      <span>{{ t("search.shortcuts") }}</span>
    </div>
  </dialog>
</template>
<style scoped>
.search-dialog {
  position: fixed;
  margin: 12vh auto auto;
  padding: 0;
  width: min(620px, calc(100% - 28px));
  max-height: 72vh;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--card);
  color: var(--text);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
  flex-direction: column;
}
.search-dialog[open] {
  display: flex;
}
.search-dialog::backdrop {
  background: #0000004d;
}
.search-field {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font-size: 18px;
}
.search-field input {
  border: 0;
  outline: none;
  min-width: 0;
  flex: 1;
  background: transparent;
  color: var(--text);
  font-size: 17px;
}
.search-field input::-webkit-search-cancel-button {
  display: none;
}
.search-close {
  color: var(--muted);
  font-size: 12px;
  padding: 2px 8px;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: transparent;
}
.search-close:hover {
  color: var(--text);
}
.search-body {
  padding: 6px 8px 8px;
  overflow: auto;
}
.search-meta {
  font-size: 13px;
  color: var(--muted);
  margin: 8px 10px 4px;
}
.search-result {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border-radius: 6px;
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--text);
  text-align: left;
  font: inherit;
}
.search-result:hover,
.search-result:focus-visible {
  background: var(--surface);
  outline: none;
}
.search-result div {
  flex: 1;
  min-width: 0;
}
.search-result strong {
  display: block;
  font-size: 15px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.search-result p {
  font-size: 13px;
  color: var(--muted);
  margin: 1px 0 0;
}
.search-result .result-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
  margin-top: 3px;
}
.result-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  font-size: 18px;
  color: var(--muted);
}
.result-arrow {
  color: var(--muted);
  opacity: 0;
}
.search-result:hover .result-arrow,
.search-result:focus-visible .result-arrow {
  opacity: 1;
}
.search-footer {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 16px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 13px;
}
</style>
