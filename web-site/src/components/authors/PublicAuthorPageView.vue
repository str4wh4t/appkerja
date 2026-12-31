<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { formatDate, type Language } from "../../i18n";
import HomeRightWidgets from "../home/HomeRightWidgets.vue";

const props = defineProps<{
  endpoint: string;
  tenantCode: string;
  homeHref: string;
  lang: Language;
  labels: {
    loading: string;
    error: string;
    notFound: string;
    home: string;
    author: string;
    role: string;
    posts: string;
    postsEmpty: string;
    website: string;
    recent: string;
    archive: string;
    recentEmpty: string;
    archiveEmpty: string;
  };
}>();

type PublicAuthor = {
  username: string;
  displayName?: string | null;
  profileUrl?: string | null;
  bio?: string | null;
  instagramUrl?: string | null;
  xUrl?: string | null;
  facebookUrl?: string | null;
  youtubeUrl?: string | null;
  tiktokUrl?: string | null;
  avatarUrl?: string | null;
};

type AuthorPost = {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  publishedAt?: string | null;
  imageAlt?: string | null;
  thumbnailUrl?: string | null;
  squareUrl?: string | null;
  imageUrl?: string | null;
};

const loading = ref(true);
const error = ref(false);
const notFound = ref(false);
const author = ref<PublicAuthor | null>(null);
const posts = ref<AuthorPost[]>([]);
let lastRouteKey = "";

const displayName = computed(
  () => author.value?.displayName?.trim() || author.value?.username || "Author",
);
const initials = computed(() =>
  displayName.value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase())
    .join(""),
);
const bioText = computed(() => author.value?.bio?.trim() || "-");
const socialLinks = computed(() => {
  const candidates: [string, string, string | null | undefined][] = [
    ["Instagram", "icon-[simple-icons--instagram]", author.value?.instagramUrl],
    ["X", "icon-[simple-icons--x]", author.value?.xUrl],
    ["Facebook", "icon-[simple-icons--facebook]", author.value?.facebookUrl],
    ["YouTube", "icon-[simple-icons--youtube]", author.value?.youtubeUrl],
    ["TikTok", "icon-[simple-icons--tiktok]", author.value?.tiktokUrl],
  ];
  return candidates.flatMap(([label, icon, url]) => (url ? [{ label, icon, url }] : []));
});

function routeKey() {
  return `${window.location.pathname}${window.location.search}`;
}

function readUsernameFromLocation(): string {
  const pathname = window.location.pathname.replace(/\/$/, "");
  const withoutLang = pathname.replace(/^\/(en|es)(\/|$)/, "/");
  const match = withoutLang.match(/^\/author\/([^/]+)$/);
  return match?.[1] ? decodeURIComponent(match[1]) : "";
}

function postPath(slug: string) {
  return `/blog/posts/${encodeURIComponent(slug)}/`;
}

function postImageSrc(post: AuthorPost) {
  return post.squareUrl || post.thumbnailUrl || post.imageUrl || "";
}

function updateDocumentMeta(detail: PublicAuthor) {
  const title = detail.displayName?.trim() || detail.username;
  const siteName =
    document.querySelector('meta[property="og:site_name"]')?.getAttribute("content") || "";
  document.title = siteName ? `${title} · ${siteName}` : title;
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
  document.querySelector('link[rel="canonical"]')?.setAttribute("href", window.location.href);
}

async function graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const response = await fetch(props.endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error("request failed");
  const result = await response.json();
  if (result.errors?.length) throw new Error("request failed");
  return result.data as T;
}

