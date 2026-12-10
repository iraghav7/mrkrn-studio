# Progressive Web App (PWA)

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Current source:** `../public/site.webmanifest`, icon assets, `../public/service-worker.js`, and `../src/layouts/Base.astro`. Source presence does not certify browser/device or production behavior.

The current icon set includes SVG and PNG PWA icons, a circular maskable icon, `favicon.svg`, multi-resolution `favicon.ico`, `favicon-32.png`, and `apple-touch-icon.png`. The global head references the browser and Apple icons; `site.webmanifest` references the app icon variants. `service-worker.js` precaches icon assets and uses a versioned cache. Inspect these source files before updating the list.

## 1. Goals

- Installable on supported browsers and devices.
- Reliable launch after installation.
- All navigation and internal links work in browser and standalone modes.
- Correct app name, theme colors, start URL, scope, and icon declarations.
- Safe offline behavior without presenting stale or unavailable content as current.
- Predictable service-worker updates and cache invalidation.

## 2. Manifest requirements

Verify:
- `name` and `short_name`.
- `start_url` and `scope` match the deployed route structure.
- `display` is selected deliberately (normally standalone for app-like launch).
- Set manifest/browser `theme_color` to MRKRN's approved permanent orange `#FF4500`; choose `background_color` separately for the app launch surface.
- PWA and app icons must use the approved MRKRN circular icon direction documented in [Brand Identity](BRAND_IDENTITY.md); do not use either full wordmark lockup as a favicon or force the social logo into an icon without an approved compact mark.
- Icons include suitable sizes and MIME types.
- A maskable icon is declared with the correct purpose when a maskable asset is provided.
- Manifest is served with an appropriate content type.

Do not declare icon files that do not exist. Do not treat a square regular icon as maskable without checking safe-zone composition.

## 3. Service-worker and cache strategy

Define cache classes before implementation:
- Versioned static assets: long-lived cache where filenames are content-hashed.
- Public HTML: network-first or another deliberate freshness policy with a safe fallback.
- Images/media: cache according to size and licensing constraints.
- CMS/admin/preview/authenticated responses: never place private responses in a shared public cache.
- Search/API responses: cache only after publication and freshness rules are understood.

The service worker must:
- Use versioned cache names.
- Remove obsolete caches safely during activation.
- Avoid caching failed/private/draft responses.
- Handle navigation fallback deliberately.
- Provide a clear offline page or message.
- Avoid claiming that every article is available offline.
- Support a tested update/reload path.

## 4. Standalone-mode navigation

The installed experience must preserve:
- Primary navigation and all category destinations.
- Search entry point.
- Footer and policy links.
- Article links and deep links.
- Back/forward navigation and refresh.
- Access to installation-related help where appropriate.

Do not hide navigation simply because the app is installed. If an install prompt is no longer relevant in standalone mode, remove only that prompt—not navigation or other site controls.

## 5. Investigation and test checklist

1. Test the normal browser view at the same viewport size as the installed app.
2. Install and launch from the home screen/app launcher.
3. Compare header, menu, footer, and links.
4. Inspect `display-mode: standalone` CSS and runtime branches.
5. Check whether install-state detection hides the wrong element.
6. Inspect service-worker cache contents and lifecycle.
7. Test direct navigation, refresh, back/forward, and deep links.
8. Test Android Chrome and desktop Chromium separately.
9. Validate manifest URL, scope, start URL, icons, and maskable declarations.
10. Test update while an older version is open.
11. Test offline access to cached and uncached articles.
12. Test that drafts and admin pages are never cached publicly.

## 6. Current source implementation

- `public/site.webmanifest` defines the app name, scope, start URL, standalone display, theme colors, and icon declarations.
- `public/pwa-icon-192.svg` and `public/pwa-icon-512.svg` provide scalable app marks; `public/pwa-icon-maskable.svg` is a separate maskable asset.
- `public/service-worker.js` uses versioned page/asset caches, removes older MRKRN caches on activation, uses network-first navigation with an offline fallback, and avoids CMS/admin/auth/search/preview paths.
- `public/offline.html` provides an explicit offline state.
- `Base.astro` registers the worker on HTTPS and displays the browser install prompt only when `beforeinstallprompt` is available; it removes the prompt after `appinstalled` and in standalone mode.

Browser APIs intentionally do not expose a universal installed/uninstalled flag to ordinary browser tabs. The UI therefore relies on `appinstalled`, standalone display mode, and the browser's next `beforeinstallprompt` event rather than guessing install state.

## 7. Acceptance criteria

- All primary navigation destinations remain reachable after installation.
- Deep links open the correct article in standalone mode.
- Refresh and browser history work.
- Manifest and all declared icons are valid.
- Offline messaging is explicit when content is unavailable.
- No stale cache hides current navigation or assets.
- Service-worker updates do not strand users on a broken mixed version.

Do not assume the manifest alone causes a missing link. Reproduce and inspect DOM, responsive styles, standalone styles, install-state logic, and service-worker lifecycle before changing code.
