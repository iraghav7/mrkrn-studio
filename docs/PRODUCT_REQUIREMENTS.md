# Product Requirements Document

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Product:** MRKRN  
**Domain:** https://mrkrn.com  
**Site identity:** The site title, tagline and description come from EmDash Site Identity. The document title composes the configured tagline dynamically; do not hard-code identity values.
**Brand color:** Orange `#FF4500` (approved, permanent identity color).  
**Document status:** Product baseline for implementation  
**Implementation status:** Not implemented or production-verified by this document

## 1. Product vision

MRKRN is an independent international technology publication. It helps curious, technically engaged readers understand not only what changed in technology, but how it works, why it matters, what evidence supports the claims, and what may happen next.

The product must feel like a serious editorial publication rather than a generic blog, news aggregator, or software landing page.

## 2. Audiences

Primary audiences:
- Technology professionals, developers, engineers, researchers, and technically curious readers.
- Readers who want context and explanation in addition to breaking headlines.
- International readers accessing the publication on mobile and desktop.

The first release must not assume a single country, device, or level of technical expertise. Explain specialist terms without diluting technical accuracy.

## 3. Editorial coverage

Core topics:
1. AI & Machine Learning
2. Cybersecurity & Privacy
3. Software & Development
4. Cloud & Infrastructure
5. Hardware & Devices
6. Internet & Networks
7. Digital Policy & Society

Content formats:
- News
- Analysis
- Explainers
- Guides and tutorials
- Reviews
- Research briefs
- Opinion

## 4. Product principles

- Editorial clarity before visual effects.
- Fast, readable pages on mobile connections.
- Accessible interactions and semantic content.
- Privacy by default and data minimization.
- Searchable, indexable, canonical content.
- Progressive enhancement: reading must work without optional JavaScript.
- Honest feature states: never show a control that does not work.
- Explicit distinction between local browser features and account-backed features.

## 5. MVP scope

### Publication
- Homepage with editorial lead, latest stories, selected sections, and clear topic navigation.
- Article detail pages with title, summary, author, dates, reading time, body, media, sources, and related stories.
- Category and tag archives.
- Author pages and essential static pages.
- Search covering the same published content source used by navigation and archives.
- RSS, sitemap, robots.txt, canonical URLs, and social metadata.

### Reader experience
- Light and dark themes.
- Responsive navigation and accessible search.
- Article table of contents where headings justify it.
- Reading progress indicator.
- Adjustable article font size from the sticky global header using exactly A− and A+ controls: 16px–28px in 1px steps, default 18px; no reset or current-value display.
- Persist font-size preference in versioned browser-local storage across reloads and article navigation; validate stored values and degrade gracefully when storage is unavailable.
- Advanced Listen to Article experience with browser speech first and optional generated narration later; see [Advanced TTS](ADVANCED_TTS.md).
- Account-backed Like, Save and author Follow actions through EmDash sign-in, with a signed-in My Library and public aggregate counts where implemented; see [Reader Engagement](READER_ACCOUNTS_AND_ENGAGEMENT.md).
- Article-level Share button above the article body: share the article title and canonical URL.
- Floating toolbar on text selection inside the article body: exactly Copy and Share. Copy acts only on the selected text; Share acts on the selected text with the article URL as context where supported.
- No separate Copy Article / Copy Full Article action in the current scope.
- Print stylesheet.
- Installable PWA with tested standalone navigation and explicit offline behavior.

### Editorial operations
- Structured article fields and author attribution.
- Draft, review, scheduled/published states where supported by the chosen CMS.
- Source/reference entry and correction/update fields.
- Media alt text, captions, credits, and focal point where supported.
- Preview workflow that does not expose drafts to public search engines.

## 6. Out of scope for initial release

Unless separately approved:
- Public comments and threaded discussions (deferred; do not render public comment forms in the initial release).
- Personalized feeds and behavioral recommendation engines.
- Paid subscriptions and paywalls.
- Additional ad networks or monetization systems beyond the specifically planned Google AdSense integration, unless separately approved.
- Native iOS/Android applications.
- Automated AI-generated publishing without human editorial review.