const load = async () => {
  const username = readUsernameFromLocation();
  loading.value = true;
  error.value = false;
  notFound.value = false;
  author.value = null;
  posts.value = [];
  if (!username) {
    notFound.value = true;
    loading.value = false;
    return;
  }
  try {
    const authorResult = await graphql<{
      usersFindPublicAuthorByUsername: PublicAuthor | null;
    }>(
      `query PublicAuthorByUsername($username: String!, $tenantCode: String!) {
        usersFindPublicAuthorByUsername(username: $username, tenantCode: $tenantCode) {
          username displayName profileUrl bio instagramUrl xUrl facebookUrl youtubeUrl tiktokUrl avatarUrl
        }
      }`,
      { username, tenantCode: props.tenantCode },
    );
    const detail = authorResult.usersFindPublicAuthorByUsername;
    if (!detail) {
      notFound.value = true;
      return;
    }
    author.value = detail;
    updateDocumentMeta(detail);
    const collected: AuthorPost[] = [];
    let page = 1;
    let totalPages = 1;
    do {
      const listResult = await graphql<{
        blogPostsFindPublicPublishedPaginated: {
          data: AuthorPost[];
          totalPages: number;
        };
      }>(
        `query PublicAuthorPosts($tenantCode: String!, $page: Int!, $limit: Int!, $authorUsername: String) {
          blogPostsFindPublicPublishedPaginated(
            tenantCode: $tenantCode
            page: $page
            limit: $limit
            authorUsername: $authorUsername
          ) {
            data { id title slug excerpt publishedAt imageAlt thumbnailUrl squareUrl imageUrl }
            totalPages
          }
        }`,
        {
          tenantCode: props.tenantCode,
          page,
          limit: 50,
          authorUsername: detail.username,
        },
      );
      const payload = listResult.blogPostsFindPublicPublishedPaginated;
      collected.push(...(payload?.data ?? []));
      totalPages = payload?.totalPages ?? 0;
      page += 1;
    } while (page <= totalPages && page <= 20);
    posts.value = collected;
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
};

const onPopState = () => {
  if (routeKey() === lastRouteKey) return;
  lastRouteKey = routeKey();
  void load();
};

onMounted(() => {
  lastRouteKey = routeKey();
  void load();
  window.addEventListener("popstate", onPopState);
});

onUnmounted(() => {
  window.removeEventListener("popstate", onPopState);
});
</script>

<template>
  <div class="site-detail-layout">
    <article class="card author-detail">
      <p v-if="loading">{{ labels.loading }}</p>
      <p v-else-if="error" role="alert">{{ labels.error }}</p>
      <p v-else-if="notFound">{{ labels.notFound }}</p>
      <template v-else-if="author">
        <header class="author-detail-header">
          <nav class="author-detail-breadcrumb" aria-label="Breadcrumb">
            <a :href="homeHref">{{ labels.home }}</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{{ labels.author }}</span>
          </nav>
          <div class="author-detail-profile">
            <img
              v-if="author.avatarUrl"
              class="author-detail-avatar"
              :src="author.avatarUrl"
              :alt="displayName"
              width="88"
              height="88"
            />
            <span v-else class="author-detail-avatar author-detail-avatar--initials" aria-hidden="true">{{ initials }}</span>
            <div>
              <h1>{{ displayName }}</h1>
              <p class="author-detail-role">{{ labels.role }}</p>
              <p class="author-detail-bio">{{ bioText }}</p>
              <div v-if="author.profileUrl || socialLinks.length" class="author-detail-social">
                <a
                  v-if="author.profileUrl"
                  :href="author.profileUrl"
                  :aria-label="labels.website"
                  :title="labels.website"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span class="icon-[lucide--globe]" aria-hidden="true"></span>
                </a>
                <a
                  v-for="item in socialLinks"
                  :key="item.label"
                  :href="item.url"
                  :aria-label="item.label"
                  :title="item.label"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span :class="item.icon" aria-hidden="true"></span>
                </a>
              </div>
            </div>
          </div>
        </header>
        <section class="author-detail-posts">
          <h2>{{ labels.posts }}</h2>
          <p v-if="!posts.length">{{ labels.postsEmpty }}</p>
          <ul v-else>
            <li v-for="post in posts" :key="post.id">
              <a :href="postPath(post.slug)">
                <span class="author-post-thumb">
                  <img
                    v-if="postImageSrc(post)"
                    :src="postImageSrc(post)"
                    :alt="post.imageAlt || post.title"
                    width="72"
                    height="72"
                    loading="lazy"
                  />
                  <span v-else class="icon-[lucide--image]" aria-hidden="true"></span>
                </span>
                <span class="author-post-copy">
                  <span class="author-post-head">
                    <strong>{{ post.title }}</strong>
                    <time v-if="post.publishedAt" :datetime="post.publishedAt">{{ formatDate(lang, post.publishedAt) }}</time>
                  </span>
                  <p v-if="post.excerpt">{{ post.excerpt }}</p>
                </span>
              </a>
            </li>
          </ul>
        </section>
      </template>
    </article>
    <aside v-if="author" class="site-detail-sidebar">
      <HomeRightWidgets
        :endpoint="endpoint"
        :tenant-code="tenantCode"
        :lang="lang"
        :labels="{
          recent: labels.recent,
          archive: labels.archive,
          recentEmpty: labels.recentEmpty,
          archiveEmpty: labels.archiveEmpty,
        }"
      />
    </aside>
  </div>
