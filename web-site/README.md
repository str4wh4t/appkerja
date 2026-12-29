# AppKerja Public Website

Astro blog theme based on [Grimorio](https://github.com/qavryxx/Grimorio-astro), running with Bun. The theme includes English/Spanish pages, blog archives, categories and tags, client-side search, light/dark mode, RSS feeds, sitemap metadata, and generated social cards.

## Development

The development container runs `bun install` on every start and installs into the bind-mounted project directory, following the backend and `web-fe` development behavior.

```sh
docker compose --profile dev up --build app-dev
```

Open `http://localhost:8090`. Set `SITE_URL` in `.env` using `.env.example` as a starting point. Theme branding, navigation, and author links are configured in `src/site.config.json`.

## Production build

Astro creates the static site in `dist/`. Before building, set the public site origin and browser-accessible API URL in `.env` (start from `.env.example`):

```sh
SITE_URL=https://your-site.example
PUBLIC_GRAPHQL_ENDPOINT=https://your-api.example/graphql
PUBLIC_BLOG_TENANT_CODE=default
```

Then generate the site with Bun:

```sh
cd web-site
bun run build
```

`build` runs `bun run check` and then `astro build`. The generated files are in `web-site/dist/`; upload that directory to the static web server. The server must use the fallback in `nginx.conf` so `/blog/posts/<slug>/` serves the `/blog/posts/` HTML shell. `Dockerfile.prod` only packages an existing local `dist/` directory into Nginx; it does not install Bun or run an Astro build. Generate `dist/` before building the production image.

## Content source

`/blog/posts/` loads published blog posts from the AppKerja GraphQL API for `PUBLIC_BLOG_TENANT_CODE` (defaults to `default`). Set `PUBLIC_GRAPHQL_ENDPOINT` to the browser-accessible GraphQL URL. These public values are included in the generated site, and production API CORS must allow the website origin. Post records are fetched by the browser at runtime, so publishing or editing a post does not require regenerating the static site. The website uses the backend queries `blogPostsFindPublicPublishedPaginated` and `blogPostsFindPublicPublishedBySlug`, which expose published, non-deleted posts only. The listing uses each post's 600×315 thumbnail, falling back to its source image. Selecting a card or search result opens its public detail at `/blog/posts/<slug>/`; the page fetches the published record directly by tenant and slug and renders the validated editor document. Detail pages show the public author name, publish date, tags, and adjacent posts. Astro middleware serves the detail shell in development, and Nginx falls back to the static `/blog/posts/` shell in production.

The home page uses the same public posts query. Its hero selects the first post marked Featured, falling back to the latest published post. Recent posts and the latest-post cards come from that response; category counts come from the backend aggregate, while archive months and tag counts are grouped from all fetched published post pages. The navigation search button is hidden on the home page; the homepage search control sits above the full-width hero and opens the shared search dialog. The Latest posts section has no separate search control or category tabs.

The homepage footer has a full-width call-to-action panel above the shared dark multi-column footer. The shared footer uses the configured author identity and social links, with localized copy in `src/i18n/`.

### SEO and static build contract

Google's current documentation does not define a universal set of metadata that guarantees a ranking or rich result. It recommends unique, descriptive page titles, useful page-specific descriptions, crawlable links, canonical URLs, and accurate structured data where it applies. Article structured data has no required properties; it can help Google understand the article, author, dates, and images, but does not guarantee a special search appearance. See Google's [SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), [title link guidance](https://developers.google.com/search/docs/appearance/title-link), [snippet guidance](https://developers.google.com/search/docs/appearance/snippet), and [Article structured data](https://developers.google.com/search/docs/appearance/structured-data/article).

The production site is static, but CMS post pages currently load through Vue after the HTML shell is delivered. The client updates the title, description, Open Graph title/description/URL, Twitter title/description, and canonical URL after loading; the initial HTML does not contain the CMS post content or its post-specific JSON-LD and social image metadata. The current sitemap build reads dates and post URLs from Markdown collections, not CMS posts. For the intended SEO-friendly static output, the local Astro build must fetch published CMS posts from the public GraphQL API, prerender the homepage and each published post slug with its content and post-specific metadata in the initial HTML, and include those generated post routes in the sitemap. Rebuild and redeploy after publishing or editing content, or automate that process with a build trigger. Google can render JavaScript, but recommends server-side or pre-rendering because it is faster for crawlers and some bots do not run JavaScript: [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).

#### Data the website needs from the backend

The existing public queries supply post `id`, `slug`, `title`, `excerpt`, `featured`, `publishedAt`, `authorName`, author profile fields, `categoryName`, `tags`, `content` (detail), image metadata, and image renditions, with tenant-code, published, and non-deleted filtering:

- Both queries return `seoTitle`, `seoDescription`, and `updatedAt`. Use `seoTitle` with `title` as fallback, and `seoDescription` with the editorial excerpt as fallback. `updatedAt` supplies `dateModified` in Article JSON-LD and sitemap `<lastmod>` values.
- Both queries return master `imageUrl`, `thumbnailUrl`, `seoImageUrl`, `youtubeUrl`, `squareUrl`, `portraitUrl`, `storyUrl`, and `landscape43Url`. A rendition not generated is `null`. `landscape43Url` is the 1200×900 (4:3) source for responsive `<picture>` markup and Article structured data. Storage keys stay private; BE resolves public URLs. Google recommends multiple high-resolution Article images with 16:9, 4:3, and 1:1 aspect ratios. See [Article image guidance](https://developers.google.com/search/docs/appearance/structured-data/article).
- Both queries return the editor-managed optional `imageAlt`. Use descriptive text for informative images; when blank, use an empty alt only if decorative, otherwise fall back to a concise post title. Alt text supports accessibility and image context, not a ranking guarantee. See the [SEO Starter Guide image guidance](https://developers.google.com/search/docs/fundamentals/seo-starter-guide).
- Both queries return `authorDisplayName` from the author's full name (`firstName` + `lastName`), `authorProfileUrl`, and separate canonical `authorInstagramUrl`, `authorXUrl`, `authorFacebookUrl`, `authorYouTubeUrl`, and `authorTikTokUrl` fields. The backend accepts validated platform handles in user/profile forms and constructs these URLs; the website should consume the returned URLs directly. Basic Google SSO profile claims do not populate social handles; authors can edit them in their profile.
- Keep `content` available from the public detail query so the build can render semantic article HTML. If post translations are introduced, expose each post's language and translation relationship so the site only emits `hreflang` links for real equivalent pages.

No new BE aggregate is required for categories, tags, or archive months for the static build: category counts are already returned, and the build can derive tag and month counts while fetching all published pages. A public aggregate/overview query can be added later if the number of posts makes build-time pagination costly. The current 1–50 page contract can be used to enumerate published slugs during the build.

#### Backend follow-up requirements

The following are optional extensions to the current public-site contract. They are not blockers for the current blog/homepage scope; implement them in `web-be` before the website starts depending on the corresponding feature:

- **Public author photo:** public post queries currently return author name, profile URL, and social URLs, but not the user's `avatarUrl`. If the website adds author portraits or an author profile page, add an explicitly public author avatar URL to the post query and define its public visibility and stable-URL behavior. Do not expose the private storage key or a temporary presigned URL.
- **Tenant contact details:** `tenantsFindPublicBranding` currently returns site identity, logo/favicon, and tenant social profiles, but no public phone, email, or address. If the website adds contact details or `LocalBusiness` structured data, add only the intended public contact fields to this query, document their privacy/visibility rules, and keep internal tenant data out of the response by default. The tenant address exists in admin data but is not part of the public branding contract.
- **Typed tenant social profiles:** `socialLinks` currently returns canonical URLs as a string list. This is sufficient for rendering links when the website identifies each supported platform from its URL. If consumers need deterministic platform labels without parsing URL hosts, expose a typed list/object with a platform key and canonical URL while preserving the existing handle normalization and public-URL validation.
- **Public CMS pages:** the backend has CMS `blogPages` for authenticated administration, but no public published-page query is currently part of the site contract. If About, Projects, or other public routes are moved from static Astro content into tenant-managed CMS pages, add a tenant-scoped public query that returns only published, non-deleted pages and their public content, path/slug, SEO fields, update date, and image metadata/renditions needed by the site. Define parent/path and not-found behavior as part of that contract. This query is unnecessary while those pages remain static Astro content.

Review these items before expanding public-site features. The site must continue to consume an explicit public allowlist; do not reuse authenticated tenant/user queries or infer public fields from admin records.

#### Identity and responsibilities

Tenant identity is available through the dedicated public query `tenantsFindPublicBranding(tenantCode)`, returning `tenantCode`, `siteName`, `siteDescription`, uploaded `logoUrl`, generated `faviconRenditions` (PNG sizes 16, 32, 48, 180, 192, and 512), and tenant-level `socialLinks`. Administrators enter separate tenant handles for Instagram, X, Facebook, YouTube, and TikTok; the backend builds canonical profile URLs for `socialLinks`. These tenant profiles remain distinct from the signed-in user's author social handles. Admin uploads must be PNG exactly 512×512; a BullMQ worker generates the optimized assets and removes the temporary master after processing. `siteName` falls back to tenant name; an unset site description stays `null` so an internal tenant description is not exposed. Only active/non-deleted tenants match. These are explicit public fields; do not use the permission-protected tenant query for the website. `SITE_URL`, canonical URLs, `robots.txt`, RSS, and sitemap remain website/deployment responsibilities. The website can read branding during Astro build with `PUBLIC_BLOG_TENANT_CODE`.

For a statically generated site, public branding and post image URLs must remain valid after the build. Configure the backend's `S3_PUBLIC_ASSET_BASE_URL` to a stable, publicly readable bucket/CDN URL; otherwise the API returns expiring presigned URLs that can expire after deployment.

The generated site already emits canonical, robots, Open Graph/Twitter, RSS, sitemap, and structured data. Keep these consistent with the actual prerendered content. Google recommends `WebSite` structured data for the site name on the homepage and uses signals including the homepage and `og:site_name`; it should not claim alternate language pages that do not exist. See [Google site names](https://developers.google.com/search/docs/appearance/site-names) and [canonicalization](https://developers.google.com/search/docs/crawling-indexing/canonicalization). Sitemaps are discovery hints, not indexing or ranking guarantees; `<lastmod>` should only be emitted when it reflects a significant, verifiable content update: [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

SEO implementation responsibilities that stay in `web-site` include emitting the post data into initial HTML, unique `<title>`/description and Open Graph/Twitter values, Article JSON-LD, semantic headings and crawlable links, accurate canonical/hreflang, valid 404 responses for unknown slugs, sitemap entries, image `alt` and responsive `<picture>` selection, and mobile/performance work. Core Web Vitals are a recommended user-experience goal, not a ranking guarantee; Google's current good thresholds are LCP ≤2.5s, INP <200ms, and CLS <0.1. See [Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals) and [page experience](https://developers.google.com/search/docs/appearance/page-experience).

The Grimorio demo archive remains available at `/posts/`, with Markdown collections in `src/content/posts/en` and `src/content/posts/es`. CMS page comments are not connected yet; see the CMS planning notes in `web-be/docs/README.md`.

## Theme license

Grimorio is MIT licensed. Its license and upstream credit are preserved in [`LICENSE`](./LICENSE).

