import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import {
	htmlToPortableText,
	portableTextToHtml,
	rewriteInternalHref,
} from "../src/utils/migration/content-convert.ts";
import {
	buildContentExportPackage,
	buildSystemBackupPackage,
	validateBackupPackage,
} from "../src/utils/migration/exporters.ts";
import { parseUniversalMigrationFile } from "../src/utils/migration/parsers.ts";
import {
	buildPreviewForBundle,
	clearMigrationHistory,
	collectSiteSnapshot,
	executeImportBatch,
	isValidBackupFilename,
	listMigrationHistory,
	recordMigrationHistory,
	restoreBackupWithRollback,
} from "../src/utils/migration/server.ts";
import type { NormalizedMigrationBundle } from "../src/utils/migration/types.ts";
import { buildZipArchive, parseZipArchive } from "../src/utils/migration/zip.ts";

function createD1Adapter(sqlite: DatabaseSync): D1Database {
	const wrapStmt = (sql: string, params: unknown[] = []) => ({
		bind(...nextParams: unknown[]) {
			return wrapStmt(sql, nextParams);
		},
		async first<T = Record<string, unknown>>() {
			const row = sqlite.prepare(sql).get(...(params as [])) as T | undefined;
			return row ?? null;
		},
		async all<T = Record<string, unknown>>() {
			const results = sqlite.prepare(sql).all(...(params as [])) as T[];
			return { results, success: true, meta: {} } as D1Result<T>;
		},
		async run() {
			const info = sqlite.prepare(sql).run(...(params as []));
			return { success: true, meta: { changes: info.changes } } as D1Result<unknown>;
		},
	});
	return {
		prepare(sql: string) {
			return wrapStmt(sql) as unknown as D1PreparedStatement;
		},
	} as unknown as D1Database;
}

