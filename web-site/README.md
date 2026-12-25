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

The existing public queries already supply post `id`, `slug`, `title`, `excerpt`, `featured`, `publishedAt`, `authorName`, `categoryName`, `tags`, `content` (detail), `imageUrl`, and `thumbnailUrl`, with active-tenant, published, and non-deleted filtering. The following public fields are still needed for complete prerendered pages and the responsive image contract:

- Add `seoTitle`, `seoDescription`, and `updatedAt` to both `blogPostsFindPublicPublishedPaginated` and `blogPostsFindPublicPublishedBySlug`. The site uses `seoTitle` with `title` as fallback, and `seoDescription` with the editorial excerpt as fallback. `updatedAt` supplies `dateModified` in Article JSON-LD and accurate sitemap `<lastmod>` values.
- Return every available browser-usable image URL on both public post queries in the same post response: master `imageUrl`, `thumbnailUrl`, `seoImageUrl`, `youtubeUrl`, `squareUrl`, `portraitUrl`, and `storyUrl`. Return `null` for a rendition that has not been generated. The build can embed these URLs into responsive `<picture>` markup and Article structured data without making separate runtime image requests. Keep storage keys private and resolve stored URLs to public URLs. Google recommends multiple high-resolution Article images with 16:9, 4:3, and 1:1 aspect ratios; current generated post variants include 16:9 and 1:1 but no 4:3 rendition, so a 4:3 output is a recommended image-pipeline addition, not a blocker for basic indexing. See [Article image guidance](https://developers.google.com/search/docs/appearance/structured-data/article).
- Consider a post `imageAlt` field editable in the CMS for meaningful, post-specific image descriptions. The current site falls back to the post title. Descriptive `alt` text supports accessibility and gives search engines context about linked images; it is editorial metadata, not a ranking guarantee. See the [SEO Starter Guide image guidance](https://developers.google.com/search/docs/fundamentals/seo-starter-guide).
- Keep `content` available from the public detail query so the build can render semantic article HTML. If post translations are introduced, expose each post's language and translation relationship so the site only emits `hreflang` links for real equivalent pages.

No new BE aggregate is required for categories, tags, or archive months for the static build: category counts are already returned, and the build can derive tag and month counts while fetching all published pages. A public aggregate/overview query can be added later if the number of posts makes build-time pagination costly. The current 1–50 page contract can be used to enumerate published slugs during the build.

#### Identity and responsibilities

This site currently has one brand and one author profile, configured in `src/site.config.json` and `src/i18n/`; these values do not need to come from BE. `SITE_URL`, canonical URLs, `robots.txt`, RSS, favicon, WebSite identity, and the sitemap are website/deployment responsibilities. The BE should only expose tenant-specific public brand or author data if the product later supports different public identities per tenant; do not expose the permission-protected tenant query for this purpose. If that feature is added, use a dedicated public, tenant-code-scoped profile query with explicitly public fields (site name/description/logo and author display name/profile URL/social URLs), never credentials or private contact data by default.

The generated site already emits canonical, robots, Open Graph/Twitter, RSS, sitemap, and structured data. Keep these consistent with the actual prerendered content. Google recommends `WebSite` structured data for the site name on the homepage and uses signals including the homepage and `og:site_name`; it should not claim alternate language pages that do not exist. See [Google site names](https://developers.google.com/search/docs/appearance/site-names) and [canonicalization](https://developers.google.com/search/docs/crawling-indexing/canonicalization). Sitemaps are discovery hints, not indexing or ranking guarantees; `<lastmod>` should only be emitted when it reflects a significant, verifiable content update: [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

SEO implementation responsibilities that stay in `web-site` include emitting the post data into initial HTML, unique `<title>`/description and Open Graph/Twitter values, Article JSON-LD, semantic headings and crawlable links, accurate canonical/hreflang, valid 404 responses for unknown slugs, sitemap entries, image `alt` and responsive `<picture>` selection, and mobile/performance work. Core Web Vitals are a recommended user-experience goal, not a ranking guarantee; Google's current good thresholds are LCP ≤2.5s, INP <200ms, and CLS <0.1. See [Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals) and [page experience](https://developers.google.com/search/docs/appearance/page-experience).

The Grimorio demo archive remains available at `/posts/`, with Markdown collections in `src/content/posts/en` and `src/content/posts/es`. CMS page comments are not connected yet; see the CMS planning notes in `web-be/docs/README.md`.

## Theme license

Grimorio is MIT licensed. Its license and upstream credit are preserved in [`LICENSE`](./LICENSE).

