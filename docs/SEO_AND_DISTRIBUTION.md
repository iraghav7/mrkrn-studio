# SEO and Content Distribution

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md). See [Implementation Audit](IMPLEMENTATION_AUDIT.md) for current source evidence.

**Implementation status:** Shared metadata/JSON-LD, RSS, sitemap and robots endpoints exist in source. Their live responses, canonical behavior and search-engine indexing are not production-verified.

## 1. Current routes and source

| Public path | Source |
|---|---|
| `/rss.xml` | `src/pages/rss.xml.ts` |
| `/sitemap.xml` | `src/pages/sitemap.xml.ts` |
| `/robots.txt` | `src/pages/robots.txt.ts` |
| `/ads.txt` | `src/pages/ads.txt.ts` |
| Shared metadata and JSON-LD | `src/layouts/Base.astro` |
| Article metadata | `src/pages/posts/[slug].astro` |

## 2. Metadata and canonical URLs

The shared layout accepts title, description, image, canonical, robots, page type and article metadata. It derives Organization, WebSite and WebPage/Article JSON-LD from the rendered page context. Verify that every canonical URL matches the actual public route and that structured data contains no unsupported claims.

The article route decodes the incoming path segment using EmDash `decodeSlug()` before looking up the post. RSS currently constructs item links from `post.id`, not an explicitly read `slug` field. Confirm that the generated link resolves to the correct canonical article URL before release; do not silently rewrite the route convention based on assumptions.

## 3. RSS

The RSS endpoint:
- Queries published posts, ordered by publication date descending, with a limit of 20.
- Omits entries without a publication date.
- Escapes XML values.
- Emits title, link, guid, publication date and excerpt.
- Returns `application/rss+xml` with a one-hour public cache.

Before release, validate XML syntax, absolute URL correctness, stable GUID behavior, correct timezone/date output, and whether the link is canonical. If pagination or more than 20 recent entries is required, update implementation and test it.

## 4. Sitemap

The sitemap endpoint:
- Collects published Posts and Pages with cursor pagination, up to a 100-page safety limit.
- Includes homepage, About, Editorial Policy, Privacy, Terms, Contact, published posts/pages, categories, tags, editorial collections and author profiles referenced by published posts.
- Deduplicates paths and XML-escapes URLs.
- Returns XML with a short browser/shared cache.

The endpoint currently does not emit per-URL `lastmod`, priority or change frequency. Validate every generated URL returns an intended indexable page. Confirm whether empty taxonomy archives should be included.

## 5. robots.txt and indexing

The robots endpoint allows general crawling, disallows `/_emdash/`, and points to the generated sitemap URL. Robots directives are not access control. Authentication and authorization must protect private content independently.

Search result pages and any preview/private routes should have the intended robots policy. Verify HTTP status codes for missing articles and pages; a visual 404 page with HTTP 200 is not sufficient.

## 6. Search and internal linking

The site uses EmDash Live Search in the shared header and has a dedicated search route. Test:
- Draft/private content never appears.
- Empty, malformed and long queries are handled.
- Keyboard/touch behavior works.
- Result links resolve.
- Search result pages use the intended `noindex` policy.

## 7. Image and social metadata

Use responsive image sizes, intrinsic dimensions and meaningful alt text. Load the primary hero image eagerly/high priority where appropriate; lazy-load below-the-fold imagery. Social preview metadata must use rights-cleared images and accurately represent visible content.

## 8. Release validation

- [ ] Fetch `/robots.txt`, `/sitemap.xml`, `/rss.xml` and `/ads.txt` from the target Worker.
- [ ] Parse XML with a validator.
- [ ] Verify each URL and canonical.
- [ ] Confirm only published content is included.
- [ ] Confirm 404 status behavior.
- [ ] Validate JSON-LD against visible content.
- [ ] Test Open Graph preview.
- [ ] Recheck after route or CMS schema changes.

