# MRKRN — Approved Website Experience Baseline

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Status:** Approved product/design baseline  
**Scope:** Public homepage, global header, browser identity, article pages, author presentation, newsletter entry points, and backend appearance settings  
**Implementation status:** Source is on the `main` branch; production behavior must be verified separately. See the [Project Reference](PROJECT_REFERENCE.md) for current code paths and [Implementation Audit](IMPLEMENTATION_AUDIT.md) for evidence.
**Brand:** MRKRN  
**Public tagline:** Read dynamically from EmDash Site Identity settings when configured.
**Permanent brand orange:** `#FF4500`

This is the single source of truth for the approved experience decisions captured in the supplied reference screenshots and subsequent user confirmations. If an older paragraph in another document conflicts with this baseline, this baseline wins until the affected document is reconciled. Do not infer that any feature is implemented merely because it is specified here.

## 1. Global visual identity

- Use MRKRN's approved primary website logo/wordmark asset in the public site header. The square/social logo is reserved for square placements such as social profiles and avatars.
- The global header places the MRKRN logo lockup and the two article font-size controls on the left. The tagline is included in the browser document title when present in EmDash Site Identity; it is not hard-coded in the logo.
- The right side of the header contains the utility actions in this order: day/night theme toggle, configured download action, and search.
- Search uses brand orange `#FF4500` for pointer hover and visible keyboard focus. Hover is enhancement only; search remains discoverable and usable on touch devices.
- The header is shared across the homepage, article pages, archives, author pages, search, and static pages. Do not create a reduced or differently styled article-only header.
- Primary navigation remains a distinct navigation region and must not displace the left logo or right utility actions. On narrow screens, navigation may move to a second row.
- Header and footer use the normal theme surfaces, not a full orange fill. Orange is used as the brand/accent color, not as a blanket page background.
- Keep light and dark themes fully supported. The reader's theme preference must not alter the browser theme-color requirement below.

## 2. Browser chrome, title, description, favicon, and scroll progress

- Declare browser theme color `#FF4500` using supported theme-color metadata. On supported Android browsers, this should produce the orange browser top/status/address-bar appearance shown in the reference. Browser chrome is user-agent controlled; exact behavior varies by browser, device, and UI mode.
- Browser tab/document title is text, not favicon artwork. Build it dynamically from the configured EmDash site title, optional tagline and page-specific title using the shared title utility. Preserve the actual site description for SEO metadata.
- The meta description comes from the configured site description on the homepage and the page/article SEO description on internal pages, with a sensible documented fallback. Do not put a long description into the favicon.
- Favicon is a separate icon asset (approved brand mark); provide appropriate favicon sizes and touch/app icons where supported. A favicon cannot display the full site title or description as readable text.
- Backend Site Identity title, tagline, site description, favicon/icon assets and SEO defaults are separate values. Render the tagline in the shared browser title; do not substitute it for the SEO description.
- A thin fixed scroll-progress bar sits at the top edge of the website viewport, below/independent of browser chrome. It starts empty, fills in proportion to document scroll, and reaches 100% at the document end. Use `#FF4500`.
- Do not claim identical browser chrome behavior across all browsers. Include supported-browser verification.

## 3. Homepage hierarchy and responsive article cards

The homepage modules appear in this order:

1. Shared global header/masthead.
2. One prominent Lead/Featured Story.
3. Latest Stories.
4. Topic sections: AI & Machine Learning, Cybersecurity & Privacy, Software & Development, Cloud & Infrastructure, Hardware & Devices, Internet & Networks, Digital Policy & Society. Omit empty topics.
5. Editorial Collections: Analysis, Reviews, Guides, Explainers. These are editorial formats, not subject categories. Omit empty collections.
6. Newsletter invitation only when the internal newsletter workflow is configured and operational.
7. Shared footer.

### Latest Stories grid

- Desktop: three article cards in one row (three columns).
- Tablet: two columns.
- Mobile: one column.
- This grid rule applies to the homepage Latest Stories standard cards. It does not refer to the separate three-column desktop article-reading layout.
- Standard card: vertical tile, inset 16:10 media, rounded image, restrained surface/shadow, date and reading-time metadata, headline, optional excerpt clamped to two lines, author byline, and up to two tag links.
- Featured/Lead Story card: prominent visual treatment, desktop split media/content layout approximately 1.2:1 with 4:3 media; at 900px and below stack media above text and use 16:9 media.
- Archive/list row cards are not the default homepage Latest Stories layout.
- Preserve responsive image sizing, focal point, meaningful alt text, canonical links, semantic heading order, keyboard focus, and graceful no-image placeholders.

## 4. Article page

