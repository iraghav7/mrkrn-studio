# Product Feature Inventory

**Source-checked:** 2026-12-09 · **Version:** EmDash `1.7.1`

This is an implementation inventory, not a production readiness certificate. Refer to [Project Reference](PROJECT_REFERENCE.md) for exact paths and commands; the running behavior of external services requires separate environment tests.

| Area | Implemented in source | Remaining environment checks |
|---|---|---|
| Publishing | EmDash Posts and Pages, drafts/revisions/SEO, root Pages routes and footer data | Confirm target D1 content and authorizations |
| Discovery | Homepage, posts, category/tag/collection and author routes, search, RSS, sitemap, robots | CMS data pagination, Worker route and output checks |
| Article experience | TOC, reading progress, TTS, persistent font-size controls, like/save/share, related content and print styles | Browser/device/accessibility checks |
| User accounts | EmDash authentication for admins and reader library actions | OAuth callback, session and permissions in target Worker |
| Engagement | D1-backed likes/saves/author follows; anonymous counted share actions with safeguards | Confirm `001_reader_engagement.sql` status in target D1 before using/deploying feature |
| Footer pages | Six existing pages represented as EmDash Pages and rendered through CMS page adapters | Seed those records into target D1 and test admin CRUD there |
| Admin extensions | Appearance, homepage, analytics/ads, ads.txt, placements, AI/research and newsletter plugin pages/routes | Provider setup, permission review and external delivery tests |
| PWA | SVG/PNG/ICO and Apple touch icons, manifest, service worker, offline page and install UI | Browser install/update/offline validation |
| SEO | Canonical/OG/Twitter, JSON-LD, RSS and sitemap source | Validate rendered response and external crawlers |

The Appearance plugin is not a guarantee that analytics, advertising, email, or AI providers are configured. Do not enable external integrations until their secrets, consent, privacy notices and failure behavior have been reviewed.

## Explicit non-claims

- No Queues binding or app queue worker is configured.
- No production migration, resource, route, OAuth, or current deployment verification follows from these source files.
- The existing local `.7z` authentication archive is unencrypted.
- `pnpm build` and typecheck do not replace browser or Cloudflare integration testing.
