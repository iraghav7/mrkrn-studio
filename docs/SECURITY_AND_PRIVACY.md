# Security and Privacy Requirements

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Status:** Requirements; not a security certification or legal opinion.

## 1. Data minimization

EmDash accounts are used for authorized CMS/admin access and for reader Likes, Saves, author Follows and the My Library view. These actions are associated with the authenticated account and stored in the MRKRN D1 engagement tables. Share events may be recorded without sign-in. The presence of these routes does not prove the separate engagement schema is present in a target database.

Potential browser-local data:
- Theme preference.
- Article font-size preference.
- PWA/cache data.

Explain account-backed behavior accurately. Local theme, font-size and TTS preferences may remain browser-local; account-backed likes/saves/follows live in D1 and can be available across signed-in sessions.

## 2. Secrets and environment configuration

- Never commit API keys, tokens, database credentials, private keys, or production secrets.
- Use platform secret storage for server-side credentials.
- Keep public client environment variables separate from secrets.
- Rotate credentials after suspected exposure.
- Restrict production credentials to the minimum required permissions.
- Do not expose CMS admin tokens to browser JavaScript.

## 3. CMS and editorial access

- Require strong authentication for editorial/admin access.
- Use least-privilege roles where supported.
- Protect preview/draft endpoints.
- Prevent draft content from leaking through search, RSS, sitemap, caches, or public APIs.
- Review dependencies and CMS updates.
- Maintain a documented account recovery and access-revocation process.

## 4. Forms and abuse prevention

If contact or newsletter forms are enabled:
- Explain the purpose and data collected.
- Validate input on the server.
- Add appropriate spam/abuse controls.
- Avoid collecting unnecessary sensitive data.
- Use explicit newsletter consent; no preselected consent.
- Use double opt-in with a time-limited confirmation token and provide a tokenized unsubscribe link.
- Keep subscriber records private; store token hashes rather than raw tokens.
- Delete subscriber records on unsubscribe unless a separately reviewed suppression-list retention policy is approved.
- Add and verify server-side rate limiting and bot controls before enabling signup. The current plugin applies a five-submission/15-minute limit per hashed client IP when EmDash supplies IP metadata, and prunes expired rate records older than 24 hours; the honeypot is supplementary, not a CAPTCHA.
- Do not expose subscriber lists.

## 5. Third-party services

Before enabling analytics, newsletter delivery, generated TTS, embeds, or external media:
- Identify the provider and data sent.
- Review retention, subprocessors, and geographic processing.
- Disclose relevant use in the privacy notice.
- Avoid loading optional third-party scripts before consent where required.
- Provide a no-third-party fallback where practical.

## 6. Browser storage

- Store only non-sensitive preferences and reader convenience state.
- Handle unavailable, blocked, or full storage gracefully.
- Do not store passwords, authentication tokens, or sensitive personal information in localStorage.
- Do not put authentication tokens or sensitive identity data in browser storage. Engagement actions must use the current server-authenticated account.

## 7. Reader engagement boundaries

- The implementation has server-side mutation endpoints for Likes, Saves, Follows and Share events. Authenticate account actions, validate same-origin JSON, bound request bodies and use parameterized D1 statements.
- Never accept a client-supplied account ID or expose follower identities. Public counts must include only intended aggregates and published content.
- Raw client IP addresses must not be persisted for share-rate limiting; current code stores a keyed hash/window counter.
- Keep engagement responses `private, no-store`; test authorization, CSRF/origin checks, rate limits and deletion/retention behavior.
- Any change to account-backed engagement requires an updated threat model, privacy review, retention/deletion plan and security QA.

## 8. Transport and response security

Production must use HTTPS. Configure appropriate security headers after checking platform compatibility, including a considered Content Security Policy, frame restrictions, MIME sniffing protection, and referrer policy. Do not blindly deploy a CSP that breaks CMS previews or required assets.

## 9. Backups and incident response

Before launch, document:
- What is backed up (content database, media, configuration).
- Backup frequency and retention.
- Restore test procedure.
- Rollback procedure for deployments.
- Contact and steps for credential compromise or content tampering.

## 10. Privacy notice

The public privacy notice must accurately describe actual behavior, not planned behavior. Revisit it whenever analytics, newsletter, accounts, cookies, or third-party services change.

## 11. AI provider credentials and generated content

- Store provider API keys only in server-side secret storage or an appropriately encrypted CMS secret facility.
- Use authenticated, role-restricted editorial actions for AI requests.
- Never expose keys in client JavaScript, HTML, logs, error traces, analytics, or source control.
- Restrict provider/model access and add request limits, timeouts, and cost ceilings.
- Do not send unpublished drafts, personal data, confidential material, or third-party copyrighted text to a provider unless the data flow is explicitly approved and disclosed as required.
- Treat AI output as untrusted. Require human review before publication and independently verify factual claims and citations.
- Provide a way to disable AI integrations and revoke/rotate credentials.

## 12. Advertising, consent, and third-party scripts

- Identify AdSense and any consent-management provider in privacy/cookie disclosures as actually deployed.
- Determine applicable consent requirements by audience/jurisdiction before enabling personalized advertising. Do not assume one global consent flow is valid everywhere.
- Where consent is required, block relevant advertising storage/personalization and corresponding script behavior until valid consent is obtained; honor withdrawal and preference changes.
- Do not use dark patterns or bundle advertising consent with unrelated choices.
- Keep advertising scripts off admin, preview, and private routes.
- Document third-party requests, cookies/storage, data recipients, and processing information based on provider documentation and observed behavior.
- A publisher ID is not a secret, but must be controlled configuration; never hard-code account identifiers across templates.