## 7. Non-functional requirements

### Performance
- Prioritize Core Web Vitals and real-user performance.
- Avoid shipping large client-side bundles for static editorial pages.
- Optimize responsive images, fonts, and third-party scripts.
- Cache public content safely; do not cache authenticated editorial sessions as public content.

### Accessibility
- Target WCAG 2.2 AA.
- Keyboard operation, visible focus, semantic landmarks, meaningful headings, sufficient contrast, and reduced-motion support.
- Screen-reader labels and state announcements for interactive controls.

### SEO and discovery
- One canonical URL per article.
- Valid structured metadata where applicable.
- XML sitemap and RSS feed.
- Search results, previews, and drafts must not leak unpublished content.

### Reliability
- Build must fail on broken links or type errors where tooling supports it.
- Document backup, restore, rollback, and deployment procedures before production launch.

## 8. Success measures

Use privacy-conscious, aggregated measures:
- Successful article loads and reading engagement.
- Search usage and search-result usefulness.
- Newsletter consent and confirmed subscriptions if newsletter is enabled.
- PWA installation/launch health where measurable without invasive tracking.
- Core Web Vitals and accessibility defects.
- Editorial correction rate and time to correct material errors.

Do not optimize solely for page views or time-on-page. Do not introduce invasive tracking to measure these indicators.

## 9. Release acceptance

A feature is not complete because its UI exists. It must:
1. Work on supported mobile and desktop browsers.
2. Be keyboard and screen-reader usable.
3. Have loading, empty, success, and failure states as relevant.
4. Preserve privacy and avoid false claims about persistence.
5. Pass automated checks and documented manual QA.
6. Be verified on the deployed environment before being called live.

## 10. Open decisions

The following require confirmation or technical verification before implementation:
- Final CMS and hosting architecture.
- Whether search is static, indexed, or service-backed.
- Generated-audio provider selection, if/when Phase 2 is approved; Phase 1 browser SpeechSynthesis is the initial implementation direction.
- Newsletter provider and data-processing terms.
- Analytics provider or no analytics.
- The implementation now uses account-backed Likes, Saves and Follows. These depend on the separate MRKRN D1 engagement migration; verify migration state against each target before release.
- Final logo source files, typefaces, and approved color tokens.

## 11. Advertising, structured data, and AI-assisted editorial work

### Advertising and Google AdSense
Google AdSense is approved as a planned monetization integration, subject to account eligibility, publisher approval, policy compliance, and production verification. It must be configurable and disabled until valid configuration and required consent behavior are in place. Advertising must not compromise editorial independence, usability, accessibility, privacy, or performance. See [Advertising and Google AdSense](ADVERTISING_AND_ADSENSE.md).

### Structured data
Structured data is a required SEO capability. Use Schema.org JSON-LD generated from verified page/content data, matching visible content. The planned graph includes Organization, WebSite, WebPage, Article/BlogPosting or NewsArticle when editorially accurate, Person, BreadcrumbList, and CollectionPage where appropriate. See [Structured Data](STRUCTURED_DATA.md).

### AI-assisted editorial workflows
AI provider configuration and optional AI-assisted editorial tools are in scope for a controlled phase. AI may assist research organization, outlines, drafts, summaries, metadata suggestions, and translation drafts. AI output must remain unpublished until a named human editor verifies factual claims, sources, rights, language, and editorial standards. Unattended publishing is out of scope. See [AI Editorial Assistance](AI_EDITORIAL_ASSISTANCE.md).

## 12. Brand identity requirements

**Color decision:** MRKRN remains an orange brand. The approved brand orange is `#FF4500`; it is a permanent identity color, not a tentative accent. Near-black, white, and neutral grays are supporting colors. Maintain accessible contrast in both light and dark themes without removing orange from the identity.

The visual identity uses two approved logo concepts with a fixed placement hierarchy:

