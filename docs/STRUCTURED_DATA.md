# Structured Data and Schema.org

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Implementation status:** Shared JSON-LD source exists in `src/layouts/Base.astro`. The current graph emits Organization, WebSite and WebPage/Article nodes. Person and BreadcrumbList nodes are not established by this shared implementation. Runtime/schema validation remains pending.

## 1. Principles

Use Schema.org vocabulary in JSON-LD. Data must describe visible content and come from the same trusted content record used to render the page. Use absolute canonical URLs and stable identifiers. Omit unknown values; never invent dates, authors, images, credentials, ratings, or publisher details. Do not promise rich-result eligibility or ranking improvements.

## 2. Entity graph

- **Organization** (or NewsMediaOrganization only if accurate): verified publisher name, canonical URL, logo, and confirmed official sameAs links. Do not assert unverified legal status, location, contacts, or profiles.
- **WebSite:** publication website connected to its publisher. Add SearchAction only if public search actually works and its query URL is known.
- **WebPage:** each public page with canonical URL, name, language, and publisher/isPartOf relationships. Article pages connect to their Article node as mainEntity.
- **Article / BlogPosting / NewsArticle:** select the accurate type. NewsArticle is only for genuine news reporting. Use only supported properties such as headline, description, image, datePublished, dateModified, author, publisher, mainEntityOfPage, articleSection, and keywords.
- **Person:** real author profiles only; connect article author to the same stable Person identifier. Include only verified visible details.
- **BreadcrumbList:** only when visible breadcrumbs exist; names, order, and URLs must match.
- **CollectionPage:** category/tag archives and genuine collections only.

## 3. Current source behavior\n\n`src/layouts/Base.astro` builds a JSON-LD `@graph` containing Organization, WebSite and WebPage or Article depending on the page type. It uses the site title, origin, locale, canonical URL, page title/description, social links, and article dates/author/image when supplied. This is source presence, not schema-validator success. The current shared graph does not demonstrate the full Person, BreadcrumbList or CollectionPage coverage described in the target model.\n\n## 4. Page mapping

| Page type | Expected structured data |
|---|---|
| Homepage | Organization, WebSite, WebPage |
| Static information page | WebPage; Organization relationship |
| Article | WebPage + appropriate Article subtype + Person author + BreadcrumbList when visible |
| Author profile | ProfilePage/WebPage + Person when supported |
| Category/tag archive | CollectionPage + BreadcrumbList when visible |
| Search results | WebPage; SearchAction only if functional search exists |

## 5. Stable IDs and serialization

Use stable @id values based on canonical URLs, connecting publisher, website, webpage, article, author, and breadcrumb entities consistently. Serialize with a JSON serializer; safely escape script-breaking characters. Never concatenate untrusted content into executable script text or interpolate raw article HTML. Exclude private draft fields, internal notes, emails, and secrets. Prefer one coherent graph per page and avoid duplicate/conflicting plugin output.

## 6. Publication and validation

Only public published pages may emit public indexable structured data. Protect drafts/previews and exclude them from sitemap and public caches. Validate JSON syntax, use Schema.org Validator, and use Google's Rich Results Test for supported types. Compare every property with visible content. Test missing fields, updated articles, multiple authors, absent hero images, and non-English content. Validation does not guarantee a Google rich result, indexing, or ranking.
