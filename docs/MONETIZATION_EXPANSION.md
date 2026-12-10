# Monetization Expansion

**Status note:** The branch-specific implementation statements below are a planning/source snapshot, not a current deployment verification. See [Project Reference](PROJECT_REFERENCE.md) for current code map and revalidate external providers before use.

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Status:** Approved direction / implementation backlog. This document does not claim that the features below are implemented or production-ready.

## Goals

Build a transparent, centrally managed monetization system that preserves editorial independence, reader privacy, page performance, and administrator control. Monetization must never change editorial ranking, headlines, conclusions, corrections, or publication decisions.

## Verified baseline on this branch

- The EmDash plugin already exposes a Monetization admin page for Google AdSense publisher ID, Auto ads, and a global enable switch.
- Server-side settings validate the publisher ID format (`ca-pub-` followed by 16 digits) and reject enabling AdSense without a publisher ID and Auto ads.
- A public settings endpoint exposes only the validated public publisher ID and effective enabled state.
- The shared public layout conditionally loads the official AdSense script only after a TCF API consent signal and excludes EmDash admin and preview paths.
- Google Analytics 4 settings and a TCF-gated loader also exist.
- The current Monetization page does not manage individual ad placements, affiliate campaigns, sponsored content, a CMP vendor, or revenue reporting.
- No `ads.txt` endpoint or AdSense revenue API integration was found in the inspected source tree.

These findings describe source code only; runtime, browser, and production behavior still require verification.

## Workstream 1 — Ad placement manager

**Historical branch snapshot (`design/typography-refinement`): initial article placements were reported implemented: admin CRUD, global placement kill switch, validated AdSense slot IDs, responsive/format options, public configuration, and consent-gated article rendering for after-intro, mid-content, and article-end. Header and archive placements, automated tests, and browser/Worker verification remain pending.**

Provide administrator-managed placements with stable identifiers and explicit page eligibility.

Initial placement keys:
- `site-header` (planned)
- `article-after-intro` (implemented)
- `article-mid-content` (implemented)
- `article-end` (implemented)
- `archive-in-feed` (planned)

Each placement record should include: enabled, provider, ad-unit/slot identifier where applicable, format, responsive behavior, eligible page types, insertion rule, and optional editorial exclusion rules.

Requirements:
- Global kill switch plus per-placement switches.
- Default every placement to disabled.
- Never inject ads into admin, preview, draft, private, error, or policy pages.
- Never insert ads by rewriting authored article HTML.
- Keep placement markup accessible, labeled where required, responsive, and reserved to reduce layout shift.
- Enforce publisher/provider density and policy rules; no fake buttons or deceptive proximity to navigation/actions.
- If a placement is invalid or provider loading fails, omit the ad without breaking the article.
- Support an explicit allowlist of placements; reject arbitrary HTML/JavaScript snippets in settings.

## Workstream 2 — ads.txt

**Historical branch snapshot (`design/typography-refinement`): admin CRUD, server validation, and a root `/ads.txt` plain-text endpoint were reported implemented; Worker self-fetch/runtime behavior and content delivery still require CI and preview verification.**

Provide a public root-level `/ads.txt` response from a controlled, validated list of seller declarations.

Requirements:
- Administrator can add, edit, disable, and remove entries.
- Validate the seller domain, publisher/account ID, relationship type (`DIRECT` or `RESELLER`), and optional certification authority ID.
- Generate plain text with correct content type and stable line endings.
- Do not infer or fabricate seller declarations. Only publish records supplied and confirmed by the publisher/ad network.
- Empty/unconfigured state must not publish example or placeholder records.
- Add automated route and content validation tests.

## Workstream 3 — Affiliate link management

**Status: Planned**

Create an affiliate registry, not a system that silently rewrites all outbound links.

Each record should include network/merchant, campaign label, destination URL, optional tracking parameters, disclosure text, enabled state, and created/updated timestamps.

Requirements:
- HTTPS destinations only; reject credentials, unsafe schemes, and malformed URLs.
- Explicit editor action to associate a link with content; no automatic conversion of ordinary links.
- Preserve the canonical destination and avoid cloaking or misleading redirects.
- Clearly disclose affiliate relationships near relevant recommendations and in the article disclosure area.
- Track only minimal first-party click events if analytics is separately enabled and consented; do not store reader identity or sensitive query strings.
- Provide a global disable switch and an audit trail for changes.

