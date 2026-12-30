<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";

type PublicBlogPost = {
  id: string;
  title: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  slug: string;
  featured: boolean;
  excerpt?: string | null;
  authorName?: string | null;
  authorDisplayName?: string | null;
  authorProfileUrl?: string | null;
  authorInstagramUrl?: string | null;
  authorXUrl?: string | null;
  authorFacebookUrl?: string | null;
  authorYouTubeUrl?: string | null;
  authorTikTokUrl?: string | null;
  publishedAt?: string | null;
  updatedAt?: string | null;
  imageAlt?: string | null;
  thumbnailUrl?: string | null;
  imageUrl?: string | null;
  seoImageUrl?: string | null;
  youtubeUrl?: string | null;
  squareUrl?: string | null;
  portraitUrl?: string | null;
  storyUrl?: string | null;
  landscape43Url?: string | null;
  categoryName?: string | null;
  tags?: string[];
  content?: string | null;
};

const props = defineProps<{ endpoint: string; tenantCode: string }>();
const rows = ref<PublicBlogPost[]>([]);
const archivePosts = ref<PublicBlogPost[]>([]);
const relatedPosts = ref<PublicBlogPost[]>([]);
const detail = ref<PublicBlogPost | null>(null);
const requestedSlug = ref("");
const categories = ref<{ name: string; count: number }[]>([]);
const total = ref(0);
const page = ref(1);
const category = ref("");
const loading = ref(true);
const archiveLoading = ref(true);
const error = ref(false);
const query = ref("");
const pageSize = 10;
const blogPostsPath = "/blog/posts/";
const blogPostPath = (slug: string) => `${blogPostsPath}${encodeURIComponent(slug)}/`;
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
const recentPosts = computed(() => archivePosts.value.slice(0, 4));
const archive = computed(() => {
  const counts = new Map<string, number>();
  for (const post of archivePosts.value) {
    if (post.publishedAt) {
      const month = post.publishedAt.slice(0, 7);
      counts.set(month, (counts.get(month) ?? 0) + 1);
    }
  }
  return [...counts.entries()].map(([month, count]) => ({ month, count }));
});
const popularTags = computed(() => {
  const counts = new Map<string, number>();
  for (const post of archivePosts.value) {
    for (const tag of post.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))
    .slice(0, 12)
    .map(([name, count]) => ({ name, count }));
});
const detailHtml = computed(() => renderBlogContent(detail.value?.content));
const detailHeadings = computed(() => getBlogHeadings(detail.value?.content));
const adjacentPosts = computed(() => {
  const index = relatedPosts.value.findIndex((post) => post.slug === detail.value?.slug);
  return {
    newer: index > 0 ? relatedPosts.value[index - 1] : null,
    older: index >= 0 ? relatedPosts.value[index + 1] ?? null : null,
  };
});
const authorInitials = computed(() => (detail.value?.authorDisplayName || detail.value?.authorName || "Author").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase()).join(""));
const authorSocialLinks = computed<{ label: string; url: string }[]>(() => {
  const candidates: [string, string | null | undefined][] = [
    ["Instagram", detail.value?.authorInstagramUrl],
    ["X", detail.value?.authorXUrl],
    ["Facebook", detail.value?.authorFacebookUrl],
    ["YouTube", detail.value?.authorYouTubeUrl],
    ["TikTok", detail.value?.authorTikTokUrl],
  ];
  return candidates.flatMap(([label, url]) => (url ? [{ label, url }] : []));
});
const metadataSelectors = [
  'meta[name="description"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[property="og:url"]',
  'meta[name="twitter:title"]',
  'meta[name="twitter:description"]',
  'meta[property="og:image"]',
  'meta[property="og:image:alt"]',
  'meta[name="twitter:image"]',
  'meta[name="twitter:image:alt"]',
  'link[rel="canonical"]',
];
let initialMetadata = new Map<string, string | null>();
let initialTitle = "";

function saveInitialMetadata() {
  initialTitle = document.title;
  initialMetadata.clear();
  for (const selector of metadataSelectors) {
    const element = document.head.querySelector(selector);
    initialMetadata.set(selector, element?.getAttribute(selector.startsWith("link") ? "href" : "content") ?? null);
  }
}

