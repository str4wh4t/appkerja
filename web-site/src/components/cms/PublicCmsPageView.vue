<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import type { Language } from "../../i18n";
import { renderBlogContent } from "../../lib/blog-content";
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
    toc: string;
    home: string;
    recent: string;
    archive: string;
    recentEmpty: string;
    archiveEmpty: string;
  };
}>();

type PublicCmsPage = {
  title: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  content?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  thumbnailUrl?: string | null;
  landscape43Url?: string | null;
};

type PageHeading = {
  id: string;
  text: string;
  level: 2 | 3;
};

const loading = ref(true);
const error = ref(false);
const notFound = ref(false);
const page = ref<PublicCmsPage | null>(null);
let lastRouteKey = "";

function routeKey() {
  return `${window.location.pathname}${window.location.search}`;
}

function scrollToCurrentHash() {
  const raw = window.location.hash.replace(/^#/, "");
  if (!raw) return;
  document.getElementById(decodeURIComponent(raw))?.scrollIntoView();
}

const bodyHtml = computed(() => renderBlogContent(page.value?.content));
const headings = computed<PageHeading[]>(() => {
  const matches = bodyHtml.value.matchAll(/<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g);
  return Array.from(matches, (match) => ({
    id: match[2],
    text: match[3].replace(/<[^>]+>/g, "").trim(),
    level: (match[1] === "3" ? 3 : 2) as 2 | 3,
  })).filter((heading) => heading.text);
});
const heroImage = computed(() => page.value?.landscape43Url || page.value?.imageUrl || page.value?.thumbnailUrl || "");

function readPathFromLocation(): string {
  const pathname = window.location.pathname.replace(/\/$/, "");
  const withoutLang = pathname.replace(/^\/(en|es)(\/|$)/, "/");
  const match = withoutLang.match(/^\/page\/(.+)$/);
  return match?.[1] ? decodeURIComponent(match[1]) : "";
}

function updateDocumentMeta(detail: PublicCmsPage) {
  const title = detail.seoTitle?.trim() || detail.title;
  document.title = `${title} · ${document.querySelector('meta[property="og:site_name"]')?.getAttribute("content") || ""}`.replace(
    / · $/,
    "",
  );
  const description = detail.seoDescription?.trim();
  if (description) {
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
  }
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
}

const load = async () => {
  const path = readPathFromLocation();
  loading.value = true;
  error.value = false;
  notFound.value = false;
  page.value = null;
  if (!path) {
    notFound.value = true;
    loading.value = false;
    return;
  }
  try {
    const response = await fetch(props.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: `query PublicBlogPageByPath($tenantCode: String!, $path: String!) {
          blogPagesFindPublicPublishedByPath(tenantCode: $tenantCode, path: $path) {
            title seoTitle seoDescription content imageUrl imageAlt thumbnailUrl landscape43Url
          }
        }`,
        variables: { tenantCode: props.tenantCode, path },
      }),
    });
    if (!response.ok) throw new Error("request failed");
    const result = await response.json();
    if (result.errors?.length) throw new Error("request failed");
    const detail = result.data?.blogPagesFindPublicPublishedByPath as PublicCmsPage | null;
    if (!detail) {
      notFound.value = true;
      return;
    }
    page.value = detail;
    updateDocumentMeta(detail);
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
    await nextTick();
    scrollToCurrentHash();
  }
};

const onPopState = () => {
  if (routeKey() === lastRouteKey) {
    scrollToCurrentHash();
    return;
  }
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
    <article class="card page-detail">
      <p v-if="loading">{{ labels.loading }}</p>
      <p v-else-if="error" role="alert">{{ labels.error }}</p>
      <p v-else-if="notFound">{{ labels.notFound }}</p>
      <template v-else-if="page">
        <header class="page-detail-header">
          <nav class="page-detail-breadcrumb" aria-label="Breadcrumb">
            <a :href="homeHref">{{ labels.home }}</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{{ page.title }}</span>
          </nav>
          <h1>{{ page.title }}</h1>
          <picture v-if="heroImage" class="page-detail-image-frame">
            <source v-if="page.landscape43Url" media="(max-width: 1100px)" :srcset="page.landscape43Url" />
            <img
              class="page-detail-image"
              :src="heroImage"
              :alt="page.imageAlt || page.title"
            />
          </picture>
        </header>
        <details v-if="headings.length" class="page-mobile-toc">
          <summary>{{ labels.toc }}</summary>
          <ol>
            <li v-for="heading in headings" :key="heading.id" :class="{ nested: heading.level === 3 }">
              <a :href="`#${heading.id}`">{{ heading.text }}</a>
            </li>
          </ol>
        </details>
        <div class="page-detail-body prose" v-html="bodyHtml" />
      </template>
    </article>
    <aside v-if="page" class="site-detail-sidebar page-toc-sidebar">
      <nav v-if="headings.length" class="card panel site-detail-toc page-toc-widget" :aria-label="labels.toc">
        <h2 class="panel-title">{{ labels.toc }}</h2>
        <ol>
          <li v-for="heading in headings" :key="heading.id" :class="{ nested: heading.level === 3 }">
            <a :href="`#${heading.id}`">{{ heading.text }}</a>
          </li>
        </ol>
      </nav>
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
.page-detail {
  min-width: 0;
  padding: 36px 44px;
}
.page-detail-header h1 {
  margin: 14px 0 0;
  font-size: 32px;
  line-height: 1.25;
  font-weight: 600;
}
.page-detail-breadcrumb {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--muted);
  font-size: 14px;
}
.page-detail-breadcrumb a {
  color: inherit;
  text-decoration: none;
}
.page-detail-breadcrumb a:hover {
  color: var(--accent);
}
.page-detail-image-frame {
  display: block;
  width: 100%;
  margin: 26px 0 0;
}
.page-detail-image {
  display: block;
  width: 100%;
  height: clamp(220px, 56.25vw, 396px);
  border-radius: 8px;
  object-fit: cover;
}
.page-detail-body {
  margin-top: 32px;
  color: var(--text);
  line-height: 1.8;
}
.page-mobile-toc {
  display: none;
}
@media (max-width: 900px) {
  .page-toc-widget {
    display: none;
  }
  .page-mobile-toc {
    display: block;
    border: 1px solid var(--line);
    padding: 12px 16px;
    border-radius: 6px;
    margin: 24px 0 0;
    font-size: 15px;
  }
  .page-mobile-toc summary {
    cursor: pointer;
    font-weight: 500;
  }
  .page-mobile-toc ol {
    padding-left: 18px;
    margin: 10px 0 0;
    color: var(--muted);
  }
  .page-mobile-toc li {
    margin: 6px 0;
  }
  .page-mobile-toc li.nested {
    margin-left: 12px;
  }
}
@media (max-width: 760px) {
  .page-detail {
    padding: 22px 18px;
  }
  .page-detail-header h1 {
    font-size: 26px;
  }
}
</style>