</template>

<style scoped>
.author-detail {
  min-width: 0;
  padding: 36px 44px;
}
.author-detail-breadcrumb {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--muted);
  font-size: 14px;
}
.author-detail-breadcrumb a {
  color: inherit;
  text-decoration: none;
}
.author-detail-breadcrumb a:hover {
  color: var(--accent);
}
.author-detail-profile {
  display: flex;
  align-items: flex-start;
  gap: 18px;
  margin-top: 22px;
}
.author-detail-avatar {
  width: 88px;
  height: 88px;
  flex: 0 0 auto;
  border-radius: 50%;
  object-fit: cover;
}
.author-detail-avatar--initials {
  display: inline-grid;
  place-items: center;
  background: var(--text);
  color: var(--card);
  font-size: 28px;
  font-weight: 600;
}
.author-detail-header h1 {
  margin: 0;
  font-size: 32px;
  line-height: 1.25;
  font-weight: 600;
}
.author-detail-role {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 14px;
}
.author-detail-bio {
  margin: 10px 0 0;
  color: var(--text);
  font-size: 15px;
  line-height: 1.6;
  white-space: pre-wrap;
}
.author-detail-social {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}
.author-detail-social a {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 50%;
  color: var(--muted);
  font-size: 17px;
  text-decoration: none;
}
.author-detail-social a:hover {
  border-color: var(--accent);
  color: var(--accent);
}
.author-detail-posts {
  margin-top: 32px;
}
.author-detail-posts h2 {
  margin: 0 0 14px;
  font-size: 20px;
  font-weight: 600;
}
.author-detail-posts ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.author-detail-posts li {
  padding: 14px 0;
  border-top: 1px solid var(--line);
}
.author-detail-posts a {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  color: var(--text);
  text-decoration: none;
}
.author-detail-posts a:hover strong {
  color: var(--accent);
}
.author-post-thumb {
  display: grid;
  width: 72px;
  height: 72px;
  flex: 0 0 72px;
  overflow: hidden;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--surface-soft);
  color: var(--muted);
}
.author-post-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.author-post-thumb > span {
  font-size: 24px;
}
.author-post-copy {
  min-width: 0;
  flex: 1 1 auto;
}
.author-post-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
.author-detail-posts time {
  flex: 0 0 auto;
  color: var(--muted);
  font-size: 14px;
}
.author-detail-posts p {
  margin: 6px 0 0;
  color: var(--muted);
}
@media (max-width: 760px) {
  .author-detail {
    padding: 22px 18px;
  }
  .author-detail-header h1 {
    font-size: 26px;
  }
  .author-detail-profile {
    flex-direction: column;
  }
  .author-post-head {
    flex-direction: column;
    gap: 4px;
  }
}
</style>