function createInMemoryEmDashDb(): DatabaseSync {
	const db = new DatabaseSync(":memory:");
	db.exec(`
		CREATE TABLE options (name TEXT PRIMARY KEY, value TEXT NOT NULL, revision TEXT DEFAULT '0' NOT NULL);
		CREATE TABLE media_folders (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE);
		CREATE TABLE media (id TEXT PRIMARY KEY, filename TEXT NOT NULL, mime_type TEXT NOT NULL, size INTEGER, width INTEGER, height INTEGER, alt TEXT, caption TEXT, storage_key TEXT NOT NULL, content_hash TEXT, created_at TEXT, author_id TEXT, status TEXT DEFAULT 'ready', blurhash TEXT, dominant_color TEXT, folder_id TEXT, focal_x REAL, focal_y REAL);
		CREATE TABLE _emdash_bylines (id TEXT PRIMARY KEY, slug TEXT NOT NULL, display_name TEXT NOT NULL, bio TEXT, avatar_media_id TEXT, website_url TEXT, user_id TEXT, is_guest INTEGER DEFAULT 0, created_at TEXT, updated_at TEXT, locale TEXT DEFAULT 'en', translation_group TEXT, UNIQUE(slug, locale));
		CREATE TABLE taxonomies (id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL, label TEXT NOT NULL, parent_id TEXT, data TEXT, locale TEXT DEFAULT 'en', translation_group TEXT, sort_order INTEGER DEFAULT 0, UNIQUE(name, slug, locale));
		CREATE TABLE revisions (id TEXT PRIMARY KEY, collection TEXT NOT NULL, entry_id TEXT NOT NULL, data TEXT NOT NULL, author_id TEXT, created_at TEXT, kind TEXT, edited_by TEXT);
		CREATE TABLE ec_posts (id TEXT PRIMARY KEY, slug TEXT, status TEXT DEFAULT 'draft', author_id TEXT, primary_byline_id TEXT, created_at TEXT, updated_at TEXT, published_at TEXT, scheduled_at TEXT, deleted_at TEXT, version INTEGER DEFAULT 1, live_revision_id TEXT, draft_revision_id TEXT, locale TEXT DEFAULT 'en', translation_group TEXT, title TEXT NOT NULL, featured_image TEXT, content TEXT, excerpt TEXT, dek TEXT, is_featured INTEGER, UNIQUE(slug, locale));
		CREATE TABLE ec_pages (id TEXT PRIMARY KEY, slug TEXT, status TEXT DEFAULT 'draft', author_id TEXT, primary_byline_id TEXT, created_at TEXT, updated_at TEXT, published_at TEXT, scheduled_at TEXT, deleted_at TEXT, version INTEGER DEFAULT 1, live_revision_id TEXT, draft_revision_id TEXT, locale TEXT DEFAULT 'en', translation_group TEXT, title TEXT NOT NULL, content TEXT, excerpt TEXT, UNIQUE(slug, locale));
		CREATE TABLE content_taxonomies (collection TEXT NOT NULL, entry_id TEXT NOT NULL, taxonomy_id TEXT NOT NULL, status TEXT, scheduled_at TEXT, deleted_at TEXT, locale TEXT, published_at TEXT, created_at TEXT, PRIMARY KEY (collection, entry_id, taxonomy_id));
		CREATE TABLE _emdash_content_bylines (id TEXT PRIMARY KEY, collection_slug TEXT NOT NULL, content_id TEXT NOT NULL, byline_id TEXT NOT NULL, sort_order INTEGER DEFAULT 0, role_label TEXT, created_at TEXT, UNIQUE(collection_slug, content_id, byline_id));
		CREATE TABLE _emdash_comments (id TEXT PRIMARY KEY, collection TEXT NOT NULL, content_id TEXT NOT NULL, parent_id TEXT, author_name TEXT NOT NULL, author_email TEXT NOT NULL, author_user_id TEXT, body TEXT NOT NULL, status TEXT DEFAULT 'pending', ip_hash TEXT, user_agent TEXT, moderation_metadata TEXT, created_at TEXT, updated_at TEXT);
		CREATE TABLE _emdash_seo (collection TEXT NOT NULL, content_id TEXT NOT NULL, seo_title TEXT, seo_description TEXT, seo_image TEXT, seo_canonical TEXT, seo_no_index INTEGER DEFAULT 0, created_at TEXT, updated_at TEXT, PRIMARY KEY(collection, content_id));
		CREATE TABLE _emdash_redirects (id TEXT PRIMARY KEY, source TEXT NOT NULL, destination TEXT NOT NULL, type INTEGER DEFAULT 301, is_pattern INTEGER DEFAULT 0, enabled INTEGER DEFAULT 1, hits INTEGER DEFAULT 0, last_hit_at TEXT, group_name TEXT, auto INTEGER DEFAULT 0, created_at TEXT, updated_at TEXT, config_revision TEXT, source_guard INTEGER, write_generation INTEGER);
		CREATE TABLE _emdash_menus (id TEXT PRIMARY KEY, name TEXT NOT NULL, label TEXT NOT NULL, created_at TEXT, updated_at TEXT, locale TEXT DEFAULT 'en', translation_group TEXT);
		CREATE TABLE _emdash_menu_items (id TEXT PRIMARY KEY, menu_id TEXT NOT NULL, parent_id TEXT, sort_order INTEGER DEFAULT 0, type TEXT NOT NULL, reference_collection TEXT, reference_id TEXT, custom_url TEXT, label TEXT NOT NULL, title_attr TEXT, target TEXT, css_classes TEXT, created_at TEXT, locale TEXT DEFAULT 'en', translation_group TEXT);
		CREATE TABLE _plugin_storage (plugin_id TEXT NOT NULL, collection TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT, updated_at TEXT, revision TEXT DEFAULT '0', PRIMARY KEY(plugin_id, collection, id));
		CREATE VIRTUAL TABLE _emdash_fts_posts USING fts5(id UNINDEXED, locale UNINDEXED, title, content);
		CREATE VIRTUAL TABLE _emdash_fts_pages USING fts5(id UNINDEXED, locale UNINDEXED, title, content, excerpt);
	`);
	return db;
}

function createMockR2Bucket(): R2Bucket {
	const store = new Map<string, { data: Uint8Array; meta: Record<string, string>; uploaded: Date }>();
	return {
		async put(key: string, value: ArrayBuffer | ArrayBufferView | string, opts?: { customMetadata?: Record<string, string> }) {
			const bytes =
				typeof value === "string"
					? new TextEncoder().encode(value)
					: value instanceof ArrayBuffer
						? new Uint8Array(value)
						: new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
			store.set(key, { data: bytes.slice(), meta: opts?.customMetadata ?? {}, uploaded: new Date() });
			return { key, size: bytes.byteLength } as R2Object;
		},
		async get(key: string) {
			const hit = store.get(key);
			if (!hit) return null;
			return {
				key,
				size: hit.data.byteLength,
				customMetadata: hit.meta,
				uploaded: hit.uploaded,
				async arrayBuffer() {
					return hit.data.buffer.slice(hit.data.byteOffset, hit.data.byteOffset + hit.data.byteLength);
				},
			} as unknown as R2ObjectBody;
		},
		async delete(keys: string | string[]) {
			const arr = Array.isArray(keys) ? keys : [keys];
			for (const k of arr) store.delete(k);
		},
		async list(opts?: { prefix?: string }) {
			const objects = [...store.entries()]
				.filter(([k]) => !opts?.prefix || k.startsWith(opts.prefix))
				.map(([k, v]) => ({ key: k, size: v.data.byteLength, customMetadata: v.meta, uploaded: v.uploaded }));
			return { objects, truncated: false, delimitedPrefixes: [] } as unknown as R2Objects;
		},
	} as unknown as R2Bucket;
}

