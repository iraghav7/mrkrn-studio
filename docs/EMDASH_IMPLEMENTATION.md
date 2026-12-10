# EmDash Implementation in MRKRN

**Installed versions:** `emdash@1.7.1`, `@emdash-cms/cloudflare@1.7.1`
**Configuration:** `../astro.config.mjs`, `../wrangler.jsonc`, `../seed/seed.json`

For a wider project view see [Project Reference](PROJECT_REFERENCE.md). This page documents integration in source; it does not claim a current production migration/deployment check.

## Integration

Astro integration `emdash()` uses Cloudflare D1 binding `DB`, automatic sessions and coalescing, EmDash migration runtime `check`, R2 media binding `MEDIA`, EmDash's Google OAuth provider, and the MRKRN Appearance plugin. React is registered for EmDash and plugin admin UI. The Cloudflare adapter and Worker entry are in Astro/Wrangler config.

The seed file defines Posts and Pages, taxonomies, initial content and site settings. Posts use `/posts/{slug}`; Pages use `/{slug}`. The standard EmDash admin at `/_emdash/admin` provides collection management under the configured permissions. Six static root adapters delegate to the EmDash Pages records rather than retaining a separate static content store.

## Runtime and services

`src/worker.ts` exports `EmDashWorker` as default and re-exports `EmDashRoom`, `EmDashRoomSite`, and `PluginBridge`. The installed Cloudflare package provides Worker `scheduled()` and room-upgrade routing. Wrangler declares `EMDASH_ROOMS` and SQLite storage for `EmDashRoom`, with a cron every minute. No app Queue is configured.

Wrangler declares D1 `DB`, R2 `MEDIA`, KV `SESSION`, and Images `IMAGES`. R2 is CMS media storage; Images is used by Astro image processing. Do not treat config values as live-account verification.

## Migration boundaries

EmDash runtime migration mode is read-only `check`, not automatic apply. The supported installed CLI includes:

```powershell
pnpm exec emdash migrate --status
pnpm exec emdash migrate --check
```

`.emdash/migrations.json` is the generated EmDash migration manifest and `.emdash/UPGRADE.md` records installed release notes. Confirm the manifest matches the exact build and target DB before approved migration actions.

MRKRN's `migrations/001_reader_engagement.sql` is separate app-owned SQL for like/save/follow/share tables. It is not an EmDash migration and Wrangler config does not set a D1 `migrations_dir` for it. Apply only after target confirmation, backup, review and explicit authorization.

## Admin plugin

`src/plugins/appearance.mjs` registers MRKRN-specific admin navigation and server routes; `src/plugins/admin/` contains settings pages. It covers appearance, homepage ordering, analytics, ads/monetization, ads.txt, placements, AI/research settings, and newsletter actions. External provider configuration and production activation require separate secrets/settings and tests; a settings page is not proof a provider is active.

## Validation

Validate seed format with `pnpm exec emdash seed seed/seed.json --validate --cwd .`. Run `pnpm test`, `pnpm check:plugin-routes`, `pnpm check:release-invariants`, `pnpm typecheck`, and `pnpm build`. These local checks do not verify Google OAuth or Cloudflare account state.
