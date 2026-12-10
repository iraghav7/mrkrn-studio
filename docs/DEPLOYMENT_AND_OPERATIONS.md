# Deployment and Operations Runbook

**Platform:** Cloudflare Workers  
**Application:** Astro + EmDash  
**Production domain:** `https://mrkrn.com`  
**Worker:** `mrkrn`

> Deployment is an operational action. Do not run the production command without explicit approval and a verified rollback plan.

## 1. Environments

Maintain three isolated environments:

- **Local development:** local CMS data and local/emulated services.
- **Preview/staging:** dedicated Worker, D1, R2, OAuth callback and secrets.
- **Production:** live editorial content and public domain.

Do not connect preview to production write credentials.

## 2. Repository-specific commands

```powershell
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm preview
```

Cloudflare authentication and inspection:

```powershell
pnpm exec wrangler login
pnpm exec wrangler whoami
pnpm exec wrangler d1 list
pnpm exec wrangler r2 bucket list
```

For universal public 1-Click Deployment instructions (including connecting custom domains like `example.com`) and the GitHub Actions **1-Click Safe Update** workflow ([safe-update.yml](../.github/workflows/safe-update.yml)), see [One-Click Deploy Guide](ONE_CLICK_DEPLOY_GUIDE.md).

The package deployment script runs `astro build && node scripts/oneclick-deploy.mjs` (Worker deploy + non-interactive D1 migration bootstrap + auto secret fallback; use `pnpm deploy:worker` for raw `astro build && wrangler deploy`):

```powershell
node scripts/oneclick-deploy.mjs --dry-run
pnpm deploy
```

This is not a harmless preview command. Confirm account, Worker, config (`wrangler.jsonc` for auto-provisioned accounts vs `wrangler.jsonc.backup` for maintainer single-account resources), bindings, secrets and environment before execution.

## 3. Pre-deployment gates

- [ ] Release branch and commit reviewed.
- [ ] Lockfile install succeeds.
- [ ] Typecheck and production build pass.
- [ ] Preview Worker deployed and smoke-tested.
- [ ] D1 and R2 bindings point to the intended environment.
- [ ] Durable Object and cron behavior verified.
- [ ] OAuth callbacks and Worker secrets configured.
- [ ] No test content or secrets in the release.
- [ ] D1 and R2 backup completed.
- [ ] Rollback target identified.
- [ ] Explicit production deployment approval received.

## 4. Deployment

Use the approved CI or Wrangler workflow for the selected environment. Do not assume the default Wrangler configuration is a staging configuration. Verify the active Cloudflare account with `wrangler whoami` and inspect the effective environment before deploy.

## 5. Post-deployment smoke test

Check homepage, article, author, topic/tag/collection routes, search, legal pages, CMS admin authentication, media upload, RSS, sitemap, robots, ads.txt, PWA manifest, service worker, mobile layout and error logs. Confirm draft content is not public and private responses are not cached.

## 6. Content publishing

Before publishing, verify headline, slug, author, date, category, tags, source links, image rights, alt text, canonical URL and disclosures. Preview first. After publication, verify the canonical page and RSS output. Record material corrections transparently.

## 7. Backups and recovery

Back up D1 content and R2 media independently. Document frequency, retention, encryption/access controls and restore steps. Perform a restore test into an isolated environment. A backup that has never been restored is not a verified recovery plan.

## 8. Monitoring

Monitor Worker availability, exceptions, deployment failures, cron failures, D1/R2 errors, broken assets and provider delivery failures. Collect the minimum reader data needed. Do not put personal subscriber information or secrets in logs.

## 9. Incident response

For compromised credentials: disable/revoke the credential, rotate affected secrets, inspect audit/deployment logs, verify admin access and assess data exposure. For bad releases: stop further deployment, roll back to the known-good Worker version, verify routes and data integrity, then document the incident.

## 10. Detailed setup

See [Complete Setup and Operations](COMPLETE_SETUP_AND_OPERATIONS.md) for Windows setup, Cloudflare resource inspection, OAuth, local development and troubleshooting.