test("ZIP reader & writer round-trips text and binary entries while blocking path traversal", async () => {
	const samplePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
	const archive = await buildZipArchive([
		{ path: "manifest.json", data: '{"format":"test"}'.repeat(20) },
		{ path: "media/files/logo.png", data: samplePng, compress: false },
	]);
	const parsed = await parseZipArchive(archive);
	assert.equal(parsed.length, 2);
	assert.equal(new TextDecoder().decode(parsed[0].data), '{"format":"test"}'.repeat(20));
	assert.deepEqual(parsed[1].data, samplePng);

	await assert.rejects(() => buildZipArchive([{ path: "../escape.txt", data: "bad" }]));
});

test("HTML <-> Portable Text conversion preserves internal links, headings, lists, and code", () => {
	assert.equal(
		rewriteInternalHref("https://oldsite.com/2025/04/my-article/", ["https://oldsite.com"]),
		"/my-article",
	);
	const blocks = htmlToPortableText(
		`<h2>Architecture</h2><p>Read <a href="https://oldsite.com/2024/11/deep-dive/">more</a> and <strong>verify</strong>.</p><ul><li>Item One</li><li>Item Two</li></ul><pre><code>const ok = true;</code></pre>`,
		{ sourceSiteUrls: ["https://oldsite.com"] },
	);
	assert.equal(blocks.length, 5);
	const htmlOut = portableTextToHtml(blocks);
	assert.equal(htmlOut.includes('href="/deep-dive"'), true);
	assert.equal(htmlOut.includes("<strong>verify</strong>"), true);
	assert.equal(htmlOut.includes("<ul>"), true);
});

