# MRKRN Project Reference

**Source-checked:** 2026-12-09 · **Repository:** `iraghav7/mrkrn` · **CMS:** EmDash `1.7.1`

This document describes the checked-in application and configuration. It does not certify live Cloudflare resource state, OAuth provider behavior, production migration status, or a production deployment. For current implementation facts, prefer this reference and the code paths cited below over older dated audit snapshots or product plans.

## 1. Overview and stack

MRKRN is a server-rendered technology publication. Astro routes render the public site; EmDash provides the CMS, content APIs, admin and editorial workflow; Cloudflare Workers hosts the application.

| Area | Implementation | Source of truth |
|---|---|---|
| Web framework and SSR | Astro `^7.4.14`, Cloudflare adapter `^14.4.9` | `package.json`, `astro.config.mjs` |
| CMS and admin | EmDash and `@emdash-cms/cloudflare` `1.7.1` | `package.json`, `astro.config.mjs` |
| UI runtime | React `19.2.4` for EmDash/admin integrations | `package.json`, `astro.config.mjs` |
| Runtime | Cloudflare Workers, `nodejs_compat` | `wrangler.jsonc`, `src/worker.ts` |
| Database | Cloudflare D1 (`DB`) | `wrangler.jsonc`, `astro.config.mjs` |
| CMS media | Cloudflare R2 (`MEDIA`) | `wrangler.jsonc`, `astro.config.mjs` |
| Image transforms | Cloudflare Images binding (`IMAGES`) through the Astro adapter | `wrangler.jsonc`, build output |
| Sessions | Cloudflare KV (`SESSION`) | `wrangler.jsonc` |
| Collaborative editing | EmDash `EmDashRoom` Durable Object (`EMDASH_ROOMS`) | `src/worker.ts`, `wrangler.jsonc` |
| Scheduled work | EmDash Worker scheduled handler; cron `* * * * *` | `src/worker.ts` re-export, `wrangler.jsonc` |
| Package manager/runtime | pnpm `11.9.0`, Node `>=22.23.4` | `package.json`, lockfile |

Exact resolved dependency versions are in `pnpm-lock.yaml`. The manifest uses semver ranges for Astro, adapter, Wrangler and some tooling; use the lockfile and `pnpm install --frozen-lockfile` for reproducible installs.

## 2. Repository map

```text
astro.config.mjs                 Astro, Cloudflare, EmDash, auth, storage, fonts
wrangler.jsonc                   Worker name, entry, bindings, cron and runtime config
src/worker.ts                    EmDash Cloudflare Worker and Durable Object exports
src/live.config.ts               Live content configuration
src/layouts/Base.astro            Global document shell, SEO, navigation, footer and site chrome
src/components/                  Shared public components and CMS page renderer
src/pages/                        Astro public pages and API routes
src/plugins/appearance.mjs        MRKRN EmDash plugin routes, storage, and admin contributions
src/plugins/admin/                React settings pages registered by the Appearance plugin
src/styles/                       Design tokens, theme and prose styles
seed/seed.json                    EmDash settings, collections, fields, taxonomies and initial content
migrations/                       MRKRN-specific SQL migration(s), separate from EmDash migrations
.emdash/migrations.json           EmDash deployment migration manifest
.emdash/UPGRADE.md                Installed EmDash upgrade notes
public/                            Static assets, icons, manifest, service worker and offline page
scripts/                           Release invariant and plugin-route checks
tests/                             Node test files
docs/                              Product, engineering, operations and feature documentation
auth/                              Local ignored authentication backup material; never commit
.agents/skills/                    Project-local workflow/reference instructions
```

`auth/`, `.env`, local Wrangler state, and the reviewed `wrangler.jsonc.backup` are local material; they are not source-controlled deployment inputs. The current working tree may contain uncommitted user changes. Check `git status` before any operation that could replace files.

## 3. Local setup and commands

Use Node.js `>=22.23.4` and pnpm `11.9.0`. From a clean checkout:

```powershell
git clone https://github.com/iraghav7/mrkrn.git
Set-Location mrkrn
pnpm install --frozen-lockfile
Copy-Item .env.example .env
pnpm dev
```

