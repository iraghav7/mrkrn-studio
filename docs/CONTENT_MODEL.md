# Content Model — EmDash 1.7.1

**Schema source:** `../seed/seed.json` · **Runtime:** EmDash `1.7.1`

For the complete runtime and route description see [Project Reference](PROJECT_REFERENCE.md). A checked-in seed defines desired/initial CMS structure; it is not proof the target database has been seeded or migrated.

## Collections

### Posts (`posts`)

- URL pattern: `/posts/{slug}`.
- Drafts, revisions, preview, search and SEO enabled; comments disabled.
- Fields: required searchable `title` (string); optional `featured_image` (image), searchable `content` (Portable Text), `excerpt` (text), `dek` (text), and `is_featured` (boolean).
- Route: `../src/pages/posts/[slug].astro`; list/archive: `../src/pages/posts/index.astro`.

### Pages (`pages`)

- URL pattern: `/{slug}`.
- Drafts, revisions, preview, search and SEO enabled.
- Fields: required searchable `title` (string), searchable `content` (Portable Text), and `excerpt`/description (text).
- Generic root route: `../src/pages/[slug].astro`. About, Contact, Editorial Policy, Privacy, Terms and Disclaimer have explicit root adapters and render through `../src/components/CmsPage.astro` so existing paths resolve to CMS records.
- Legacy `/pages/{slug}` requests redirect to the root Pages URL when the slug does not conflict with a reserved route.

## Taxonomies, bylines and seed content

`seed/seed.json` also defines hierarchical `category` terms, non-hierarchical `tag` terms, and `editorial-collection` terms; these apply to Posts. It includes the MRKRN editorial byline, site identity, primary menu, sections and initial page entries. See the seed directly for the current term list and content.

## EmDash schema migrations

The application uses deployment-managed EmDash migrations with `migrations: { runtime: "check" }` in `../astro.config.mjs`. The installed CLI supports read-only checks:

```powershell
pnpm exec emdash migrate --status
pnpm exec emdash migrate --check
```

Do not assume the content seed initializes a production schema or content records. Use the EmDash 1.7.1-generated manifest and approved deployment procedure for any production change; back up D1 first.

## MRKRN reader-engagement schema

`../migrations/001_reader_engagement.sql` is a separate app-owned D1 migration (not the EmDash manifest). It creates:

- `mrkrn_article_likes`: unique `(post_id,user_id)` with post/user foreign keys.
- `mrkrn_saved_articles`: unique `(post_id,user_id)` with post/user foreign keys.
- `mrkrn_author_follows`: unique `(author_key,user_id)`.
- `mrkrn_share_events`: idempotent event ID, validated channels/outcomes and post foreign key.
- `mrkrn_share_rate_limits`: keyed actor hashes and time-window counters; raw IP is not stored in this table.

The engagement UI/API is implemented, but it depends on this migration being present in the target D1 database. The file is not automatically managed by `wrangler.jsonc` (`migrations_dir` is not configured). Confirm the target and take a backup before an explicitly authorized apply.

## Content invariants

- Public queries use published content; draft/previews must not leak through public pages, feeds, search or sitemap.
- Preserve IDs, slugs and existing root URLs. Slug changes require deliberate redirect handling.
- EmDash is the source of truth for Pages content, including the footer pages; do not recreate a parallel static content store.
- Verify schema and migration state against the exact target database. Local seed validation is not production validation.