test("WordPress WXR, Blogger Atom, Ghost JSON, Medium HTML, Substack CSV/ZIP, and Generic CSV parse accurately", async () => {
	// 1. WordPress WXR
	const wxr = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:wp="http://wordpress.org/export/1.2/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel><title>WP Blog</title><link>https://wp.example.com</link>
<wp:author><wp:author_id>1</wp:author_id><wp:author_login>alice</wp:author_login><wp:author_email>a@example.com</wp:author_email><wp:author_display_name>Alice</wp:author_display_name></wp:author>
<wp:category><wp:category_nicename>ai</wp:category_nicename><wp:cat_name>AI</wp:cat_name></wp:category>
<item><title>Hero Img</title><wp:post_id>99</wp:post_id><wp:post_type>attachment</wp:post_type><wp:attachment_url>https://wp.example.com/hero.png</wp:attachment_url></item>
<item><title>WP Hello</title><wp:post_id>10</wp:post_id><wp:post_name>wp-hello</wp:post_name><wp:status>publish</wp:status><wp:post_type>post</wp:post_type><wp:post_date_gmt>2025-05-01 12:00:00</wp:post_date_gmt><dc:creator>alice</dc:creator><content:encoded><![CDATA[<p>Body from <a href="https://wp.example.com/about">about</a>.</p>]]></content:encoded><category domain="category" nicename="ai"><![CDATA[AI]]></category><category domain="post_tag" nicename="llm"><![CDATA[LLM]]></category><wp:postmeta><wp:meta_key>_thumbnail_id</wp:meta_key><wp:meta_value>99</wp:meta_value></wp:postmeta><wp:postmeta><wp:meta_key>_yoast_wpseo_title</wp:meta_key><wp:meta_value>SEO Title WP</wp:meta_value></wp:postmeta><wp:comment><wp:comment_id>5</wp:comment_id><wp:comment_author>Bob</wp:comment_author><wp:comment_author_email>bob@example.com</wp:comment_author_email><wp:comment_content>Nice!</wp:comment_content><wp:comment_approved>1</wp:comment_approved><wp:comment_parent>0</wp:comment_parent></wp:comment></item>
<item><title>About WP</title><wp:post_id>11</wp:post_id><wp:post_name>about</wp:post_name><wp:status>publish</wp:status><wp:post_type>page</wp:post_type><content:encoded><![CDATA[<p>About page</p>]]></content:encoded></item>
</channel></rss>`;
	const wpBundle = await parseUniversalMigrationFile("wordpress.xml", new TextEncoder().encode(wxr), "auto");
	assert.equal(wpBundle.sourcePlatform, "wordpress");
	assert.equal(wpBundle.posts.length, 1);
	assert.equal(wpBundle.pages.length, 1);
	assert.equal(wpBundle.posts[0].seo?.seoTitle, "SEO Title WP");
	assert.equal(wpBundle.posts[0].featuredImageUrl, "https://wp.example.com/hero.png");
	assert.equal(wpBundle.comments.length, 1);

	// 2. Blogger Atom
	const bloggerXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:thr="http://purl.org/syndication/thread/1.0">
<title>My Blogspot</title>
<entry><id>tag:blogger.com,1999:blog-1.post-42</id><category scheme="http://schemas.google.com/g/2005#kind" term="http://schemas.google.com/blogger/2008/kind#post"/><category scheme="http://www.blogger.com/atom/ns#" term="Cloud"/><title>Blogger Story</title><published>2024-07-02T10:00:00Z</published><link rel="alternate" href="https://foo.blogspot.com/2024/07/blogger-story.html"/><author><name>Karan</name></author><content type="html">&lt;p&gt;Hello Blogger&lt;/p&gt;</content></entry>
<entry><id>tag:blogger.com,1999:blog-1.comment-7</id><category scheme="http://schemas.google.com/g/2005#kind" term="http://schemas.google.com/blogger/2008/kind#comment"/><thr:in-reply-to ref="tag:blogger.com,1999:blog-1.post-42"/><author><name>Ria</name></author><content type="text">Great read</content></entry>
</feed>`;
	const bloggerBundle = await parseUniversalMigrationFile("takeout.xml", new TextEncoder().encode(bloggerXml), "auto");
	assert.equal(bloggerBundle.sourcePlatform, "blogger");
	assert.equal(bloggerBundle.posts[0].slug, "blogger-story");
	assert.equal(bloggerBundle.comments[0].entrySlug, "blogger-story");

	// 3. Ghost CMS
	const ghostJson = JSON.stringify({
		db: [
			{
				data: {
					settings: [{ key: "title", value: "Ghost Pub" }],
					users: [{ id: "u1", slug: "maya", name: "Maya" }],
					tags: [{ id: "t1", slug: "chips", name: "Chips" }],
					posts_tags: [{ post_id: "p1", tag_id: "t1" }],
					posts_authors: [{ post_id: "p1", author_id: "u1" }],
					posts_meta: [{ post_id: "p1", meta_title: "Ghost SEO" }],
					posts: [{ id: "p1", slug: "silicon-trends", title: "Silicon Trends", type: "post", status: "published", html: "<p>Ghost post</p>", published_at: "2026-01-10T00:00:00Z" }],
				},
			},
		],
	});
	const ghostBundle = await parseUniversalMigrationFile("ghost.json", new TextEncoder().encode(ghostJson), "auto");
	assert.equal(ghostBundle.sourcePlatform, "ghost");
	assert.equal(ghostBundle.posts[0].tags[0], "chips");
	assert.equal(ghostBundle.posts[0].seo?.seoTitle, "Ghost SEO");

	// 4. Medium HTML
	const mediumHtml = `<html><body><article><h1 class="p-name">Medium Deep Dive</h1><time class="dt-published" datetime="2025-09-01T08:00:00Z"></time><a class="p-canonical" href="https://medium.com/@dev/medium-deep-dive-123"></a><a class="p-author">Sam</a><section data-field="body"><p>Medium body</p></section><a class="p-category">Engineering</a></article></body></html>`;
	const mediumBundle = await parseUniversalMigrationFile("2025-09-01_Medium-Deep-Dive.html", new TextEncoder().encode(mediumHtml), "medium");
	assert.equal(mediumBundle.posts[0].title, "Medium Deep Dive");

	// 5. Substack ZIP
	const subZip = await buildZipArchive([
		{ path: "posts.csv", data: "post_id,post_date,is_published,title,subtitle,type\n123.future-compute,2025-11-01T09:00:00Z,true,Future Compute,Weekly note,newsletter" },
		{ path: "posts/123.future-compute.html", data: "<p>Newsletter body content</p>" },
	]);
	const subBundle = await parseUniversalMigrationFile("substack.zip", subZip, "auto");
	assert.equal(subBundle.sourcePlatform, "substack");
	assert.equal(subBundle.posts[0].slug, "future-compute");
	assert.equal(subBundle.posts[0].excerpt, "Weekly note");

	// 6. Generic CSV
	const csv = 'title,slug,status,categories,tags,content\n"CSV Post",csv-post,published,"News,AI",gpu,"<p>From CSV</p>"';
	const csvBundle = await parseUniversalMigrationFile("export.csv", new TextEncoder().encode(csv), "generic");
	assert.equal(csvBundle.posts[0].slug, "csv-post");
	assert.deepEqual(csvBundle.posts[0].categories, ["news", "ai"]);
});