function updatePageMetadata(post: PublicBlogPost | null) {
  if (!post) {
    document.title = initialTitle;
    for (const [selector, value] of initialMetadata) {
      const element = document.head.querySelector(selector);
      if (element && value !== null) element.setAttribute(selector.startsWith("link") ? "href" : "content", value);
    }
    return;
  }
  const suffix = document.title.split(" · ").slice(1).join(" · ") || "AppKerja";
  const title = `${post.seoTitle || post.title} · ${suffix}`;
  const description = post.seoDescription || post.excerpt || post.title;
  document.title = title;
  for (const [selector, value] of [
    ['meta[name="description"]', description],
    ['meta[property="og:title"]', title],
    ['meta[property="og:description"]', description],
    ['meta[property="og:url"]', window.location.href],
    ['meta[name="twitter:title"]', title],
    ['meta[name="twitter:description"]', description],
    ['meta[property="og:image"]', post.seoImageUrl || post.youtubeUrl || post.imageUrl || post.thumbnailUrl || ""],
    ['meta[property="og:image:alt"]', post.imageAlt || post.title],
    ['meta[name="twitter:image"]', post.seoImageUrl || post.youtubeUrl || post.imageUrl || post.thumbnailUrl || ""],
    ['meta[name="twitter:image:alt"]', post.imageAlt || post.title],
    ['link[rel="canonical"]', window.location.href],
  ]) {
    const element = document.head.querySelector(selector);
    if (element) element.setAttribute(selector.startsWith("link") ? "href" : "content", value);
  }
}

type BlogNode = { type?: string; text?: string; content?: BlogNode[]; marks?: { type?: string; attrs?: { href?: string } }[]; attrs?: { level?: number } };

function escapeHtml(value: string) {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (char) => entities[char] ?? char);
}

function renderInline(node: BlogNode): string {
  if (node.type === "hardBreak") return "<br>";
  if (node.type !== "text") return (node.content ?? []).map(renderInline).join("");
  let text = escapeHtml(node.text ?? "");
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") text = `<strong>${text}</strong>`;
    else if (mark.type === "italic") text = `<em>${text}</em>`;
    else if (mark.type === "strike") text = `<s>${text}</s>`;
    else if (mark.type === "link") {
      const href = mark.attrs?.href ?? "";
      if (/^(https?:\/\/|mailto:)/i.test(href)) text = `<a href="${escapeHtml(href)}" rel="nofollow noopener noreferrer">${text}</a>`;
    }
  }
  return text;
}

function renderBlock(node: BlogNode): string {
  const children = (node.content ?? []).map((child) => child.type === "text" || child.type === "hardBreak" ? renderInline(child) : renderBlock(child)).join("");
  if (node.type === "doc") return children;
  if (node.type === "paragraph") return `<p>${children}</p>`;
  if (node.type === "heading") {
    const id = `blog-heading-${headingCounter++}`;
    const level = node.attrs?.level === 3 ? 3 : 2;
    return `<h${level} id="${id}">${children}</h${level}>`;
  }
  if (node.type === "bulletList") return `<ul>${children}</ul>`;
  if (node.type === "orderedList") return `<ol>${children}</ol>`;
  if (node.type === "listItem") return `<li>${children}</li>`;
  if (node.type === "blockquote") return `<blockquote>${children}</blockquote>`;
  if (node.type === "horizontalRule") return "<hr>";
  return "";
}

let headingCounter = 0;

function renderBlogContent(content?: string | null) {
  if (!content) return "";
  try {
    const document = JSON.parse(content) as BlogNode;
    headingCounter = 0;
    return document.type === "doc" ? renderBlock(document) : "";
  } catch {
    return "";
  }
}

function nodeText(node: BlogNode): string {
  return node.type === "text" ? node.text ?? "" : (node.content ?? []).map(nodeText).join("");
}

function getBlogHeadings(content?: string | null) {
  if (!content) return [] as { id: string; text: string; level: number }[];
  try {
    const document = JSON.parse(content) as BlogNode;
    const headings: { id: string; text: string; level: number }[] = [];
    const visit = (node: BlogNode) => {
      if (node.type === "heading") {
        headings.push({ id: `blog-heading-${headings.length}`, text: nodeText(node).trim(), level: node.attrs?.level === 3 ? 3 : 2 });
      }
      (node.content ?? []).forEach(visit);
    };
    visit(document);
    return headings;
  } catch {
    return [];
  }
}

