---
name: appkerja-project-workflow
description: Work on AppKerja across web-be, web-fe, web-site, and other repository channels while preserving their architecture, contracts, documentation, and Docker development workflow.
---

# AppKerja project workflow

Use this guide for implementation, debugging, review, or documentation work in the AppKerja monorepo, especially when a change crosses service boundaries. It is provider-neutral Markdown: follow it whether the work is continued with Codex, Gemini, Claude, or another coding agent. Do not assume a proprietary skill loader, tool, or command is available. The repository's root `AGENTS.md` points agents to this file; if the environment has its own instruction mechanism, keep those instructions consistent with this guide.

## Shared source of truth

- `AGENTS.md` defines repository-wide rules. This file defines the cross-service workflow. The README and maintained topic docs in each service define current contracts and implementation details.
- Before acting on a previous conversation summary, inspect the working tree and current source. Conversation history can explain intent, but it does not replace code or maintained documentation.
- Keep documentation specific about what is implemented versus planned. Put website-facing missing backend contracts in `web-site/README.md`, then cross-reference them from `web-be/docs/README.md` when useful. Do not describe a planned query or field as available.

## Start with repository context

- Read the root `README.md` and `AGENTS.md`. Inspect the current branch, worktree, and relevant files before editing; preserve existing user changes and do not assume a branch or service is clean.
- Read the README and topic documentation in each affected service. Treat current code and the maintained topic docs as evidence; older session notes may no longer match implementation.
- Keep the requested scope. Do not commit, run seeders, delete dependencies, or alter production data unless the user explicitly asks.
- When behavior changes, update the relevant maintained docs with the implementation. Record durable contracts and conventions, not task status or unverified assumptions.

## Work across service boundaries

Treat `web-be` as the owner of API and business rules, `web-fe` as the authenticated AppKerja application, and `web-site` as the public Astro site. For a cross-service feature:

1. Trace the existing data and operation from backend schema/service through the FE GraphQL service or the public site's API client to the rendered UI.
2. Confirm the required contract exists before consuming it. If a required public field or query is missing, document the precise backend contract needed in the website's README and keep the consumer aligned with the current schema.
3. Make authorization, tenant filtering, validation, and normalization correct in the backend first; mirror validation in the frontend for immediate feedback.
4. Update each affected service and its relevant docs together. Check names, nullability, image URL behavior, and fallback behavior across the contract.
5. Review the final diff for unrelated changes and report what was changed and what validation actually ran.

Do not silently substitute demo content, infer unavailable API fields, or expose storage keys or short-lived S3 URLs as stable public assets. For statically generated public pages, verify that the backend returns durable public asset URLs and that the site's static build contract covers the data and route.

## Backend: `web-be`

Before backend changes, read `web-be/docs/README.md` and `web-be/docs/MODULE-STRUCTURE-PATTERN.md`, then read topic docs as relevant: `GRAPHQL-NAMING.md`, `TENANCY-SHARED-SCHEMA.md`, `AUTH-ACTIVE-ROLE.md`, `PAGINATION-PATTERN.md`, `FORCE-DELETE-POLICY.md`, and `VALIDATION-AUDIT.md`.

- Follow the NestJS/GraphQL/TypeORM resource structure under `src/resources/`. Backend source is ESM; relative TypeScript imports use explicit `.js` extensions. Separate query and mutation resolvers and keep GraphQL names consistent with the resource naming convention.
- Enforce business and security rules in every backend path, including create, update, upload, background jobs, and alternate mutations. Respect active tenant and role context, shared-schema isolation, soft-delete policy, pagination caps, and sort allowlists.
- Make schema changes through TypeORM migrations according to `web-be/docs/README.md`. Never rewrite migrations already released to production. Avoid destructive database commands as routine checks.
- Check queue processors, storage behavior, configuration, seeders, and generated schema when the change touches those surfaces. Do not restart backend containers without checking entrypoint effects; development startup can run migrations and seeders.

## Frontend: `web-fe`

