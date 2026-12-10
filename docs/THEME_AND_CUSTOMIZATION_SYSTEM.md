# MRKRN Studio — Design, Settings & SEO System

**Source-checked:** 2026-12-09 · **Plugin ID:** `mrkrn-studio`

This guide documents the complete architecture of MRKRN's zero-code backend theme system, public frontend UI/UX design, permalink model, reader engagement features, and verification pipeline so any developer can understand and safely extend the project.

---

## 1. Architecture Overview

MRKRN separates presentation defaults, backend persistence, SSR theme resolution, and live browser synchronization across five focused modules:

| Layer | File(s) | Responsibility |
|---|---|---|
| Schema & validation | `src/utils/theme-settings.mjs`, `src/utils/theme-settings.d.mts` | Canonical `APPEARANCE_DEFAULTS`, color/WCAG contrast checks, URL safety, font validation, `sanitizeFooterHtml()`, `normalizeAppearanceSettings()`, `normalizeHomepageModules()` |
| Brand SVG & font catalog | `src/utils/brand-svg.mjs`, `src/utils/brand-svg.d.mts` | Logo/favicon badge shapes (`none`, `circle`, `rounded`, `square`, `hexagon`, `diamond`, `shield`), `CURATED_FONT_OPTIONS`, `extractGoogleFontNames()`, `buildGoogleFontsStylesheetUrl()`, `getLogoFontStacks()`, `renderFaviconSvg()`, `splitTitleToBrandParts()` |
| Native EmDash plugin | `src/plugins/appearance.mjs` | Single sidebar entry (`MRKRN Studio` at `/studio`), `settingsSchema`, plugin storage (`appearance_audit`, `subscribers`, `rate_limits`, `ads_txt_entries`, `ad_placements`, `campaigns`, `ai_usage`, `web_stories`), public & authenticated plugin API routes |
| Admin UI (React) | `src/plugins/admin/*.tsx` | `ThemeHubPage.tsx` (MRKRN Studio — 4 workspaces / 16 tabs), `AppearanceSettingsPage.tsx`, `SettingsAndSeoPanels.tsx`, `SeoStudioPanel.tsx`, `VisualStoriesStudioPage.tsx`, `HomepageBuilderPage.tsx`, `NewsletterSubscribersPage.tsx`, analytics/ads/AI panels |
| SSR loader | `src/utils/theme-settings-ssr.ts` | Server-side helper `getServerThemeContext(origin)` returning `{ theme, homepageModules }` for Astro templates and endpoints |
| Public shell & CSS | `src/layouts/Base.astro`, `src/styles/tokens.css`, `src/styles/theme.css`, `src/styles/prose.css` | Emits SSR `--mrkrn-*` CSS variables + attributes on `<html>`/`<footer>`, injects auto-generated Google Fonts `<link>`, syncs `publicSettings` client-side |
| Favicon endpoint | `src/pages/api/brand-favicon.svg.ts` | Dynamically renders a transparent-background SVG favicon using saved badge shape, letters, colors, and font stack |

### SSR + Client Hydration Data Flow

1. **SSR Render (`Base.astro`, `index.astro`, `PostDetail.astro`, `posts/index.astro`, `/api/brand-favicon.svg`)**:
   - Calls `getServerThemeContext(Astro.url.origin)` so initial HTML already has `--mrkrn-*` inline CSS variables, `data-font-preset`, `data-nav-shape`, `data-nav-fill`, footer `data-footer-*` attributes, header SVG logo, and dynamic `<link rel="stylesheet" data-mrkrn-google-fonts>` tags with zero Flash of Unstyled Content (FOUC).
2. **Client Sync (`Base.astro` inline `<script>`)**:
   - Fetches `/_emdash/api/plugins/mrkrn-studio/publicSettings` (and `/publicHomepageSettings` on `/`) so updates saved in Admin immediately sync to DOM variables, attributes, newsletter copy, and toggle visibility even on cached HTML.