async function loadPage(nextPage = 1) {
  requestedSlug.value = "";
  detail.value = null;
  loading.value = true;
  error.value = false;
  try {
    const response = await fetch(props.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: `query PublicBlogPosts($tenantCode: String!, $page: Int!, $limit: Int!, $search: String, $categoryName: String) {
          blogPostsFindPublicPublishedPaginated(tenantCode: $tenantCode, page: $page, limit: $limit, search: $search, categoryName: $categoryName) {
            data { id title seoTitle seoDescription slug featured excerpt authorName authorDisplayName authorProfileUrl authorInstagramUrl authorXUrl authorFacebookUrl authorYouTubeUrl authorTikTokUrl publishedAt updatedAt imageAlt thumbnailUrl imageUrl seoImageUrl youtubeUrl squareUrl portraitUrl storyUrl landscape43Url categoryName tags }
            categories { name count }
            total page totalPages
          }
        }`,
        variables: { tenantCode: props.tenantCode, page: nextPage, limit: pageSize, search: query.value.trim() || null, categoryName: category.value || null },
      }),
    });
    if (!response.ok) throw new Error("Blog request failed");
    const result = await response.json();
    if (result.errors?.length) throw new Error("Blog request failed");
    rows.value = result.data.blogPostsFindPublicPublishedPaginated.data;
    relatedPosts.value = rows.value;
    categories.value = result.data.blogPostsFindPublicPublishedPaginated.categories;
    total.value = result.data.blogPostsFindPublicPublishedPaginated.total;
    page.value = nextPage;
  } catch {
    error.value = true;
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadArchiveData() {
  archiveLoading.value = true;
  try {
    const fetchArchivePage = async (archivePage: number) => {
      const response = await fetch(props.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          query: `query PublicBlogArchive($tenantCode: String!, $page: Int!, $limit: Int!) {
            blogPostsFindPublicPublishedPaginated(tenantCode: $tenantCode, page: $page, limit: $limit) {
              data { id title slug excerpt publishedAt imageAlt thumbnailUrl imageUrl squareUrl tags }
              totalPages
            }
          }`,
          variables: { tenantCode: props.tenantCode, page: archivePage, limit: 50 },
        }),
      });
      if (!response.ok) throw new Error("Blog archive request failed");
      const result = await response.json();
      if (result.errors?.length) throw new Error("Blog archive request failed");
      return result.data.blogPostsFindPublicPublishedPaginated;
    };
    const first = await fetchArchivePage(1);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) => fetchArchivePage(index + 2)),
    );
    archivePosts.value = [first, ...rest].flatMap((page) => page.data);
  } catch {
    archivePosts.value = [];
  } finally {
    archiveLoading.value = false;
  }
}

function monthLabel(month: string) {
  return new Intl.DateTimeFormat("en", { year: "numeric", month: "long" }).format(new Date(`${month}-01T00:00:00`));
}

function excerptPreview(value?: string | null) {
  const words = value?.trim().split(/\s+/).filter(Boolean) ?? [];
  return words.length > 50 ? `${words.slice(0, 50).join(" ")}…` : words.join(" ");
}

function selectTag(tag: string) {
  query.value = tag;
  const url = new URL(window.location.href);
  url.searchParams.set("q", tag);
  window.history.pushState({}, "", url);
  void loadPage(1);
}

async function loadDetail(slug: string) {
  document.body.classList.add("blog-detail-active");
  requestedSlug.value = slug;
  loading.value = true;
  error.value = false;
  detail.value = null;
  try {
    const response = await fetch(props.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: `query PublicBlogPostDetail($tenantCode: String!, $slug: String!) {
          blogPostsFindPublicPublishedBySlug(tenantCode: $tenantCode, slug: $slug) {
            id title seoTitle seoDescription slug featured excerpt content authorName authorDisplayName authorProfileUrl authorInstagramUrl authorXUrl authorFacebookUrl authorYouTubeUrl authorTikTokUrl publishedAt updatedAt imageAlt thumbnailUrl imageUrl seoImageUrl youtubeUrl squareUrl portraitUrl storyUrl landscape43Url categoryName tags
          }
        }`,
        variables: { tenantCode: props.tenantCode, slug },
      }),
    });
    if (!response.ok) throw new Error("Blog request failed");
    const result = await response.json();
    if (result.errors?.length) throw new Error("Blog request failed");
    detail.value = result.data.blogPostsFindPublicPublishedBySlug;
    if (!relatedPosts.value.some((post) => post.slug === slug)) {
      try {
        const relatedResponse = await fetch(props.endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            query: `query PublicBlogPostNeighbors($tenantCode: String!, $page: Int!, $limit: Int!) {
              blogPostsFindPublicPublishedPaginated(tenantCode: $tenantCode, page: $page, limit: $limit) {
                data { id title slug publishedAt }
              }
            }`,
            variables: { tenantCode: props.tenantCode, page: 1, limit: 50 },
          }),
        });
        if (relatedResponse.ok) {
          const relatedResult = await relatedResponse.json();
          relatedPosts.value = relatedResult.data?.blogPostsFindPublicPublishedPaginated?.data ?? [];
        }
      } catch {
        relatedPosts.value = [];
      }
    }
    updatePageMetadata(detail.value);
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

function selectCategory(value: string) {
  category.value = value;
  const url = new URL(window.location.href);
  value ? url.searchParams.set("category", value) : url.searchParams.delete("category");
  window.history.pushState({}, "", url);
  void loadPage(1);
}

function openSearch() {
  window.dispatchEvent(new Event("site:search"));
}

function selectSearchResult(event: Event) {
  const { slug } = (event as CustomEvent<{ title: string; slug: string }>).detail;
  window.history.pushState({}, "", blogPostPath(slug));
  void loadDetail(slug);
}

function currentSlug() {
  const path = window.location.pathname.replace(/^\/blog\/posts\/?/, "").replace(/\/$/, "");
  return path ? decodeURIComponent(path) : "";
}