test("Content Export, Full Backup Integrity Validation, Batch Duplicate Handling, Restore & Rollback work end-to-end", async () => {
	const sqlite = createInMemoryEmDashDb();
	const d1 = createD1Adapter(sqlite);
	const r2 = createMockR2Bucket();

	const sampleBundle: NormalizedMigrationBundle = {
		sourcePlatform: "emdash",
		sourceFormat: "emdash-export",
		sourceSite: { title: "MRKRN Test", url: "https://mrkrn.com" },
		authors: [{ slug: "elena", displayName: "Elena" }],
		terms: [
			{ taxonomy: "category", slug: "ai", label: "AI" },
			{ taxonomy: "tag", slug: "gpu", label: "GPU" },
		],
		media: [{ storageKey: "sample.png", filename: "sample.png", mimeType: "image/png", bytes: new Uint8Array([1, 2, 3, 4]) }],
		posts: [
			{
				collection: "posts",
				slug: "deterministic-runtime",
				title: "Deterministic Runtime",
				status: "published",
				excerpt: "Original excerpt",
				html: "<p>Runtime details.</p>",
				publishedAt: "2026-01-15T10:00:00.000Z",
				authorSlug: "elena",
				authorName: "Elena",
				categories: ["ai"],
				tags: ["gpu"],
				featuredImageMediaKey: "sample.png",
				seo: { seoTitle: "Deterministic SEO", focusKeyphrase: "deterministic" },
			},
			{
				collection: "posts",
				slug: "second-post",
				title: "Second Post",
				status: "published",
				html: "<p>Second body.</p>",
				publishedAt: "2026-02-01T10:00:00.000Z",
				categories: ["ai"],
				tags: [],
			},
		],
		pages: [
			{
				collection: "pages",
				slug: "about",
				title: "About",
				status: "published",
				html: "<p>About us</p>",
				categories: [],
				tags: [],
			},
		],
		comments: [
			{
				collection: "posts",
				entrySlug: "deterministic-runtime",
				authorName: "Reader",
				authorEmail: "r@example.com",
				body: "Insightful!",
				status: "approved",
			},
		],
		redirects: [{ source: "/old", destination: "/deterministic-runtime", type: 301 }],
		menus: [],
		warnings: [],
	};

	// Batch import (batchSize = 1 to verify batching across posts & pages)
	let offset = 0;
	let batches = 0;
	while (true) {
		const res = await executeImportBatch(d1, r2, "https://mrkrn.com", sampleBundle, {
			duplicateStrategy: "skip",
			offset,
			batchSize: 1,
		});
		batches++;
		if (res.done) break;
		offset = res.nextOffset;
	}
	assert.equal(batches, 3);
	assert.equal((sqlite.prepare("SELECT COUNT(*) AS c FROM ec_posts").get() as { c: number }).c, 2);
	assert.equal((sqlite.prepare("SELECT COUNT(*) AS c FROM _emdash_comments").get() as { c: number }).c, 1);

	// Duplicate preview + skip vs replace
	const preview = await buildPreviewForBundle(d1, sampleBundle);
	assert.equal(preview.duplicates.length, 3);

	const skipRes = await executeImportBatch(d1, r2, "https://mrkrn.com", sampleBundle, {
		duplicateStrategy: "skip",
		offset: 0,
		batchSize: 10,
	});
	assert.equal(skipRes.counts.postsSkipped, 2);

	const modifiedBundle = structuredClone(sampleBundle);
	modifiedBundle.posts[0].title = "Deterministic Runtime Updated";
	const replaceRes = await executeImportBatch(d1, r2, "https://mrkrn.com", modifiedBundle, {
		duplicateStrategy: "replace",
		offset: 0,
		batchSize: 10,
	});
	assert.equal(replaceRes.counts.postsUpdated, 2);
	const updatedRow = sqlite.prepare("SELECT title FROM ec_posts WHERE slug='deterministic-runtime'").get() as { title: string };
	assert.equal(updatedRow.title, "Deterministic Runtime Updated");

	// Granular Content Export (selected post only in XML + EmDash ZIP)
	const xmlExport = await buildContentExportPackage(sampleBundle, {
		format: "xml",
		selectedPostSlugs: ["deterministic-runtime"],
		includePages: false,
	});
	assert.equal(xmlExport.manifest.counts.posts, 1);
	assert.equal(new TextDecoder().decode(xmlExport.bytes).includes("Deterministic Runtime"), true);

	const emdashZipExport = await buildContentExportPackage(sampleBundle, {
		format: "emdash-zip",
	});
	assert.equal(emdashZipExport.manifest.counts.mediaBinaries, 1);

	// Full System Backup + Tamper Detection
	const fullBackup = await buildSystemBackupPackage(
		{
			...sampleBundle,
			databaseTables: {
				ec_posts: sqlite.prepare("SELECT * FROM ec_posts").all() as Array<Record<string, unknown>>,
				ec_pages: sqlite.prepare("SELECT * FROM ec_pages").all() as Array<Record<string, unknown>>,
				options: [],
			},
		},
		"full-backup",
		"zip",
	);
	assert.equal(isValidBackupFilename(fullBackup.filename), true);

	const validCheck = await validateBackupPackage(fullBackup.bytes, fullBackup.filename);
	assert.equal(validCheck.validation.valid, true);
	assert.equal(validCheck.validation.integrityPassed, true);
	assert.equal(validCheck.validation.isSystemBackup, true);

	// Mutate DB then Restore (requires confirmation first!)
	sqlite.prepare("DELETE FROM ec_posts WHERE slug='second-post'").run();
	assert.equal((sqlite.prepare("SELECT COUNT(*) AS c FROM ec_posts").get() as { c: number }).c, 1);

	const unconfirmed = await restoreBackupWithRollback(d1, r2, "https://mrkrn.com", fullBackup.bytes, fullBackup.filename, {
		confirmOverwrite: false,
	});
	assert.equal(unconfirmed.ok, false);

	const restored = await restoreBackupWithRollback(d1, r2, "https://mrkrn.com", fullBackup.bytes, fullBackup.filename, {
		confirmOverwrite: true,
	});
	assert.equal(restored.ok, true);
	assert.equal(Boolean(restored.preRestoreBackupName), true);
	assert.equal((sqlite.prepare("SELECT COUNT(*) AS c FROM ec_posts").get() as { c: number }).c, 2);

	// Corrupt backup ZIP triggers integrity failure before touching data
	const badJsonBackup = new TextEncoder().encode(
		JSON.stringify({
			manifest: {
				format: "mrkrn-system-backup",
				formatVersion: "1.0.0",
				scope: "full-backup",
				sourcePlatform: "emdash",
				generatedAt: new Date().toISOString(),
				siteTitle: "MRKRN",
				siteUrl: "",
				counts: { posts: 1, pages: 0, categories: 0, tags: 0, authors: 0, comments: 0, media: 0 },
				sha256: "0".repeat(64),
			},
			payload: { databaseTables: { ec_posts: [] } },
		}),
	);
	const tamperedCheck = await validateBackupPackage(badJsonBackup, "tampered.json");
	assert.equal(tamperedCheck.validation.valid, false);
	assert.equal(tamperedCheck.validation.integrityPassed, false);
});

