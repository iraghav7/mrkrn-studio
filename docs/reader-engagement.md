# Reader Engagement Implementation Notes

The implementation uses the authenticated EmDash account exposed by `Astro.locals.user`; the API never accepts a caller-selected user ID. `migrations/001_reader_engagement.sql` creates D1 records for likes, saved articles, author follows, share events and short-lived rate-limit hashes. Details and routes are in [Reader Accounts and Engagement](READER_ACCOUNTS_AND_ENGAGEMENT.md).

## Save behavior

The former browser-only Bookmark behavior has been replaced with a single server-backed **Save** relationship. `mrkrn_saved_articles` powers the Saved Articles section of My Library; do not add a duplicate bookmark table or separate counter without changing the data model intentionally.

## Share counting

Opening the share dialog is not an event. Successful copy/native sharing is `completed`; external targets are `initiated`. Event IDs make retries idempotent. If Cloudflare supplies a request address, only an HMAC-derived short-window key is stored for rate control; raw addresses are not stored. Old rate buckets are pruned on later share actions.

## Migration boundary

This app-owned SQL file is separate from EmDash deployment-managed migrations. `wrangler.jsonc` currently contains no explicit `migrations_dir`, and this documentation does not assert whether production D1 has the tables. Verify status against the exact target database before a release; back up and obtain explicit migration authorization before applying anything. Do not infer migration state from the presence of the SQL file.

Read-only EmDash checks:

```powershell
pnpm exec emdash migrate --status
pnpm exec emdash migrate --check
```

For the separate custom migration, inspect Wrangler's D1 command and migration configuration for the intended environment. Never run a remote apply as an incidental documentation or test step.
