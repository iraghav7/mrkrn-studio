# MRKRN Backend Completion Plan

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Repository:** `iraghav7/mrkrn`  
**Plan snapshot:** 2026-12-08
**Purpose:** Single source of truth for completing the MRKRN backend/admin experience in one coordinated implementation pass, followed by verification.  
**Status:** Historical planning baseline. Some decisions below, including browser-local-only engagement, were superseded by subsequent implementation. This document is not the current feature inventory; use [Project Reference](PROJECT_REFERENCE.md) and [Features](FEATURES.md) for present source behavior.

## Product rule

The site owner should be able to manage routine site configuration from the EmDash admin without editing source code. Use the existing EmDash CMS and native plugin architecture. Do not create duplicate settings where EmDash already provides an authoritative General, Social, SEO, Media, or email-provider setting.

## Scope to complete

### 1. Admin foundation and access
- Clear, grouped admin navigation for MRKRN-specific controls.
- Enforce server-side permissions for every read/write route.
- Validate all input on the server; use safe defaults and explicit save feedback.
- Keep secrets and private provider credentials out of public settings responses.
- Provide safe failure handling and avoid exposing subscriber or configuration data to public routes.

### 2. General site settings and brand
- Site title, tagline, logo, favicon, app icons, site URL, and social profiles should use EmDash's canonical settings/media controls wherever available.
- MRKRN-specific appearance controls: brand color, light/dark surface/text/border tokens, logo sizing, tagline visibility, optional header action, and responsive/page-context previews.
- Keep the approved brand accent `#FF4500`.
- Add media selection/upload only if it can be implemented using supported EmDash media APIs; do not invent a parallel asset store.

### 3. Homepage and navigation controls
- Admin-manageable featured story and homepage module visibility/order where supported by the CMS/content model.
- Topic/category navigation and editorial-collection modules should derive from CMS taxonomy/content, not hardcoded duplicate lists.
- Empty modules must not render. Preserve published-only public queries.

### 4. SEO and structured data
- Centralized SEO defaults and per-content metadata using EmDash SEO as the source of truth.
- Canonical URL, robots directives, Open Graph/social image, sitemap, RSS, and robots.txt.
- Validate Schema.org JSON-LD for site, article, author, breadcrumbs, and applicable organization entities.
- Do not emit fabricated ratings, reviews, authorship, dates, or other unsupported structured data.

### 5. Google and measurement integrations
- Google Analytics 4 settings: disabled by default, validate Measurement ID, load only when enabled, and expose no secret.
- Google Tag Manager only if separately specified and implemented without duplicate GA4 page tracking.
- Search Console verification support through a safe metadata/token field if supported.
- Document consent requirements. Do not claim a consent banner or Consent Mode exists unless implemented and tested.

### 6. Advertising and monetization
- AdSense publisher/client ID and ad-slot configuration, placement toggles, and global disable switch.
- Render ads only when configured and enabled; do not inject placeholders or invalid ad code.
- Keep ad scripts out of public output when disabled.
- Include privacy/consent disclosures and make clear that account approval and Google-side setup remain external prerequisites.

### 7. AI editorial settings
- Provider/model selection and API keys stored only in protected server-side secret storage.
- Usage limits, timeout/error handling, cost controls, and global kill switch.
- AI output must create drafts/suggestions only; never auto-publish.
- Human review remains mandatory. Do not expose keys in browser code, logs, or public endpoints.

### 8. Newsletter and email
- Preserve double opt-in, confirmation, unsubscribe, anti-abuse controls, admin subscriber access, export/delete, and campaign history.
- Keep public signup and campaign sending disabled until email transport and end-to-end delivery are tested.
- Restrict campaigns to confirmed subscribers and include unsubscribe links.
- Never fabricate a working email provider or sender identity.

### 9. Security, privacy, and operations
- Audit admin route permissions, CSRF/origin protections, validation, rate limits, and error messages.
- Protect subscriber personal data and secrets.
- Document backups, restore, environment configuration, and rollback.
- The original plan excluded reader accounts and server-side Like/Bookmark; later source work added authenticated engagement. See the current [Reader Accounts and Engagement](READER_ACCOUNTS_AND_ENGAGEMENT.md) documentation.

## Existing work to preserve

- Existing EmDash CMS content model and editorial collections.
- Existing shared header/footer, themes, search, article experience, author/category/tag/archive routes.
- Existing RSS, sitemap, robots, and PWA source files; verify them rather than duplicating them.
- Existing Appearance settings and Newsletter plugin features; audit and extend instead of replacing them.
- Public comments remain disabled in the seed. Reader engagement has since moved to server-backed authenticated actions; the production schema state must be checked separately.

