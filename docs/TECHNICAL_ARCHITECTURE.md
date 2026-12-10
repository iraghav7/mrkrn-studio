# Technical Architecture

This file is the architecture-focused companion to the source-checked [Project Reference](PROJECT_REFERENCE.md). Read the reference for the current binding identifiers, route inventory, environment variable names and commands.

## Request path

1. A request reaches the Cloudflare Worker configured in `../wrangler.jsonc`.
2. `../src/worker.ts` re-exports `EmDashWorker` from `@emdash-cms/cloudflare/worker` as the default entry and exports the EmDash Durable Object classes.
3. The Cloudflare adapter dispatches the request to the Astro server build.
4. Astro route modules in `../src/pages/` query EmDash or run an endpoint; `../src/layouts/Base.astro` supplies the public document shell, site identity, navigation, metadata and footer.
5. EmDash runs CMS data/auth logic against D1, media through R2, sessions through KV, images through the Images binding, and co-editing rooms through Durable Objects.

```text
Browser
  → Cloudflare Worker (`src/worker.ts`)
  → Astro route + shared Base layout
  → EmDash CMS/runtime
  → D1 (`DB`) · R2 (`MEDIA`) · KV (`SESSION`) · Images (`IMAGES`)
  → EmDashRoom Durable Objects (`EMDASH_ROOMS`)
```

The exact checked-in resource names/IDs and important caveats are listed in [Project Reference](PROJECT_REFERENCE.md#4-environment-configuration-and-secrets). They are configuration evidence only, not live Cloudflare validation.

## Runtime integration

`../astro.config.mjs` registers React, Astro's Cloudflare adapter and `emdash()`. EmDash uses D1 with automatic sessions and coalescing, R2-backed media, Google OAuth, runtime migration check mode, and the MRKRN Appearance plugin. The Astro adapter configures Cloudflare image processing through `IMAGES`.

The installed EmDash Cloudflare Worker package supplies `scheduled()`. The repository's once-per-minute Cron Trigger runs EmDash scheduled publishing/plugin cron work; no custom project scheduled handler exists. The same package forwards room upgrades and exports `EmDashRoom`, `EmDashRoomSite`, and `PluginBridge`. Wrangler declares SQLite storage for the `EmDashRoom` export. There is no configured Queue binding or queue code.

## State and schema ownership

- EmDash owns CMS content, users, sessions/migrations, settings, taxonomies, media metadata and plugin storage.
- Cloudflare D1 `DB` stores EmDash relational data and custom MRKRN engagement records.
- Cloudflare R2 `MEDIA` stores CMS media objects; Cloudflare Images is the image-processing binding, not a replacement for the R2 CMS media binding.
- KV `SESSION` is the EmDash session binding.
- Durable Object SQLite storage belongs to EmDash collaborative rooms; do not treat it as a D1 schema or invent migration tags.
- The MRKRN engagement SQL migration is in `../migrations/001_reader_engagement.sql`, separate from EmDash deployment-managed migrations.
- `../seed/seed.json` defines initial collection fields, taxonomies and page content. Seed content is not proof of live content.

## Rendering and URL ownership

Posts route at `/posts/{slug}`. CMS Pages use `/{slug}`; six existing static route names are now thin adapters that load the same EmDash Page record to preserve paths. The generic root Page route handles other safe slugs, and the legacy `/pages/{slug}` adapter redirects when safe. The footer reads published Pages from EmDash. Route slug constraints are defined in `../src/utils/page-url.ts`.

`Base.astro` composes title/site identity, canonical and social metadata, JSON-LD, icon references, navigation and footer. `sitemap.xml.ts`, `rss.xml.ts` and `robots.txt.ts` are separate endpoints. Engagement APIs are private/no-store and enforce action-specific authentication and mutation checks; see the route table in [Project Reference](PROJECT_REFERENCE.md#8-routes-pages-and-apis).

## Safe change boundaries

- Keep runtime config in sync across `astro.config.mjs`, `wrangler.jsonc`, `src/worker.ts`, seed definitions and route code.
- A Wrangler dry run does not apply D1 migrations or validate every live binding.
- Use isolated preview resources; the current Wrangler file does not define a preview environment.
- Check EmDash migration status and the separate MRKRN SQL schema independently.
- Verify the Durable Object migration state against Cloudflare deployment history before changing its class/storage declarations.
- Never use production D1, R2, KV, DO namespaces, OAuth secrets or private content in a local test workflow.
