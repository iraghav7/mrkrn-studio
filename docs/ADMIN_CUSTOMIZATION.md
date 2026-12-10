# Backend Appearance and Brand Customization

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Status:** Product and implementation specification  
**Scope:** Authenticated administration of MRKRN's public-facing identity and appearance  
**Implementation status:** The `MRKRN Appearance` native EmDash plugin now provides a comprehensive zero-code Appearance Studio (`src/plugins/admin/AppearanceSettingsPage.tsx`) backed by `src/plugins/appearance.mjs`, `src/utils/theme-settings.mjs`, and `src/utils/brand-svg.mjs`:
- **Auto Logo & Transparent Favicon Studio:** Supports `none` (text-only), `circle`, `rounded`, `square`, `hexagon`, `diamond`, and `shield` shapes; auto-split from site name; independent badge/wordmark/hover/accent colors; automatic transparent SVG favicon at `/api/brand-favicon.svg`.
- **Per-Field Typography & Google Font Loader:** Global presets, master font override, plus 6 individual per-area pickers (Logo Badge, Logo Wordmark, Header/Nav, Headings, Body/Post Prose, Footer) with automatic Google Fonts `<link>` injection.
- **Header Menu Shape & Highlight Modes:** Configurable item shapes (`pill`, `rounded`, `square`, `underline`, `none`), highlight fills (`semi` with `5%`–`60%` opacity slider, `solid`, `outline`, `ghost`), and menu text/background overrides.
- **Global Surfaces, Primary Buttons & Feature Toggles:** Light/Dark surfaces, text (`>= 4.5:1` WCAG AA), muted text, borders, heading colors, global `.btn` colors, optional Download CTA link, Liquid Glass & hover accent toggles, header search/theme/A−A+ controls, TTS/Share/Selection toolbar/TOC/reactions/Prev-Next/Latest/Popular article toggles, and archive sort/pagination settings.
- **Footer Builder & Social Links:** Alignment (`left`/`center`/`right`), layout (`stack`/`row`), page styles (`inline`/`pills`/`columns`), section ordering, sanitized `footerCustomHtml`, custom footer colors, RSS/page/social visibility, and editable social handles/URLs merged with EmDash Social settings.
- **Newsletter Texts & Colors:** All 7 newsletter strings (eyebrow, heading, description, placeholder, button label, consent label, privacy notice) and 6 color overrides, while keeping public signup gated on `newsletterEnabled && Boolean(ctx.email)`.
- **Inline Section Save Bars, Live Previews & Audit History:** Inline Save/Discard inside every card, Light/Dark responsive & context previews, plus 10-entry audit history and restore. See [Theme & Customization System](THEME_AND_CUSTOMIZATION_SYSTEM.md) for the complete technical reference.

**Decision source:** [Approved Experience Baseline](APPROVED_EXPERIENCE_BASELINE.md) defines approved public defaults. This document specifies the administrator controls needed to manage those defaults.

## 1. Goal

Allow authorized administrators to customize the public website's identity and appearance from the backend without editing source code. Settings must be centralized and consistent across the homepage, article pages, archives, and static pages.

## 2. Settings sections

### Brand identity
- Logo/wordmark asset upload and selection.
- Site/brand name text.
- Tagline text and show/hide control.
- Optional additional letters or text segments, including independently configurable text and color.
- Logo width/height constraints, alignment, and desktop/mobile variants where supported.
- Favicon and app-icon asset selection.

### Colors and typography
- Brand/accent color (default `#FF4500`).
- Individual wordmark/text-segment colors.
- Header surface and text colors.
- Search hover and keyboard-focus colors.
- Optional typography choices from the site's approved, locally available font set.
- Light/dark theme surface and text tokens.

### Header controls
- Global header layout: brand on the left; day/night toggle, configured download action, and search on the right.
- Enable/disable controls only when their behavior is implemented and configured.
- Configure accessible labels and action destinations where applicable.
- Control tagline visibility and responsive compact behavior.
- Apply the exact same global header configuration on homepage and article pages.

### Author byline
- Keep the complete author display name in the normal theme text color. Use the approved orange circular initial avatar as the accent; do not offer first-name text accent controls.

## 3. Admin interface behavior

- Group settings into clearly named sections and provide inline help and sensible defaults.
- Show live previews for desktop, tablet, mobile, homepage header, article header, and author byline. The current admin preview covers light/dark color samples only; responsive and page-context previews remain.
- Provide **Save/Publish**, **Cancel/Discard**, and **Restore Defaults** actions.
- Show unsaved-change state and confirmation before discarding.
- Validate required text, supported image formats and dimensions, color syntax, contrast, and configured URLs/actions before publish.
- Preview must not publish changes. Only an explicit Save/Publish action changes the public site.
- Show success/failure feedback and preserve unsaved values after recoverable errors.

