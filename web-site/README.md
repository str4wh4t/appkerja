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

`build` runs `bun run check` and then `astro build`. The generated files are in `web-site/dist/`; upload that directory to the static web server. The server must use the fallback in `nginx.conf` so `/blogs/<slug>/` serves the `/blogs/` HTML shell. `Dockerfile.prod` only packages an existing local `dist/` directory into Nginx; it does not install Bun or run an Astro build. Generate `dist/` before building the production image.

## Content source

`/blogs/` loads published blogs from the AppKerja GraphQL API for `PUBLIC_BLOG_TENANT_CODE` (defaults to `default`). Set `PUBLIC_GRAPHQL_ENDPOINT` to the browser-accessible GraphQL URL. These public values are included in the generated site, and production API CORS must allow the website origin. Blog records are fetched by the browser at runtime, so publishing or editing a blog does not require regenerating the static site. The backend public queries expose published, non-deleted blogs only. The listing uses each blog's 600×315 thumbnail, falling back to its source image. Selecting a card or search result opens its public detail at `/blogs/<slug>/`; the page fetches the published record directly by tenant and slug and renders the validated editor document. Detail pages show the public author name, publish date, tags, and adjacent published blogs. Astro middleware serves the detail shell in development, and Nginx falls back to the static `/blogs/` shell in production.

The Grimorio demo archive remains available at `/posts/`, with Markdown collections in `src/content/posts/en` and `src/content/posts/es`. CMS page comments are not connected yet; see the CMS planning notes in `web-be/docs/README.md`.

## Theme license

Grimorio is MIT licensed. Its license and upstream credit are preserved in [`LICENSE`](./LICENSE).