Use the local URL Astro prints. The EmDash admin is at `/_emdash/admin`. First-run local setup and any content seed should use local/emulated storage; do not point local development at production D1/R2.

Local validation commands:

```powershell
pnpm test
pnpm check:release-invariants
pnpm check:plugin-routes
pnpm typecheck
pnpm build
pnpm preview
git diff --check
```

`pnpm preview` is Astro preview, not a Cloudflare deployment. `pnpm deploy` now runs `astro build && node scripts/oneclick-deploy.mjs` (deploying the Worker, applying EmDash + engagement D1 migrations non-interactively, and generating `EMDASH_ENCRYPTION_KEY` if unset; `pnpm deploy:worker` runs raw `astro build && wrangler deploy`). For universal non-technical setup instructions, see [One-Click Deploy Guide](ONE_CLICK_DEPLOY_GUIDE.md). Do not deploy to an existing live site without a reviewed release, migration, backup, and rollback plan. There is no `lint` script in `package.json`. The GitHub CI workflow runs frozen install, plugin route checks, release invariants, typecheck and build; it currently does not run `pnpm test`.

## 4. Environment, configuration and secrets

### Local variables

`.env.example` lists the local Google OAuth variables:

| Name | Purpose | Handling |
|---|---|---|
| `EMDASH_OAUTH_GOOGLE_CLIENT_ID` | Google OAuth client identifier | Local `.env` or Worker secret |
| `EMDASH_OAUTH_GOOGLE_CLIENT_SECRET` | Google OAuth client secret | Local `.env` or Worker secret |
| `EMDASH_ENCRYPTION_KEY` | EmDash/plugin encryption and the share-rate HMAC key | EmDash-generated for local use; Worker secret in production |
| `CLOUDFLARE_API_TOKEN` | Optional Wrangler/API authentication for scripts and CLI | Local operator credential; not an application binding or Worker setting |

The example file does not contain real values. Do not copy credentials into source, `wrangler.jsonc`, shell command arguments, logs or Git. Production Worker secret names currently required by this application are the three `EMDASH_*` names above. Secret values are intentionally omitted here. Optional AI/research provider credentials are entered through the authenticated plugin settings and encrypted by EmDash; availability depends on provider setup and is not a prerequisite for the core publishing site.

### Worker configuration

`wrangler.jsonc` currently declares:

| Binding/config | Current configured value |
|---|---|
| Worker and entry | `mrkrn`, `./src/worker.ts` |
| Compatibility | `2026-06-01`, `nodejs_compat` |
| Observability | `enabled: true`, `traces.enabled: true` |
| D1 | binding `DB`, database `mrkrn` (auto-provisioned IDs in `wrangler.jsonc`; maintainer single-account IDs preserved in `wrangler.jsonc.backup`) |
| R2 | binding `MEDIA`, bucket `mrkrn` |
| KV | binding `SESSION` (auto-provisioned ID in `wrangler.jsonc`) |
| Images | binding `IMAGES` |
| Durable Object | binding `EMDASH_ROOMS` → `EmDashRoom`; export uses SQLite storage |
| Cron | `* * * * *` |

These are checked-in settings, not a live account inspection. No Queues binding or queue consumer/producer is configured in this repository. The config has an `exports` declaration for `EmDashRoom` and no explicit `migrations` array; inspect Cloudflare deployment history and the current Wrangler/EmDash migration guidance before changing or deploying Durable Object declarations. Never invent a migration tag.

## 5. EmDash and content model

`astro.config.mjs` composes `react()`, the Cloudflare adapter, and `emdash()` with D1 (`DB`, automatic session handling, coalescing), R2 media (`MEDIA`), Google OAuth and the MRKRN Appearance plugin. EmDash migration runtime is set to `check`; the application does not silently apply pending EmDash migrations during requests.

`seed/seed.json` declares:

