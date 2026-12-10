# MRKRN — Master Completion and Release Checklist

**Baseline review:** 2026-12-08 · **Baseline branch then:** `design/typography-refinement`
**Purpose:** historical operational checklist snapshot; status items may have been superseded. Use [Project Reference](PROJECT_REFERENCE.md), [Features](FEATURES.md), and a new environment-specific checklist for current release decisions.

## Status definitions

- `PLANNED`: approved requirement, no implementation evidence yet.
- `SCAFFOLDED`: integration or UI skeleton exists; workflow not complete.
- `IMPLEMENTED`: source exists and relevant automated/local checks pass.
- `TEST PENDING`: source exists, behavior not yet tested in the stated environment.
- `VERIFIED`: behavior passed a recorded test with environment and commit SHA.
- `BLOCKED`: external credential, provider, decision or resource is required.
- `DEFERRED`: intentionally excluded from the current release.
- `NOT APPLICABLE`: does not apply to the current release.

A GitHub Actions build does not prove browser, Worker, OAuth, email, consent, or production behavior.

## A. Repository and installation

- [ ] Clean Windows installation from the documented Node and pnpm versions.
- [ ] `pnpm install --frozen-lockfile` succeeds.
- [ ] `pnpm typecheck` succeeds.
- [ ] `pnpm build` succeeds.
- [ ] `pnpm preview` smoke test succeeds.
- [ ] Cloudflare `wrangler dev` runtime smoke test succeeds.
- [ ] CI result and tested commit SHA recorded.
- [ ] No secrets or local data are tracked by Git.

## B. Infrastructure and environments

- [x] Cloudflare account and active account identity confirmed; see [Production Environment Audit](PRODUCTION_ENVIRONMENT_AUDIT.md).
- [ ] Development, preview and production environments separated.
- [x] D1 database `mrkrn` exists and is bound to `DB`; [ ] initialize and verify the EmDash schema (only `_cf_KV` was observed).
- [x] R2 bucket `mrkrn` exists and is bound to `MEDIA`; [ ] verify upload/read/delete (bucket currently empty).
- [ ] Durable Object `EMDASH_ROOMS` binding verified (missing from deployed Worker; no namespace exists).
- [ ] Cron handler and scheduled publishing verified (no deployed schedule was returned).
- [ ] Worker compatibility date/flags reviewed.
- [x] Production custom domains `mrkrn.com` and `www.mrkrn.com` are enabled for Worker `mrkrn`; [ ] complete browser/HTTP smoke test.
- [ ] Worker observability and error alerting configured.
- [ ] Backup and restore procedure tested.
- [ ] Rollback procedure tested.

## C. CMS and authentication

- [ ] EmDash first-run wizard completed.
- [ ] Content types and taxonomies match `seed/seed.json`.
- [ ] Admin/editor roles and permissions tested.
- [ ] Google OAuth local callback tested.
- [ ] Google OAuth production callback tested.
- [ ] Session expiry, logout and unauthorized access tested.
- [ ] Media upload, replacement and deletion tested.
- [ ] Draft/preview access isolation tested.
- [ ] Scheduled publishing and cron verified.

## D. Brand and global site chrome

- [ ] Approved primary logo asset installed.
- [ ] Square/social mark and favicon/touch assets approved.
- [ ] PWA icon safe area and maskable icon validated.
- [ ] Tagline, site title and description configured.
- [ ] Orange brand color remains `#FF4500`.
- [ ] Light and dark themes tested.
- [ ] Header utility action order and mobile navigation tested.
- [ ] Search hover, keyboard focus and touch behavior tested.
- [ ] Download control points to a real approved file or remains hidden.
- [ ] Social profiles configured and every link checked.
- [ ] Footer legal/contact links checked.
- [ ] Copyright year is dynamic.
- [ ] Browser theme-color tested on supported devices.

## E. Publication and content

