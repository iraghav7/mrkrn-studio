# Site Chrome: Header, Footer, Theme, and Social Links

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Status:** Approved design and behavior specification  
**Reference:** Trek Pixels repository implementation, especially `src/layouts/Base.astro` and `src/styles/theme.css`. This document adopts its layout principles, not its brand assets or known defects.  
**Implementation status:** Shared header/footer, theme toggle, search, browser theme-color, and progress indicator are present in source. Download is exposed through the MRKRN Appearance plugin settings; social icons render from configured EmDash Social profiles. Final artwork and actual configuration remain to be supplied and verified.

**Decision source:** [Approved Experience Baseline](APPROVED_EXPERIENCE_BASELINE.md) governs approved visual decisions. This file provides detailed header/footer/theme/browser-chrome implementation and acceptance requirements.

## 1. Design objective

Create a consistent editorial site frame for MRKRN. The header must have deliberate horizontal alignment rather than a collection of controls that happen to sit in one row. The footer must feel like a designed closing section, not an unstyled list of CMS links.

MRKRN retains its own distinctive handwritten/brush-derived identity and permanent approved brand orange `#FF4500`. The approved website lockup is the orange circular mark containing white MR, followed immediately by KRN in the primary text color. Use this horizontal lockup in the masthead. Use the circular MR mark alone for favicon and square app/profile placements. Keep the approved orange #FF4500 and do not copy Trek Pixels' brand artwork.

## 2. Desktop header layout

Use one centered content frame shared with the main page grid. The header inner container is a three-zone flex layout:

1. **Brand zone — inline-start:** the complete MRKRN primary website logo lockup and readable “MRKRN” name are presented together as one coherent brand area. The logo is a single accessible same-tab link to `/`. Preserve intrinsic proportions and approved logo assets; do not use the square/social concept as the default masthead logo. Do not render a tagline or slogan in the brand zone.
2. **Navigation zone — middle:** primary navigation, vertically centered, with consistent gaps and clear current-page state.
3. **Actions zone — inline-end:** day/night theme toggle, configured download action, then search control. Keep this exact default order and push the group to the far edge. RSS, if enabled, is a separate secondary navigation destination and must not displace or reorder these three approved utility actions.

Requirements:
- Align all three zones on the same vertical center line.
- Use a shared max-width/frame and matching left/right rails for header and page content.
- Keep the header height stable; avoid wrapping navigation unexpectedly on desktop.
- Navigation may use compact spacing, but labels must remain readable and keyboard reachable.
- The current navigation item must be distinguishable without relying on color alone (for example, surface/border/weight plus accent).
- Use semantic navigation and a skip link.
- A sticky header may use a restrained translucent surface and backdrop blur, but content must remain legible and the effect must degrade gracefully where unsupported.
- Reserve header height for anchor scrolling and avoid content being hidden beneath a sticky header.
- Do not let long brand text, search, or utility controls force horizontal page overflow.
- Provide a visible keyboard-focus state and an accessible name for the homepage link. Do not create nested or overlapping click targets for the logo and name.

### Mobile logo selection

- Keep the primary website logo (concept one) as the default brand identity in the mobile header when it remains legible at the available width.
- If a compact logo treatment is required for a genuinely constrained placement, it must be an approved responsive adaptation of the same primary identity; do not automatically substitute the social/square concept unless that placement is explicitly a square avatar or square tile.
- Preserve clear space and intrinsic proportions. Never distort, redraw, or clip the lettering to force it into the header.

## 3. Mobile header layout

At the narrow-screen breakpoint (initial design target: 640px; verify against actual content and devices):
- First row: brand at inline-start; compact actions at inline-end.
- Second row: primary navigation spans the available width and is ordered after the first row.
- Search input may collapse to a clearly labelled search icon/button that opens a usable search route or dialog. Do not merely hide search on mobile.
- Navigation links may wrap to additional lines; maintain touch-friendly hit areas and consistent alignment.
- Keep the day/night toggle, configured download action, and search visible in the first-row actions where viewport space permits; retain the order and use compact accessible controls.
- Avoid sticky behavior if it causes the expanded two-row header to consume excessive viewport space; test and document the selected behavior.
- Respect safe-area insets, 200% zoom, long translated labels, and narrow devices.

