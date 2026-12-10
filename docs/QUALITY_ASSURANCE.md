# Quality Assurance and Test Plan

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


## 1. Quality gates

Every release candidate must pass:
- Dependency installation from the lockfile.
- Production build.
- Lint/type checks when configured.
- Broken-link and route checks.
- Unit/component tests for stateful behavior.
- Responsive and cross-browser manual testing.
- Accessibility checks.
- SEO metadata and sitemap/feed validation.
- PWA install/standalone/offline checks when PWA is enabled.

Record the actual command and result for each check. Never mark a test as passed if it was not run.

## 2. Functional test matrix

| Area | Test cases |
|---|---|
| Navigation | Desktop, mobile, keyboard, active state, direct URL |
| Homepage | Lead story, empty sections, pagination, card links |
| Article | Metadata, body, media, sources, related links |
| Search | Exact/partial terms, no results, query persistence, unpublished exclusion |
| Theme | Toggle, persisted preference, system preference, contrast |
| Font size | Header A−/A+, bounds, persistence, article-body-only reflow, no duplicate controls |
| TTS | Play, pause, resume, stop, speed, unavailable voice, long article |
| Like | Authenticated toggle, counts, reload/library persistence, sign-in and API failure states |
| Save | Authenticated save/remove, reload/library persistence, empty state and API failure states |
| Follow | Authenticated follow/unfollow, counts and author-library state |
| Article Share | Header Share is visible above the article body; shares title + canonical URL; native-share fallback copies URL only |
| Selection toolbar | Appears only for non-empty article-body selection; contains Copy and Share; Copy writes selected text only; Share payload contains selected text and source URL context |
| Selection toolbar dismissal | Hides on collapsed/whitespace/outside-article selection, outside tap, route change; remains correctly positioned on scroll/resize |
| Share failures | Native share unavailable, rejected, or cancelled; clipboard denied/unavailable; no false success message |
| Full-article copy | Verify no Copy Article / Copy Full Article action is rendered anywhere |
| PWA | Install prompt, launch, standalone navigation, deep link, refresh, update |
| RSS | XML validity, dates, canonical URLs, published-only content |
| SEO | Canonical, title, description, robots, sitemap, structured data |
| Print | No navigation clutter, readable article, sources included |

## 3. Browser/device coverage

At minimum:
- Android Chrome current stable.
- Desktop Chrome/Chromium current stable.
- Firefox current stable.
- Safari on iOS/macOS where available.
- Narrow mobile viewport, tablet, laptop, wide desktop.

Document known platform-specific limitations, especially browser speech synthesis, text selection, clipboard, and Web Share API availability.

## 4. Failure-state testing

Test denied clipboard permission, unavailable/malformed local storage, missing speech voices, network loss, stale service worker, failed newsletter submission, expired confirmation tokens, duplicate subscriptions, unsubscribe, hashed-IP rate limiting when request metadata is available, malformed CMS content, and failed Appearance settings save/rollback. Verify authenticated Like/Save/Follow requests use the session account, reject cross-origin or malformed mutations, and fail safely when the engagement schema is missing. The UI must fail gracefully and preserve access to the article.

## 5. Regression rules

For each bug:
1. Record reproduction steps.
2. Identify the affected route/device/browser.
3. Add a regression test where practical.
4. Verify the fix in the production build.
5. Record any remaining limitation.

## 6. Release checklist

- [ ] Build passes.
- [ ] Critical user journeys pass.
- [ ] No known critical accessibility defect.
- [ ] Metadata and canonical URLs verified.
- [ ] Sitemap and RSS valid.
- [ ] PWA install and standalone navigation verified.
- [ ] Privacy notice matches actual integrations, including subscriber data, hashed rate-limit metadata, and email provider.
- [ ] Appearance admin preview, save/discard, history, and rollback are verified.
- [ ] Backup and rollback procedures tested.
- [ ] Production smoke test completed.

## 7. Advertising and AdSense validation

- Missing publisher ID: no script and no broken placeholders.
- Malformed ID: reject configuration; script is not emitted.
- Valid configured ID: official loader appears once only on eligible public pages.
- Global disable switch prevents loader and placements.
- Admin, preview, authentication, and private routes never load ads.
- Consent-required state: verify prohibited behavior does not occur before consent; test withdrawal/preferences.
- Blocked provider/network: article remains usable; no uncaught blocking error.
- Placements do not overlap text, navigation, consent UI, or reader controls at mobile/desktop widths.
- Privacy/cookie disclosure matches observed network and storage behavior.
- Never click live ads to simulate revenue; follow Google's testing guidance.

## 8. Structured data validation

- Parse JSON-LD on every supported page template.
- Verify Organization/WebSite identity and stable canonical IDs.
- Article fields (headline, author, dates, image, publisher, mainEntityOfPage, canonical URL) match visible content.
- Author data matches visible profile; no invented credentials.
- BreadcrumbList matches visible breadcrumb order and URLs.
- Archives use CollectionPage only where suitable.
- No duplicate/conflicting Article graphs or stale data after edits.
- Run Schema.org Validator and Google Rich Results Test where applicable; passing does not guarantee a rich result.
- Draft/preview pages are not publicly indexed or included in public schema feeds.

## 9. AI workflow validation

- Provider credentials never appear in browser bundles, network responses, logs, or source control.
- Unauthorized roles cannot invoke AI actions.
- Test timeout, provider outage, invalid key, rate limit, oversized input/output, and cost-limit states.
- Generated content is draft/suggestion only and cannot publish itself.
- Require explicit human approval before publication.
- Verify source URLs and confirm that sources support associated claims; reject fabricated citations.
- Test prompt-injection handling for pasted/retrieved source text.
- Verify provider/model usage metadata and editorial review record where specified.