- [ ] Homepage lead story and latest stories tested.
- [ ] Seven topic modules tested; empty topics omitted.
- [ ] Four editorial collection modules tested; empty collections omitted.
- [ ] Article, author, category, tag and collection routes tested.
- [ ] Pagination and not-found routes tested.
- [ ] All public queries exclude drafts and private content.
- [ ] Canonical URL and redirect policy frozen.
- [ ] Article date and reading-time formatting verified.
- [ ] Author fallback and avatar behavior verified.
- [ ] Image rights, alt text and responsive media checked.
- [ ] Sources, correction notes and disclosures rendered correctly.
- [ ] Real editorial content replaces test content.

## F. Reader features

- [ ] Theme persistence tested.
- [ ] Font-size increase/decrease/reset tested.
- [ ] TOC links and no-heading state tested.
- [ ] Reading progress reaches 100% at document end.
- [ ] Browser TTS tested across supported browsers/voices.
- [ ] TTS interruption, pause, resume and long article behavior tested.
- [ ] Share and selected-text actions tested.
- [ ] Authenticated Like/Save/Follow, share counts, privacy, API failure and target-D1 migration state verified.
- [ ] Print stylesheet tested in print preview.
- [ ] No nonfunctional reader controls are shown.

## G. Search, SEO and distribution

- [ ] Search query validation and empty/error states tested.
- [ ] Search returns published content only.
- [ ] Page title, meta description and canonical tags verified.
- [ ] Open Graph and social preview metadata verified.
- [ ] Structured data validated against visible page content.
- [ ] Sitemap XML valid and includes intended public routes.
- [ ] RSS XML valid and contains published posts only.
- [ ] robots.txt correct for production.
- [ ] ads.txt returns validated seller declarations or a deliberate empty/unconfigured response.
- [ ] Search engine webmaster tools configured.
- [ ] Redirects and 404 behavior tested.

## H. PWA

- [ ] Manifest name, short name, scope and start URL verified.
- [ ] Declared icons exist and have valid MIME types.
- [ ] Maskable icon safe zone verified.
- [ ] Service worker install/activate/update lifecycle tested.
- [ ] Old caches removed safely.
- [ ] Public navigation cache policy tested.
- [ ] Draft, admin, auth and preview responses never cached.
- [ ] Offline fallback tested.
- [ ] Install prompt appears only when browser supports it.
- [ ] Prompt disappears after install/standalone mode.
- [ ] Uninstall/reinstall behavior tested on supported platforms.
- [ ] Deep links, refresh and back/forward work in standalone mode.

## I. Newsletter and email

- [ ] Provider selected and credentials configured.
- [ ] Subscriber consent record and privacy notice approved.
- [ ] Email validation and duplicate handling tested.
- [ ] Double opt-in confirmation tested.
- [ ] Unsubscribe and suppression tested.
- [ ] Rate limiting and abuse protection tested.
- [ ] Delivery failures and retry behavior tested.
- [ ] Campaign batching, pause/resume and logs tested.
- [ ] No public signup until end-to-end test passes.

## J. Advertising, analytics and monetization

- [ ] AdSense account/publisher approval confirmed.
- [ ] CMP vendor selected and configured.
- [ ] Jurisdiction-aware consent UX tested.
- [ ] Reject, accept, granular choices and withdrawal tested.
- [ ] Ads/analytics fail closed if CMP unavailable.
- [ ] Article ad placements tested with real slot IDs.
- [ ] Header/archive placements either implemented or explicitly deferred.
- [ ] ads.txt seller records confirmed by publisher/network.
- [ ] Privacy/cookie disclosures match actual scripts and vendors.
- [ ] Affiliate registry and disclosures implemented before affiliate links are used.
- [ ] Sponsored content labels and editorial independence controls implemented.
- [ ] Revenue API/OAuth integration implemented only with approved provider access.
- [ ] Monetization remains disabled until policy and consent gates pass.

## K. AI editorial assistance

- [ ] Provider and model selected.
- [ ] API key stored as server-side secret.
- [ ] Encryption key and rotation procedure verified.
- [ ] Role authorization tested.
- [ ] Request timeout, rate and cost ceilings tested.
- [ ] Prompt injection and untrusted source handling tested.
- [ ] AI output cannot auto-save or auto-publish.
- [ ] Human fact-check and source verification workflow documented.
- [ ] Provider data handling approved for editorial material.