## 4. Theme toggle

The theme control belongs in the **header actions**, not the footer.

Behavior:
- Use a compact icon button with sun/moon iconography; show the icon representing the available action or otherwise make the current state and action unambiguous.
- Provide an accessible name that changes with the action (for example, “Switch to dark mode” / “Switch to light mode”).
- Expose state programmatically, such as with `aria-pressed`, where the chosen interaction pattern supports it.
- First visit follows `prefers-color-scheme`; an explicit reader choice overrides the system preference.
- Persist only the non-sensitive theme preference. Use one documented source of truth and keep the first paint, server-rendered theme class, and client toggle synchronized to avoid flashing or contradictory state.
- If cookies are used for server-readable theme selection, define Path, SameSite, expiry, and Secure behavior correctly for production and local development. Do not copy a cookie implementation blindly.
- All semantic color tokens must work in both themes, including borders, focus rings, cards, article media surfaces, menus, form controls, and footer.
- Theme changes must not reload the page or reset reading position.
- Verify contrast independently in light and dark themes.

## 5. Footer layout

Build a minimal footer within the same centered frame as the page:
- Keep the footer background on the normal page surface (white in light theme); never use a full-orange footer fill.
- Place About, Editorial Policy, Contact, Privacy, and Terms as a centered, wrapping row of text links. Use orange `#FF4500` for these links; do not add decorative border frames, orange separator rules, or divider lines. Use whitespace for separation; if separators are used at all, they must be subtle and must not become border rules.
- Place configured social links in a separate centered row beneath the page links. Use recognizable inline SVG/platform icons without decorative circular borders or button frames. Each link needs a visible focus state and accessible name.
- Place copyright beneath the social row with restrained typography and adequate spacing. Format it as `Copyright © {year} MRKRN. All rights reserved.`; the year is generated dynamically, and the `MRKRN` name in this line links to `/` in the same tab.
- If no social links or footer pages are configured, omit the corresponding empty row and collapse its spacing.
- Keep the footer centered and readable on mobile; links wrap without clipping or horizontal scrolling.
- Do not put the theme toggle in the footer.

## 6. Social-link data contract

Treat each social destination as a complete external URL, not as a platform username or CMS slug.

Each configured link should contain:
- `platform`: stable platform key used only to select the icon.
- `label`: human-readable accessible name, e.g. “YouTube”.
- `url`: complete validated HTTPS URL, preserved as entered after safe URL parsing.
- Optional `enabled` flag.

Validation and rendering:
- Allow only approved `https:` destinations; reject `javascript:`, `data:`, malformed URLs, and unexpected schemes.
- Do not rebuild a supplied URL from its pathname, username, slug, or handle.
- Do not remove, decode, normalize away, or treat `@` as a route separator.
- Preserve URL path, query, and meaningful trailing slash when generating the anchor destination.
- External links opened in a new tab must use `rel="noopener noreferrer"`; add `me` only when the link is intentionally a verified identity link.
- Use the platform key for icon selection only; it must never rewrite the destination.

### YouTube handle requirement

A YouTube handle is a complete URL, for example:

`https://www.youtube.com/@direct`

The final rendered anchor must retain that exact handle path. It must **not** become `https://www.youtube.com/direct`, `/direct`, or a CMS-generated internal route.

Store the full URL in a URL-capable field or site configuration value. Do not pass it through a slug generator, page-ID resolver, or username-to-path formatter. If EmDash exposes a social-link field that rewrites `@` or converts URLs into internal paths, bypass that transformation with a verified raw URL field/configuration or a small server-side adapter. Do not claim this is an EmDash platform defect until the exact field behavior and generated HTML have been reproduced.

## 7. Content management and current social-link implementation