## One-pass implementation protocol

1. Audit the live branch source and existing specifications before changing code.
2. Map every requested control to an existing EmDash setting/API or a native MRKRN plugin route.
3. Implement related backend/admin and public-rendering changes together, with migrations/config/docs where needed.
4. Add validation, permission checks, safe defaults, and failure states alongside each feature.
5. Update the implementation audit, roadmap, and this plan with exact completed/pending status.
6. Run repository CI/typecheck/build where available; inspect results. Do not equate source changes with runtime verification.
7. Do not deploy to production or enable external services without explicit authorization and the required real credentials/configuration.
8. Report changed files, commit(s), verification results, and any remaining external setup in one final handoff.

## External prerequisites that cannot be invented

- Real Google Analytics Measurement ID and any Search Console verification token.
- AdSense publisher account/client ID and approved ad slots.
- AI provider account/API key and approved data-processing choice.
- Email provider credentials, verified sender/domain, and delivery configuration.
- Real social profile URLs and approved brand/media assets.
- Cloudflare production bindings/secrets and explicit production deployment approval.

## Acceptance criteria

- Routine supported settings can be changed from the admin and persist after reload.
- Public pages consume validated settings consistently.
- Public endpoints expose only fields required for rendering; never secrets or private subscriber records.
- Disabled integrations produce no tracking/ad/provider script output.
- Every admin mutation is permission-checked and server-validated.
- Existing site behavior and content routes remain intact.
- CI typecheck and production build pass; browser/provider/deployment checks are separately recorded.
- No production deployment occurs without explicit approval.

## Implementation log — 2026-12-08

### Implemented in source at the time this plan was recorded
- Added a protected Monetization admin page for AdSense publisher ID, global enable/disable, and Auto ads settings.
- Added server-side publisher-ID validation and a public settings endpoint that returns only the minimum rendering fields.
- Added fail-closed AdSense script loading: no load without an IAB TCF v2 signal and required consent, and no load on admin/preview paths.
- Updated the Privacy page to describe the conditional AdSense integration and the need for a real CMP.
- Changed GA4 loading to require an IAB TCF v2 consent signal; GA4 remains disabled by default.
- Added a shared Schema.org graph for Organization, WebSite, WebPage, and Article, using available CMS/page metadata and escaped JSON serialization.
- Updated the implementation audit to separate source implementation from release verification.

### Not complete / release blockers
- No CMP is bundled or configured. GA4 and AdSense will not load unless a compatible CMP exposes the expected TCF API signal.
- AdSense publisher approval, real publisher ID, live ad policy review, ad placement/slot controls, and end-to-end consent testing remain external or pending.
- AI provider adapter and draft-only editor workflow are not implemented. Provider credentials must be provisioned as Worker secrets; do not store them in plugin settings or browser code.
- Homepage module editor, responsive/page-context Appearance previews, logo/favicon/social media upload controls, backups/restore UI, and advanced role-specific settings are still pending.
- Schema.org output requires page-by-page validation against real content and metadata.
- The latest CI run must complete successfully before claiming typecheck/build verification. No production deployment has been performed.


### Additional implementation — AI and homepage controls
- Added an administrator-only AI Editorial Assistant page and protected routes for OpenAI model configuration and suggestion generation.
- OpenAI API key uses EmDash `type: "secret"` settings, which are encrypted by EmDash when `EMDASH_ENCRYPTION_KEY` is configured. The key is never returned by the settings read route.
- AI tasks include outline, headline ideas, and working draft. Inputs and output are bounded; the request has a timeout; output is returned to the editor only and is not saved or published.
- Added a Homepage Builder with section visibility toggles and ordering controls for featured story, latest stories, topic modules, editorial collections, and newsletter. Public homepage reads only the normalized public layout settings; content remains published-only and empty sections remain omitted.
- Added admin navigation entries and registered the new pages.

### Remaining operational/release work
- Configure `EMDASH_ENCRYPTION_KEY` before saving the OpenAI API key; enter the real key and confirm the chosen model is enabled and budget-limited in the provider account.
- Run CI and browser tests for the new admin pages and homepage ordering/visibility behavior.
- Configure a compatible CMP and validate its actual TCF vendor/purpose consent configuration before enabling GA4 or AdSense.
- Configure and test the EmDash email provider before enabling newsletter signup/campaign delivery.
- Cloudflare backup/restore is still an operations task: configure D1 point-in-time recovery/export and R2 backup policy in the Cloudflare account, preserve the EmDash encryption key separately, and rehearse restore. No fake backup button or untested in-app restore flow has been added.
- Media uploads continue to use the native EmDash Media Library; no parallel media store is introduced.
