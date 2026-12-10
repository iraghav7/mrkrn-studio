# Reader Accounts and Engagement

**Current source:** `../src/pages/api/engagement/`, `../src/utils/engagement.ts`, `../migrations/001_reader_engagement.sql`
**Detailed code notes:** [reader-engagement.md](reader-engagement.md)

This replaces the earlier local-only Like/Bookmark proposal. The current implementation uses the signed-in EmDash account for Likes, Saves, and author Follows. Share-event counting is anonymous. This document describes source behavior; it does not establish that the separate D1 migration exists in a target environment.

## Features

| Action | Persistence | Authentication |
|---|---|---|
| Like / unlike a post | D1 `mrkrn_article_likes` | EmDash sign-in |
| Save / remove a post | D1 `mrkrn_saved_articles` | EmDash sign-in |
| Follow / unfollow author | D1 `mrkrn_author_follows` | EmDash sign-in |
| Share event | D1 `mrkrn_share_events` | Anonymous; valid share channels only |
| Library | Reads current account's likes, saves and follows | EmDash sign-in |

Article actions resolve the current identity from `locals.user`; the client cannot select a different account ID. Mutations validate same-origin JSON requests, bounded request bodies, action/channel identifiers and published content. Reads and writes return non-cacheable private responses. User counts do not expose follower identities.

Share opens are not counted. Copy and resolved native device-share actions record `completed`; external share links record `initiated` because MRKRN does not receive delivery confirmation. Event IDs make retries idempotent. A short-lived HMAC derived from the Cloudflare address header supports rate limiting; raw addresses are not stored in the rate table.

## Routes

- `GET`/`POST /api/engagement/posts/{id}` — post counts/state and like/save/share actions.
- `GET`/`POST /api/engagement/authors/{slug}` — follower count/state and follow actions.
- `GET /api/engagement/me` — current account's reading library.
- `/account/engagement` — rendered library; unauthenticated readers are sent to EmDash login.

## Database prerequisite

The app-owned SQL migration is `../migrations/001_reader_engagement.sql`. It is separate from EmDash's generated migration manifest and creates five `mrkrn_*` tables. Endpoints handle a missing schema without exposing database details, but engagement will not operate until the appropriate target database has the schema.

Before an authorized release, check EmDash migration status and the custom SQL state against the exact D1 database, back it up, and verify rollback. Do not infer production migration state from this file. No production migration status is recorded in this document.

## Privacy and maintenance

Do not log or expose user IDs, OAuth credentials, HMAC keys, or raw request addresses. Keep authenticated library output `private, no-store`. Any change to identity, counts, event semantics, retention, or stored data requires corresponding tests and a privacy-document review.