- Footer page links may be sourced from published page records, but their public URL must follow MRKRN's verified route policy. Do not assume a CMS page ID is the public slug.
- Social profiles are site-level settings, not editorial article content.
- **Current source behavior:** `src/layouts/Base.astro` reads username/path-like values from the EmDash `social` settings object and constructs platform URLs for X, GitHub, Instagram, Facebook and LinkedIn. YouTube preserves a leading `@` path. The helper rejects unsafe characters and dot-segment paths.
- Therefore, the current implementation does **not** accept arbitrary complete URLs as the stored value. It expects a platform profile identifier/path. Do not tell editors to paste a complete URL into these fields unless the source is changed and tested.
- **Desired future contract:** support full validated HTTPS URLs as values, so unusual profile URLs and platform-specific paths are preserved without reconstruction. Implement this only as a deliberate schema/UI change with validation and generated-HTML tests.
- Keep icon selection, accessible label and destination separate. Do not expose private configuration or credentials.

## 8. Acceptance tests

### Header
- [ ] Desktop: brand, navigation, and actions are vertically aligned in one row.
- [ ] Desktop: actions align to the far inline-end; header and page content share the same frame.
- [ ] Mobile: brand and actions share the first row; navigation appears on a following row.
- [ ] Mobile search remains discoverable and usable.
- [ ] Theme toggle remains visible in the header on desktop and mobile.
- [ ] Keyboard focus order follows visual order; skip link works.
- [ ] No horizontal overflow at 320px, 360px, 390px, tablet, laptop, and wide desktop widths.
- [ ] Long labels, zoom, safe areas, and system font scaling do not break alignment.

### Theme
- [ ] First visit follows system preference.
- [ ] Explicit selection survives reload and navigation.
- [ ] Theme is correct on first paint without a visible flash where technically possible.
- [ ] Toggle label/state is announced correctly to assistive technology.
- [ ] All components pass contrast checks in both themes.

### Footer and social links
- [ ] Footer page links, social row, and copyright are separately aligned and spaced; page links use the orange text-link treatment.
- [ ] Header logo mark is orange while the adjacent “MRKRN” wordmark remains primary text color; the combined lockup is one same-tab link to `/`.
- [ ] Footer copyright brand name links to `/`; copyright year is generated dynamically.
- [ ] Header/footer use normal theme surfaces, with no full-orange fill or decorative border/divider rules.
- [ ] Rows wrap cleanly on mobile and disappear when empty.
- [ ] Icons are consistent SVGs with accessible link names.
- [ ] Every external link resolves to the URL produced from the configured profile value; current settings expect platform identifiers/paths, not arbitrary full URLs.
- [ ] A YouTube handle such as `@direct` is preserved in the generated URL path (for example, `https://www.youtube.com/@direct`).
- [ ] Malformed profile values and unsafe path segments are rejected. Full-URL validation is a future enhancement, not current behavior.
- [ ] External links use safe target/rel attributes where applicable.

## 9. Verification evidence

A feature is not marked implemented or verified because this specification exists. Record the browser/device, viewport, route, test result, and relevant rendered HTML or screenshot when each acceptance test is completed.


## 10. Browser chrome color and scroll progress

- Set the document/browser theme color to the approved brand orange `#FF4500` using the appropriate theme-color metadata. On supported Android browsers, the browser's top/status/address-bar area should adopt the full orange treatment shown in the approved mobile reference screenshot; use white browser chrome foreground elements where the browser controls them.
- Keep the website's own page header separate from browser chrome. The browser theme color does not require the site header itself to be orange.
- Add a thin, fixed scroll-progress indicator at the very top edge of the website viewport. Its fill uses `#FF4500`, starts at zero, advances proportionally with document scroll progress, and reaches full width at the end of the page.
- The progress indicator must not cause layout shift, obscure interactive controls, or interfere with safe-area insets. Respect reduced-motion preferences and ensure it does not become the only way to understand page position.
- Browser chrome appearance is user-agent controlled. Verify on supported Android Chrome versions and document that exact rendering may differ across browsers, devices, and browser UI modes; do not promise identical behavior everywhere.