## 4. Storage, permissions, and safety

- Store settings centrally in the backend/CMS configuration, not as duplicated hardcoded values in page templates.
- Restrict access using explicit administrator/editor capabilities. Public readers must never be able to modify site settings.
- Validate and sanitize all text and uploaded media; do not allow arbitrary HTML or script injection in logo/tagline fields.
- Validate URLs and allow only approved safe schemes.
- Keep an audit record of the actor, timestamp, and changed setting keys. Support restoring defaults and a previous saved configuration.
- Apply settings consistently after publish and invalidate relevant caches safely.

## 5. Accessibility and release checks

- Preserve semantic markup, accessible names, keyboard operation, visible focus, and sufficient contrast.
- Warn or block combinations that make the logo, controls, author name, or text unreadable in either theme.
- Verify previews at narrow mobile, tablet, desktop, and article-page layouts.
- Verify that changing a setting updates the homepage and article page identically.
- Verify that disabling an action removes its control and that enabling it requires a working configured action.

## 6. Implemented EmDash settings

The native `mrkrn-studio` plugin exposes its full schema and validated public subset through `src/plugins/appearance.mjs` and `src/utils/theme-settings.mjs`. Core safety rules:

- Optional Download destination allows `https:` or same-site `/path` URLs only; an empty destination hides `[data-site-download]`.
- `lightText` and `darkText` are verified for at least 4.5:1 WCAG AA contrast against `lightSurface` and `darkSurface`; invalid values fail validation safely.
- `footerCustomHtml` passes through an explicit allow-list sanitizer (`sanitizeFooterHtml()`) stripping `<script>`, event handlers, and non-HTTP(S)/`mailto:` URLs.
- Font inputs (`customFontFamily` and the 6 per-field font keys) pass character sanitization before building CSS custom properties or the Google Fonts stylesheet URL.
- Brand orange (`#FF4500`) remains the default accent preset and PWA `theme_color`, while administrators can customize light/dark accents, menu fills, buttons, footer, and newsletter colors from the Appearance Studio.
- Newsletter signup remains gated behind `newsletterEnabled === true && Boolean(ctx.email)`. External email delivery requires configuring an EmDash email provider and verifying opt-in/unsubscribe delivery in the target environment.

See [Theme & Customization System](THEME_AND_CUSTOMIZATION_SYSTEM.md) for the exact table of all keys, defaults, CSS variables, and route contracts.

The plugin public endpoint returns only a sanitized public subset and does not expose credentials or private admin state. Appearance settings support previews, save/discard/default behavior, change history and restore. Newsletter routes include double opt-in, duplicate-safe records, hashed time-limited confirmation tokens, POST confirmation/unsubscribe, and short-window hashed-IP rate limiting when request metadata is available. The admin UI supports subscriber management, CSV export, campaign composition, bounded batch delivery and campaign progress/history. Public signup remains disabled by default and requires a tested EmDash email provider, approved privacy copy and abuse controls. The Follow control is an authenticated author-engagement feature, not newsletter signup. Built-in EmDash General, Social and SEO settings remain authoritative for site identity, logo, favicon, social profiles, public URL and SEO defaults. External email delivery has not been verified by source review alone.

## 7. Remaining admin requirements

- Responsive previews for desktop/tablet/mobile and page-context previews for homepage/article/author states.
- Logo, favicon, touch-icon, and social-image upload/selection controls with dimensions and format validation.
- Verify save/restore behavior under concurrent edits and add a clear unsaved-state warning before navigation.

## 8. Defaults

- Brand orange: `#FF4500`.
- Header brand position: left.
- Header utility actions: right (day/night, configured download, search).
- Search hover/focus accent: `#FF4500`.
- Author avatar fallback: orange `#FF4500` circle with a white first initial; author display name uses the normal theme text color.
- Site name and tagline follow the approved MRKRN identity unless changed by an authorized administrator.

The implemented subset is listed in Section 6. Remaining responsive previews, media upload controls, and concurrent-edit handling are requirements only and must not be described as implemented.

## Author avatar and date display controls

- Author identity settings control the avatar fallback background (default `#FF4500`), initial foreground (default white), avatar shape, and optional author profile image.
- The author display name remains the normal theme text color. Do not offer or apply a first-name orange text accent as the default; the orange initial avatar is the accent shown in the approved reference.
- Date display defaults to the full English long-date format: weekday, month, day, year (example: `Sunday, July 12, 2026`). Weekday is computed from the publication date.
- Preview author rows and date metadata in both light and dark themes. Keep reading-time/date separators and compact byline formatting consistent with the approved reference.


## Homepage Builder

The admin navigation includes Homepage Builder. It stores a normalized list of enabled modules and display order. The homepage applies these settings to the published content modules; empty content modules remain omitted. It does not create posts or override publication status.