3. **Important Plugin Reload Rule (`pnpm dev`)**:
   - Astro Vite HMR updates `.astro`, `.tsx`, and `.css` files immediately, **but EmDash registers `src/plugins/appearance.mjs` schemas and routes on server startup**. Restart `pnpm dev` whenever modifying `src/plugins/appearance.mjs` or `settingsSchema`.

---

## 2. Backend Theme & Customization Reference

All settings below live inside `APPEARANCE_DEFAULTS` (`src/utils/theme-settings.mjs`), are registered in `src/plugins/appearance.mjs`, and are editable without code changes at `/_emdash/admin/plugins/mrkrn-studio/studio`. Legacy saved records missing newer keys seamlessly merge with defaults in `normalizeAppearanceSettings()`.

### 2.1 Auto Logo & Transparent Favicon Studio

| Key | Default | Notes & Validation |
|---|---|---|
| `brandBadgeShape` | `"circle"` | `"none"` (Text Only) \| `"circle"` \| `"rounded"` \| `"square"` \| `"hexagon"` \| `"diamond"` \| `"shield"` |
| `brandBadgeText` | `"MR"` | 1–4 characters inside badge/favicon (`splitTitleToBrandParts()` auto-splits a site name into initials + wordmark) |
| `brandWordmarkText` | `"KRN"` | Up to 18 characters next to the badge (`""` renders icon-only) |
| `brandAccentColor` | `"#FF4500"` | Hex fill color for badge shape & `--mrkrn-brand-accent` (`--color-brand`) |
| `brandBadgeTextColor` | `"#FFFFFF"` | Hex color for badge/favicon letters. When `brandBadgeShape === "none"`, `resolveNoShapeTextColor()` automatically switches `#FFFFFF` to `brandAccentColor` so text stays visible on light headers |
| `brandWordmarkColor` | `""` | Optional hex (`""` = `currentColor`, auto-switching in Light/Dark mode) |
| `brandHoverColor` | `"#FF4500"` | Hex color for `--mrkrn-hover-accent` (`--color-hover`) across links, nav pills, and interactive hover accents |
| `brandLogoOpacity` | `100` | Integer `10`–`100` % controlling text-based auto SVG logo opacity (`--mrkrn-brand-logo-opacity`) in header & footer |
| `brandFaviconOpacity` | `100` | Integer `10`–`100` % controlling text-based auto SVG favicon opacity in `/api/brand-favicon.svg` |
| `autoFaviconEnabled` | `true` | Serves `<link rel="icon" type="image/svg+xml" href="/api/brand-favicon.svg?v=...">` with transparent outer background (disabled falls back to `/favicon.svg`, `/favicon-32.png`, `/favicon.ico`) |
| `logoMaxWidth` | `224` | Integer `80`–`280` px (`--mrkrn-logo-max-width`) |
| `faviconPackShape` | `"original"` | Crop mask for uploaded pack: `"original"` \| `"circle"` \| `"rounded"` \| `"square"` |
| `customLogoUrl`, `customFavicon32Url`, `customAppleTouchUrl`, `customPwa192Url`, `customPwa512Url`, `customPwaMaskableUrl` | `""` | Auto-generated PNG pack uploaded via `POST /_emdash/api/plugins/mrkrn-studio/uploadBrandPack` (`src/utils/brand-pack.ts` + `ctx.media.upload`), powering `<head>` icons, `/api/site.webmanifest`, and header/footer `<img>` logo |

Note: If an explicit **Site Logo** or **Site Favicon** media file is uploaded in built-in EmDash **Settings → General**, `resolveBlogSiteIdentity()` (`src/utils/site-identity.ts`) takes precedence; otherwise the uploaded Brand Pack assets apply, and clearing them falls back to auto-generated SVG letters.

### 2.2 Per-Field Typography & Automatic Google Fonts Loader