### Browser chrome and scroll acceptance tests

- [ ] On supported Android Chrome, the browser top area adopts the orange `#FF4500` theme color, matching the supplied reference as closely as the browser permits.
- [ ] The website's own header remains independently styled according to the site theme.
- [ ] Scroll progress begins empty, fills proportionally while scrolling, and reaches 100% at the document end.
- [ ] The indicator does not cause layout shift, overlap controls, or break safe-area handling.
- [ ] Browser fallback behavior is acceptable where theme-color metadata is ignored.

## Header brand/actions alignment and search interaction

- Place the complete MRKRN logo lockup at the **left side** of the header (inline-start).
- Place the utility controls together at the **right side** (inline-end), in this order: day/night theme toggle, download action, and search control. Keep consistent spacing, vertical alignment, and touch targets.
- The logo remains a single accessible link to the homepage. Preserve the approved logo lockup without a tagline.
- Keep primary navigation separate from the logo/actions alignment; on desktop it may occupy the space between them or a dedicated row when needed. On mobile, keep the logo left and compact utility controls right on the first row, with navigation/search presentation remaining usable without overflow.
- The search control must have a clear default, hover, focus-visible, active, and disabled state. On pointer hover, its icon/accent or control highlight changes to brand orange `#FF4500`; keyboard focus must receive an equally visible treatment. Do not make search discoverable only on hover.
- The download control must have an accessible name describing the actual download action. Do not show it unless the download feature is implemented and its purpose is clear.
- Keep the theme toggle accessible and available in both desktop and mobile header layouts.

## Author identity and date treatment

Follow [Approved Experience Baseline](APPROVED_EXPERIENCE_BASELINE.md): use the configured author photo or an orange `#FF4500` circular avatar with a white first initial; keep the author name in the normal theme text color. Dates use the full English weekday, month, day, and year.

## Backend appearance and header settings

- Provide an authenticated backend **Appearance / Site Identity** settings screen with editable controls for the global header and brand lockup. These settings apply consistently to the homepage, article pages, archives, and static pages.
- Expose controls for logo asset, brand/site name text, legacy tagline text (not rendered in the masthead), optional additional lettering/wordmark text, logo/tagline visibility, and permitted logo layout/size settings. The browser document title reads the EmDash Site Identity tagline dynamically. Text and logo changes must update the public site consistently.
- Expose color controls for brand/accent, logo text segments, header surface/text, search hover/focus, and author avatar initial colors. Include the approved defaults and a restore-defaults action.
- Expose header utility controls to enable/disable and configure the day/night toggle, download action, and search control, including their labels/accessible names and ordering where appropriate. Do not allow enabling an action whose destination or behavior is not configured.
- Provide a live preview for desktop, tablet, mobile, and article-page header contexts, plus Save/Publish and Cancel/Discard actions. Show validation errors before publishing.
- Validate color values, contrast, text length, image format/dimensions, and safe URL/action configuration. Warn on low contrast and prevent inaccessible combinations from being published unless an explicit accessible override is supported and reviewed.
- Restrict these settings to authorized administrators/editors with the appropriate capability. Record who changed settings and when; provide rollback or restore-defaults behavior.
- Settings must be stored centrally and rendered consistently across public routes. Do not hardcode separate header values in individual page templates.

## Author avatar and publication date presentation

- Use a circular `#FF4500` avatar with a white first initial as the author fallback when no profile photo is configured.
- Keep the author name itself in the normal primary text color; do not color the first/given name orange. Preserve the complete verified author name for accessibility and profile linking.
- Format dates as a full English long date (weekday, month, day, year), for example `Sunday, July 12, 2026`. Compute the weekday from the real date.
- Article metadata uses reading time, a middle dot, then the date. Compact bylines use `By [Author Name] · [Full date]`.
- Apply the same rules in light and dark modes and across all public page types.