- **Posts:** `/{slug}` root pattern (legacy `/posts/{slug}` performs a `301` redirect unless reserved in `src/utils/page-url.ts`), drafts, revisions, preview, search and SEO; archive index at `/posts`; fields include title, featured image, Portable Text content, excerpt, dek and featured flag; comments are disabled.
- **Pages:** `/{slug}`, drafts, revisions, preview, search and SEO; title, Portable Text content and description/excerpt field. Six legal/about pages are seeded and rendered from CMS data by `src/components/CmsPage.astro` and their stable root route adapters.
- **Taxonomies:** hierarchical categories, tags and editorial collections.
- **Initial site/menu/editorial settings and content** as recorded in the seed.

Seed definitions are not proof that a remote database contains those records. The checked-in `migrations/001_reader_engagement.sql` is a separate MRKRN D1 schema migration; it is not an EmDash migration manifest entry and `wrangler.jsonc` does not set a `migrations_dir` for it.

Read-only EmDash migration checks supported by installed EmDash `1.7.1`:

```powershell
pnpm exec emdash migrate --status
pnpm exec emdash migrate --check
```

`--check` reports pending/unknown migrations; `--status` reports migration sets. The installed command's help documents guarded apply options and target fingerprints. Do not run apply commands until the exact target database, restorable backup, generated migration manifest and deployment artifact have been reviewed and production migration approval is explicit.

MRKRN engagement migration tables: `mrkrn_article_likes`, `mrkrn_saved_articles`, `mrkrn_author_follows`, `mrkrn_share_events`, and `mrkrn_share_rate_limits`. The SQL contains foreign keys to EmDash posts/users and uniqueness/check constraints. It is applied separately from EmDash-managed migrations; its endpoints report unavailable until the schema exists.

## 6. Authentication and authorization

Google OAuth is registered through `emdash/auth/providers/google` in `astro.config.mjs`. EmDash supplies admin authentication, session handling, CMS collection CRUD, content revisions and permission checks. Custom authenticated operations use `Astro.locals.user`/`locals.user`; public readers cannot choose an account ID in requests. The engagement write endpoints require a signed-in account for like/save/follow actions, same-origin JSON mutation validation and bounded request bodies. Share events are anonymous but validated and rate-limited using a keyed hash; raw IPs are not stored by that rate-limit feature.

The local `auth/` directory is Git-ignored and currently contains plaintext credential files plus an unencrypted `.7z` backup. The archive is **not encrypted** and provides no confidentiality. Its handling and restore instructions are in `auth/README.md` and `auth/BACKUP-RESTORE-DEPLOY.md`; keep these files out of commits, uploads and logs. Updating a Cloudflare Worker secret can publish a Worker version; schedule secret changes with an explicitly approved deployment window.

## 7. Worker runtime, Cloudflare products and scheduled work

`src/worker.ts` re-exports `EmDashWorker` as the default Worker plus `EmDashRoom`, `EmDashRoomSite`, and `PluginBridge` from `@emdash-cms/cloudflare/worker`. That installed package supplies `scheduled()` and handles EmDash scheduled publishing/plugin cron work; the project does not define its own `scheduled()` function. The once-per-minute trigger is used by EmDash scheduling, not a project-specific queue consumer.

- **D1:** EmDash content/auth and the custom engagement tables.
- **R2:** EmDash media storage through `MEDIA`.
- **KV:** EmDash sessions through `SESSION`.
- **Images:** Astro/Cloudflare image processing through `IMAGES`; distinct from EmDash media object storage.
- **Durable Objects:** EmDash co-editing rooms through `EMDASH_ROOMS` / `EmDashRoom` with SQLite storage declaration.
- **Queues:** none configured or used by app source.

Cloudflare binding presence, live Durable Object migration history, zone routes and Worker secret values are not verified by reading this repository. Verify them in the target account before any production change.

## 8. Routes, pages and APIs

### Public frontend