## Workstream 4 — Sponsored content and disclosure

**Status: Planned (the generic article disclosure field is already described in the content model; CMS/editor UI and rendering are not yet verified).**

Add structured editorial fields:
- content relationship: none / sponsored / affiliate / partner-provided
- sponsor/partner display name
- disclosure text
- campaign reference (optional)
- disclosure reviewed by and reviewed at

Requirements:
- Disclosure must be visible on article cards where a sponsored item is promoted and at the top of the article before or alongside the content.
- Never rely only on a footer, tooltip, or generic site-wide disclaimer.
- Do not generate a sponsored label from an unverified free-text keyword.
- Keep sponsored content visibly distinct while preserving normal editorial corrections and author attribution.
- Add disclosure validation to publishing checks.
- Do not grant sponsors editorial approval or control over unrelated coverage.

## Workstream 5 — Consent-management integration

**Status: Planned integration; no CMP vendor is selected or bundled by this workstream.**

The current public layout fails closed unless a TCF API is available and the relevant consent signal is granted. This is a gate, not a consent interface or a complete legal compliance solution.

Requirements:
- Select a CMP after reviewing actual audience jurisdictions, Google requirements, and applicable privacy laws.
- Document CMP vendor, supported framework/version, configuration, purposes, vendors, retention, and withdrawal flow.
- No advertising/analytics tags before the required consent signal.
- Honor withdrawal and updated choices; ensure tags do not remain active after consent is withdrawn.
- Keep necessary site functionality independent of optional analytics/advertising consent.
- Update Privacy/Cookie disclosures to match actual deployed tags and vendors.
- Test first visit, reject, accept, granular choices, withdrawal, returning visit, and CMP outage.
- Keep monetization and analytics off if CMP is absent, invalid, or unavailable.

## Workstream 6 — Revenue and performance reporting

**Status: Planned; no revenue API or dashboard exists yet.**

Do not scrape the AdSense UI or estimate revenue from pageviews. A real dashboard requires a supported provider API, approved OAuth flow, secure server-side token storage, and account authorization.

Proposed reporting:
- AdSense estimated earnings, page views, impressions, clicks, page RPM, impression RPM, and date range where the API/account supports them.
- Affiliate clicks and confirmed commissions only where a network supplies reliable reporting.
- Sponsored campaign status and contracted value entered by an authorized administrator.
- Data source, currency, timezone, last successful sync, and freshness shown on every report.
- Separate estimates from finalized/paid amounts.
- Never claim a revenue value when the provider API is disconnected or stale.

Security:
- OAuth tokens and client secrets remain server-side and encrypted using the platform's approved secret mechanism.
- Least-privilege scopes, explicit connection/revocation, audit logs, rate limits, and a manual sync control.
- No reader-level profiling or personal data in revenue reports.

## Implementation sequence

1. **Foundation:** placement schema, validation helpers, global kill switch, tests, admin UI.
2. **Public rendering:** approved placement components and page-context exclusions; verify consent before any provider request.
3. **Publisher files:** controlled `ads.txt` route and tests.
4. **Editorial monetization:** affiliate registry and structured sponsored disclosures with visible rendering and publishing checks.
5. **Consent:** choose and configure a CMP; complete privacy review and withdrawal tests before enabling any optional tags.
6. **Reporting:** provider OAuth/API integration only after access, scopes, and token storage are approved.

## Release gates

- No feature is marked implemented merely because a setting or admin form exists.
- No ads, affiliate redirects, or analytics are enabled by default.
- Validate server-side input and authorization; never trust client-side flags.
- Add unit/integration tests for validation, permissions, public route behavior, consent states, and kill switches.
- Run typecheck, production build, responsive browser QA, accessibility checks, and production smoke tests.
- Record exact commands, results, environment, and commit SHA in the release handover.
- Production enablement requires account approval, valid publisher declarations, actual CMP configuration, policy review, and an explicit operator action.
