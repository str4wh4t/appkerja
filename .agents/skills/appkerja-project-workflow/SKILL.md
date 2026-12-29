---
name: appkerja-project-workflow
description: Work on AppKerja across web-be, web-fe, web-site, and other repository channels while preserving their architecture, contracts, documentation, and Docker development workflow.
---

# AppKerja project workflow

Use this skill for implementation, debugging, review, or documentation work in the AppKerja monorepo, especially when a change crosses service boundaries.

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

## Other channels

The monorepo also contains `mobile` and `desktop`. Inspect their README, manifests, and current implementation before assuming their stack or maturity. Apply a shared-contract change there only if the channel actually consumes that contract or the user asks for parity; do not invent unfinished channel architecture.

## Development and verification

- Use the affected service's Docker Compose development profile for builds and runtime verification. Do not run frontend or backend build/test commands directly on the host. The root README says not to run Docker builds as routine validation; run them when explicitly requested or when the task's verification requirement calls for them, and use the `dev` profile.
- Do not build or run the `prod` profile during development. Before starting, rebuilding, or restarting a service, inspect its Compose configuration and entrypoint side effects.
- Run focused checks that cover the changed behavior when requested or required by repository instructions. Never run a seeder or destructive migration just to validate code. If a service, container, API, or test data is unavailable, state that limitation instead of implying runtime verification succeeded.
- Finish with `git diff --check` for edited files and review the diff. Summarize implementation, docs, verification results, and relevant warnings without claiming more than was observed.