test("EmDash native backup format (emdash-backup) exports, validates regardless of key order, and restores cleanly", async () => {
	const sqlite = createInMemoryEmDashDb();
	const d1 = createD1Adapter(sqlite);
	const r2 = createMockR2Bucket();

	const snapshot = await collectSiteSnapshot(d1, r2, "https://mrkrn.com", {
		includeDatabaseTables: true,
		includeMediaBinaries: false,
	});
	const nativePkg = await buildSystemBackupPackage(snapshot, "full-backup", "emdash-backup");
	assert.match(nativePkg.filename, /^emdash-backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-[0-9a-f]{8}\.json$/);
	assert.equal(isValidBackupFilename(nativePkg.filename), true);

	// Emulate EmDash core backup where `schema` / huge `tables` appear BEFORE `format: "emdash-backup"`
	const corePayload = JSON.stringify({
		schema: { dialect: "sqlite", padding: "x".repeat(20000) },
		tables: {
			options: [{ name: "emdash:site_title", value: JSON.stringify("Native Core Site") }],
			ec_posts: [
				{
					id: "post_native_1",
					slug: "native-emdash-story",
					title: "Native EmDash Story",
					status: "published",
					content: JSON.stringify([{ _type: "block", children: [{ _type: "span", text: "Native content." }] }]),
					published_at: "2026-02-01T12:00:00.000Z",
				},
			],
		},
		format: "emdash-backup",
		formatVersion: 1,
		generatedAt: "2026-02-01T12:05:00.000Z",
	});
	const nativeBytes = new TextEncoder().encode(corePayload);
	const checked = await validateBackupPackage(nativeBytes, "emdash-backup-2026-02-01T12-05-00-abcd1234.json");
	assert.equal(checked.validation.valid, true);
	assert.equal(checked.validation.format, "emdash-backup");
	assert.equal(checked.validation.sourcePlatform, "emdash");
	assert.equal(checked.validation.siteTitle, "Native Core Site");
	assert.equal(checked.validation.isSystemBackup, true);
	assert.equal(checked.validation.counts.posts, 1);

	const restoreRes = await restoreBackupWithRollback(
		d1,
		r2,
		"https://mrkrn.com",
		nativeBytes,
		"emdash-backup-2026-02-01T12-05-00-abcd1234.json",
		{ confirmOverwrite: true, actor: "tester" },
	);
	assert.equal(restoreRes.ok, true);
	const restoredPost = sqlite.prepare("SELECT title FROM ec_posts WHERE slug='native-emdash-story'").get() as { title?: string } | undefined;
	assert.equal(restoredPost?.title, "Native EmDash Story");
});

