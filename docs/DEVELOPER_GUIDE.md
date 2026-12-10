# Developer Guide

For up-to-date project facts see [Project Reference](PROJECT_REFERENCE.md); for a first local checkout see [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md).

## Working-tree safety

Before editing or switching branches, inspect `git status --short` and `git diff`. This repository may contain valuable local modifications and untracked files. Keep changes focused; do not reset, clean, stash, overwrite, or delete existing user work without explicit instruction. Do not commit or push unless specifically authorized.

## Change workflow

1. Read the relevant requirement and the current implementation.
2. Trace data ownership, route behavior, authorization, cache policy and errors.
3. Preserve the established Astro/EmDash/Cloudflare architecture; avoid parallel storage models.
4. Add/adjust tests for behavior and security boundaries.
5. Update source-linked documentation when routes, bindings, schemas, commands or behavior change.
6. Run the relevant tests, release checks, plugin-route check, typecheck and build.
7. Review the full diff and report evidence/limitations honestly.

## Commands

```powershell
pnpm install --frozen-lockfile
pnpm test
pnpm check:release-invariants
pnpm check:plugin-routes
pnpm typecheck
pnpm build
git diff --check
```

There is no lint script in the package manifest. CI runs frozen install, release invariants, plugin route check, typecheck and build; local tests should also be run because CI currently omits `pnpm test`.

## Release boundaries

- `pnpm preview` is Astro preview, not proof of Worker behavior.
- `pnpm deploy` builds and publishes a Worker version.
- `wrangler.jsonc` currently points to production-named resources and does not define an isolated preview environment.
- EmDash migration mode is `check`; use `emdash migrate --status` and `--check` before proposing any migration.
- The MRKRN engagement SQL migration is separate from EmDash migrations.
- Confirm Cloudflare account, resource IDs, DO migration history, domains, secrets and backups before a production action. Do not apply production migrations or deploy without separate approval.
