# Nuxt 3 Minimal Starter

Look at the [Nuxt 3 documentation](https://nuxt.com/docs/getting-started/introduction) to learn more.

## Setup

Make sure to install the dependencies:

```bash
# npm
npm install

# pnpm
pnpm install

# yarn
yarn install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
# npm
npm run dev

# pnpm
pnpm run dev

# yarn
yarn dev
```

## Production

Build the production image through Docker Compose from this directory so the build uses the container's dependency and platform environment:

```bash
docker compose --profile prod build app
```

Run the production-like container:

```bash
docker compose --profile prod up
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.

## Project Notes

Detailed project notes have been moved to the `docs` directory:

- `docs/development-notes.md` (architecture, patterns, services, runtime config, Docker flow)
- `docs/security-gap-notes.md` (security gaps and hardening checklist)
