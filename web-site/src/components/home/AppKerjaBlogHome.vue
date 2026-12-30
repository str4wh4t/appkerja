<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import type { Language } from "../../i18n";

type BlogPost = {
  id: string;
  title: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  slug: string;
  featured: boolean;
  excerpt?: string | null;
  publishedAt?: string | null;
  thumbnailUrl?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  seoImageUrl?: string | null;
  youtubeUrl?: string | null;
  squareUrl?: string | null;
  portraitUrl?: string | null;
  storyUrl?: string | null;
  landscape43Url?: string | null;
  categoryName?: string | null;
  tags: string[];
};
type CategoryCount = { name: string; count: number };
type PostsPage = {
  data: BlogPost[];
  categories: CategoryCount[];
  total: number;
  totalPages: number;
};

const props = defineProps<{
  endpoint: string;
  tenantCode: string;
  lang: Language;
}>();

const posts = ref<BlogPost[]>([]);
const categories = ref<CategoryCount[]>([]);
const loading = ref(true);
const error = ref(false);
const total = ref(0);
const postsPath = "/blog/posts/";
const postPath = (slug: string) => `${postsPath}${encodeURIComponent(slug)}/`;

const featuredPost = computed(
  () => posts.value.find((post) => post.featured) ?? posts.value[0] ?? null,
);
const latestPosts = computed(() =>
  featuredPost.value
    ? posts.value.filter((post) => post.id !== featuredPost.value?.id).slice(0, 6)
    : posts.value.slice(0, 6),
);
const recentPosts = computed(() => posts.value.slice(0, 4));
const archive = computed(() => {
  const groups = new Map<string, number>();
  for (const post of posts.value) {
    if (!post.publishedAt) continue;
    const key = post.publishedAt.slice(0, 7);
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  return [...groups.entries()].map(([month, count]) => ({ month, count }));
});
const tags = computed(() => {
  const counts = new Map<string, number>();
  for (const post of posts.value) {
    for (const tag of post.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))
    .map(([name, count]) => ({ name, count }));
});

async function fetchPage(page: number): Promise<PostsPage> {
  const response = await fetch(props.endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: `query HomeBlogPosts($tenantCode: String!, $page: Int!, $limit: Int!) {
        blogPostsFindPublicPublishedPaginated(tenantCode: $tenantCode, page: $page, limit: $limit) {
          data { id title seoTitle seoDescription slug featured excerpt publishedAt thumbnailUrl imageUrl imageAlt seoImageUrl youtubeUrl squareUrl portraitUrl storyUrl landscape43Url categoryName tags }
          categories { name count }
          total totalPages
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

function dateLabel(value?: string | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat(props.lang, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function monthLabel(month: string) {
  return new Intl.DateTimeFormat(props.lang, {
    year: "numeric",
    month: "long",
  }).format(new Date(`${month}-01T00:00:00`));
}

function openSearch() {
  window.dispatchEvent(new Event("site:search"));
}

onMounted(async () => {
  loading.value = true;
  error.value = false;
  try {
    const firstPage = await fetchPage(1);
    const remainingPages = await Promise.all(
      Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) =>
        fetchPage(index + 2),
      ),
    );
    posts.value = [firstPage, ...remainingPages].flatMap((page) => page.data);
    categories.value = firstPage.categories;
    total.value = firstPage.total;
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="blog-home">
    <section v-if="featuredPost" class="featured-hero" aria-labelledby="featured-title">
      <div class="hero-copy">
        <span class="hero-eyebrow">
          <span class="icon-[lucide--sparkles]" aria-hidden="true"></span>
          {{ featuredPost.featured ? "Featured post" : "Latest post" }}
        </span>
        <p class="hero-category">{{ featuredPost.categoryName || "Blog post" }}</p>
        <h2 id="featured-title">{{ featuredPost.title }}</h2>
        <p v-if="featuredPost.excerpt" class="hero-description">{{ featuredPost.excerpt }}</p>
        <div class="hero-actions">
          <a class="hero-primary" :href="postPath(featuredPost.slug)">
            Read the post <span class="icon-[lucide--arrow-up-right]" aria-hidden="true"></span>
          </a>
          <a class="hero-secondary" :href="postsPath">Browse all posts</a>
        </div>
      </div>
      <a class="hero-visual" :href="postPath(featuredPost.slug)" :aria-label="`Read ${featuredPost.title}`">
        <picture v-if="featuredPost.imageUrl || featuredPost.thumbnailUrl">
          <source v-if="featuredPost.squareUrl" media="(max-width: 640px)" :srcset="featuredPost.squareUrl" />
          <source v-if="featuredPost.landscape43Url" media="(max-width: 1100px)" :srcset="featuredPost.landscape43Url" />
          <source v-if="featuredPost.youtubeUrl || featuredPost.seoImageUrl" :srcset="featuredPost.youtubeUrl || featuredPost.seoImageUrl || undefined" />
          <img :src="featuredPost.imageUrl || featuredPost.thumbnailUrl || ''" :alt="featuredPost.imageAlt || featuredPost.title" width="1600" height="900" fetchpriority="high" />
        </picture>
        <span v-else class="icon-[lucide--image]" aria-hidden="true"></span>
        <span class="hero-image-shade"></span>
        <span class="hero-image-caption">
          <span>{{ featuredPost.categoryName || "AppKerja" }}</span>
          <time v-if="featuredPost.publishedAt" :datetime="featuredPost.publishedAt">{{ dateLabel(featuredPost.publishedAt) }}</time>
        </span>
      </a>
    </section>

    <div v-else-if="loading" class="hero-state card" aria-live="polite">Loading published posts…</div>
    <div v-else-if="error" class="hero-state card" role="alert">Published posts are temporarily unavailable.</div>
    <div v-else class="hero-state card">No published posts yet.</div>

    <div class="home-search-row">
      <button class="home-search" type="button" @click="openSearch">
        <span class="icon-[lucide--search]" aria-hidden="true"></span>
        <span>Search posts, categories, or tags…</span>
        <kbd>⌘ K</kbd>
      </button>
    </div>

    <section class="home-columns">
      <aside class="home-left-sidebar" aria-label="Post categories and tags">
        <section class="card home-panel">
          <h2 class="home-panel-title"><span class="icon-[lucide--folder]" aria-hidden="true"></span>Categories</h2>
          <ul class="category-list">
            <li v-for="item in categories" :key="item.name">
              <a :href="`${postsPath}?category=${encodeURIComponent(item.name)}`">
                <span>{{ item.name }}</span><span class="item-count">{{ item.count }}</span>
              </a>
            </li>
            <li v-if="!categories.length" class="panel-empty">No categories yet.</li>
          </ul>
        </section>
        <section class="card home-panel">
          <h2 class="home-panel-title"><span class="icon-[lucide--hash]" aria-hidden="true"></span>Tags</h2>
          <div v-if="tags.length" class="tag-cloud">
            <a v-for="tag in tags" :key="tag.name" class="tag-chip" :href="`${postsPath}?q=${encodeURIComponent(tag.name)}`">
              {{ tag.name }} <span>{{ tag.count }}</span>
            </a>
          </div>
          <p v-else class="panel-empty">No tags yet.</p>
        </section>
      </aside>

      <section class="home-posts" aria-labelledby="latest-posts-title">
        <div class="section-heading">
          <div><span class="section-eyebrow">From the blog</span><h2 id="latest-posts-title">Latest posts</h2></div>
        </div>
        <div class="latest-divider" aria-hidden="true"></div>
        <p v-if="!loading && !error && !latestPosts.length" class="card panel-empty">No other published posts yet.</p>
        <div v-else class="latest-list">
          <a v-for="post in latestPosts" :key="post.id" class="latest-card card" :href="postPath(post.slug)">
            <div class="latest-cover">
              <picture v-if="post.thumbnailUrl || post.imageUrl">
                <source v-if="post.landscape43Url" media="(min-width: 1100px)" :srcset="post.landscape43Url" />
                <img :src="post.thumbnailUrl || post.imageUrl || ''" :alt="post.imageAlt || post.title" width="600" height="315" loading="lazy" />
              </picture>
              <span v-else class="icon-[lucide--image]" aria-hidden="true"></span>
            </div>
            <div class="latest-copy">
              <p class="post-meta"><span v-if="post.categoryName">{{ post.categoryName }}</span><time v-if="post.publishedAt" :datetime="post.publishedAt">{{ dateLabel(post.publishedAt) }}</time></p>
              <h3>{{ post.title }}</h3>
              <p v-if="post.excerpt" class="latest-excerpt">{{ post.excerpt }}</p>
            </div>
          </a>
          <p v-if="loading" class="card panel-empty">Loading posts…</p>
          <p v-if="error" class="card panel-empty" role="alert">Posts are temporarily unavailable.</p>
        </div>
        <a class="view-all" :href="postsPath">View all posts <span class="icon-[lucide--arrow-right]" aria-hidden="true"></span></a>
        <p class="result-count">{{ total }} {{ total === 1 ? "published post" : "published posts" }}</p>
      </section>

      <aside class="home-right-sidebar" aria-label="Recent posts and archive">
        <section class="card home-panel">
          <h2 class="home-panel-title"><span class="icon-[lucide--clock]" aria-hidden="true"></span>Recent</h2>
          <ol class="recent-list">
            <li v-for="post in recentPosts" :key="post.id">
              <a :href="postPath(post.slug)"><strong>{{ post.title }}</strong><time v-if="post.publishedAt" :datetime="post.publishedAt">{{ dateLabel(post.publishedAt) }}</time></a>
            </li>
            <li v-if="!recentPosts.length && !loading" class="panel-empty">No recent posts.</li>
          </ol>
        </section>
        <section class="card home-panel">
          <h2 class="home-panel-title"><span class="icon-[lucide--calendar-days]" aria-hidden="true"></span>Archive</h2>
          <ul class="archive-list">
            <li v-for="item in archive" :key="item.month">
              <span>{{ monthLabel(item.month) }}</span><span class="item-count">{{ item.count }} {{ item.count === 1 ? "post" : "posts" }}</span>
            </li>
            <li v-if="!archive.length && !loading" class="panel-empty">No archive yet.</li>
          </ul>
        </section>
      </aside>
    </section>
  </div>
</template>

<style scoped>
.blog-home { display: flex; flex-direction: column; gap: 30px; }
.home-search-row { display: grid; grid-template-columns: minmax(180px, 220px) minmax(0, 1fr) minmax(190px, 230px); gap: 24px; }
.home-search { grid-column: 2; display: flex; width: 100%; min-width: 0; align-items: center; gap: 10px; padding: 10px 13px; border: 1px solid var(--line); border-radius: 7px; background: var(--card); color: var(--muted); text-align: left; font: inherit; font-size: 14px; cursor: pointer; }
.home-search > span:first-child { flex: 0 0 auto; font-size: 17px; }
.home-search > span:nth-child(2) { flex: 1; }
.home-search kbd { flex: 0 0 auto; padding: 2px 6px; border: 1px solid var(--line); border-radius: 4px; background: var(--surface); font: inherit; font-size: 11px; }
.home-search:hover { border-color: var(--accent); }
.featured-hero { display: grid; grid-template-columns: minmax(0, .95fr) minmax(0, 1.05fr); align-items: center; gap: clamp(28px, 5vw, 72px); min-height: 430px; width: 100vw; margin-left: calc((100% - 100vw) / 2); padding: 28px max(24px, calc((100vw - 1240px) / 2 + 24px)) 40px; background: var(--card); }
.hero-copy { padding: 10px 0; }
.hero-eyebrow { display: inline-flex; align-items: center; gap: 8px; padding: 7px 15px; border-radius: 999px; color: var(--accent-strong); background: var(--accent-soft); font-size: 13px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.hero-eyebrow span { font-size: 16px; }
.hero-category { margin: 26px 0 8px; color: var(--accent); font-size: 14px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; }
.hero-copy h2 { max-width: 680px; margin: 0; font-size: clamp(38px, 5.2vw, 76px); font-weight: 700; line-height: .98; letter-spacing: -.045em; }
.hero-description { max-width: 620px; margin: 22px 0 0; color: var(--muted); font-size: clamp(16px, 1.6vw, 21px); line-height: 1.55; }
.hero-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 28px; }
.hero-primary, .hero-secondary { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 46px; padding: 10px 18px; border: 1px solid var(--accent); border-radius: 6px; font-weight: 600; }
.hero-primary { color: var(--accent-contrast); background: var(--accent); }
.hero-primary:hover { background: var(--accent-strong); border-color: var(--accent-strong); }
.hero-secondary { color: var(--accent-strong); background: transparent; }
.hero-secondary:hover { background: var(--accent-soft); }
.hero-visual { position: relative; display: grid; min-height: 0; min-width: 0; aspect-ratio: 1.24; overflow: hidden; place-items: center; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); box-shadow: var(--shadow-lg); }
.hero-visual > picture, .hero-visual > picture img { position: absolute; inset: 0; width: 100%; height: 100%; }
.hero-visual > picture img { object-fit: cover; }
.hero-visual > .icon-\[lucide--image\] { color: var(--muted); font-size: 48px; }
.hero-image-shade { position: absolute; inset: 45% 0 0; background: linear-gradient(transparent, #101827b8); }
.hero-image-caption { position: absolute; right: 22px; bottom: 18px; left: 22px; display: flex; justify-content: space-between; gap: 14px; color: #fff; font-size: 13px; font-weight: 600; }
.hero-state { min-height: 290px; display: grid; place-items: center; padding: 30px; color: var(--muted); }
.home-columns { display: grid; grid-template-columns: minmax(180px, 220px) minmax(0, 1fr) minmax(190px, 230px); align-items: start; gap: 24px; padding-bottom: 42px; }
.home-left-sidebar, .home-right-sidebar { display: flex; flex-direction: column; gap: 16px; }
.home-right-sidebar { position: sticky; top: 84px; }
.home-panel { padding: 17px; }
.home-panel-title { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; padding-bottom: 10px; border-bottom: 1px solid var(--line); font-size: 16px; font-weight: 600; }
.home-panel-title > span { color: var(--accent); }
.category-list, .archive-list, .recent-list { margin: 0; padding: 0; list-style: none; }
.category-list li + li, .archive-list li + li { margin-top: 8px; }
.category-list a, .archive-list li { display: flex; justify-content: space-between; gap: 10px; color: var(--text); font-size: 14px; }
.category-list a:hover, .recent-list a:hover strong { color: var(--accent); }
.item-count, .recent-list time { color: var(--muted); font-size: 12px; white-space: nowrap; }
.tag-cloud { display: flex; flex-wrap: wrap; gap: 6px; }
.tag-chip { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border: 1px solid var(--line); border-radius: 5px; color: var(--muted); font-size: 12px; }
.tag-chip:hover { border-color: var(--accent); color: var(--accent); }
.tag-chip span { opacity: .7; font-size: 11px; }
.section-heading { display: flex; align-items: end; justify-content: space-between; gap: 16px; margin-bottom: 13px; }
.section-eyebrow { color: var(--accent); font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
.section-heading h2 { margin: 2px 0 0; font-size: 25px; line-height: 1.2; }
.latest-divider { width: 100%; height: 1px; margin: 0 0 14px; background: var(--line); }
.latest-list { display: flex; flex-direction: column; gap: 11px; }
.latest-card { display: grid; grid-template-columns: minmax(120px, 155px) minmax(0, 1fr); gap: 15px; padding: 10px; }
.latest-cover { display: grid; min-height: 102px; overflow: hidden; place-items: center; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); color: var(--muted); }
.latest-cover picture, .latest-cover img { display: block; width: 100%; height: 100%; min-height: 102px; object-fit: cover; }
.latest-copy { min-width: 0; align-self: center; }
.post-meta { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 4px; color: var(--muted); font-size: 12px; }
.latest-copy h3 { margin: 0; font-size: 17px; line-height: 1.3; }
.latest-copy h3 a:hover { color: var(--accent); }
.latest-excerpt { display: -webkit-box; overflow: hidden; margin: 5px 0 0; color: var(--muted); font-size: 13px; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.view-all { display: inline-flex; align-items: center; gap: 8px; margin-top: 16px; color: var(--accent); font-weight: 600; }
.view-all:hover { color: var(--accent-strong); }
.result-count { margin: 5px 0 0; color: var(--muted); font-size: 12px; }
.recent-list li + li { margin-top: 12px; }
.recent-list a { display: flex; flex-direction: column; gap: 2px; }
.recent-list strong { font-size: 14px; line-height: 1.35; font-weight: 600; }
.panel-empty { margin: 0; padding: 12px; color: var(--muted); font-size: 13px; }
@media (max-width: 1050px) { .home-search-row { grid-template-columns: minmax(0, 1fr) minmax(210px, 260px); } .home-search { grid-column: 1; } .home-columns { grid-template-columns: minmax(0, 1fr) minmax(210px, 260px); } .home-left-sidebar { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; order: 2; } .home-posts { grid-row: 1; } .home-right-sidebar { grid-row: 1; } }
@media (max-width: 760px) { .blog-home { gap: 18px; } .home-search-row { grid-template-columns: 1fr; } .home-search { grid-column: 1; } .home-search kbd { display: none; } .featured-hero { grid-template-columns: 1fr; gap: 22px; min-height: 0; padding: 22px 16px 24px; } .hero-copy h2 { font-size: clamp(38px, 11vw, 58px); } .hero-visual { min-height: 0; aspect-ratio: 1.4; border-radius: 12px; } .home-columns { display: flex; flex-direction: column; gap: 18px; padding-bottom: 28px; } .home-posts, .home-right-sidebar, .home-left-sidebar { width: 100%; } .home-right-sidebar { position: static; order: 2; } .home-left-sidebar { display: grid; grid-template-columns: 1fr; order: 3; } .latest-card { grid-template-columns: 105px minmax(0, 1fr); gap: 11px; } .latest-cover, .latest-cover img { min-height: 88px; } .latest-copy h3 { font-size: 15px; } .latest-excerpt { font-size: 12px; } }
</style>
