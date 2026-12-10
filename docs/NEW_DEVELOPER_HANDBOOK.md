# New Developer Handbook

Welcome to MRKRN. Read the [Project Reference](PROJECT_REFERENCE.md) first for current source paths, stack, route model, Cloudflare bindings, environment variables, migrations, tests and operational cautions. This handbook is a short onboarding path; the local code and lockfile remain authoritative.

## Product and architecture

MRKRN is a technology publication built with Astro, EmDash `1.7.1`, React for admin integrations and Cloudflare Workers. Astro renders public routes, EmDash owns content/admin/auth, D1 stores CMS and app data, R2 stores media, KV holds sessions, Images handles image transforms, and EmDash Durable Objects support editing rooms. The project configures a one-minute EmDash scheduled trigger. No Queue binding is present.

## Local setup

Requirements: Node.js `>=22.23.4`, pnpm `11.9.0`, Git.

```powershell
git clone https://github.com/iraghav7/mrkrn.git
Set-Location mrkrn
pnpm install --frozen-lockfile
Copy-Item .env.example .env
pnpm dev
```

Use the URL printed by Astro; the CMS admin route is `/_emdash/admin`. Keep local/emulated data and OAuth callbacks separate from production. Do not put secret values in tracked files or paste them into logs. The ignored local `auth/` folder contains sensitive material and an unencrypted `.7z` backup.

## Useful paths

- `src/pages/`: public pages and APIs.
- `src/layouts/Base.astro`: global public shell and metadata.
- `src/components/`: shared components.
- `src/plugins/appearance.mjs` and `src/plugins/admin/`: MRKRN-specific EmDash admin plugin.
- `seed/seed.json`: collections, fields, taxonomies and seed content.
- `migrations/`: MRKRN-owned SQL migration, separate from EmDash manifests.
- `astro.config.mjs`, `wrangler.jsonc`, `src/worker.ts`: deployment/runtime integration.
- `tests/`, `scripts/`: local automated checks.

## Before opening a review

```powershell
git status --short
git diff --check
pnpm test
pnpm check:release-invariants
pnpm check:plugin-routes
pnpm typecheck
pnpm build
```

Never reset/stash/overwrite another person's work without explicit instruction. `pnpm deploy` publishes a Worker; it is not part of routine local verification. D1 migrations, secret updates, and Cloudflare resource changes require separate review and authorization.
