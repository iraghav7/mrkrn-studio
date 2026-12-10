# MRKRN Roadmap

**Planning snapshot:** 2026-12-08 · **Branch then:** `design/typography-refinement`

This is a dated planning record, not the current implementation inventory. For current source status see [Project Reference](PROJECT_REFERENCE.md) and [Features](FEATURES.md).

This roadmap orders work. It does not certify implementation or production readiness. Use [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for release sign-off.

## Phase 0 — Documentation and reproducible setup

- [x] Establish Astro + EmDash + Cloudflare architecture.
- [x] Record pinned versions and actual project commands.
- [x] Add complete Windows setup and operations guide.
- [x] Add master completion checklist.
- [ ] Run clean Windows install using frozen lockfile.
- [ ] Record current CI result for release commit.
- [ ] Reconcile all feature documents against current source.

**Exit:** another developer can clone, install, run, test and understand the app without undocumented steps.

## Phase 1 — Core CMS and infrastructure

- [ ] Complete EmDash first-run setup and verify content model.
- [ ] Verify Google OAuth and admin role enforcement.
- [ ] Verify D1 and R2 resources/bindings.
- [ ] Verify Durable Object co-editing and cron publishing.
- [ ] Deploy isolated Cloudflare preview and smoke-test.
- [ ] Test backups and restore.

## Phase 2 — Publication experience

- [x] Source includes shared shell, homepage, article, author and archive routes.
- [x] Source includes search, static policy pages, RSS, sitemap and robots.
- [ ] Verify all routes with real published CMS content.
- [ ] Verify published-only behavior across search, feeds, sitemap and related content.
- [ ] Verify logo assets, social URLs, download target and footer contact details.
- [ ] Freeze canonical URL/redirect policy.
- [ ] Complete responsive and keyboard browser QA.

## Phase 3 — Reader experience and PWA

- [x] Source includes theme, reading progress, global font controls, browser TTS, share, account-backed Like/Save/Follow and print styles (source status only; target environment verification remains separate).
- [x] Source includes manifest, service worker, offline fallback and install prompt.
- [ ] Verify reader controls and failure states in browsers.
- [ ] Test PWA install, uninstall/reinstall, update, deep links and offline behavior on supported platforms.
- [ ] Complete screen-reader, contrast, zoom and reduced-motion checks.

## Phase 4 — Newsletter and editorial operations

- [x] Admin subscriber/campaign source exists.
- [ ] Select/configure delivery provider.
- [ ] Verify double opt-in, confirmation, unsubscribe, suppression and delivery failures.
- [ ] Verify campaign batching, pause/resume and audit logs.
- [ ] Enable public signup only after end-to-end verification.
- [ ] Populate real authors, categories, collections and publication content.

## Phase 5 — Monetization and privacy

- [x] Monetization settings and consent-gated loader source exists.
- [ ] Select and configure a CMP; test reject/accept/granular choice/withdrawal.
- [ ] Verify AdSense approval and publisher settings.
- [ ] Verify article placements and ads.txt in Worker preview.
- [ ] Decide whether header/archive placements are in scope.
- [ ] Implement affiliate registry and visible disclosures if approved.
- [ ] Implement sponsored-content workflow and publishing validation if approved.
- [ ] Consider revenue API/OAuth only after provider authorization.
- [ ] Keep optional tags disabled until all gates pass.

## Phase 6 — AI editorial assistance

- [x] Protected AI editorial UI/route source exists.
- [ ] Configure provider credentials and encryption key.
- [ ] Test permissions, rate/cost limits, timeouts and failures.
- [ ] Test prompt injection and source trust boundaries.
- [ ] Verify draft-only output and mandatory human review.

## Phase 7 — Production readiness

- [ ] Security and privacy audit.
- [ ] WCAG 2.2 AA accessibility audit.
- [ ] Performance and Core Web Vitals review.
- [ ] D1/R2 backup and restore drill.
- [ ] Rollback drill.
- [ ] Preview release sign-off.
- [ ] Explicit production deployment approval.
- [ ] Production smoke tests and release record.

## Deferred

- Reader accounts and cross-device engagement sync.
- Public comments and moderation.
- Generated narration beyond browser SpeechSynthesis.
- Topic alerts/personalization unless a later product decision approves them.