- Use the same global header, logo placement without a tagline, utility controls, browser theme color, and scroll-progress behavior as the homepage.
- Article introduction includes category/breadcrumb, headline, summary/dek when available, reading time, and publication date.
- Metadata date format: full English weekday, full month, day, four-digit year; example: `Sunday, July 12, 2026`. Compute weekday from the actual publication date; never hardcode example dates.
- Reading-time/date line format: `4 min read · Sunday, July 12, 2026`.
- Author row: circular avatar on the left, author display name beside it, and outlined Follow button aligned at the right.
- If an author profile image exists, use it. Otherwise show a circular `#FF4500` avatar containing the author's first initial in white. The author name itself stays in the normal primary text color in both themes. Do not color the author's first name orange.
- Compact byline format: `By [Author Name] · [Full weekday, month day, year]`.
- Follow is shown only after the MRKRN newsletter subscription interface and internal API are configured and verified. It opens the subscription UI; it does not silently create an author-follow state. The workflow must validate email, capture explicit consent, handle duplicate subscriptions, report API-confirmed success/failure, and explain unsubscribe. Until then, omit the Follow control.
- Article action controls (font size, listen, share, like, bookmark, TOC) are separate from the global header controls. Only show actions that are functional and whose status is honestly represented.
- Desktop article reading may use a three-column composition: metadata rail, central reading column, TOC/context rail. This is unrelated to the homepage three-card grid. Collapse progressively to one readable column on smaller screens.
- Article body typography: Source Serif 4; headings and UI: Plus Jakarta Sans; code: JetBrains Mono.

## 5. Author identity rules across the site

- Preferred avatar: verified author profile image.
- Fallback avatar: orange `#FF4500` circle with the first initial in white.
- Author display name: normal theme primary text color. Do not apply the earlier first-name-orange text treatment; the approved screenshot instead uses the orange avatar initial.
- Use the same avatar/name treatment on article pages, homepage cards, archives, related stories, and author listings.
- Preserve the full verified author name for accessibility and author profile links. Do not guess which name segment is the given name.

## 6. Newsletter contract

- Homepage newsletter module and article Follow action use the same internal newsletter subscription workflow/API.
- The Follow action opens the subscription UI; it is an entry point to newsletter signup, not a promise of following an author.
- The API contract, consent record, email validation, duplicate handling, success/error states, unsubscribe flow, rate limiting, privacy disclosure, and data retention must be specified before implementation.
- Do not claim subscription success until the internal API confirms it.
- Do not expose the newsletter form/Follow action as operational until the backend workflow is configured and tested.

## 7. Backend appearance and Site Identity controls

Provide an authenticated backend settings area for authorized administrators/editors. It must centralize settings rather than hardcoding separate values in page templates.

Required setting groups:
- **Site Identity:** title, tagline, site description, logo and favicon/touch icons are configured in EmDash. Public title composition is dynamic; do not hard-code identity strings.
- **Wordmark customization:** supported text segments/letters, their text and color, within the constraints of the approved logo asset/brand system. Do not distort or arbitrarily rebuild the official logo from text if the design requires an image asset.
- **Colors:** permanent default orange `#FF4500`, theme surfaces/text, header colors, search hover/focus, avatar fallback background/initial, and other approved design tokens.
- **Header controls:** day/night toggle, configured download action, search; visibility and accessible labels/order only where behavior is implemented and configured.
- **Author presentation:** avatar fallback color/initial color/shape and author image settings. Author name text defaults to normal theme text color.
- **Typography:** choices limited to approved, available font assets.
- **Metadata:** default SEO title/description templates and social preview assets.

Admin UX requirements:
- Live previews for desktop, tablet, mobile, homepage, article page, and author/byline states.
- Save/Publish, Cancel/Discard, Restore Defaults, unsaved-change indication, validation feedback, and clear success/failure states.
- Previewing does not publish. Only explicit Save/Publish changes public settings.
- Validate image formats/dimensions, safe URLs, color syntax, contrast, required fields, and action configuration.
- Restrict changes by role/capability; sanitize input; prevent arbitrary script/HTML injection; keep an audit trail and rollback/default restoration.
- Store settings centrally and apply consistently to all public page types.

## 8. Implementation and acceptance status

This document records approved intent only. Implementation must be verified in the actual application repository. Minimum acceptance coverage:
- Header parity on homepage and article pages in light/dark themes.
- Desktop/tablet/mobile header layout and no horizontal overflow.
- Search orange hover and keyboard-focus state; touch usability.
- Supported Android browser theme-color behavior and documented fallbacks.
- Scroll progress starts at 0, tracks scroll, reaches 100%.
- Homepage module order and Latest Stories 3/2/1-column breakpoints.
- Correct article date formatting and real weekday calculation.
- Author photo/initial fallback and normal-color author name.
- Follow/newsletter API success, failure, duplicate, consent, and unsubscribe paths.
- Backend preview/save/discard/defaults, permissions, validation, and consistent public rendering.

## 9. Related source-of-truth documents

- [Product Requirements](PRODUCT_REQUIREMENTS.md): product scope and acceptance outcomes.
- [Information Architecture](INFORMATION_ARCHITECTURE.md): routes, page types, and content hierarchy.
- [Brand Identity](BRAND_IDENTITY.md): official logo assets and identity hierarchy.
- [Design System](DESIGN_SYSTEM.md): tokens, typography, components, and accessibility.
- [Site Chrome](SITE_CHROME_AND_SOCIAL_LINKS.md): detailed shared header/footer/theme/browser-chrome implementation requirements.
- [Article Experience](ARTICLE_EXPERIENCE.md): article-specific layout and reader interactions.
- [Admin Customization](ADMIN_CUSTOMIZATION.md): backend settings behavior.
- [Content Model](CONTENT_MODEL.md): author, article, SEO, and publication-date data fields.