function syncRoute() {
  const slug = currentSlug();
  if (slug) void loadDetail(slug);
  else {
    document.body.classList.remove("blog-detail-active");
    requestedSlug.value = "";
    const params = new URLSearchParams(window.location.search);
    category.value = params.get("category") ?? "";
    query.value = params.get("q") ?? "";
    updatePageMetadata(null);
    void loadPage(1);
  }
}

function openDetail(post: PublicBlogPost) {
  window.history.pushState({}, "", blogPostPath(post.slug));
  void loadDetail(post.slug);
}

function formatDate(value?: string | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "numeric" }).format(new Date(value));
}

onMounted(() => {
  saveInitialMetadata();
  const slug = currentSlug();
  if (slug) void loadDetail(slug);
  else {
    const params = new URLSearchParams(window.location.search);
    category.value = params.get("category") ?? "";
    query.value = params.get("q") ?? "";
    void loadPage();
  }
  void loadArchiveData();
  window.addEventListener("site:blog-search-select", selectSearchResult);
  window.addEventListener("popstate", syncRoute);
});
onUnmounted(() => {
  window.removeEventListener("site:blog-search-select", selectSearchResult);
  window.removeEventListener("popstate", syncRoute);
  document.body.classList.remove("blog-detail-active");
});
</script>

