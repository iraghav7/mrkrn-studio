# MRKRN — Production Environment Audit

**Audit date:** 2026-12-08  
**Repository:** `iraghav7/mrkrn`  
**Branch inspected:** `design/typography-refinement`  
**Method:** Read-only GitHub and Cloudflare API inspection. No Cloudflare resources, DNS records, Worker versions, database rows, or production settings were changed.

> Historical Cloudflare snapshot as of 2026-12-08. Its account/resource observations and branch name are not current-state guarantees; re-run the documented read-only checks before relying on them. It is not a browser acceptance test or approval to deploy.

## 1. Domain and Worker

- Cloudflare zone `mrkrn.com` is active.
- Worker custom domains `mrkrn.com` and `www.mrkrn.com` are both enabled for the `mrkrn` Worker in the production environment.
- No ordinary Workers route was listed for the zone; the hostnames are configured as Worker custom domains.
- The Worker script `mrkrn` exists and has a production deployment.
- A live browser/HTTP smoke test was not completed during this audit.

## 2. Storage bindings and resources

| Resource | Observed production state | Assessment |
|---|---|---|
| D1 database `mrkrn` | Exists and is bound to `DB` | Resource exists; schema is not initialized in the observed database |
| R2 bucket `mrkrn` | Exists and is bound to `MEDIA` | Bucket exists; object listing was empty |
| KV binding `SESSION` | Present on the deployed Worker | Not declared in the checked-in `wrangler.jsonc`; reconcile configuration ownership |
| Durable Object `EMDASH_ROOMS` | Not present in deployed Worker bindings | Blocker for the configured co-editing integration |
| Durable Object namespaces | No namespaces were returned for this account | Provisioning/migration is required before claiming this integration works |

A read-only query of D1's `sqlite_master` returned only the `_cf_KV` table. No EmDash content, user, migration, or application tables were visible at audit time. Do not run schema migrations or initialize production data without a reviewed backup and an approved procedure.

## 3. Worker configuration drift

- Checked-in `wrangler.jsonc` specifies compatibility date `2026-02-24`.
- Deployed Worker settings reported compatibility date `2026-06-01`.
- Checked-in configuration declares the `EMDASH_ROOMS` Durable Object binding and a cron trigger of `* * * * *`.
- The deployed Worker settings did not show `EMDASH_ROOMS`; the Durable Object namespace list was empty.
- The deployed Worker schedule list was empty.
- The deployed Worker includes a `SESSION` KV binding that is not declared in the checked-in Wrangler file.

These differences must be reconciled against the intended EmDash version and the actual source of truth for Worker settings before the next deployment. Do not simply redeploy and assume dashboard-managed bindings will be preserved.

## 4. GitHub release state

- The branch inspected for this historical audit was `design/typography-refinement`.
- Compared with `main`, the branch was 467 commits ahead and 54 commits behind.
- Pull Request #2 reported `mergeable: false` and `mergeable_state: dirty` during inspection.
- The branch must be synchronized with current `main` and any conflicts reviewed before merge.
- Latest completed CI at the time of this audit: [Run 47997107933](https://github.com/iraghav7/mrkrn/actions/runs/47997107933), commit `9a6a17a1c0571ee71d732e7d33f95650147412f5`. The workflow passed dependency installation, plugin route regression checks, release invariant checks, Astro typecheck, and production build.

## 5. Required next steps

1. Synchronize the working branch with current `main`; resolve conflicts and rerun CI.
2. Confirm the intended production Worker configuration and reconcile compatibility date and the `SESSION` binding with source-controlled config.
3. Back up D1 and establish the correct EmDash migration/initialization process before creating or changing production schema.
4. Provision and verify the Durable Object namespace, binding and migration required by EmDash.
5. Configure and verify the intended cron schedule and handler behavior.
6. Test D1 read/write, R2 upload/read/delete, CMS first-run setup, authentication and role isolation in an isolated preview environment first.
7. Test public routes, RSS, sitemap, robots, PWA install/update/offline behavior and reader interactions in real browsers.
8. Run accessibility, privacy/consent, security, performance, backup/restore and rollback checks.
9. Obtain explicit production deployment approval, deploy the reviewed commit, then run production smoke tests and record the exact deployed SHA.

## 6. Verification boundary

The GitHub CI run validates source-level regression checks, typechecking and build packaging for its exact commit. It does not validate the Cloudflare Worker runtime, D1 schema, R2 object operations, Durable Objects, cron, OAuth, email, consent platform, browser behavior or production data. These remain release gates.