MRKRN supports **site-wide presets**, a **Global Master Font fallback**, and **6 independent per-element font pickers** (`FONT_FIELD_KEYS`).

| Key | Scope | CSS / SVG Target |
|---|---|---|
| `siteFontPreset` | `"default"` | `"default"` (`Plus Jakarta Sans` UI + `Source Serif 4` reading), `"modern-sans"`, `"editorial-serif"`, `"humanist"`, `"mono-tech"` |
| `customFontFamily` | `""` | Global fallback font stack (`--mrkrn-custom-font`), sanitized via `sanitizeFontFamily()` (max 80 chars, `/^[a-zA-Z0-9 ,\-'"_]+$/`) |
| `logoBadgeFontFamily` | `""` | Badge letters `<text>` & `/api/brand-favicon.svg` |
| `logoWordmarkFontFamily` | `""` | Header SVG wordmark `<text>` |
| `headerFontFamily` | `""` | `--mrkrn-font-header` (`.site-header`, `.site-nav`, header controls) |
| `headingFontFamily` | `""` | `--mrkrn-font-heading` (`h1`–`h4`, article/archive/section headings) |
| `bodyFontFamily` | `""` | `--mrkrn-font-body` & `--mrkrn-font-reading` (body text & `.prose`) |
| `footerFontFamily` | `""` | `--mrkrn-font-footer` (`.site-footer`) |

- **`CURATED_FONT_OPTIONS`** (`src/utils/brand-svg.mjs`) includes Google Webfonts (`Inter`, `Poppins`, `DM Sans`, `Space Grotesk`, `Outfit`, `Roboto`, `Playfair Display`, `Lora`, `Merriweather`, `Noto Sans Devanagari`, `JetBrains Mono`, `Fira Code`), locally bundled Astro fonts (`Plus Jakarta Sans`, `Source Serif 4`), and system fallbacks (`Georgia`, `system-ui`, `ui-monospace`). Users can also type any Google Font name directly.
- **`buildGoogleFontsStylesheetUrl()`** deduplicates up to 8 non-system/non-bundled primary family names and builds `https://fonts.googleapis.com/css2?family=...&display=swap`. `Base.astro` emits `<link rel="stylesheet" data-mrkrn-google-fonts>` in `<head>`, and `AppearanceSettingsPage.tsx` loads it dynamically in Admin via `<link id="mrkrn-admin-google-fonts">` so previews match live typography.

### 2.3 Header Menu Shape, Fill Style & Colors

Controls live on `<html>` (`data-nav-shape`, `data-nav-fill`) and CSS variables rendered in `src/styles/theme.css`:

| Key | Default | Allowed Values / Range |
|---|---|---|
| `navItemShape` | `"pill"` | `"pill"` (`999px`), `"rounded"` (`10px`), `"square"` (`4px`), `"underline"` (bottom indicator bar), `"none"` (text-only) |
| `navFillStyle` | `"semi"` | `"semi"` (tinted glass fill), `"solid"` (solid fill + auto white text), `"outline"` (1.5px ring), `"ghost"` (text + subtle tint) |
| `navTintOpacity` | `12` | Integer `5`–`60` (`--mrkrn-nav-tint: <n>%`) controlling `"semi"` transparency |
| `navBgColor` | `""` | Optional hex (`--mrkrn-nav-bg`, falls back to `--color-hover`) |
| `navTextColor` | `""` | Optional hex (`--mrkrn-nav-text`, normal links) |
| `navActiveTextColor` | `""` | Optional hex (`--mrkrn-nav-active-text`, hovered/active link) |

### 2.4 Global Theme Surfaces, Headings, Buttons & Header Utility Action