<template>
  <div class="blog-page" :class="{ 'detail-page': requestedSlug }">
    <div v-if="!requestedSlug" class="blog-search-row">
      <button class="archive-search" type="button" @click="openSearch">
        <span class="icon-[lucide--search]" aria-hidden="true"></span>
        <span class="search-label">Search posts, categories, or tags…</span>
        <kbd>⌘ K</kbd>
      </button>
    </div>

    <div class="blog-page-layout" :class="{ 'detail-mode': requestedSlug }">
    <aside v-if="!requestedSlug" class="blog-data-sidebar">
      <section class="blog-data-panel card">
        <h2><span class="icon-[lucide--folder]" aria-hidden="true"></span>Categories</h2>
        <ul>
          <li v-for="item in categories" :key="item.name"><button type="button" @click="selectCategory(item.name)"><span>{{ item.name }}</span><span>{{ item.count }}</span></button></li>
          <li v-if="!categories.length" class="sidebar-empty">{{ loading ? "Loading categories…" : "No categories yet." }}</li>
        </ul>
      </section>
      <section class="blog-data-panel card">
        <h2><span class="icon-[lucide--hash]" aria-hidden="true"></span>Tags</h2>
        <div v-if="popularTags.length" class="sidebar-tags">
          <button v-for="tag in popularTags" :key="tag.name" type="button" @click="selectTag(tag.name)">{{ tag.name }}</button>
        </div>
        <p v-else class="sidebar-empty">{{ archiveLoading ? "Loading tags…" : "No tags yet." }}</p>
      </section>
    </aside>

    <section class="app-blog-feed" aria-live="polite">
    <template v-if="!requestedSlug">
      <div class="feed-title">
        <div>
          <span class="feed-eyebrow">From the blog</span>
          <h2>Latest posts</h2>
        </div>
      </div>
    </template>

    <p v-if="loading" class="state card">Loading posts…</p>
    <div v-else-if="error" class="state card" role="alert">
      <h3>{{ requestedSlug ? "Post is temporarily unavailable." : "Posts are temporarily unavailable." }}</h3>
      <p>Please try again shortly.</p>
      <button class="btn secondary" @click="requestedSlug ? loadDetail(requestedSlug) : loadPage(page)">Retry</button>
    </div>
    <div v-else-if="requestedSlug && !detail" class="state card">
      <h3>Post not found</h3>
      <p>This post may no longer be published.</p>
      <a class="btn secondary" :href="blogPostsPath">Back to posts</a>
    </div>
    <div v-else-if="detail" class="detail-layout">
      <article class="blog-detail card">
        <a :href="blogPostsPath" class="detail-back"><span class="icon-[lucide--arrow-left]"></span> Back to posts</a>
        <header class="detail-header">
          <nav class="detail-breadcrumb" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <span class="icon-[lucide--chevron-right]" aria-hidden="true"></span>
            <a :href="blogPostsPath">Blog</a>
            <template v-if="detail.categoryName">
              <span class="icon-[lucide--chevron-right]" aria-hidden="true"></span>
              <span aria-current="page">{{ detail.categoryName }}</span>
            </template>
          </nav>
          <span v-if="detail.featured" class="pin detail-featured"><span class="icon-[lucide--star]"></span>Featured</span>
          <h1>{{ detail.title }}</h1>
          <div class="detail-meta">
            <span class="author-avatar" aria-hidden="true">{{ authorInitials }}</span>
            <div class="detail-author">
            <a v-if="detail.authorProfileUrl" :href="detail.authorProfileUrl" target="_blank" rel="noopener noreferrer">{{ detail.authorDisplayName || detail.authorName || "Author" }}</a>
            <span v-else>{{ detail.authorDisplayName || detail.authorName || "Author" }}</span>
              <time v-if="detail.publishedAt" :datetime="detail.publishedAt">{{ formatDate(detail.publishedAt) }}</time>
            </div>
          </div>
          <picture v-if="detail.imageUrl || detail.thumbnailUrl" class="detail-image-frame">
            <source v-if="detail.squareUrl" media="(max-width: 640px)" :srcset="detail.squareUrl" />
            <source v-if="detail.landscape43Url" media="(max-width: 1100px)" :srcset="detail.landscape43Url" />
            <source v-if="detail.youtubeUrl || detail.seoImageUrl" :srcset="detail.youtubeUrl || detail.seoImageUrl || undefined" />
            <img class="detail-image" :src="detail.imageUrl || detail.thumbnailUrl || ''" :alt="detail.imageAlt || detail.title" />
          </picture>
          <div v-else class="detail-image detail-image-placeholder" aria-hidden="true">
            <span class="icon-[lucide--image]"></span>
          </div>
        </header>
        <details v-if="detailHeadings.length" class="mobile-toc">
          <summary>In this article</summary>
          <ol>
            <li v-for="heading in detailHeadings" :key="heading.id" :class="{ nested: heading.level === 3 }"><a :href="`#${heading.id}`">{{ heading.text }}</a></li>
          </ol>
        </details>
        <div class="prose blog-detail-body" v-html="detailHtml"></div>
        <div class="article-tools">
          <div v-if="detail.tags?.length" class="article-tags">
            <span v-for="tag in detail.tags" :key="tag" class="chip"># {{ tag }}</span>
          </div>
        </div>
        <div class="author-note">
          <span class="author-avatar large" aria-hidden="true">{{ authorInitials }}</span>
          <div>
            <strong>{{ detail.authorDisplayName || detail.authorName || "Author" }}</strong>
            <p>Author</p>
            <div v-if="authorSocialLinks.length" class="author-social-links">
              <a v-for="item in authorSocialLinks" :key="item.label" :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.label }}</a>
            </div>
          </div>
        </div>
        <nav v-if="adjacentPosts.newer || adjacentPosts.older" class="adjacent-blogs" aria-label="More posts">
          <a v-if="adjacentPosts.newer" :href="blogPostPath(adjacentPosts.newer.slug)">
            <span>Newer post →</span>
            <strong>{{ adjacentPosts.newer.title }}</strong>
          </a>
          <div v-else></div>
          <a v-if="adjacentPosts.older" :href="blogPostPath(adjacentPosts.older.slug)">
            <span>Older post →</span>
            <strong>{{ adjacentPosts.older.title }}</strong>
          </a>
        </nav>
      </article>
      <aside class="detail-sidebar">
        <nav v-if="detailHeadings.length" class="card panel detail-toc" aria-label="In this article">
          <h2 class="panel-title"><span class="icon-[lucide--list]" aria-hidden="true"></span>In this article</h2>
          <ol>
            <li v-for="(heading, index) in detailHeadings" :key="heading.id" :class="{ nested: heading.level === 3 }">
              <a :href="`#${heading.id}`"><span>{{ String(index + 1).padStart(2, "0") }}</span>{{ heading.text }}</a>
            </li>
          </ol>
        </nav>
        <section class="card panel detail-aside-card">
          <h2 class="panel-title">About this blog</h2>
          <p v-if="detail.categoryName"><strong>Category</strong><span>{{ detail.categoryName }}</span></p>
          <p v-if="detail.publishedAt"><strong>Published</strong><time :datetime="detail.publishedAt">{{ formatDate(detail.publishedAt) }}</time></p>
          <div v-if="detail.tags?.length" class="detail-aside-tags"><strong>Tags</strong><span v-for="tag in detail.tags" :key="tag"># {{ tag }}</span></div>
        </section>
      </aside>
    </div>
    <div v-else-if="!rows.length" class="state card">
      <h3>{{ query ? "No matching posts" : "No published posts yet" }}</h3>
      <p>{{ query ? "Try another keyword." : "Published posts will appear here." }}</p>
    </div>
    <div v-else class="post-list">
      <a v-for="post in rows" :key="post.id" class="post-card card" :href="blogPostPath(post.slug)" @click.prevent="openDetail(post)">
        <div v-if="post.thumbnailUrl || post.imageUrl" class="cover-link">
          <picture>
            <source v-if="post.landscape43Url" media="(min-width: 900px)" :srcset="post.landscape43Url" />
            <img class="cover-img" :src="post.thumbnailUrl || post.imageUrl || ''" :alt="post.imageAlt || post.title" width="600" height="315" loading="lazy" />
          </picture>
        </div>
        <div v-else class="cover-link cover-placeholder" aria-hidden="true">
          <span class="icon-[lucide--image]"></span>
        </div>
        <div class="post-info">
          <div class="post-kicker">
            <span v-if="post.featured" class="pin"><span class="icon-[lucide--star]"></span>Featured</span>
            <span v-if="post.categoryName">{{ post.categoryName }}</span>
            <span v-if="post.categoryName && post.publishedAt" class="meta-divider">/</span>
            <time v-if="post.publishedAt" :datetime="post.publishedAt">{{ formatDate(post.publishedAt) }}</time>
          </div>
          <h3>{{ post.title }}</h3>
          <p class="post-description">{{ post.excerpt || "" }}</p>
          <div class="post-tags">
            <span v-for="tag in (post.tags ?? []).slice(0, 3)" :key="tag"># {{ tag }}</span>
          </div>
        </div>
      </a>
    </div>

    <nav v-if="!loading && !error && totalPages > 1" class="pagination" aria-label="Blog pagination">
      <button :disabled="page <= 1" aria-label="Previous page" @click="loadPage(page - 1)"><span class="icon-[lucide--chevron-left]"></span></button>
      <span>Page {{ page }} of {{ totalPages }}</span>
      <button :disabled="page >= totalPages" aria-label="Next page" @click="loadPage(page + 1)"><span class="icon-[lucide--chevron-right]"></span></button>
    </nav>
    </section>

    <aside v-if="!requestedSlug" class="blog-data-sidebar">
      <section class="blog-data-panel card">
        <h2><span class="icon-[lucide--clock]" aria-hidden="true"></span>Recent</h2>
        <ol class="sidebar-recent">
          <li v-for="post in recentPosts" :key="post.id">
            <a :href="blogPostPath(post.slug)" @click.prevent="openDetail(post)">
              <span class="recent-thumb">
                <img v-if="post.squareUrl || post.thumbnailUrl || post.imageUrl" :src="post.squareUrl || post.thumbnailUrl || post.imageUrl || ''" :alt="post.imageAlt || post.title" width="64" height="64" loading="lazy" />
                <span v-else class="icon-[lucide--image]" aria-hidden="true"></span>
              </span>
              <span class="recent-copy">
                <strong>{{ post.title }}</strong>
                <span v-if="post.excerpt" class="recent-excerpt">{{ excerptPreview(post.excerpt) }}</span>
                <time v-if="post.publishedAt">{{ formatDate(post.publishedAt) }}</time>
              </span>
            </a>
          </li>
          <li v-if="!recentPosts.length" class="sidebar-empty">{{ archiveLoading ? "Loading recent posts…" : "No recent posts." }}</li>
        </ol>
      </section>
      <section class="blog-data-panel card">
        <h2><span class="icon-[lucide--calendar-days]" aria-hidden="true"></span>Archive</h2>
        <ul class="sidebar-archive">
          <li v-for="item in archive" :key="item.month"><span>{{ monthLabel(item.month) }}</span></li>
          <li v-if="!archive.length" class="sidebar-empty">{{ archiveLoading ? "Loading archive…" : "No archive yet." }}</li>
        </ul>
      </section>
    </aside>
    </div>
  </div>
