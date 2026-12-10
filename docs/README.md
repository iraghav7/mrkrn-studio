# MRKRN Documentation Hub

For current architecture, source paths, environment names, URLs, Cloudflare bindings, migration boundaries, commands and verified implementation facts, start with the [Project Reference](PROJECT_REFERENCE.md). It was checked against the local code on 2026-12-09 and does not claim live production verification.

## Start here

1. [One-Click Deploy Guide](ONE_CLICK_DEPLOY_GUIDE.md) — beginner-friendly, zero-code walkthrough to deploy on Cloudflare Workers and attach a custom domain (`example.com`).
2. [Project Reference](PROJECT_REFERENCE.md) — current source-checked technical overview and operations guide.
2. [Theme & Customization System](THEME_AND_CUSTOMIZATION_SYSTEM.md) — complete developer reference for the zero-code Appearance Studio, fonts, shapes, menu, footer, newsletter, permalinks, and UI/UX layers.
3. [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md) — orientation and first local run.
3. [Complete Setup and Operations](COMPLETE_SETUP_AND_OPERATIONS.md) — installation and safe operating instructions.
4. [Developer Guide](DEVELOPER_GUIDE.md) — contribution and validation workflow.
5. [Technical Architecture](TECHNICAL_ARCHITECTURE.md) — runtime and service boundaries.
6. [Implementation Audit](IMPLEMENTATION_AUDIT.md) and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) — dated status evidence; check each review date before relying on it.

## Documentation map

| Topic | Document/source |
|---|---|
| Project and deployment architecture | [Project Reference](PROJECT_REFERENCE.md), [Technical Architecture](TECHNICAL_ARCHITECTURE.md) |
| Content collections, fields, seed | [Content Model](CONTENT_MODEL.md), `../seed/seed.json` |
| Page taxonomy and URLs | [Information Architecture](INFORMATION_ARCHITECTURE.md), `../src/utils/page-url.ts` |
| EmDash setup and upgrade notes | [EmDash Implementation](EMDASH_IMPLEMENTATION.md), `../.emdash/UPGRADE.md` |
| Cloudflare operations & 1-Click Deploy | [One-Click Deploy Guide](ONE_CLICK_DEPLOY_GUIDE.md), [Deployment and Operations](DEPLOYMENT_AND_OPERATIONS.md), [Complete Setup](COMPLETE_SETUP_AND_OPERATIONS.md), `../wrangler.jsonc`, `../scripts/oneclick-deploy.mjs` |
| User engagement implementation | [Reader Accounts and Engagement](READER_ACCOUNTS_AND_ENGAGEMENT.md), [reader-engagement notes](reader-engagement.md), `../migrations/001_reader_engagement.sql` |
| Appearance/admin plugin & zero-code theme | [Theme & Customization System](THEME_AND_CUSTOMIZATION_SYSTEM.md), [Admin Customization](ADMIN_CUSTOMIZATION.md), `../src/plugins/appearance.mjs`, `../src/plugins/admin/` |
| Search, RSS, sitemap, SEO | [SEO and Distribution](SEO_AND_DISTRIBUTION.md), [Structured Data](STRUCTURED_DATA.md) |
| PWA, icons, offline behavior | [PWA](PWA.md), `../public/site.webmanifest`, `../public/service-worker.js` |
| Brand and visual system | [Brand Identity](BRAND_IDENTITY.md), [Design System](DESIGN_SYSTEM.md), [Site Chrome](SITE_CHROME_AND_SOCIAL_LINKS.md) |
| Article experience and accessibility | [Article Experience](ARTICLE_EXPERIENCE.md), [Accessibility](ACCESSIBILITY.md) |
| Editorial policy and product requirements | [Editorial Standards](EDITORIAL_STANDARDS.md), [Product Requirements](PRODUCT_REQUIREMENTS.md) |
| Security and privacy | [Security and Privacy](SECURITY_AND_PRIVACY.md) |
| Testing | [Quality Assurance](QUALITY_ASSURANCE.md), `../tests/`, `../.github/workflows/ci.yml` |
| Newsletter, ads, analytics, AI | [Advertising and AdSense](ADVERTISING_AND_ADSENSE.md), [AI Editorial Assistance](AI_EDITORIAL_ASSISTANCE.md), [Monetization Expansion](MONETIZATION_EXPANSION.md) |
| Work planning | [Roadmap](ROADMAP.md), [Release Plan](RELEASE_PLAN.md), [Backend Completion Plan](BACKEND_COMPLETION_PLAN.md) |
| Prior verification snapshots | [Documentation Verification Report](DOCUMENTATION_VERIFICATION_REPORT.md), [Production Environment Audit](PRODUCTION_ENVIRONMENT_AUDIT.md) |
| Terms | [Glossary](GLOSSARY.md) |

## Source-of-truth and status rules

- Current code/configuration describes what this checkout implements; `pnpm-lock.yaml` gives resolved dependencies.
- Feature documents may state a product requirement rather than current behavior. Read their status labels and check the source paths above.
- Audits and verification reports are snapshots. Their recorded branch, account state and test results are historical unless a newer dated check says otherwise.
- The project uses `Implemented`, `Test pending`, `Verified`, `Blocked`, `Planned`, and `Deferred` carefully. Source presence or a successful build alone does not establish production behavior.
- Do not put secrets, token values, credential JSON, private exports, or sensitive backup contents in documentation. The local `auth/` archive is unencrypted; see its README for handling limitations.

## Current checked-in facts

- Repository: `iraghav7/mrkrn`; primary branch: `main`.
- Node: `>=22.23.4`; pnpm: `11.9.0`.
- Astro: `^7.4.14`; EmDash packages: `1.7.1`; React: `19.2.4`; Cloudflare adapter: `^14.4.9`.
- Worker entry: `src/worker.ts`; configuration: `../wrangler.jsonc`.
- D1 `DB`, R2 `MEDIA`, KV `SESSION`, Images `IMAGES`, Durable Object `EMDASH_ROOMS` / `EmDashRoom`; once-per-minute cron. No Queues binding is configured.
- The local working tree may contain uncommitted changes. Run `git status --short` before file or branch operations.

## Maintenance

Update this hub and the Project Reference when source architecture, bindings, commands, route structure, or safety procedures change. Retain dated historical reports as snapshots, and add a newer report rather than silently rewriting their observed history.