| Key | Default | Notes & Safety |
|---|---|---|
| `lightSurface` / `lightText` / `lightMutedText` / `lightBorder` | `#FFFFFF` / `#171717` / `#525252` / `#E5E5E5` | `lightText` is checked by `safeTextColor()` for WCAG AA `>= 4.5:1` contrast against `lightSurface` |
| `darkSurface` / `darkText` / `darkMutedText` / `darkBorder` | `#171717` / `#F5F5F5` / `#A3A3A3` / `#343434` | `darkText` is checked by `safeTextColor()` for WCAG AA `>= 4.5:1` contrast against `darkSurface` |
| `headingColor` | `""` | Optional hex `--mrkrn-heading-color` |
| `globalButtonBgColor` / `globalButtonTextColor` | `""` / `""` | Optional hex overrides for `.btn` (`--mrkrn-button-bg`, `--mrkrn-button-text`) |
| `downloadUrl` / `downloadLabel` | `""` / `"Download"` | Validated by `safeDownloadUrl()` (`https:` or same-origin `/path` only). Empty URL keeps the header button hidden; non-empty inserts `[data-site-download]` after `[data-theme-toggle]` |

### 2.5 Global Style, Reader UX & Archive Toggles

All booleans live in `THEME_BOOLEAN_KEYS` plus `archiveHeading`, `archiveSubtitle`, and `archivePostsPerPage` (`4`–`30`, default `10`):

- **Design & Header**: `liquidGlassEnabled` (adds `.theme-flat` when `false` to disable `--glass-blur`/`--glass-bg`), `hoverAccentHighlight` (adds `.theme-no-hover-accent` when `false`), `headerTaglineVisible`, `headerSearchVisible`, `headerThemeToggleVisible`, `headerFontControlsVisible` (controls `A−` / `A+` buttons rendered only on post pages), `readingProgressBarVisible`.
- **Article Reader (`PostDetail.astro`)**:
  - `articleTtsEnabled`: Listen pill + Play/Pause control with collapsible audio voice/speed drawer (no auto-play on text selection).
  - `articleShareEnabled`: Share dialog with canonical URL copy button inside `.article-share-dialog__copy-row`, native device share icon inside `.article-share-dialog__targets`, plus X (`x.com`), WhatsApp, Telegram, LinkedIn, Email targets.
  - `articleSelectionToolbarEnabled`: Floating icon-only Copy & Share popover triggered on post text selection with brand orange active/hover highlights.
  - `articleReactionsEnabled`: Signed-in Like, Save & Author Follow controls backed by D1 engagement APIs.
  - `articleTocEnabled`: Desktop sticky & mobile collapsible Table of Contents.
  - `articlePrevNextEnabled`, `articleLatestSectionEnabled`, `articlePopularSectionEnabled`: Below-article Previous/Next links, Latest stories, and Popular stories sections.
- **Archive (`src/pages/posts/index.astro`)**: `archiveSortVisible` (`newest`, `popular` using D1 engagement score join on `mrkrn_article_likes`/`mrkrn_saved_articles`, `oldest`, `title-asc`, `title-desc`), numbered `Pagination.astro` with Previous/Next/First/Last controls, customizable `archiveHeading` & `archiveSubtitle`.

### 2.6 Footer Builder, Footer Logo, Author Badges & Page Placement

