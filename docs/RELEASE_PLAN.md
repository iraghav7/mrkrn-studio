# MRKRN Release Plan

A release is complete only when code, configuration, test evidence, operational readiness and documentation agree. Source presence alone is not a release criterion.

## Release 0 — Documentation and setup baseline

Deliverables:
- Complete setup/operations guide for Windows, Node, pnpm, local EmDash, OAuth and Cloudflare.
- Master completion checklist.
- Reconciled documentation hub and source-of-truth map.

Acceptance:
- Clean clone and frozen-lockfile installation succeed.
- Typecheck and production build pass.
- Local admin wizard can be completed.
- Commands and results are recorded with commit SHA.

## Release 1 — CMS and Cloudflare preview

Deliverables:
- EmDash content model and admin workflow.
- Google OAuth and role permissions.
- D1, R2, Durable Object and cron configuration.
- Isolated preview Worker.

Acceptance:
- Admin login and logout work.
- Unauthorized requests are rejected.
- Create/edit/publish content works.
- Media upload/read works.
- Scheduled publishing works.
- Preview never writes to production data.

## Release 2 — Public publication MVP

Deliverables:
- Homepage, articles, authors, topics, tags, editorial collections.
- Search, static pages, feeds and metadata.
- Real editorial content and branding.

Acceptance:
- Published-only behavior verified across all public endpoints.
- Canonical URLs, RSS, sitemap and robots validate.
- Mobile/desktop and keyboard QA pass.
- Contact and social links are real and tested.

## Release 3 — Reader experience and PWA

Deliverables:
- Theme, TOC, reading progress, global A−/A+ font controls, browser TTS, share, authenticated Like/Save/Follow and print.
- Manifest, icons, service worker and offline fallback.

Acceptance:
- Each control works and exposes state correctly.
- Browser/device matrix passes.
- Install, standalone, uninstall/reinstall, update and offline tests pass.
- No private/draft response is cached.

## Release 4 — Newsletter and editorial operations

Deliverables:
- Provider-backed signup, confirmation, subscriber management, campaigns and unsubscribe.

Acceptance:
- Explicit consent and double opt-in work.
- Duplicate, invalid, suppressed and unsubscribed addresses handled correctly.
- Delivery failure, retry, abuse and rate limits tested.
- Public form enabled only after all tests pass.

## Release 5 — Monetization

Deliverables:
- CMP, AdSense, ads.txt, approved placements, optional affiliate/sponsored workflow.

Acceptance:
- Publisher account and seller declarations verified.
- Consent reject/accept/granular settings/withdrawal tested.
- Ads and analytics fail closed when consent is absent or CMP fails.
- Disclosures visible and accurate.
- Privacy notice reflects actual providers and behavior.

## Release 6 — AI editorial assistance

Deliverables:
- Secure provider integration, draft-only suggestions, auditability and human review.

Acceptance:
- Secrets remain server-side.
- Authorization, rate/cost limits and timeout work.
- Prompt injection and untrusted-source tests pass.
- AI cannot publish automatically.

## Release 7 — Production release

Acceptance:
- Security, accessibility, performance and privacy reviews completed.
- Backup restore and rollback drills pass.
- Preview sign-off recorded.
- Explicit deployment approval received.
- Production smoke tests pass and release SHA is recorded.

## Release evidence

For every release, record commit SHA, CI run URL, environment, exact test steps, result, known issues, deployment actor, backup reference and rollback target. See [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md).