## L. Privacy, security and accessibility

- [ ] Privacy notice matches deployed data flows.
- [ ] Terms, editorial policy and contact details are accurate.
- [ ] Admin routes and APIs enforce server-side authorization.
- [ ] Inputs validated and outputs safely rendered.
- [ ] CSRF/session protections reviewed.
- [ ] Rate limits and abuse controls tested.
- [ ] Secrets absent from client bundles, logs and Git.
- [ ] Public cache excludes private/draft responses.
- [ ] Keyboard-only test passed.
- [ ] Screen-reader test passed on desktop and mobile.
- [ ] 200% zoom/reflow tested.
- [ ] Contrast and reduced-motion tested.
- [ ] WCAG 2.2 AA audit completed; do not claim conformance before evidence.

## M. Final release decision

- [ ] All release-blocking items above are complete or explicitly accepted as non-blocking.
- [ ] Production build passes on the release commit.
- [ ] Preview smoke test passes.
- [ ] Production data backup completed.
- [ ] Deployment approval recorded.
- [ ] Production smoke test passes.
- [ ] Rollback contact and procedure available.
- [ ] Release notes and exact commit SHA recorded.

## Known product decisions

- Current engagement source is account-backed for Like/Save/Follow; this checklist baseline predates that change.
- Public comments are deferred.
- Reader accounts/cross-device sync are not part of the initial release.
- Newsletter signup/Follow must remain hidden until provider, consent and delivery are verified.
- Ads and analytics must remain disabled until consent, provider approval and privacy requirements are satisfied.
- Source presence is not production verification.

## Evidence log template

For every verified item, record:

| Field | Value |
|---|---|
| Feature/check | |
| Status | |
| Environment/device/browser | |
| Exact command or test steps | |
| Result/evidence link | |
| Commit SHA | |
| Date | |
| Tester | |
| Remaining issue | |


## N. Documentation and developer handover

- [x] Root README provides a new-developer entry point.
- [x] Documentation Hub provides a reading order and subject index.
- [x] New Developer Handbook covers stack, architecture, source map, installation, safe commands and contribution workflow.
- [x] Project Glossary added.
- [x] Documentation Verification Report added.
- [x] Relative documentation links and target-file existence checked against the repository tree for the reviewed documentation set.
- [x] Feature specifications reconciled with current source for CMS model, routes, PWA, TTS, newsletter, AI, advertising/analytics and brand fonts.
- [x] Re-run CI after release-invariant and brand updates; Run 47997107933 passed for SHA `9a6a17a1c0571ee71d732e7d33f95650147412f5`.
- [ ] Run a Markdown renderer/link-fragment checker; repository path checks do not validate anchors or external URLs.
- [ ] Run a clean Windows installation from the handbook on a fresh machine.
- [ ] Complete isolated preview Worker/browser tests and update each feature's evidence.
- [ ] Synchronize branch with `main`; branch is 467 commits ahead and 54 behind, and PR #2 is currently not mergeable.
- [x] Remove duplicate route object keys in `src/plugins/appearance.mjs`; the focused `pnpm check:plugin-routes` regression check passed in CI.

## Documentation evidence

- Repository: `iraghav7/mrkrn`
- Branch recorded for the 2026-12-08 checklist baseline: `design/typography-refinement` (historical).
- Latest CI evidence: [Run 47997107933](https://github.com/iraghav7/mrkrn/actions/runs/47997107933), SHA `9a6a17a1c0571ee71d732e7d33f95650147412f5`.
- Scope of that CI: frozen-lockfile install, plugin route regression check, `pnpm typecheck`, and `pnpm build`.
- The release-invariant script and tagline-removal changes passed in the recorded CI run. Production runtime and browser verification remain separate release gates.
- Full review notes: [Documentation Verification Report](DOCUMENTATION_VERIFICATION_REPORT.md).