| Key | Default | Notes |
|---|---|---|
| `footerLogoVisible` / `footerLogoMaxWidth` | `false` / `156` | Displays brand SVG/uploaded logo cleanly inside `footer[data-footer-section="logo"]` (`60`–`240` px) |
| `pagesPlacement` / `headerPagesPosition` | `"footer-only"` / `"end"` | Controls whether published CMS Pages show in Footer only, Header & Footer, or Header only, and whether Header Pages sit at `"start"` or `"end"` |
| `footerPagesPosition` | `"auto"` | Independent horizontal alignment for `.site-footer__pages`: `"auto"` \| `"left"` \| `"center"` \| `"right"` |
| `footerAlign` | `"center"` | `"left"` \| `"center"` \| `"right"` (`footer[data-footer-align]`) |
| `footerLayout` | `"stack"` | `"stack"` \| `"row"` (side-by-side on desktop >= 760px) |
| `footerPagesVisible` | `true` | Shows/hides `.site-footer__pages` (queried from published EmDash Pages) |
| `footerPagesStyle` | `"inline"` | `"inline"` \| `"pills"` (Liquid Glass pills) \| `"columns"` |
| `footerOrder` | `"pages-social-meta"` | `"pages-social-meta"` \| `"social-pages-meta"` \| `"meta-pages-social"` |
| `footerCustomHtml` | `""` | Custom footer HTML replacing default `Copyright © {year}`; sanitized by `sanitizeFooterHtml()` (allow-lists `a, strong, b, em, i, span, br, p, small, u`, safe `http/https/mailto` or `/` href, hex `style="color:#..."`, strips scripts/events/`javascript:`) |
| `footerBgColor` / `footerTextColor` / `footerAccentColor` | `""` | Optional hex overrides (`--mrkrn-footer-bg`, `--mrkrn-footer-text`, `--mrkrn-footer-accent`) |
| `footerSocialVisible` / `footerRssVisible` | `true` / `true` | Shows/hides social icon row and `/rss.xml` icon |
| `socialTwitter` .. `socialTelegram` | `""` | Username or full `http(s)://` URL for X, GitHub, Instagram, Facebook, LinkedIn, YouTube, Telegram; merges cleanly with built-in EmDash General → Social (`site:social`) settings |
| `authorAvatarLetterCount` | `1` | `1`, `2`, or `3` initials extracted via `getAuthorAvatarInitials()` across `Byline.astro` and `/author/[slug]` |
| `authorAvatarShape` | `"circle"` | `"circle"` \| `"rounded"` \| `"square"` \| `"hexagon"` \| `"diamond"` \| `"shield"` \| `"none"` (`html[data-author-shape]`) |
| `authorAvatarBgColor` / `authorAvatarTextColor` | `""` / `""` | Optional hex overrides (`--mrkrn-author-avatar-bg`, `--mrkrn-author-avatar-text`); `"none"` auto-switches letters to accent color |

### 2.7 Newsletter Texts, Colors & Delivery Guard

- **Colors**: `newsletterBgColor`, `newsletterTextColor`, `newsletterEyebrowColor`, `newsletterBorderColor`, `newsletterButtonBgColor`, `newsletterButtonTextColor` (`--mrkrn-newsletter-*`).
- **Texts**: `newsletterEyebrow`, `newsletterTitle`, `newsletterDescription`, `newsletterPlaceholder`, `newsletterButtonLabel`, `newsletterConsentLabel`, `newsletterPrivacyNote` — rendered via SSR in `src/pages/index.astro` (`[data-newsletter-*]`) and synced on the client in `Base.astro`.
- **Input & Button Sizing / Transparency / Shape**: `newsletterInputSize` (`compact`/`normal`/`large`), `newsletterInputWidth` (`50`–`100`%), `newsletterInputFillStyle` (`glass`/`transparent`/`semi`/`solid`/`underline`), `newsletterInputOpacity` (`5`–`90`%), `newsletterInputShape` (`pill`/`rounded`/`square`), `newsletterButtonSize`, `newsletterButtonWidth` (`auto`/`half`/`full`), `newsletterButtonFillStyle` (`solid`/`semi`/`outline`/`transparent`/`ghost`), `newsletterButtonOpacity`, and `newsletterButtonShape`.
- **Visibility Safety**: `publicSettings` returns `newsletterAvailable: newsletterEnabledValue === true && Boolean(ctx.email)`. The homepage `#newsletter` module remains `hidden` unless Newsletter signup is enabled and an EmDash email transport is present.

### 2.8 Admin Backend UI, Browser Meta Colour & Scroll Progress (`src/plugins/admin-theme.mjs`, `AdminThemePage.tsx`)

