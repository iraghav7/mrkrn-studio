# Design System

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Decision source:** [Approved Experience Baseline](APPROVED_EXPERIENCE_BASELINE.md) governs approved public-facing decisions. This document provides design-system implementation detail.\n\n## 1. Design intent

MRKRN should feel like a confident, independent technology publication: editorial, precise, contemporary, readable, and useful. Borrow interaction and usability lessons from other publications, but preserve MRKRN's own identity.

## 2. Brand foundations

- Brand: MRKRN
- The masthead wordmark has no visible tagline; the browser document title uses the configured EmDash Site Identity tagline dynamically.
- Descriptor: Independent Technology Publication.
- **Brand color: orange `#FF4500` (approved and permanent).** Orange is a defining identity color for MRKRN, not a provisional accent.
- Supporting surfaces: near-black, white, and neutral grays.
- Do not use accent color as the only indicator of state.

### Approved logo hierarchy

- **Primary website identity:** use selected logo concept one in the website masthead/header and wide editorial placements.
- **Social and square identity:** use selected logo concept two for social profiles, square avatars, and compact square placements.
- Both are one coordinated identity system, not separate brands. Preserve their shared custom letterform DNA, stroke character, weight, and proportions.
- The handwritten/brush treatment must be developed into a proprietary, recognizable MRKRN brand mark—not a generic handwriting font, casual signature, or decorative handwritten name.
- Maintain clear reading of `MRKRN`; distinctive silhouette and custom letterform details should support recognition without sacrificing legibility.
- Do not substitute a newly invented detached monogram or generic icon for either selected concept without approval.
- Use the correct lockup for the placement; do not squeeze the wide primary logo into square slots or use the square companion as the default website masthead.
- The repository now contains `public/mrkrn-logo.svg` and `public/favicon.svg`, plus PWA icon assets. Their existence is confirmed by the repository tree; final visual review, export completeness and real-device QA remain pending.

### Favicon and app-icon visual language

Follow the visual principle used by Trek Pixels: a bold orange circular field with a simple white letterform, using the same core brand orange (`#FF4500`) across the favicon and app/PWA icon family. This is inspiration only; MRKRN must have its own custom mark.

- Derive a compact MRKRN monogram/symbol from the brand identity; do not copy Trek Pixels' “T” or its artwork.
- Prioritize recognition at 16×16 and 32×32 pixels. Do not use the full wordmark or delicate brush lettering at favicon scale.
- Keep favicon, Apple touch icon, and PWA icon exports consistent; preserve the maskable safe area.
- Use approved orange `#FF4500` as the manifest/browser `theme_color`. Define `background_color` separately for the app launch surface.
- The current SVG assets establish the implemented mark direction. PNG/ICO/Apple touch exports and final real-device review remain checklist items where required by target platforms.

## 3. Design tokens

Implement semantic tokens rather than scattering raw values throughout components.

Token groups:
- Color: page, surface, elevated surface, primary text, secondary text, border, accent, focus, success, warning, danger.
- Typography: display, heading, body, UI, monospace; sizes, weights, line heights, letter spacing.
- Spacing: consistent scale for section gaps, card padding, inline spacing, and page gutters.
- Layout: content max-width, article measure, sidebar width, header height.
- Shape: border widths, radii, dividers.
- Elevation: restrained shadows and overlays.
- Motion: duration/easing and reduced-motion alternatives.
- Breakpoints: content-driven mobile, tablet, desktop, and wide layouts.

The current font families are configured in `astro.config.mjs`; inspect `src/styles/tokens.css` for the live tokens. JetBrains Mono is a design target but is not currently registered as a web font. Some spacing and responsive values remain implementation details to verify in browser testing.

## 4. Typography

**Approved typeface system**

| Role | Typeface | Approved weights | Usage |
|---|---|---|---|
| Editorial/body | **Source Serif 4** | 400, 600, 700; italic 400 where available | Long-form article body and editorial reading text |
| Headings/UI | **Plus Jakarta Sans** | 400, 500, 600, 700, 800 | Headlines, navigation, metadata, labels, buttons, and interface |
| Code/technical | **JetBrains Mono** | 400, 500 | Code blocks, inline code, and technical identifiers |