</template>

<style scoped>
.blog-page { display: flex; flex-direction: column; gap: 24px; }
.blog-page.detail-page { gap: 0; }
.blog-search-row { display: grid; grid-template-columns: minmax(170px, 220px) minmax(0, 1fr) minmax(170px, 220px); gap: 22px; }
.blog-search-row .archive-search { grid-column: 2; margin: 0; }
.blog-page-layout { display: grid; grid-template-columns: minmax(170px, 220px) minmax(0, 1fr) minmax(170px, 220px); align-items: start; gap: 22px; }
.blog-page-layout.detail-mode { display: block; }
.blog-data-sidebar { display: flex; flex-direction: column; gap: 16px; }
.blog-data-panel { padding: 18px; }
.blog-data-panel h2 { display: flex; align-items: center; gap: 9px; margin: 0 0 14px; padding-bottom: 12px; border-bottom: 1px solid var(--line); font-size: 17px; }
.blog-data-panel h2 > span { color: var(--accent); }
.blog-data-panel ul, .blog-data-panel ol { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0; list-style: none; }
.blog-data-panel li > button, .sidebar-archive li { display: flex; justify-content: space-between; gap: 8px; width: 100%; padding: 0; border: 0; background: transparent; color: var(--text); text-align: left; font: inherit; }
.sidebar-archive li { font-weight: 600; }
.blog-data-panel li > button { cursor: pointer; }
.blog-data-panel li > button span:last-child, .sidebar-archive li span:last-child { color: var(--muted); font-size: 13px; }
.sidebar-tags { display: flex; flex-wrap: wrap; gap: 7px; }
.sidebar-tags button { padding: 5px 8px; border: 1px solid var(--line); border-radius: 5px; background: transparent; color: var(--muted); font: inherit; font-size: 12px; cursor: pointer; }
.sidebar-recent li a { display: flex; align-items: flex-start; gap: 10px; color: var(--text); text-decoration: none; }
.recent-thumb { display: grid; width: 52px; height: 52px; flex: 0 0 52px; overflow: hidden; place-items: center; border: 1px solid var(--line); border-radius: 5px; background: var(--surface-soft); color: var(--muted); }
.recent-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }
.recent-thumb > span { font-size: 20px; }
.recent-copy { display: flex; min-width: 0; flex-direction: column; gap: 4px; }
.sidebar-recent li a strong { font-size: 14px; line-height: 1.4; }
.recent-excerpt { color: var(--muted); font-size: 12px; line-height: 1.45; }
.sidebar-recent li a time { color: var(--muted); font-size: 12px; }
.sidebar-empty { color: var(--muted); font-size: 13px; }
.app-blog-feed { display: flex; flex-direction: column; gap: 0; }
.state { padding: 22px; }
.state h3 { margin: 5px 0; font-size: 22px; }
.state p { margin: 0 0 14px; color: var(--muted); }
.feed-title { display: flex; align-items: end; justify-content: space-between; gap: 16px; margin: 0 0 13px; }
.feed-eyebrow { color: var(--accent); font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
.feed-title h2 { margin: 2px 0 0; font-size: 25px; line-height: 1.2; }
.archive-search { display: flex; align-items: center; gap: 10px; width: 100%; margin: 0 0 16px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); color: var(--muted); text-align: left; font: inherit; cursor: text; }
.archive-search:hover { border-color: var(--line-strong); }
.search-label { flex: 1; }
.archive-search kbd { padding: 2px 7px; border: 1px solid var(--line); border-radius: 4px; font: inherit; font-size: 12px; }
.post-list { display: flex; flex-direction: column; gap: 14px; }
.post-card { display: grid; grid-template-columns: minmax(220px, 30%) minmax(0, 1fr); overflow: hidden; min-height: 180px; }
.post-card { color: inherit; text-decoration: none; }
.cover-link { display: block; height: 186px; overflow: hidden; margin: 12px 0 12px 12px; border-radius: 6px; background: var(--surface-soft); }
.cover-img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cover-placeholder { display: flex; align-items: center; justify-content: center; border: 1px solid var(--line); box-sizing: border-box; color: var(--muted); }
.cover-placeholder span { font-size: 38px; }
.post-info { padding: 18px 20px; }
.post-kicker { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 13px; }
.pin { display: inline-flex; align-items: center; gap: 4px; color: var(--text); font-weight: 600; }
.post-info h3 { margin: 8px 0; font-size: 20px; line-height: 1.35; }
.post-description { margin: 0 0 12px; color: var(--muted); }
.post-tags { display: flex; flex-wrap: wrap; gap: 10px; color: var(--muted); font-size: 13px; }
.detail-layout { display: grid; grid-template-columns: minmax(0, 1fr) 250px; gap: 28px; align-items: start; max-width: 1120px; margin: 0 auto; }
.blog-detail { min-width: 0; padding: 36px 44px; }
.detail-back { display: inline-flex; align-items: center; gap: 8px; color: var(--muted); text-decoration: none; }
.detail-header { padding-top: 22px; }
.detail-breadcrumb { display: flex; align-items: center; gap: 7px; color: var(--muted); font-size: 14px; }
.detail-breadcrumb a { color: inherit; text-decoration: none; }
.detail-breadcrumb a:hover { color: var(--accent); }
.detail-breadcrumb > span[aria-current="page"] { color: var(--muted); }
.detail-breadcrumb > .icon-\[lucide--chevron-right\] { font-size: 13px; }
.detail-featured { margin-top: 14px; }
.detail-header h1 { margin: 14px 0; font-size: 32px; line-height: 1.25; font-weight: 600; }
.detail-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; margin: 22px 0 30px; color: var(--muted); font-size: 14px; }
.detail-author { display: flex; flex-direction: column; gap: 2px; }
.author-avatar { display: inline-grid; place-items: center; width: 30px; height: 30px; flex: 0 0 auto; border-radius: 50%; background: var(--text); color: var(--card); font-size: 12px; font-weight: 600; }
.author-avatar.large { width: 52px; height: 52px; font-size: 18px; }
.detail-image-frame { display: block; width: 100%; margin: 26px 0 0; }
.detail-image { display: block; width: 100%; height: clamp(220px, 56.25vw, 396px); border-radius: 8px; object-fit: cover; }
.detail-image-placeholder { display: flex; align-items: center; justify-content: center; height: clamp(220px, 56.25vw, 396px); border: 1px solid var(--line); box-sizing: border-box; background: var(--surface-soft); color: var(--muted); }
.detail-image-placeholder span { font-size: 48px; }
.blog-detail-body { margin-top: 32px; color: var(--text); line-height: 1.8; }
.blog-detail-body :deep(h2), .blog-detail-body :deep(h3) { margin: 1.5em 0 .5em; line-height: 1.3; }
.blog-detail-body :deep(p), .blog-detail-body :deep(ul), .blog-detail-body :deep(ol), .blog-detail-body :deep(blockquote) { margin: 0 0 1.1em; }
.blog-detail-body :deep(li) { margin: 0.15em 0; }
.blog-detail-body :deep(li > p) { margin: 0; }
.blog-detail-body :deep(blockquote) { padding-left: 16px; border-left: 3px solid var(--accent); color: var(--muted); }
.blog-detail-body :deep(a) { color: var(--accent); text-decoration: underline; }
.article-tools { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px; margin-top: 40px; padding: 18px 0; border-top: 1px solid var(--line); }
.article-tags { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.author-note { display: flex; align-items: center; gap: 14px; margin-top: 12px; padding: 16px 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.author-note strong { font-size: 15px; font-weight: 600; }
.author-note p { margin: 2px 0 0; color: var(--muted); font-size: 14px; }
.author-social-links { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; font-size: 13px; }
.adjacent-blogs { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; margin-top: 20px; }
.adjacent-blogs a { display: flex; flex-direction: column; gap: 2px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 6px; color: var(--text); text-decoration: none; }
.adjacent-blogs a:last-child { text-align: right; }
.adjacent-blogs a:hover { border-color: var(--accent); color: var(--accent); }
.adjacent-blogs span { color: var(--muted); font-size: 13px; }
.adjacent-blogs strong { font-size: 15px; font-weight: 500; }
.detail-sidebar { position: sticky; top: 84px; display: flex; flex-direction: column; gap: 16px; align-self: start; }
.detail-toc { position: static; }
.detail-toc ol { list-style: none; padding: 0; margin: 0; }
.detail-toc li { line-height: 1.45; }
.detail-toc a { display: flex; gap: 8px; padding: 5px 0 5px 10px; border-left: 2px solid transparent; color: var(--muted); font-size: 14px; }
.detail-toc a:hover { color: var(--text); }
.detail-toc a span { display: none; }
.detail-toc .nested a { padding-left: 22px; }
.detail-aside-card p { display: flex; flex-direction: column; gap: 3px; margin: 0 0 12px; font-size: 14px; }
.detail-aside-card p strong, .detail-aside-tags strong { font-size: 12px; color: var(--muted); font-weight: 500; }
.detail-aside-tags { display: flex; flex-wrap: wrap; gap: 6px 10px; font-size: 13px; color: var(--muted); }
.mobile-toc { display: none; }
:global(body.blog-detail-active .blog-grid) { display: grid; grid-template-columns: minmax(0, 1fr); max-width: 1120px; }
:global(body.blog-detail-active .blog-grid > .left-sidebar), :global(body.blog-detail-active .blog-grid > .right-sidebar) { display: none; }
@media (max-width: 900px) {
  .detail-layout { grid-template-columns: minmax(0, 1fr); max-width: 800px; }
  .detail-sidebar { display: none; }
  .mobile-toc { display: block; border: 1px solid var(--line); padding: 12px 16px; border-radius: 6px; margin: 24px 0; font-size: 15px; }
  .mobile-toc summary { cursor: pointer; font-weight: 500; }
  .mobile-toc ol { padding-left: 18px; margin: 10px 0 0; color: var(--muted); }
  .mobile-toc li { margin: 6px 0; }
  .mobile-toc li.nested { margin-left: 12px; }
  .mobile-toc a:hover { color: var(--accent); }
}
@media (max-width: 760px) {
  .blog-page { gap: 18px; }
  .blog-search-row { grid-template-columns: minmax(0, 1fr); }
  .blog-search-row .archive-search { grid-column: 1; }
  .blog-page-layout { grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .blog-page-layout > .app-blog-feed { order: 1; }
  .blog-page-layout > .blog-data-sidebar:first-child { order: 2; }
  .blog-page-layout > .blog-data-sidebar:last-child { order: 3; }
  .blog-detail { padding: 22px 18px; }
  .detail-header h1 { font-size: 26px; }
  .adjacent-blogs { grid-template-columns: 1fr; }
  .adjacent-blogs a:last-child { text-align: left; }
}
.pagination { display: flex; align-items: center; justify-content: center; gap: 14px; }
.pagination button { display: grid; place-items: center; width: 38px; height: 38px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); color: var(--text); }
.pagination button:disabled { opacity: .45; }
@media (max-width: 760px) { .post-card { grid-template-columns: 1fr; min-height: 0; } .cover-link { height: 140px; margin: 12px 12px 0; } .cover-img { height: 100%; } .post-info { padding: 14px; } }
</style>