- Concept one is the primary website identity and is used in the global website masthead/header and wide editorial placements.
- Concept two is reserved for social-media profiles, square avatars, and other square placements.
- The two concepts must read as one coherent MRKRN identity, with shared custom lettering and visual DNA.
- The handwritten/brush expression must be developed into a distinctive, recognizable proprietary brand mark. It must not look like a generic handwriting font or an ordinary personal signature.
- Keep `MRKRN` legible and recognizable; do not create unrelated alternative logos or detached symbols without approval.
- Production artwork, exports, and responsive-size validation remain pending until completed and reviewed.

See [Brand Identity](BRAND_IDENTITY.md) for the authoritative identity specification and [Design System](DESIGN_SYSTEM.md) for UI usage rules.

## 13. Global site frame requirements\n\nThe approved header, footer, browser chrome, brand lockup, responsive utility controls, and theme behavior are consolidated in [Approved Experience Baseline](APPROVED_EXPERIENCE_BASELINE.md) and detailed in [Site Chrome](SITE_CHROME_AND_SOCIAL_LINKS.md). Those documents are authoritative for visual and interaction details.\n\n## 14. Desktop article layout

The desktop article page follows the verified Trek Pixels article composition as a layout reference, adapted to MRKRN's own brand, typography, and product requirements. This is a design specification, not a claim that the page is already implemented.

- At widths of 1100px and above, use a three-column article-reading grid: left metadata rail, central article column, and right table-of-contents/context rail.
- Target a central reading width of approximately 36rem; use a narrow left rail around 9rem and a right rail around 10rem, with responsive gutters. Preserve the central column's readable minimum width.
- Put the article introduction (breadcrumb/category, tags, headline, summary, author/date/read-time metadata) above the hero and body in a wide centered frame.
- Put article actions (Listen, Share, Like, Save) below introduction metadata. Font controls are in the shared sticky header beside branding, not duplicated in article content.
- Use a wide featured image/video around a 2:1 aspect ratio, with responsive behavior and complete alt text/caption/credit metadata.
- The left metadata rail contains author attribution, publication date, and reading time; it may remain sticky during desktop reading.
- The center column contains the article body and related reading flow, using Source Serif 4 for body copy, Plus Jakarta Sans for headings and interface, and JetBrains Mono for code.
- The right rail contains a TOC generated from real H2/H3 headings and optional relevant sidebar modules. It may remain sticky and scroll internally if taller than the available viewport. Hide the TOC when there are no meaningful headings.
- At narrower widths, progressively collapse the rails into the single-column reading flow. Never force horizontal scrolling or sacrifice the article column's legibility.
- On mobile, keep article actions compact and discoverable; do not let sticky rails or overlays obscure reading.

The desktop arrangement is a structural reference, not a pixel-for-pixel copy of Trek Pixels. MRKRN retains its own orange #FF4500 identity, approved logo system, and editorial typography.


## 15. Homepage and reusable article-card requirements

The approved homepage order and responsive Latest Stories grid are defined in [Approved Experience Baseline](APPROVED_EXPERIENCE_BASELINE.md). The target is one Lead/Featured Story above Latest Stories, then topic sections, editorial collections, the configured newsletter invitation, and footer. Latest Stories uses three columns on desktop, two on tablet, and one on mobile. This grid is not the article page's separate three-column reading layout.

Trek Pixels is a reference for reusable article-card structure and behavior only. Do not copy its homepage hierarchy, branding, logo, palette, or CSS tokens.

## 16. Browser, article-author, and backend appearance requirements

Use [Approved Experience Baseline](APPROVED_EXPERIENCE_BASELINE.md) as the source of truth for browser theme color, scroll progress, site title/description/favicon behavior, author avatar initial and date format, Follow-to-newsletter behavior, and backend Appearance/Site Identity controls. Detailed reader interactions remain in [Article Experience](ARTICLE_EXPERIENCE.md); backend customization requirements remain in [Admin Customization](ADMIN_CUSTOMIZATION.md).

Astro/EmDash application source and native MRKRN plugins are present on the active design branch. Source presence is not runtime or production verification; consult the [Implementation Audit](IMPLEMENTATION_AUDIT.md) and [Roadmap](ROADMAP.md) for implementation boundaries and release gates.