Implementation guidance:
- Define semantic font tokens for the three roles; do not scatter font-family declarations across components.
- Use Georgia/serif as the Source Serif 4 fallback, system sans-serif for Plus Jakarta Sans, and monospace for JetBrains Mono.
- Load only the weights/styles actually used and provide resilient fallbacks.
- Verify language glyph coverage, licensing, font loading performance, and rendering on target devices before release.
- Keep article measure comfortable on large screens, with generous body line height and clear paragraph spacing.
- Avoid excessive all-caps body text and overly tight tracking.

The selected families and role mapping are approved. Exact font sizes, line heights, and responsive scale remain implementation decisions and must be tested. The article reader's 18px default and 16–28px adjustable range remain governed by [Article Experience](ARTICLE_EXPERIENCE.md).

## 5. Layout and responsive behavior

- Mobile-first layout.
- Primary navigation remains usable at narrow widths.
- Article body takes priority over side modules on mobile.
- Sidebars may move below article content on small screens.
- Images preserve aspect ratio and reserve layout space.
- Controls must not overlap sticky headers, browser safe areas, or article text.
- Support browser zoom and text reflow.

## 6. Component inventory

### Global
Masthead, logo lockup, primary navigation, mobile menu, search control/dialog, footer, theme toggle.

### Editorial
Lead story, featured story, article card, compact story row, section heading, category label, author byline, date/reading-time metadata, pagination.

### Article
Breadcrumb, article header, hero media, source list, correction notice, disclosure, table of contents, reading progress, related stories, author card.

### Reader controls
TTS player, global A−/A+ font-size controls, Like, Save, Share, selected-text Copy/Share, print control. This is an experience inventory; consult [Features](FEATURES.md) for implementation status.

### Forms and utility
Newsletter form only when configured, contact form only when configured, empty state, error state, loading state, toast/status message, 404 page.

## 7. Interaction rules

- Use links for navigation and buttons for actions.
- All controls need visible hover, focus, active, disabled, and error states as applicable.
- Toggle controls must expose their state.
- Do not ship decorative controls that appear interactive.
- Avoid hover-only interactions.
- Provide reduced-motion behavior.
- Toasts must be perceivable without stealing focus.

## 8. Theme behavior

Light and dark themes must share semantic tokens and meet contrast targets independently. Respect system preference on first visit and allow a clear override. Persist a non-sensitive preference locally where supported.

## 9. Accessibility

Target WCAG 2.2 AA. Use semantic HTML, keyboard operation, visible focus, correct heading order, descriptive image alternatives, accessible names, sufficient contrast, and reduced-motion support. See [Accessibility](ACCESSIBILITY.md).

## 10. Quality bar

Before release, review the homepage, article, archive, search, and key controls at narrow mobile, tablet, laptop, and wide desktop sizes. Check long headlines, missing media, long author names, code blocks, tables, and empty content states.

## 11. Site frame: header, theme control, and footer

The detailed normative specification is [Site Chrome: Header, Footer, Theme, and Social Links](SITE_CHROME_AND_SOCIAL_LINKS.md).

### Header alignment
- Use a shared centered frame for the header and page content.
- The complete header brand lockup (logo plus “MRKRN” name) is one accessible, same-tab link to `/`. The logo mark is orange `#FF4500`; the wordmark text uses the normal primary text color. Provide visible keyboard focus.
- Desktop header is a three-zone flex layout: brand at inline-start, primary navigation in the middle, and utility actions at inline-end.
- Vertically center all zones. Push the actions group to the far edge with auto inline-start margin.
- Keep search, optional RSS, and the theme toggle in one consistently spaced actions group.
- At the mobile breakpoint, keep brand and actions on the first row and move navigation to a full-width following row. Search must remain discoverable through a compact control.
- Do not allow wrapping, long labels, or controls to create horizontal overflow.

### Theme control placement
- The light/dark toggle belongs in the global header actions, on desktop and mobile; it does not belong in the footer.
- Use an accessible sun/moon icon button with an accurate action label and exposed state.
- Respect system preference until a reader chooses a theme. Persist the explicit choice and avoid first-paint theme flashing where the rendering architecture permits.

### Footer
- Use a centered footer frame with separate page-link, social-icon, and copyright rows, separated by whitespace rather than divider lines.
- Keep the footer on the normal theme surface (white in light theme); never use a full-orange fill, decorative border frame, orange separator rule, or divider line.
- Use orange `#FF4500` for footer text links. Render social SVG icons without decorative circular borders or button frames; give every link an accessible name and visible keyboard focus.
- The `MRKRN` brand name in the copyright line links to `/` in the same tab. Generate the year dynamically using `Copyright © {year} MRKRN. All rights reserved.`
- Page links and social controls wrap cleanly on narrow screens. Omit empty rows.
- Social destinations are complete validated HTTPS URLs and must be preserved; never rebuild them from slugs or usernames.
- Do not place a theme toggle in the footer.