Read `web-fe/docs/development-notes.md` and `web-fe/docs/UI-CONVENTIONS.md`; for form work also read `web-fe/docs/FORM-UI-UX.md`.

- Use the existing Nuxt 3, Vue 3, Vuetify, Pinia, and Apollo patterns. Put GraphQL calls behind `services/graphql/` and the project helpers. New polling uses `composables/useAppPolling.ts`.
- Match existing create, update, and view flows for the same resource, including validation, loading, error handling, responsive layout, section headers, image previews, and accessibility behavior.
- Keep UI details aligned with documented conventions. If a user clarifies a visual rule, update the relevant convention so the next change does not need to rediscover it.

## Public site: `web-site`

Read `web-site/README.md` before changing the Astro website. It is the current source for static output, public API contract, tenant identity, SEO, image renditions, and deployment responsibilities.

- Keep website-only responsibilities such as canonical URLs, metadata, structured data, sitemap, RSS, semantic content, responsive image selection, and static route generation in `web-site` unless the backend contract must change.
- Consume explicit public GraphQL fields and backend-generated public asset URLs. For tenant branding, use the configured tenant selection and public branding query; do not use permission-protected tenant operations.
- Preserve the separation between tenant social profiles and author social profiles. Use the public URLs returned by the backend where available.
- Document any unmet backend data/query requirement in `web-site/README.md` with the exact field/behavior needed. Do not update an unrelated backend or site contract speculatively.

### Current public-site decisions

- Tenant branding comes from the explicit public branding query selected by one configured tenant code. Use the returned stable public asset URLs; do not expose object keys or rely on expiring presigned URLs for statically rendered assets.
- Published post listings and details consume the public BE contract. Keep homepage and `/blog/posts/` backed by the same published-post source. Build-time aggregates are acceptable when they can be derived from the complete published listing; do not add a BE aggregate only to duplicate that data.
- Blog navigation is labeled **Blog**. The intended navbar order is Home, published BE pages selected for navigation, Blog, then Contact Us. Until the BE public CMS-page query and navigation flags/order exist, do not pretend static Astro pages are BE-managed.
- Blog listing layout keeps search in its own centered row above the “From the blog” / “Latest posts” heading. Keep the heading treatment consistent between homepage and blog archive, with no category tabs or total-post count. Recent-post cards use square image renditions and excerpts capped at 50 words; archive month labels are bold. Check the current UI and `web-site/README.md` before changing these details.
- Contact details and message submission are separate optional Contact Us capabilities. Public contact fields need explicit publication intent. A public form needs tenant-scoped server validation and abuse/rate protection, with the delivery recipient kept private and never supplied by the anonymous request. Agree on delivery/failure behavior before implementing the form.
- The backend requirements that are not yet part of the public contract (including CMS pages/navigation and Contact Us) are tracked in `web-site/README.md` under “Backend follow-up requirements.” Keep that list aligned with `web-be/docs/README.md`.

## Other channels

The monorepo also contains `mobile` and `desktop`. Inspect their README, manifests, and current implementation before assuming their stack or maturity. Apply a shared-contract change there only if the channel actually consumes that contract or the user asks for parity; do not invent unfinished channel architecture.

## Development and verification

- Use the affected service's Docker Compose development profile for builds and runtime verification. Do not run frontend or backend build/test commands directly on the host. The root README says not to run Docker builds as routine validation; run them when explicitly requested or when the task's verification requirement calls for them, and use the `dev` profile.
- Do not build or run the `prod` profile during development. Before starting, rebuilding, or restarting a service, inspect its Compose configuration and entrypoint side effects.
- Run focused checks that cover the changed behavior when requested or required by repository instructions. Never run a seeder or destructive migration just to validate code. If a service, container, API, or test data is unavailable, state that limitation instead of implying runtime verification succeeded.
- Finish with `git diff --check` for edited files and review the diff. Summarize implementation, docs, verification results, and relevant warnings without claiming more than was observed.
