# MRKRN Studio

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/iraghav7/mrkrn-studio)

MRKRN Studio ([www.mrkrn.com](https://www.mrkrn.com)) is an independent technology publication & zero-code CMS platform built with Astro, EmDash 1.7.1, and Cloudflare Workers. The public site, CMS, MRKRN Studio admin extensions, APIs, and 1-click deployment configuration live in this repository.

## One-Click Deploy to Cloudflare

Anyone can deploy a clean instance to their own Cloudflare account by clicking **Deploy to Cloudflare** above. For a complete step-by-step walkthrough (including custom domains like `example.com`, optional Google Sign-In, MRKRN Studio setup, and troubleshooting), read the **[Detailed One-Click Deploy Guide](docs/ONE_CLICK_DEPLOY_GUIDE.md)**.

1. Cloudflare clones this repository and auto-provisions a fresh **D1 database (`DB`)**, **R2 bucket (`MEDIA`)**, **KV namespace (`SESSION`)**, **Cloudflare Images (`IMAGES`)**, and **Durable Object (`EMDASH_ROOMS`)** from [wrangler.jsonc](wrangler.jsonc).
2. `pnpm deploy` builds the Astro app, deploys the Worker, applies all EmDash core tables and [migrations/001_reader_engagement.sql](migrations/001_reader_engagement.sql) cleanly, and automatically generates `EMDASH_ENCRYPTION_KEY` if left blank.
3. On your first visit, EmDash auto-seeds [seed/seed.json](seed/seed.json); open `/_emdash/admin` on your new `.workers.dev` URL to finish passkey setup and customize everything inside **MRKRN Studio**.

> **Maintainer note:** Account-specific resource IDs are omitted from [wrangler.jsonc](wrangler.jsonc) so automated provisioning works for everyone. Existing single-account IDs remain preserved in local/backup config outside the public template path.

## Documentation

Start with the [source-checked Project Reference](docs/PROJECT_REFERENCE.md) for architecture, routes, bindings, variables, migrations, APIs, tests, and operations, and the [Theme & Customization System Guide](docs/THEME_AND_CUSTOMIZATION_SYSTEM.md) for the complete zero-code Appearance Studio, typography, menu, footer, and newsletter architecture. The [Documentation Hub](docs/README.md) indexes all feature specifications. Historical audits are snapshots and do not replace a current source or Cloudflare check.

## Quick start (PowerShell)

Requirements: Node.js `>=22.23.4`, pnpm `11.9.0`, and Git.

```powershell
git clone https://github.com/iraghav7/mrkrn-studio.git
Set-Location mrkrn-studio
pnpm install --frozen-lockfile
Copy-Item .env.example .env
pnpm dev
```

Use Astro's printed local URL. EmDash admin is at `/_emdash/admin`. Keep local D1/R2 and OAuth settings separate from production.

## Checks

```powershell
pnpm test
pnpm check:release-invariants
pnpm check:plugin-routes
pnpm typecheck
pnpm build
git diff --check
```

`pnpm deploy` runs `astro build && wrangler deploy` and publishes a Worker version. It is not a local test command. Do not use it for production without an explicitly reviewed release, migration, backup, and rollback plan.

## Repository facts

- EmDash and `@emdash-cms/cloudflare`: `1.7.1`.
- Posts and Pages both use root-level `/{slug}` (legacy `/posts/{slug}` and `/pages/{slug}` redirect to root when non-reserved); the sortable archive lives at `/posts`.
- Worker configuration and bindings are in `wrangler.jsonc`; the application entry is `src/worker.ts`.
- App secrets are not stored in this repository. `.env.example` lists local OAuth variable names only.
- The local `auth/` folder is Git-ignored. Its existing `.7z` archive is unencrypted; see `auth/README.md` and do not treat it as confidential storage.
- Current code/config presence does not prove live Cloudflare resources, production migrations, OAuth behavior, or deployment status.

See [docs/PROJECT_REFERENCE.md](docs/PROJECT_REFERENCE.md) for the complete code-verified reference and [docs/README.md](docs/README.md) for feature documentation.