test("executeImportBatch handles ec_pages without an excerpt column across insert, replace, and merge", async () => {
	const sqlite = createInMemoryEmDashDb();
	sqlite.exec(`
		DROP TABLE ec_pages;
		CREATE TABLE ec_pages (
			id TEXT PRIMARY KEY,
			slug TEXT,
			status TEXT DEFAULT 'draft',
			author_id TEXT,
			primary_byline_id TEXT,
			created_at TEXT,
			updated_at TEXT,
			published_at TEXT,
			scheduled_at TEXT,
			deleted_at TEXT,
			version INTEGER DEFAULT 1,
			live_revision_id TEXT,
			draft_revision_id TEXT,
			locale TEXT DEFAULT 'en',
			translation_group TEXT,
			title TEXT NOT NULL,
			content TEXT,
			UNIQUE(slug, locale)
		);
	`);
	const d1 = createD1Adapter(sqlite);
	const r2 = createMockR2Bucket();

	const pageBundle: NormalizedMigrationBundle = {
		sourcePlatform: "emdash",
		sourceFormat: "emdash-json",
		authors: [],
		terms: [],
		media: [],
		posts: [],
		pages: [
			{
				collection: "pages",
				slug: "about",
				title: "About MRKRN",
				status: "published",
				excerpt: "Independent technology coverage.",
				html: "<p>About us</p>",
			},
			{
				collection: "pages",
				slug: "privacy",
				title: "Privacy",
				status: "published",
				excerpt: "Privacy policy summary.",
				html: "<p>Privacy</p>",
			},
		],
		comments: [],
		redirects: [],
		menus: [],
		warnings: [],
	};

	const created = await executeImportBatch(d1, r2, "https://mrkrn.com", pageBundle, {
		duplicateStrategy: "skip",
		importPosts: false,
		importPages: true,
	});
	assert.equal(created.ok, true);
	assert.equal(created.errors.length, 0);
	assert.equal(created.counts.pagesCreated, 2);

	const replaced = await executeImportBatch(d1, r2, "https://mrkrn.com", pageBundle, {
		duplicateStrategy: "replace",
		importPosts: false,
		importPages: true,
	});
	assert.equal(replaced.ok, true);
	assert.equal(replaced.counts.pagesUpdated, 2);

	const merged = await executeImportBatch(d1, r2, "https://mrkrn.com", pageBundle, {
		duplicateStrategy: "merge",
		importPosts: false,
		importPages: true,
	});
	assert.equal(merged.ok, true);
	assert.equal(merged.counts.pagesMerged, 2);
});

