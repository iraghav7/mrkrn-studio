import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { collectSystemHealthReport, computeHealthSummary } from "../src/utils/system-health.ts";

function createTestD1(sqlite: DatabaseSync): D1Database {
	const wrapStmt = (sql: string, params: unknown[] = []) => ({
		bind(...nextParams: unknown[]) {
			return wrapStmt(sql, nextParams);
		},
		async first<T = Record<string, unknown>>() {
			const row = sqlite.prepare(sql).get(...(params as [])) as T | undefined;
			return row ?? null;
		},
		async all<T = Record<string, unknown>>() {
			const rows = sqlite.prepare(sql).all(...(params as [])) as T[];
			return { results: rows, success: true, meta: {} } as D1Result<T>;
		},
		async run() {
			const info = sqlite.prepare(sql).run(...(params as []));
			return { success: true, meta: { changes: Number(info.changes ?? 0) } } as D1Result;
		},
	});
	return {
		prepare(sql: string) {
			return wrapStmt(sql);
		},
	} as unknown as D1Database;
}

test("computeHealthSummary scores healthy, attention, and critical states accurately", () => {
	assert.deepEqual(
		computeHealthSummary([
			{ id: "a", category: "database", label: "DB", status: "pass", summary: "ok" },
			{ id: "b", category: "analytics", label: "GA", status: "info", summary: "info" },
		]),
		{ overallStatus: "healthy", score: 100 },
	);
	assert.deepEqual(
		computeHealthSummary([
			{ id: "a", category: "database", label: "DB", status: "pass", summary: "ok" },
			{ id: "b", category: "backups", label: "Backups", status: "warn", summary: "missing" },
		]),
		{ overallStatus: "attention", score: 80 },
	);
	assert.deepEqual(
		computeHealthSummary([
			{ id: "a", category: "database", label: "DB", status: "fail", summary: "down" },
			{ id: "b", category: "storage", label: "R2", status: "pass", summary: "ok" },
		]),
		{ overallStatus: "critical", score: 50 },
	);
});

test("collectSystemHealthReport inspects D1 triggers, counts, R2 backups, KV, and SEO indexability", async () => {
	const sqlite = new DatabaseSync(":memory:");
	sqlite.exec(`
		CREATE TABLE ec_posts (id TEXT PRIMARY KEY, deleted_at TEXT);
		CREATE TABLE ec_pages (id TEXT PRIMARY KEY, deleted_at TEXT);
		CREATE TABLE _emdash_collections (id TEXT PRIMARY KEY, slug TEXT);
		CREATE TABLE _emdash_fields (id TEXT PRIMARY KEY);
		CREATE TABLE _emdash_media_usage_index_status (adapter_id TEXT, scope_type TEXT, scope_key TEXT, collection_id TEXT, capture_state TEXT);
		CREATE TABLE taxonomies (id TEXT PRIMARY KEY, name TEXT);
		CREATE TABLE _emdash_bylines (id TEXT PRIMARY KEY);
		CREATE TABLE _emdash_comments (id TEXT PRIMARY KEY);
		CREATE TABLE media (id TEXT PRIMARY KEY);
		CREATE TABLE _emdash_menus (id TEXT PRIMARY KEY);
		CREATE TABLE _emdash_redirects (id TEXT PRIMARY KEY, enabled INTEGER);
		CREATE TABLE _emdash_fts_posts (id TEXT PRIMARY KEY);
		CREATE TABLE _emdash_fts_pages (id TEXT PRIMARY KEY);
		CREATE TABLE options (name TEXT PRIMARY KEY, value TEXT);
		CREATE TABLE _plugin_storage (plugin_id TEXT, collection TEXT, id TEXT, data TEXT);
		INSERT INTO _emdash_collections VALUES ('c_posts', 'posts');
		INSERT INTO _emdash_media_usage_index_status VALUES ('content-media', 'collection', 'posts', 'c_posts', 'active');
		INSERT INTO ec_posts VALUES ('p1', NULL);
		INSERT INTO _emdash_fts_posts VALUES ('p1');
		INSERT INTO options VALUES ('emdash:site_title', '"MRKRN"');
	`);
	const db = createTestD1(sqlite);

	const r2 = {
		async list() {
			return {
				objects: [
					{
						key: "backups/mrkrn-full-backup-2026-12-09T20-00-00.zip",
						size: 4096,
						uploaded: new Date(),
						customMetadata: { scope: "full-backup" },
					},
				],
			};
		},
	} as unknown as R2Bucket;

	const kv = {
		async get() {
			return null;
		},
	} as unknown as KVNamespace;

	const healthy = await collectSystemHealthReport(
		{ DB: db, MEDIA: r2, SESSION: kv, IMAGES: {}, EMDASH_ROOMS: {} },
		"https://mrkrn.com",
	);
	assert.equal(healthy.ok, true);
	assert.equal(healthy.overallStatus, "healthy");
	assert.equal(healthy.score, 100);
	assert.equal(healthy.counts.posts, 1);
	assert.equal(healthy.counts.storedBackups, 1);
	assert.equal(healthy.checks.find((c) => c.id === "schema-triggers")?.status, "pass");

	// Break collection alignment to verify critical trigger mismatch detection
	sqlite.exec("DELETE FROM _emdash_collections");
	const broken = await collectSystemHealthReport(
		{ DB: db, MEDIA: r2, SESSION: kv, IMAGES: {}, EMDASH_ROOMS: {} },
		"https://mrkrn.com",
	);
	assert.equal(broken.ok, false);
	assert.equal(broken.overallStatus, "critical");
	assert.equal(broken.checks.find((c) => c.id === "schema-triggers")?.status, "fail");
});