## 12. Article-card component visual contract

The reusable MRKRN article cards follow the verified structure of Trek Pixels' src/components/PostCard.astro, while using MRKRN design tokens and brand identity.

- **Standard grid card:** vertical layout; inset 16:10 featured image with rounded corners; neutral themed surface and restrained card shadow; compact date/reading-time metadata; clear headline; optional two-line excerpt; byline; up to two tag chips. Keep image/title navigation and focus indication accessible. Any hover image scale must be subtle and have a reduced-motion-safe fallback.
- **Featured story card:** desktop split layout, media column around 1.2fr and content around 1fr; media around 4:3; larger headline, metadata, excerpt up to three lines, byline/tag footer, and Read article affordance. At 900px and below, stack media above content and change media to 16:9.
- **Row card:** compact text-plus-thumbnail layout reserved for archive/list pages, not the default homepage latest-story grid.
- Cards must support missing images with a designed placeholder, responsive image sizes, preserved focal point, useful alt text, canonical links, semantic heading levels, and visible keyboard focus.
- Use MRKRN's #FF4500 identity accent and semantic light/dark theme tokens. Do not reuse Trek Pixels' palette, logo, or CSS variables.

The reference is the component's content hierarchy and responsive behavior, not a pixel-perfect visual clone.


## Browser theme and reading progress

- Use the permanent brand orange `#FF4500` as the browser `theme-color`. On supported Android browsers, this should color the browser's top/status/address-bar area orange, as in the approved mobile reference; browser rendering remains user-agent controlled.
- Keep browser chrome color distinct from the website header's own light/dark surface tokens.
- Use a thin fixed scroll-progress indicator at the top of the website viewport, filled with `#FF4500` in proportion to page scroll progress.
- Avoid layout shift and safe-area/control overlap; respect reduced-motion preferences. See [Site Chrome](SITE_CHROME_AND_SOCIAL_LINKS.md) for acceptance criteria.


### Article author row and Follow control

- Use a horizontal author row beneath article metadata: circular or appropriately cropped author image, author display name, and a high-contrast pill-shaped **Follow** button at the opposite edge, matching the supplied mobile article reference.
- Keep the author name visually distinct and link it to the author archive/profile when available.
- The Follow button opens the newsletter subscription dialog/panel; style the control as an entry point to newsletter signup, not as a persistent followed toggle.
- Ensure the row wraps or stacks cleanly on narrow screens without clipping the author name or button. Provide visible focus, accessible names, and touch-friendly target sizes.

### Header utility alignment and search hover

- Header layout: logo lockup on the left; day/night theme toggle, download action, and search control grouped on the right.
- Keep all items vertically centered with consistent spacing and touch-friendly hit areas. Primary navigation remains distinct and must not force horizontal overflow.
- Search has visible default, hover, focus-visible, active, and disabled states. Pointer hover uses MRKRN orange `#FF4500`; keyboard focus receives a similarly clear visible treatment. Search must remain usable on touch devices without hover.
- Only show the download icon when its action is implemented and clearly labelled accessibly.

### Author byline identity

Follow [Approved Experience Baseline](APPROVED_EXPERIENCE_BASELINE.md): use an author photo when configured; otherwise use a circular orange `#FF4500` avatar with a white first initial. Keep the author name in the normal theme text color.

### Reference-matched author avatar and publication date

- Author avatar fallback: circular brand-orange `#FF4500` background with the author's first initial in white. Prefer the configured author photo when available; use the initial only as the fallback.
- Render the author display name in the normal primary text color in both themes. Do not apply the orange first-name text treatment; the orange avatar is the author identity accent.
- Article author row: avatar and author name at the left, outlined pill-shaped Follow action at the right.
- Publication date format: full English weekday, full month, day, four-digit year (example: `Sunday, July 12, 2026`). Compute from the real publication date.
- Article metadata: `4 min read · Sunday, July 12, 2026`. Compact byline: `By Raghav · Sunday, July 12, 2026`.
- Use the same date and author treatment on article pages and story cards; verify both light and dark themes.
