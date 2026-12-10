# MRKRN Implementation Audit

**Source review:** 2026-12-09 · **Branch:** `main` · **Source commit:** `8d308eadc1e678faac936664db660fbae1d59e81`

This is a local source/configuration audit. The current working tree contains substantial uncommitted and untracked work; the commit SHA identifies the base, not the modified tree. No production Cloudflare state or deployment version was inspected for this report.

## Verified source facts

- Toolchain: Astro `^7.4.14`, EmDash and Cloudflare EmDash package `1.7.1`, React `19.2.4`, pnpm `11.9.0`, Node `>=22.23.4`.
- Worker entry: `src/worker.ts`; Astro integration: `astro.config.mjs`; settings and services: `wrangler.jsonc`.
- Content routes: Posts `/posts/{slug}`, Pages `/{slug}`; six legacy legal/about page URLs are EmDash-backed adapters.
- Engagement source: authenticated Likes/Saves/Follows, anonymous share-event tracking, and an account reading library exist. Their custom SQL schema is `migrations/001_reader_engagement.sql`; target migration status is not inferred from the file.
- Site identity title/tagline is dynamically composed; description metadata remains a separate value.
- Global header contains sticky behavior and A−/A+ reader controls; the selected font size applies to post content.
- Favicon/manifest source includes SVG, PNG, ICO and Apple touch assets; service worker cache versioning is configured.
- EmDash migration runtime is `check`; an EmDash `scheduled()` implementation is supplied by the installed Cloudflare Worker package. Wrangler cron is every minute.
- Wrangler config includes D1, R2, KV, Images and Durable Object declarations; no Queues binding exists.
- Auth material is local/Git-ignored; the existing `.7z` archive is unencrypted.

## Local checks recorded for this documentation update

- `pnpm install --frozen-lockfile`: passed; dependencies were already current.
- `pnpm test`: passed, 24 tests and no failures.
- `pnpm check:release-invariants`: passed.
- `pnpm check:plugin-routes`: passed.
- `pnpm typecheck`: passed for 52 files with no errors, warnings, or hints.
- `pnpm build`: passed with a Vite warning for chunks larger than 500 kB.

See [Documentation Verification Report](DOCUMENTATION_VERIFICATION_REPORT.md) for repository sync and link-check status. These local checks do not validate production OAuth, Worker bindings, migrations, email delivery, browser UI behavior, or Cloudflare deployment.

## External/runtime verification needed

- Confirm current Cloudflare account/resource bindings and Worker version.
- Check EmDash migration status against the selected D1 database; inspect the independent engagement SQL migration separately.
- Inspect live Durable Object migration history before changing class/storage config.
- Test OAuth, authenticated role access, admin Pages CRUD, email, external provider and browser/device behavior in isolated environments.
- Verify production backups and restores before schema/deployment changes.

## Source-of-truth

Use [Project Reference](PROJECT_REFERENCE.md) for current architecture and commands. Older verification/audit files retain their review date and commit context and are historical snapshots unless explicitly refreshed.