| URL | Source | Behavior |
|---|---|---|
| `/` | `src/pages/index.astro` | Homepage and configured content modules |
| `/posts` | `src/pages/posts/index.astro` | Published post archive with Sort by (Newest, Popular, Oldest, Title A–Z/Z–A) and numbered pagination |
| `/posts/{slug}` | `src/pages/posts/[slug].astro` | Redirects (`301`) non-reserved Post slugs to `/{slug}`; serves reserved slugs |
| `/{slug}` | `src/pages/[slug].astro` plus explicit adapters | Root-routed CMS Pages and Posts (`src/components/PostDetail.astro`) |
| `/pages/{slug}` | `src/pages/pages/[slug].astro` | Legacy CMS Pages path redirects to root path when safe |
| `/author/{slug}` | `src/pages/author/[slug].astro` | Author archive/profile |
| `/category/{slug}`, `/tag/{slug}`, `/editorial-collection/{slug}` | Corresponding dynamic page routes | Taxonomy/collection archives |
| `/search` | `src/pages/search.astro` | Search interface; shared header also has live search |
| `/rss.xml`, `/sitemap.xml`, `/robots.txt`, `/ads.txt`, `/api/brand-favicon.svg` | Endpoint routes | Feeds, discovery, text endpoints, and dynamic transparent badge SVG favicon |
| `/newsletter/confirm`, `/newsletter/unsubscribe` | Newsletter route adapters/plugin routes | Double opt-in and unsubscribe flows, subject to email configuration |
| `/account/engagement` | `src/pages/account/engagement.astro` | Signed-in likes, saved posts and followed authors |
| `/_emdash/admin` | EmDash integration & MRKRN Studio (`mrkrn-studio`, optionally themed via `src/middleware.ts`) |
| `/{custom-permalink}` | `src/pages/[...permalink].astro` | Dynamic custom article URLs (`/%year%/...`, `/archives/%post_id%`, etc.) & custom category/tag bases |
| `/visual-stories`, `/visual-stories/{slug}` | `src/pages/visual-stories/*` | 9:16 AMP Visual Stories gallery & stories |
| `/llms.txt`, `/api/system-health.json`, `/api/migration/*` | Corresponding routes | AI index summary, system health diagnostics, CMS migration/backup/restore endpoints |

Reserved application slugs are listed in `src/utils/page-url.ts`. The root Pages pattern does not change Posts URLs.

### Custom reader engagement APIs

| Method/path | Behavior and access |
|---|---|
| `GET /api/engagement/posts/{id}` | Published-post counts and current user's like/save state; public response is private/no-store |
| `POST /api/engagement/posts/{id}` | Validated `like`, `unlike`, `save`, `unsave`, or share event; account required except shares |
| `GET /api/engagement/authors/{slug}` | Follower count and current-user follow state |
| `POST /api/engagement/authors/{slug}` | `follow`/`unfollow`, authenticated and same-origin JSON |
| `GET /api/engagement/me` | Signed-in user's saved/liked/followed library |

Other CMS and Appearance plugin API routes are registered through EmDash; inspect `src/plugins/appearance.mjs` and EmDash handlers for their current contracts. Admin feature pages are in `src/plugins/admin/`.

## 9. SEO, metadata, icons and PWA

`src/layouts/Base.astro` builds document metadata from EmDash Site Identity and page props. `src/utils/site-identity.ts` composes title/tagline; SEO description stays separate. Post/Page routes use EmDash `getSeoMeta`; `Base.astro` emits canonical, Open Graph, Twitter and JSON-LD metadata. `src/pages/sitemap.xml.ts` includes published content and taxonomy/author paths; RSS, robots and ads.txt have dedicated route handlers.

Favicon and installable app assets live under `public/`: `favicon.svg`, `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`, PWA SVG/PNG icons, `site.webmanifest`, `service-worker.js`, and `offline.html`. Head references are in `src/layouts/Base.astro`; manifest references are in `public/site.webmanifest`. Service-worker cache versioning is in `public/service-worker.js`.

## 10. MRKRN Appearance plugin