Stored under a single JSON plugin setting key `adminThemeConfig` (`normalizeAdminThemeConfig()` in `src/utils/theme-settings.mjs`) so `settingsSchema` stays safely under Cloudflare D1's bind-parameter limit, and injected into `/_emdash/admin*` HTML responses via `src/middleware.ts` without modifying upstream EmDash packages:

- **Master Switch & Color Sync**: `enabled` (revert instantly to stock EmDash Admin UI when `false`), `syncFrontendColors` or independent light/dark overrides (`accentColor`, `hoverColor`, `lightSurface/Text/Border`, `darkSurface/Text/Border`).
- **Sidebar Logo, Browser Favicon & Browser Colour Meta Tag**: `syncSidebarLogo`, `sidebarLogoMaxWidth` (`90`–`220` px), `sidebarLogoOpacity` (`20`–`100` %), `syncFavicon`, `syncBrowserTabColor`, `tabColor`, `tabOpacity` — deduplicates any prior `<meta name="theme-color">` and emits `<meta id="mrkrn-admin-theme-color" name="theme-color" content="..." />`.
- **Admin Scroll Progress Indicator**: `scrollProgressMode` (`"inherit"` | `"on"` | `"off"`), `scrollProgressColor`, `scrollProgressOpacity` (`10`–`100` %), `scrollProgressHeight` (`2`–`8` px) — renders fixed top `.mrkrn-admin-progress` tracking both `window` scroll and `#admin-root` inner containers.
- **Dev Admin & Author Identity, Switches, Glass & Scrollbar**: `syncAuthorAvatars`, `authorAvatarShape`, `authorAvatarLetterCount` (`0`–`3`), `syncAuthorNames`, `recolorSwitchesAndBadges` (Kumo switches & `.bg-kumo-badge-blue`), `liquidGlassMode` & `glassOpacity`, button/nav/font/scrollbar overrides, and sanitized `customCss` (`<= 4000` chars). Live changes broadcast via `mrkrn:studio-admin-theme-updated`.

---

## 3. Permalinks, Routing & Identity Rules

- **Configurable Permalink & URL Structure (`src/utils/permalinks.mjs`, `PermalinkSettingsCard.tsx`, `src/pages/[...permalink].astro`)**:
  - Configurable in **1. Settings & SEO → General & Reading** under `permalinkConfig` (`preset`: `"post-name"` default `/{slug}`, `"day-and-name"`, `"month-and-name"`, `"archives"`, `"plain"` `/?p=...`, `"custom"` supporting `%year%`, `%monthnum%`, `%day%`, `%hour%`, `%minute%`, `%second%`, `%post_id%`, `%postname%`, `%category%`, `%author%`), plus optional `categoryBase`, `tagBase`, `trailingSlash` (`preserve` | `always` | `never`), and `redirectOldUrls` (`301`).
  - Integrated across `PostCard.astro`, `PostDetail.astro`, `rss.xml.ts`, `sitemap.xml.ts`, `llms.txt.ts`, `search.astro`, `index.astro`, `[slug].astro`, `posts/[slug].astro`, `category/[slug].astro`, `tag/[slug].astro`, and `[...permalink].astro`.
  - Reserved root paths defined in `RESERVED_PAGE_SLUGS` (`src/utils/page-url.ts`) remain protected.
- **Site Identity & Tab Title Scoping (`src/utils/site-identity.ts`)**:
  - `composeDocumentTitle(pageTitle, siteTitle, siteTagline)` appends `siteTagline` **only on the homepage**, preventing tagline repetition on inner post/category/archive tabs.

---

## 4. Reader Engagement (D1 Schema & APIs)

