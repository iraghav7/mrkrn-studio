import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
	assessMigrationReport,
	parseDeployArgs,
	parseWranglerSummary,
	stripJsoncComments,
} from "../scripts/oneclick-deploy.mjs";

test("production EmDash runtime refuses to auto-apply pending migrations", async () => {
	const astroConfig = await readFile(new URL("../astro.config.mjs", import.meta.url), "utf8");
	assert.match(astroConfig, /migrations:\s*\{\s*runtime:\s*"check"\s*\}/);
});

test("wrangler.jsonc supports universal Cloudflare auto-provisioning without hardcoded personal IDs", async () => {
	const wranglerRaw = await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8");
	const config = JSON.parse(stripJsoncComments(wranglerRaw));
	assert.equal(config.d1_databases?.[0]?.binding, "DB");
	assert.equal(config.d1_databases?.[0]?.database_id, undefined);
	assert.equal(config.kv_namespaces?.[0]?.binding, "SESSION");
	assert.equal(config.kv_namespaces?.[0]?.id, undefined);
	assert.equal(config.r2_buckets?.[0]?.binding, "MEDIA");
	assert.equal(config.observability?.enabled, true);
	assert.equal(config.observability?.traces?.enabled, true);

	const summary = parseWranglerSummary(wranglerRaw);
	assert.equal(summary.workerName, "mrkrn-studio");
	assert.equal(summary.d1Binding, "DB");
	assert.equal(summary.d1Name, "mrkrn-studio");
	assert.equal(summary.d1Id, "");

	assert.deepEqual(parseDeployArgs(["--dry-run", "--env=staging"]), {
		dryRun: true,
		configPath: "wrangler.jsonc",
		envName: "staging",
	});
});

test("engagement SQL migration and package deploy scripts are idempotent for 1-click deploy", async () => {
	const sql = await readFile(new URL("../migrations/001_reader_engagement.sql", import.meta.url), "utf8");
	assert.match(sql, /CREATE TABLE IF NOT EXISTS mrkrn_article_likes/);
	assert.match(sql, /CREATE TABLE IF NOT EXISTS mrkrn_share_events/);
	assert.match(sql, /CREATE INDEX IF NOT EXISTS idx_mrkrn_article_likes_user_created/);

	const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
	assert.equal(pkg.scripts?.deploy, "astro build && node scripts/oneclick-deploy.mjs");
	assert.ok(pkg.cloudflare?.bindings?.DB?.description);
	assert.ok(pkg.cloudflare?.bindings?.EMDASH_ENCRYPTION_KEY?.description);
	assert.match(pkg.cloudflare?.bindings?.EMDASH_OAUTH_GOOGLE_CLIENT_ID?.description ?? "", /skippable/i);

	const gitignore = await readFile(new URL("../.gitignore", import.meta.url), "utf8");
	assert.match(gitignore, /!\.dev\.vars\.example/);

	const devVarsExample = await readFile(new URL("../.dev.vars.example", import.meta.url), "utf8");
	assert.match(devVarsExample, /^EMDASH_ENCRYPTION_KEY=\s*$/m);
	assert.match(devVarsExample, /^EMDASH_OAUTH_GOOGLE_CLIENT_ID=\s*$/m);
	assert.match(devVarsExample, /^EMDASH_OAUTH_GOOGLE_CLIENT_SECRET=\s*$/m);
});

test("1-Click Safe Update assesses migration reports safely and ships gated GitHub workflow", async () => {
	assert.deepEqual(
		assessMigrationReport({
			target: { fingerprint: "abc123" },
			pending: ["097_new"],
			knownApplied: ["001_initial"],
			unknownApplied: [],
		}),
		{
			fingerprint: "abc123",
			pendingCount: 1,
			knownAppliedCount: 1,
			hasExistingSchema: true,
		},
	);

	assert.throws(
		() =>
			assessMigrationReport({
				target: { fingerprint: "abc123" },
				pending: [],
				knownApplied: ["001_initial"],
				unknownApplied: ["999_custom_conflict"],
			}),
		/unknown\/diverged migrations/i,
	);

	assert.throws(
		() =>
			assessMigrationReport({
				target: { fingerprint: "abc123" },
				pending: ["097_new"],
				lock: { id: "lock-1", heldSince: "2026-12-10T00:00:00Z" },
			}),
		/lock is currently held/i,
	);

	const wf = await readFile(new URL("../.github/workflows/safe-update.yml", import.meta.url), "utf8");
	assert.match(wf, /workflow_dispatch:/);
	assert.match(wf, /pnpm test/);
	assert.match(wf, /pnpm typecheck/);
	assert.match(wf, /pnpm build/);
	assert.match(wf, /oneclick-deploy\.mjs --dry-run/);
});