`src/plugins/appearance.mjs` registers `mrkrn-studio` admin navigation (`/studio`, `/admin-theme`, etc.) and plugin routes, backed by shared validation and utilities in `src/utils/theme-settings.mjs`, `src/utils/theme-settings-ssr.ts`, `src/utils/permalinks.mjs`, `src/utils/brand-svg.mjs`, `src/utils/seo-ai.mjs`, and `src/plugins/admin-theme.mjs`. Admin pages in `src/plugins/admin/` cover the 4 MRKRN Studio workspaces: `1. Settings & SEO` (General/Reading + Permalink & URL Structure Settings + SEO & Search Studio), `2. Design & Layout` (Branding/Icons, Colors/Buttons/Scrolling, Header/Menus/Tab Bar, Author & Footer, **Admin Backend UI** with browser `<meta name="theme-color">` & scroll progress indicator, and Homepage Builder), `3. Content, Growth & AI` (Visual Stories, Newsletter UI & Subscribers/Campaigns, Analytics/GTM/Cookie Consent, AI Editorial), and `4. Monetization, Backup & Release` (Google AdSense, `ads.txt`, Ad Placements, Backup & Migration, System Health). Newsletter delivery requires a configured EmDash email provider (`newsletterAvailable: newsletterEnabled && Boolean(ctx.email)`). See [Theme & Customization System](THEME_AND_CUSTOMIZATION_SYSTEM.md) and [One-Click Deploy Guide](ONE_CLICK_DEPLOY_GUIDE.md) for full details.

## 11. Build, tests and CI

```powershell
pnpm install --frozen-lockfile
pnpm test
pnpm check:release-invariants
pnpm check:plugin-routes
pnpm typecheck
pnpm build
pnpm preview
```

Test groups across `tests/*.test.ts` include engagement behavior/database invariants, page URLs/predeploy safety, site-title metadata, header/footer page behavior, and comprehensive appearance/font/shape/menu/footer/author-avatar/page-position/newsletter/brand-pack/homepage-builder/site-settings/SEO Studio validation (`tests/theme-settings.test.ts`). `pnpm typecheck` runs `astro check`. Build warnings (for example a large client chunk) should be reported, not mistaken for build failures. CI at `.github/workflows/ci.yml` installs with a frozen lockfile and runs release invariants, plugin route check, typecheck and build; tests are currently not in that workflow.

## 12. Backup, restore and deployment operations

Production data and media are distinct recovery domains: back up D1 and R2 separately, verify restore into an isolated environment, and retain encryption keys needed to read encrypted EmDash/plugin data. Do not use `wrangler.jsonc.backup` as the effective deployment config without review.

Safe preparation order: inspect Git status and diff; install frozen dependencies; run tests/checks/typecheck/build; inspect the exact Wrangler config and Cloudflare identity; perform a dry-run; check EmDash and custom D1 migration states; verify Durable Object migration history; confirm bindings/routes/secrets; then take restorable backups and review rollback. Production deploy or migration requires separate authorization. There is no preview environment declared in the current `wrangler.jsonc`; a safe preview needs isolated D1, R2, KV, Durable Object namespace, OAuth callbacks and secrets before it can be deployed.

For local credential handling see the ignored `auth/README.md`. It states that the existing `.7z` archive is unencrypted; never describe it as a confidential backup. No production backup, migration, deployment, or live secret verification is implied by this guide.

## 13. Troubleshooting and maintenance

- **Install mismatch:** verify Node/pnpm, then run `pnpm install --frozen-lockfile`; do not regenerate the lockfile to work around an unexplained error.
- **Local CMS has no content:** confirm local seed/setup and published entries; the seed file is configuration, not proof a remote D1 database is seeded.
- **Engagement API returns 503:** check local/target D1 binding and whether the separate MRKRN engagement schema has been safely applied.
- **Google sign-in fails:** check OAuth client variables, exact callback URI, and whether the provider allows the current origin.
- **Media upload fails:** check `MEDIA` binding/bucket; image resizing uses `IMAGES` separately.
- **Scheduled publishing does not run:** check Worker cron configuration and the deployed Worker version; EmDash's Worker package supplies the scheduled handler.
- **Routes/canonical mismatch:** check `seed/seed.json`, `src/utils/page-url.ts`, route adapters, sitemap, and EmDash page `urlPattern` together.
- **Icons appear stale:** check page head/manifest references and service-worker cache version; clear only a test browser's local cache when diagnosing.

## 14. Documentation ownership and evidence

`README.md` and `docs/README.md` link to this source-checked reference. Feature specification files describe intended requirements where explicitly labeled; historical audit/checklist reports retain the date and commit context of their observations. Re-check source before treating any historical cloud/account status as current. Never mark a feature production-verified without a reproducible test record and exact deployed version.
