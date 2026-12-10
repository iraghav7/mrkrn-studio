# Information Architecture

This route inventory is checked against `../src/pages/`, `../seed/seed.json`, `../src/utils/page-url.ts`, and `../src/pages/sitemap.xml.ts`. See the [Project Reference](PROJECT_REFERENCE.md) for full route/API details.

## Navigation

Subject categories and editorial collections are distinct: categories cover subject areas; editorial collections label forms such as reviews, guides, analysis and explainers. The global layout adds required topic links when missing from the primary EmDash menu. Published Pages supply footer links.

## Routes

| Route | Source | Purpose |
|---|---|---|
| `/` | `src/pages/index.astro` | Homepage |
| `/posts` | `src/pages/posts/index.astro` | Published post archive |
| `/posts/{slug}` | `src/pages/posts/[slug].astro` | Post detail |
| `/{slug}` | `src/pages/[slug].astro` | EmDash Pages for non-reserved slugs |
| `/about/`, `/contact/`, `/editorial-policy/`, `/privacy/`, `/terms/`, `/disclaimer/` | Same-named root adapters → `src/components/CmsPage.astro` | EmDash-backed Pages; existing paths retained |
| `/pages/{slug}` | `src/pages/pages/[slug].astro` | Legacy Pages URL redirect where safe |
| `/category/{slug}`, `/tag/{slug}`, `/editorial-collection/{slug}` | Corresponding route folders | Content archives |
| `/author/{slug}` | `src/pages/author/[slug].astro` | Author page/archive |
| `/search` | `src/pages/search.astro` | Search page |
| `/api/engagement/posts/{id}` | `src/pages/api/engagement/posts/[id].ts` | Post engagement GET/POST |
| `/api/engagement/authors/{slug}` | `src/pages/api/engagement/authors/[slug].ts` | Follow GET/POST |
| `/api/engagement/me` | `src/pages/api/engagement/me.ts` | Authenticated library GET |
| `/account/engagement` | `src/pages/account/engagement.astro` | Reader library |
| `/rss.xml`, `/sitemap.xml`, `/robots.txt`, `/ads.txt` | Endpoint modules under `src/pages/` | Distribution and policy endpoints |
| `/newsletter/confirm`, `/newsletter/unsubscribe` | `src/pages/newsletter/` | Newsletter verification/opt-out adapters |
| `/_emdash/admin` | EmDash integration | CMS and admin |

The seed declares Posts `/posts/{slug}` and Pages `/{slug}`. The generic `/pages/{slug}` route is legacy compatibility, not the current Pages URL pattern. The six root legal/about adapters use the CMS entry so their content remains admin-manageable while preserving existing paths.

## Homepage and article

The homepage uses content and Appearance plugin settings in `index.astro`; empty sections are conditional. Article route `posts/[slug].astro` renders metadata, hero/body, TOC, reading progress, Listen, Like, Save, Share, and related content when supported by the entry. Header font controls are global and resize only the main post body. See [Article Experience](ARTICLE_EXPERIENCE.md).

## URL and canonical rules

Use `src/utils/page-url.ts` to build Page paths and reject application-reserved slugs. Posts routing remains `/posts/{slug}`. Sitemap includes published CMS Pages and handles the six existing root adapters. Keep redirects and canonicals in sync when changing URL patterns; do not infer canonical behavior from a route filename alone.