test("restoreBackupWithRollback preserves live _emdash_collections IDs so EmDash media usage capture triggers do not abort", async () => {
	const sqlite = createInMemoryEmDashDb();
	sqlite.exec(`
		CREATE TABLE IF NOT EXISTS _emdash_collections (
			id TEXT PRIMARY KEY,
			slug TEXT UNIQUE,
			label TEXT
		);
		CREATE TABLE IF NOT EXISTS _emdash_media_usage_index_status (
			adapter_id TEXT NOT NULL,
			scope_type TEXT NOT NULL,
			scope_key TEXT NOT NULL,
			collection_id TEXT NOT NULL,
			capture_state TEXT NOT NULL DEFAULT 'active',
			change_epoch INTEGER NOT NULL DEFAULT 0,
			status TEXT DEFAULT 'complete',
			completed_at TEXT,
			updated_at TEXT,
			PRIMARY KEY (adapter_id, scope_type, scope_key)
		);
		INSERT INTO _emdash_collections (id, slug, label) VALUES ('col_live_posts', 'posts', 'Posts');
		INSERT INTO _emdash_media_usage_index_status (adapter_id, scope_type, scope_key, collection_id, capture_state, change_epoch)
		VALUES ('content-media', 'collection', 'posts', 'col_live_posts', 'active', 1);
		CREATE TRIGGER ec_posts_media_capture_del AFTER DELETE ON ec_posts FOR EACH ROW
		BEGIN
			UPDATE _emdash_media_usage_index_status
			SET change_epoch = change_epoch + 1
			WHERE adapter_id = 'content-media' AND scope_type = 'collection' AND scope_key = 'posts'
				AND collection_id = 'col_live_posts' AND capture_state = 'active'
				AND EXISTS (SELECT 1 FROM _emdash_collections WHERE id = 'col_live_posts' AND slug = 'posts');
			SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'media usage capture inactive') END;
		END;
		INSERT INTO ec_posts (id, slug, status, title, content) VALUES ('p1', 'old-post', 'published', 'Old Post', '[]');
	`);
	const d1 = createD1Adapter(sqlite);
	const r2 = createMockR2Bucket();

	const backupBytes = new TextEncoder().encode(
		JSON.stringify({
			format: "emdash-backup",
			formatVersion: 1,
			generatedAt: "2026-02-10T10:00:00.000Z",
			tables: {
				_emdash_collections: [{ id: "col_different_site", slug: "posts", label: "Posts" }],
				ec_posts: [{ id: "p2", slug: "restored-post", status: "published", title: "Restored Post", content: "[]" }],
			},
		}),
	);

	const res = await restoreBackupWithRollback(d1, r2, "https://mrkrn.com", backupBytes, "emdash-backup-2026-02-10T10-00-00-abcd1234.json", {
		confirmOverwrite: true,
		actor: "tester",
	});
	assert.equal(res.ok, true);
	const colRow = sqlite.prepare("SELECT id FROM _emdash_collections WHERE slug='posts'").get() as { id?: string } | undefined;
	assert.equal(colRow?.id, "col_live_posts");
	const postRow = sqlite.prepare("SELECT title FROM ec_posts WHERE slug='restored-post'").get() as { title?: string } | undefined;
	assert.equal(postRow?.title, "Restored Post");
});

test("clearMigrationHistory removes a single entry or clears all migration/backup audit history cleanly", async () => {
	const sqlite = createInMemoryEmDashDb();
	const d1 = createD1Adapter(sqlite);

	await recordMigrationHistory(d1, { kind: "import", platformOrScope: "wordpress", format: "wxr", status: "success", summary: "Imported 3 posts", actor: "admin" });
	await recordMigrationHistory(d1, { kind: "export", platformOrScope: "content-export", format: "zip", status: "success", summary: "Exported zip", actor: "admin" });
	await recordMigrationHistory(d1, { kind: "backup", platformOrScope: "full-backup", format: "zip", status: "success", summary: "Created backup", actor: "admin" });
	await recordMigrationHistory(d1, { kind: "restore", platformOrScope: "full-backup", format: "json", status: "success", summary: "Restored backup", actor: "admin" });

	const initial = await listMigrationHistory(d1, 20);
	assert.equal(initial.length, 4);

	assert.equal(await clearMigrationHistory(d1, initial[0].id), true);
	const afterOne = await listMigrationHistory(d1, 20);
	assert.equal(afterOne.length, 3);

	assert.equal(await clearMigrationHistory(d1), true);
	const afterAll = await listMigrationHistory(d1, 20);
	assert.equal(afterAll.length, 0);
});