Applied separately from EmDash CMS migrations via `migrations/001_reader_engagement.sql`:
- **Tables**: `mrkrn_article_likes`, `mrkrn_saved_articles`, `mrkrn_author_follows`, `mrkrn_share_events`, `mrkrn_share_rate_limits`.
- **Endpoints**:
  - `GET/POST /api/engagement/posts/[id]` — Authenticated `like`/`unlike`/`save`/`unsave` (validated via same-origin JSON + `X-Requested-With` custom CSRF check + `locals.user.id`), plus rate-limited anonymous/completed share logging using keyed HMAC IP hashing (`CF-Connecting-IP` + `EMDASH_ENCRYPTION_KEY`, no raw IP storage).
  - `GET/POST /api/engagement/authors/[slug]` — Author follower counts and authenticated `follow`/`unfollow`.
  - `GET /api/engagement/me` — Signed-in user's liked, saved, and followed library (rendered at `/account/engagement`).

---

## 5. PWA, Icons & Caching Rules

- **Assets (`public/`)**: `favicon.svg`, `favicon-32.png`, `favicon.ico`, `apple-touch-icon.png`, `pwa-icon-192.{png,svg}`, `pwa-icon-512.{png,svg}`, `pwa-icon-maskable.{png,svg}`, `site.webmanifest` (`theme_color: "#FF4500"`, `display: "standalone"`), `offline.html`.
- **Service Worker (`public/service-worker.js`)**: Registered only on `location.protocol === "https:"`, uses network-first with `/offline.html` fallback for navigation, and explicitly excludes `/_emdash/`, `/api/`, `/admin`, `/login`, `/search`, `/preview`.

- **Homepage Builder (`/homepage` — `src/plugins/admin/HomepageBuilderPage.tsx`)**:
  - Dynamically syncs two ways with live EmDash Primary Header Menu links (`syncToMenu`, `menuLabel`, `menuPosition` rendered in `Base.astro`), `category` terms (`topic-*` + `cat:<slug>`), `editorial-collection` terms (`editorial-*` + `col:<slug>`), `tag` terms (`tag:<slug>`), and **Popular Stories** (`popular`, ranked via `getEngagementPopularityScores` / `sortEntriesByPopularity` in `src/utils/engagement.ts`).
  - Supports **creating unlimited new sections** (`sec:<slug>` for custom HTML banners, category/editorial/tag feeds, or extra latest/popular blocks), placing any section at any position (`order` + quick-position selector), and **deleting any built-in or custom section** (`modules.deleted[]` with one-click Restore).
  - Live catalog endpoint: `GET /api/homepage-catalog.json` (`src/pages/api/homepage-catalog.json.ts`) + shared taxonomy & menu target resolver `src/utils/homepage-sync.ts`.
  - Per-section editable controls (`modules.sections[id]` normalized via `normalizeHomepageModules()`): `kind`, `sourceSlug`, `title`, `subtitle`, `ctaLabel`, `ctaHref`, post `limit` (`1`–`12`), `layout` (`grid-3` | `grid-2` | `list`), `showTags`, `customHtml`, `syncToMenu`, `menuLabel`, `menuPosition`.

