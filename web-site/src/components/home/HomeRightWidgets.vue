<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import type { Language } from "../../i18n";
import RecentPostsWidget, { type RecentPostItem } from "./RecentPostsWidget.vue";

type BlogPost = RecentPostItem;

type PostsPage = {
  data: BlogPost[];
  totalPages: number;
};

const props = defineProps<{
  endpoint: string;
  tenantCode: string;
  lang: Language;
  labels: {
    recent: string;
    archive: string;
    recentEmpty: string;
    archiveEmpty: string;
  };
}>();

const posts = ref<BlogPost[]>([]);
const loading = ref(true);
const recentPosts = computed(() => posts.value.slice(0, 4));
const archive = computed(() => {
  const groups = new Map<string, number>();
  for (const post of posts.value) {
    if (!post.publishedAt) continue;
    const key = post.publishedAt.slice(0, 7);
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  return [...groups.keys()];
});

async function fetchPage(page: number): Promise<PostsPage> {
  const response = await fetch(props.endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: `query ContactBlogWidgets($tenantCode: String!, $page: Int!, $limit: Int!) {
        blogPostsFindPublicPublishedPaginated(tenantCode: $tenantCode, page: $page, limit: $limit) {
          data { id title slug excerpt publishedAt imageAlt thumbnailUrl imageUrl squareUrl }
          totalPages
        }
      }`,
      variables: { tenantCode: props.tenantCode, page, limit: 50 },
    }),
  });
  if (!response.ok) throw new Error("Blog posts request failed");
  const result = await response.json();
  if (result.errors?.length || !result.data?.blogPostsFindPublicPublishedPaginated) {
    throw new Error("Blog posts request failed");
  }
  return result.data.blogPostsFindPublicPublishedPaginated as PostsPage;
}

function monthLabel(month: string) {
  return new Intl.DateTimeFormat(props.lang, {
    year: "numeric",
    month: "long",
  }).format(new Date(`${month}-01T00:00:00`));
}

onMounted(async () => {
  loading.value = true;
  try {
    const firstPage = await fetchPage(1);
    const remainingPages = await Promise.all(
      Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) =>
        fetchPage(index + 2),
      ),
    );
    posts.value = [firstPage, ...remainingPages].flatMap((page) => page.data);
  } catch {
    posts.value = [];
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="home-right-widgets" aria-label="Recent posts and archive">
    <section class="card home-panel">
      <h2 class="home-panel-title">
        <span class="icon-[lucide--clock]" aria-hidden="true"></span>
        {{ labels.recent }}
      </h2>
      <RecentPostsWidget
        :posts="recentPosts"
        :lang="lang"
        :empty-label="labels.recentEmpty"
        :loading="loading"
      />
    </section>
    <section class="card home-panel">
      <h2 class="home-panel-title">
        <span class="icon-[lucide--calendar-days]" aria-hidden="true"></span>
        {{ labels.archive }}
      </h2>
      <ul class="archive-list">
        <li v-for="month in archive" :key="month">{{ monthLabel(month) }}</li>
        <li v-if="!archive.length && !loading" class="panel-empty">{{ labels.archiveEmpty }}</li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.home-right-widgets {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.home-panel {
  padding: 17px;
}
.home-panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
  font-size: 16px;
  font-weight: 600;
}
.home-panel-title > span {
  color: var(--accent);
}
.archive-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.archive-list li + li {
  margin-top: 8px;
}
.archive-list li {
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
}
.panel-empty {
  margin: 0;
  padding: 12px;
  color: var(--muted);
  font-size: 13px;
}
</style>
