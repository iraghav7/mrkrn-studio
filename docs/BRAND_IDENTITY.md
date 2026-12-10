# Brand Identity

## Name and positioning

- Brand: **MRKRN**
- Domain: https://mrkrn.com
- Masthead tagline: **None**; use the MRKRN wordmark without a slogan. The browser document title reads the optional tagline from EmDash Site Identity dynamically.
- Positioning: independent international technology publication.

## Approved logo system

The primary lockup is a circular orange MR mark followed immediately by KRN:
- Solid brand-orange circle `#FF4500`.
- White MR lettering inside the circle.
- KRN immediately to the right, in the normal primary text color.
- Keep the mark and wordmark on one baseline, preserve clear space, and do not distort/crop.
- Use the horizontal lockup for wide placements. Use the compact circular MR mark for favicon and square app/profile contexts.
- Do not add a slogan or tagline beside the logo lockup.

Source SVG assets: `public/mrkrn-logo.svg` (horizontal lockup) and `public/favicon.svg` (circular mark). These files exist in the reviewed branch; visual approval at all device sizes remains a separate QA task.

## Typography — configured versus desired

The current Astro font configuration loads:
- **Plus Jakarta Sans** as `--font-body` (400, 500, 600, 700).
- **Source Serif 4** as `--font-reading` (400, 500, 600, 700).

The design intent uses Plus Jakarta Sans for interface/headings and Source Serif 4 for long-form reading. The current configuration does **not** register JetBrains Mono as a web font. Technical/code text uses the CSS monospace fallback/token unless a future implementation adds a licensed, optimized font asset/provider. Do not claim JetBrains Mono is loaded until the configuration and rendered output prove it.

Check `astro.config.mjs`, `src/styles/tokens.css` and `src/styles/theme.css` before changing font roles or variable names.

## Color direction

- Permanent brand orange: `#FF4500`.
- Supporting palette: near-black, white and neutral grays.
- Orange is used for the mark, links and relevant accents; it does not replace normal light/dark surfaces.
- Header/footer backgrounds use theme surfaces; avoid full-orange fills and decorative orange frames/dividers.
- Validate contrast in both themes. The Appearance plugin validates configured text/surface contrast for its supported color settings.

## Favicon and app icons

The repository includes SVG favicon and PWA icon assets, including a separate maskable icon. The manifest and icons must be checked for actual dimensions, MIME type, safe area and supported browser behavior. Do not claim PNG/ICO or Apple touch exports exist unless those files are added and verified.

## Asset checklist

- [x] Horizontal SVG logo lockup exists.
- [x] Circular MR favicon SVG exists.
- [x] PWA manifest and SVG app icons exist.
- [x] Separate maskable SVG exists.
- [ ] PNG/ICO favicon exports and Apple touch/raster exports, if required by the launch target.
- [ ] Final light/dark visual QA at real browser/device sizes.