- **General Settings & SEO Studio Tabs (`SettingsAndSeoPanels.tsx` + `SeoStudioPanel.tsx` + `src/utils/seo-studio.ts`)**:
  - **Analytics, Tag Manager & Privacy Consent (`GoogleAnalyticsSettingsPage.tsx` + `Base.astro`)**: Supports direct GA4 (`G-XXXXXXXXXX`), Google Tag Manager (`GTM-XXXXXXX`), Google Consent Mode v2 denied-by-default initialization, and a zero-bloat Liquid Glass Cookie Consent Banner (`mrkrn_consent_v1`, Accept/Reject/Customize categories, footer `Cookie Preferences` trigger) loaded strictly post-consent via `requestIdleCallback` / `async` (while AdSense continues to require verified IAB TCF `window.__tcfapi`).
  - **General & Reading**: Syncs `title`, `tagline`, `url`, `timezone`, `staging` (search visibility), and `postsPerPage` alongside `siteLanguage`, `dateFormatStyle` (`auto`/`long`/`short`/`iso`/`dmy`/`mdy`/`relative` in `src/utils/locale.ts`), `readingWordsPerMinute` & `showReadingTime` (`src/utils/reading-time.ts`), `openExternalLinksNewTab`, `rssFeedEnabled`/`rssItemLimit`/`rssIncludeExcerpts` (`src/pages/rss.xml.ts`), and article reader toggles.
  - **SEO & Search Studio**:
    - **Search Appearance & Templates**: Dynamic title/variable templates (`seoPostTitleTemplate`, `seoCategoryTitleTemplate`, `seoTagTitleTemplate`, `seoArchiveTitleTemplate` supporting `%%title%%`, `%%sitename%%`, `%%tagline%%`, `%%sep%%`, `%%term%%`, `%%category%%`, `%%year%%`), live Search Snippet Preview, Default OG Image Uploader (`uploadSeoOgImage`), `seoTitleSeparator`, `siteMetaDescription`, `seoDefaultRobots`, `seoArchiveNoindex`, and `seoTwitterCardType`.
    - **Post Optimizer & Keyphrases**: Focus Keyphrase + multi-keyphrase synonyms, live Green/Orange/Red SEO & Flesch Readability analyzer (`analyzeContentSeo()`), Cornerstone Content flagging (`cornerstone` → 900-word depth check & `<priority>1.0</priority>` in `src/pages/sitemap.xml.ts`), and per-post `postSeoMeta` overrides (`postSeoMeta` / `savePostSeoMeta` rendered in `PostDetail.astro`).
    - **Internal Linking & Orphan Content**: `GET /api/seo-audit.json` + `buildInternalLinkingReport()` prioritizing Cornerstone & topic-related links with 1-click HTML link copy plus 0-inbound orphan post detection.
    - **Redirect Manager & 404 Monitor**: Live D1 rule CRUD (`301/302/307/308/410/451`, hit counts, loop warnings, and 1-click `404 → 301` resolution) wired to `/_emdash/api/redirects` and `/_emdash/api/redirects/404s`.
    - **Schema, Crawl & RSS**: Publisher (`seoSchemaOrgType`), Article (`seoArticleSchemaType`), and `BreadcrumbList` (`seoBreadcrumbSchemaEnabled`) JSON-LD graphs, expanded snippet directives (`seoRichSnippetMaxPreview`), verification tags, AI crawler blocking / `robots.txt`, and RSS scraper-attribution footer (`seoRssFooterHtml` in `src/pages/rss.xml.ts`).

---

## 6. Verification Pipeline & Release Invariants

Before committing or deploying any change, run the full check suite from `mrkrn/`:

```powershell
pnpm test
pnpm check:release-invariants
pnpm check:plugin-routes
pnpm typecheck
pnpm build
```

1. **`pnpm test`** (`node --experimental-strip-types --test tests/*.test.ts`): Runs the unit test suite across `tests/*.test.ts` covering engagement schemas/APIs, permalinks, predeploy safety, header/footer CMS pages, site identity title rules, and full appearance/brand-SVG/font/menu/footer/author-avatar/page-position/newsletter/brand-pack/homepage-builder/settings/SEO validation.
2. **`scripts/check-release-invariants.mjs`**: Verifies PWA manifest/icons, dynamic EmDash Footer Pages query & copyright year, RSS `<link>`, service worker private route exclusions, engagement schema/API CSRF rules, single-instance AdSense routes, and removal of deprecated tagline text in `README.md` and `public/og-mrkrn.svg`.
3. **`scripts/check-plugin-routes.mjs`**: Ensures plugin routes (`adsPublicSettings`, `adsSettings`, `saveAdsSettings`) remain uniquely declared inside `src/plugins/appearance.mjs`.
4. **`pnpm typecheck` & `pnpm build`**: Validates TypeScript/Astro across 100 source files via `astro check` and builds the Cloudflare Worker bundle in `dist/`.
