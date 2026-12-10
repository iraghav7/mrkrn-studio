import {
	invalidateBylineObjectCache,
	invalidateCollectionCache,
	invalidateMenuObjectCache,
	invalidateTaxonomyObjectCache,
	ulid,
} from "emdash";
import { isSameOriginJsonMutation } from "../engagement.ts";
import {
	htmlToPortableText,
	normalizeSlug,
	portableTextToPlainText,
} from "./content-convert.ts";
import {
	buildCountsFromBundle,
	buildSystemBackupPackage,
	validateBackupPackage,
} from "./exporters.ts";
import type {
	BackupArchiveSummary,
	BackupScope,
	BackupValidationResult,
	DuplicateMatchItem,
	DuplicateStrategy,
	ImportBatchResult,
	MigrationHistoryRecord,
	MigrationPreviewSummary,
	NormalizedEntry,
	NormalizedMigrationBundle,
	PortableTextBlockNode,
} from "./types.ts";

type D1 = D1Database;
type Bucket = R2Bucket;

const BACKUP_PREFIX = "backups/";
const SAFE_BACKUP_NAME_RE = /^(?:mrkrn-(?:pre-restore-)?[a-z0-9-]+-\d{4}-\d{2}-\d{2}T[\d-]+|emdash-backup-[\dT-]+-[0-9a-f]+)\.(?:json|zip)$/;
const SENSITIVE_OPTION_RE = /(?:secret|token|password|ip_salt|ApiKey|tavilyApiKey)/i;

// Ordered carefully to satisfy foreign keys when clearing or inserting database tables.
const SYSTEM_BACKUP_TABLES = [
	"options",
	"_emdash_collections",
	"_emdash_fields",
	"_emdash_block_types",
	"_emdash_block_type_versions",
	"_emdash_taxonomy_defs",
	"_emdash_taxonomy_def_groups",
	"media_folders",
	"media",
	"_emdash_bylines",
	"taxonomies",
	"revisions",
	"ec_posts",
	"ec_pages",
	"content_taxonomies",
	"_emdash_content_bylines",
	"_emdash_comments",
	"_emdash_comment_reactions",
	"_emdash_seo",
	"_emdash_redirects",
	"_emdash_menus",
	"_emdash_menu_items",
	"_emdash_sections",
	"_emdash_widget_areas",
	"_emdash_widgets",
	"_plugin_storage",
	"mrkrn_article_likes",
	"mrkrn_saved_articles",
	"mrkrn_author_follows",
	"mrkrn_share_events",
] as const;

// Collection/schema tables referenced by live SQLite triggers must keep their live IDs intact.
const PRESERVE_LIVE_SCHEMA_TABLES = new Set([
	"_emdash_collections",
	"_emdash_fields",
	"_emdash_block_types",
	"_emdash_block_type_versions",
	"_emdash_taxonomy_defs",
	"_emdash_taxonomy_def_groups",
]);

export function isValidBackupFilename(name: string): boolean {
	return SAFE_BACKUP_NAME_RE.test(name);
}

export function isAdminUser(user: { role?: unknown } | undefined | null): boolean {
	if (!user) return false;
	const role = user.role;
	return role === 50 || role === "50" || String(role).toUpperCase() === "ADMIN";
}

export function isSameOriginMutation(request: Request): boolean {
	const method = request.method.toUpperCase();
	if (method === "GET" || method === "HEAD") return true;
	const ct = (request.headers.get("content-type") || "").toLowerCase();
	if (ct.includes("application/json")) {
		return isSameOriginJsonMutation(request);
	}
	// Multipart uploads from the same admin origin
	const origin = request.headers.get("origin");
	const reqOrigin = new URL(request.url).origin;
	if (!origin) return false;
	return origin === reqOrigin;
}

export function jsonResponse(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Cache-Control": "private, no-store",
			"X-Content-Type-Options": "nosniff",
		},
	});
}

export function requireAdminAccess(
	locals: App.Locals,
	request: Request,
	checkMutationOrigin = true,
): Response | null {
	if (!locals.user) {
		return jsonResponse({ ok: false, error: "Authentication required." }, 401);
	}
	if (!isAdminUser(locals.user)) {
		return jsonResponse({ ok: false, error: "Administrator permissions required." }, 403);
	}
	if (checkMutationOrigin && !isSameOriginMutation(request)) {
		return jsonResponse({ ok: false, error: "Cross-origin mutation blocked." }, 403);
	}
	return null;
}

async function listExistingTables(db: D1): Promise<Set<string>> {
	const { results } = await db
		.prepare("SELECT name FROM sqlite_master WHERE type='table'")
		.all<{ name: string }>();
	return new Set((results ?? []).map((r) => r.name));
}

async function getTableColumns(db: D1, table: string): Promise<Set<string>> {
	try {
		const { results } = await db.prepare(`PRAGMA table_info("${table}")`).all<{ name: string }>();
		return new Set((results ?? []).map((r) => r.name));
	} catch {
		return new Set();
	}
}

async function safeSelectAll(db: D1, table: string, whereSql = ""): Promise<Array<Record<string, unknown>>> {
	try {
		const sql = `SELECT * FROM "${table}"${whereSql ? ` WHERE ${whereSql}` : ""}`;
		const { results } = await db.prepare(sql).all<Record<string, unknown>>();
		return results ?? [];
	} catch {
		return [];
	}
}

function getActorLabel(user?: { email?: unknown; name?: unknown; id?: unknown } | null): string {
	return String(user?.email || user?.name || user?.id || "admin");
}

export async function recordMigrationHistory(
	db: D1,
	record: Omit<MigrationHistoryRecord, "id" | "createdAt">,
): Promise<void> {
	try {
		const id = `mig_${Date.now()}_${ulid().slice(-6)}`;
		const full: MigrationHistoryRecord = {
			...record,
			id,
			createdAt: new Date().toISOString(),
		};
		const now = new Date().toISOString();
		await db
			.prepare(
				"INSERT OR REPLACE INTO _plugin_storage (plugin_id, collection, id, data, created_at, updated_at, revision) VALUES (?, 'migration_audit', ?, ?, ?, ?, '1')",
			)
			.bind("mrkrn-studio", id, JSON.stringify(full), now, now)
			.run();
	} catch {
		/* Best-effort audit logging */
	}
}

export async function listMigrationHistory(db: D1, limit = 30): Promise<MigrationHistoryRecord[]> {
	try {
		const { results } = await db
			.prepare(
				"SELECT data FROM _plugin_storage WHERE plugin_id = 'mrkrn-studio' AND collection = 'migration_audit' ORDER BY created_at DESC LIMIT ?",
			)
			.bind(limit)
			.all<{ data: string }>();
		return (results ?? [])
			.map((row) => {
				try {
					return JSON.parse(row.data) as MigrationHistoryRecord;
				} catch {
					return null;
				}
			})
			.filter((x): x is MigrationHistoryRecord => Boolean(x));
	} catch {
		return [];
	}
}

export async function clearMigrationHistory(db: D1, id?: string): Promise<boolean> {
	try {
		if (id && /^mig_[a-zA-Z0-9_-]{4,64}$/.test(id)) {
			await db
				.prepare("DELETE FROM _plugin_storage WHERE plugin_id = 'mrkrn-studio' AND collection = 'migration_audit' AND id = ?")
				.bind(id)
				.run();
			return true;
		}
		await db
			.prepare("DELETE FROM _plugin_storage WHERE plugin_id = 'mrkrn-studio' AND collection = 'migration_audit'")
			.run();
		return true;
	} catch {
		return false;
	}
}

export async function collectSiteSnapshot(
	db: D1,
	bucket: Bucket | undefined,
	origin: string,
	options: { includeDatabaseTables?: boolean; includeMediaBinaries?: boolean } = {},
): Promise<NormalizedMigrationBundle> {
	const existingTables = await listExistingTables(db);

	const [postRows, pageRows, termRows, relRows, bylineRows, contentBylineRows, mediaRows, commentRows, seoRows, redirectRows, menuRows, menuItemRows, optionRows, storiesRows] =
		await Promise.all([
			safeSelectAll(db, "ec_posts"),
			safeSelectAll(db, "ec_pages"),
			safeSelectAll(db, "taxonomies"),
			safeSelectAll(db, "content_taxonomies"),
			safeSelectAll(db, "_emdash_bylines"),
			safeSelectAll(db, "_emdash_content_bylines"),
			safeSelectAll(db, "media"),
			safeSelectAll(db, "_emdash_comments"),
			safeSelectAll(db, "_emdash_seo"),
			safeSelectAll(db, "_emdash_redirects"),
			safeSelectAll(db, "_emdash_menus"),
			safeSelectAll(db, "_emdash_menu_items"),
			safeSelectAll(db, "options"),
			db
				.prepare("SELECT id, data FROM _plugin_storage WHERE plugin_id = 'mrkrn-studio' AND collection = 'web_stories'")
				.all<{ id: string; data: string }>()
				.then((r) => r.results ?? [])
				.catch(() => []),
		]);

	const siteSettings: Record<string, unknown> = {};
	const pluginSettings: Record<string, unknown> = {};
	for (const row of optionRows) {
		const name = String(row.name || "");
		if (!name || SENSITIVE_OPTION_RE.test(name)) continue;
		let parsed: unknown = row.value;
		if (typeof row.value === "string") {
			try {
				parsed = JSON.parse(row.value);
			} catch {
				parsed = row.value;
			}
		}
		if (name.startsWith("site:") || name === "emdash:site_title" || name === "emdash:site_tagline" || name === "emdash:locale") {
			siteSettings[name] = parsed;
		} else if (name.startsWith("plugin:mrkrn-studio:")) {
			pluginSettings[name] = parsed;
		}
	}

	const bundle: NormalizedMigrationBundle = {
		sourcePlatform: "emdash",
		sourceFormat: "emdash-native",
		sourceSite: {
			title: String(siteSettings["site:title"] || siteSettings["emdash:site_title"] || "MRKRN"),
			tagline: String(siteSettings["site:tagline"] || siteSettings["emdash:site_tagline"] || ""),
			url: origin,
		},
		authors: [],
		terms: [],
		media: [],
		posts: [],
		pages: [],
		comments: [],
		redirects: [],
		menus: [],
		siteSettings,
		pluginSettings,
		visualStories: storiesRows
			.map((r) => {
				try {
					return JSON.parse(r.data) as Record<string, unknown>;
				} catch {
					return null;
				}
			})
			.filter((x): x is Record<string, unknown> => Boolean(x)),
		warnings: [],
	};

	const bylineById = new Map(bylineRows.map((b) => [String(b.id), b]));
	for (const b of bylineRows) {
		bundle.authors.push({
			sourceId: String(b.id || ""),
			slug: String(b.slug || normalizeSlug(b.display_name)),
			displayName: String(b.display_name || "Author"),
			bio: typeof b.bio === "string" ? b.bio : undefined,
			websiteUrl: typeof b.website_url === "string" ? b.website_url : undefined,
			isGuest: Boolean(b.is_guest),
		});
	}

	const termById = new Map(termRows.map((t) => [String(t.id), t]));
	for (const t of termRows) {
		const parentRow = t.parent_id ? termById.get(String(t.parent_id)) : undefined;
		bundle.terms.push({
			sourceId: String(t.id || ""),
			taxonomy: t.name === "category" ? "category" : "tag",
			slug: String(t.slug || normalizeSlug(t.label)),
			label: String(t.label || t.slug),
			parentSlug: parentRow ? String(parentRow.slug) : undefined,
			sortOrder: Number(t.sort_order ?? 0),
		});
	}

	const mediaById = new Map<string, Record<string, unknown>>();
	for (const m of mediaRows) {
		mediaById.set(String(m.id), m);
		const storageKey = String(m.storage_key || m.id || "");
		let binary: Uint8Array | undefined;
		if (options.includeMediaBinaries && bucket && storageKey) {
			try {
				const obj = await bucket.get(storageKey);
				if (obj) binary = new Uint8Array(await obj.arrayBuffer());
			} catch {
				bundle.warnings.push(`Could not read media binary from storage: ${storageKey}`);
			}
		}
		bundle.media.push({
			sourceId: String(m.id || ""),
			storageKey,
			filename: String(m.filename || storageKey),
			mimeType: String(m.mime_type || "application/octet-stream"),
			size: typeof m.size === "number" ? m.size : binary?.byteLength,
			width: typeof m.width === "number" ? m.width : null,
			height: typeof m.height === "number" ? m.height : null,
			alt: typeof m.alt === "string" ? m.alt : undefined,
			caption: typeof m.caption === "string" ? m.caption : undefined,
			sourceUrl: storageKey ? `${origin}/_emdash/api/media/file/${storageKey}` : undefined,
			bytes: binary,
			createdAt: typeof m.created_at === "string" ? m.created_at : undefined,
		});
	}

	const seoByKey = new Map(seoRows.map((s) => [`${s.collection}:${s.content_id}`, s]));
	const firstBylineByEntry = new Map<string, string>();
	for (const cb of contentBylineRows) {
		const k = `${cb.collection_slug}:${cb.content_id}`;
		if (!firstBylineByEntry.has(k)) firstBylineByEntry.set(k, String(cb.byline_id));
	}

	const postSeoPluginRaw = pluginSettings["plugin:mrkrn-studio:postSeoMeta"];
	const postSeoOverrides =
		postSeoPluginRaw && typeof postSeoPluginRaw === "object"
			? (postSeoPluginRaw as Record<string, Record<string, unknown>>)
			: {};

	const mapEntry = (col: "posts" | "pages", row: Record<string, unknown>): NormalizedEntry => {
		const id = String(row.id);
		const slug = String(row.slug || normalizeSlug(row.title || id));
		const cats: string[] = [];
		const tags: string[] = [];
		for (const rel of relRows) {
			if (rel.collection === col && rel.entry_id === id) {
				const term = termById.get(String(rel.taxonomy_id));
				if (term) {
					if (term.name === "category") cats.push(String(term.slug));
					else tags.push(String(term.slug));
				}
			}
		}
		const bylineId = String(row.primary_byline_id || firstBylineByEntry.get(`${col}:${id}`) || "");
		const authorRow = bylineId ? bylineById.get(bylineId) : undefined;
		const seoRow = seoByKey.get(`${col}:${id}`);
		const override = postSeoOverrides[slug];
		let blocks: PortableTextBlockNode[] | undefined;
		if (typeof row.content === "string") {
			try {
				const parsed = JSON.parse(row.content);
				if (Array.isArray(parsed)) blocks = parsed as PortableTextBlockNode[];
			} catch {
				/* ignore */
			}
		}
		let featUrl: string | undefined;
		let featKey: string | undefined;
		if (row.featured_image) {
			try {
				const fi = typeof row.featured_image === "string" ? JSON.parse(row.featured_image) : row.featured_image;
				if (fi && typeof fi === "object") {
					featUrl = typeof fi.src === "string" ? fi.src : typeof fi.url === "string" ? fi.url : undefined;
					const mRow = fi.id ? mediaById.get(String(fi.id)) : undefined;
					if (mRow) featKey = String(mRow.storage_key || "");
				}
			} catch {
				/* ignore */
			}
		}
		return {
			sourceId: id,
			collection: col,
			slug,
			title: String(row.title || slug),
			status: row.deleted_at
				? "trashed"
				: (["published", "draft", "scheduled"].includes(String(row.status))
						? String(row.status)
						: "published") as NormalizedEntry["status"],
			excerpt: typeof row.excerpt === "string" ? row.excerpt : undefined,
			dek: typeof row.dek === "string" ? row.dek : undefined,
			isFeatured: Boolean(row.is_featured),
			portableText: blocks,
			publishedAt: typeof row.published_at === "string" ? row.published_at : null,
			createdAt: typeof row.created_at === "string" ? row.created_at : null,
			updatedAt: typeof row.updated_at === "string" ? row.updated_at : null,
			scheduledAt: typeof row.scheduled_at === "string" ? row.scheduled_at : null,
			authorSlug: authorRow ? String(authorRow.slug) : undefined,
			authorName: authorRow ? String(authorRow.display_name) : undefined,
			categories: cats,
			tags,
			featuredImageUrl: featUrl,
			featuredImageMediaKey: featKey,
			locale: typeof row.locale === "string" ? row.locale : "en",
			seo:
				seoRow || override
					? {
							seoTitle: (seoRow?.seo_title as string | undefined) ?? (override?.seoTitle as string | undefined),
							seoDescription:
								(seoRow?.seo_description as string | undefined) ?? (override?.seoDescription as string | undefined),
							seoImage: seoRow?.seo_image as string | undefined,
							seoCanonical:
								(seoRow?.seo_canonical as string | undefined) ?? (override?.canonicalUrl as string | undefined),
							seoNoIndex: Boolean(seoRow?.seo_no_index ?? override?.noIndex),
							focusKeyphrase: override?.focusKeyphrase as string | undefined,
							cornerstone: Boolean(override?.cornerstone),
						}
					: undefined,
		};
	};

	const entrySlugMap = new Map<string, string>();
	for (const p of postRows) {
		const mapped = mapEntry("posts", p);
		bundle.posts.push(mapped);
		entrySlugMap.set(`posts:${p.id}`, mapped.slug);
	}
	for (const p of pageRows) {
		const mapped = mapEntry("pages", p);
		bundle.pages.push(mapped);
		entrySlugMap.set(`pages:${p.id}`, mapped.slug);
	}

	for (const c of commentRows) {
		const slug = entrySlugMap.get(`${c.collection}:${c.content_id}`);
		if (!slug) continue;
		bundle.comments.push({
			sourceId: String(c.id || ""),
			collection: c.collection === "pages" ? "pages" : "posts",
			entrySlug: slug,
			parentSourceId: c.parent_id ? String(c.parent_id) : undefined,
			authorName: String(c.author_name || "Commenter"),
			authorEmail: String(c.author_email || ""),
			body: String(c.body || ""),
			status: (["approved", "pending", "spam", "trash"].includes(String(c.status))
				? String(c.status)
				: "approved") as NormalizedMigrationBundle["comments"][number]["status"],
			createdAt: typeof c.created_at === "string" ? c.created_at : undefined,
		});
	}

	for (const r of redirectRows) {
		bundle.redirects.push({
			source: String(r.source || ""),
			destination: String(r.destination || "/"),
			type: ([301, 302, 307, 308].includes(Number(r.type)) ? Number(r.type) : 301) as 301 | 302 | 307 | 308,
			isPattern: Boolean(r.is_pattern),
			enabled: r.enabled !== 0,
			groupName: typeof r.group_name === "string" ? r.group_name : undefined,
		});
	}

	for (const menu of menuRows) {
		const items = menuItemRows
			.filter((i) => i.menu_id === menu.id)
			.map((i) => ({
				id: String(i.id),
				parentId: i.parent_id ? String(i.parent_id) : null,
				sortOrder: Number(i.sort_order ?? 0),
				type: String(i.type || "custom"),
				referenceCollection: i.reference_collection ? String(i.reference_collection) : null,
				referenceSlug: i.reference_id ? String(i.reference_id) : null,
				customUrl: i.custom_url ? String(i.custom_url) : null,
				label: String(i.label || ""),
				titleAttr: i.title_attr ? String(i.title_attr) : null,
				target: i.target ? String(i.target) : null,
				cssClasses: i.css_classes ? String(i.css_classes) : null,
			}));
		bundle.menus.push({
			name: String(menu.name),
			label: String(menu.label),
			locale: typeof menu.locale === "string" ? menu.locale : "en",
			items,
		});
	}

	if (options.includeDatabaseTables) {
		const dbDump: Record<string, Array<Record<string, unknown>>> = {};
		for (const tbl of SYSTEM_BACKUP_TABLES) {
			if (!existingTables.has(tbl)) continue;
			if (tbl === "options") {
				const rows = await safeSelectAll(db, "options");
				dbDump[tbl] = rows.filter((r) => !SENSITIVE_OPTION_RE.test(String(r.name || "")));
			} else {
				dbDump[tbl] = await safeSelectAll(db, tbl);
			}
		}
		bundle.databaseTables = dbDump;
	}

	return bundle;
}

export async function buildPreviewForBundle(
	db: D1,
	bundle: NormalizedMigrationBundle,
	integrityValid: boolean | null = null,
): Promise<MigrationPreviewSummary> {
	const [existingPosts, existingPages] = await Promise.all([
		safeSelectAll(db, "ec_posts", "deleted_at IS NULL"),
		safeSelectAll(db, "ec_pages", "deleted_at IS NULL"),
	]);

	const postBySlug = new Map(existingPosts.map((r) => [String(r.slug || "").toLowerCase(), r]));
	const postByTitle = new Map(existingPosts.map((r) => [String(r.title || "").trim().toLowerCase(), r]));
	const pageBySlug = new Map(existingPages.map((r) => [String(r.slug || "").toLowerCase(), r]));
	const pageByTitle = new Map(existingPages.map((r) => [String(r.title || "").trim().toLowerCase(), r]));

	const duplicates: DuplicateMatchItem[] = [];
	const duplicateSet = new Set<string>();

	const inspectList = (
		entries: NormalizedEntry[],
		col: "posts" | "pages",
		bySlug: Map<string, Record<string, unknown>>,
		byTitle: Map<string, Record<string, unknown>>,
	) => {
		for (const item of entries) {
			const slugMatch = bySlug.get(item.slug.toLowerCase());
			const titleMatch = !slugMatch ? byTitle.get(item.title.trim().toLowerCase()) : undefined;
			const hit = slugMatch || titleMatch;
			if (hit) {
				duplicateSet.add(`${col}:${item.slug}`);
				duplicates.push({
					collection: col,
					slug: item.slug,
					title: item.title,
					existingId: String(hit.id),
					existingTitle: String(hit.title || ""),
					existingStatus: String(hit.status || "published"),
					matchReason: slugMatch ? "slug" : "title",
				});
			}
		}
	};

	inspectList(bundle.posts, "posts", postBySlug, postByTitle);
	inspectList(bundle.pages, "pages", pageBySlug, pageByTitle);

	const counts = buildCountsFromBundle(bundle);
	const commentsPerEntry = new Map<string, number>();
	for (const cm of bundle.comments) {
		const k = `${cm.collection}:${cm.entrySlug}`;
		commentsPerEntry.set(k, (commentsPerEntry.get(k) ?? 0) + 1);
	}

	const sampleItems = [...bundle.posts, ...bundle.pages].slice(0, 15).map((item) => ({
		collection: item.collection,
		slug: item.slug,
		title: item.title,
		status: item.status,
		publishedAt: item.publishedAt ?? null,
		categoriesCount: item.categories.length,
		tagsCount: item.tags.length,
		hasFeaturedImage: Boolean(item.featuredImageUrl || item.featuredImageMediaKey),
		hasSeo: Boolean(item.seo && (item.seo.seoTitle || item.seo.seoDescription || item.seo.focusKeyphrase)),
		commentsCount: commentsPerEntry.get(`${item.collection}:${item.slug}`) ?? 0,
		isDuplicate: duplicateSet.has(`${item.collection}:${item.slug}`),
	}));

	return {
		detectedPlatform: bundle.sourcePlatform,
		sourceFormat: bundle.sourceFormat,
		sourceSite: {
			title: bundle.sourceSite?.title || bundle.manifest?.siteTitle || "External Site",
			url: bundle.sourceSite?.url || bundle.manifest?.siteUrl || "",
		},
		counts: {
			posts: counts.posts,
			pages: counts.pages,
			categories: counts.categories,
			tags: counts.tags,
			authors: counts.authors,
			comments: counts.comments,
			media: counts.media,
			mediaWithBinaries: counts.mediaBinaries ?? 0,
			redirects: counts.redirects ?? 0,
			menus: counts.menus ?? 0,
			hasSettings: (counts.settingsKeys ?? 0) > 0,
		},
		duplicates,
		sampleItems,
		warnings: bundle.warnings,
		integrityValid,
	};
}

function isSafeRemoteMediaUrl(rawUrl: string): boolean {
	try {
		const parsed = new URL(rawUrl);
		if (parsed.protocol !== "https:") return false;
		const host = parsed.hostname.toLowerCase();
		if (
			host === "localhost" ||
			host.endsWith(".local") ||
			/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
			/^172\.(1[6-9]|2\d|3[01])\./.test(host)
		) {
			return false;
		}
		return true;
	} catch {
		return false;
	}
}

async function fetchRemoteMediaBytes(url: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
	if (!isSafeRemoteMediaUrl(url)) return null;
	try {
		const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
		if (!res.ok) return null;
		const contentType = (res.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
		if (!contentType.startsWith("image/")) return null;
		const buf = await res.arrayBuffer();
		if (buf.byteLength === 0 || buf.byteLength > 8 * 1024 * 1024) return null;
		return { bytes: new Uint8Array(buf), contentType };
	} catch {
		return null;
	}
}

function decodeBase64ToBytes(b64: string): Uint8Array | null {
	try {
		const raw = b64.includes(",") ? b64.split(",").pop() || "" : b64;
		const bin = atob(raw);
		const arr = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
		return arr;
	} catch {
		return null;
	}
}

export interface ImportExecuteOptions {
	duplicateStrategy: DuplicateStrategy;
	offset: number;
	batchSize: number;
	importPosts?: boolean;
	importPages?: boolean;
	importCategoriesAndTags?: boolean;
	importAuthors?: boolean;
	importComments?: boolean;
	importMedia?: boolean;
	importSeoAndCustomFields?: boolean;
	importSettings?: boolean;
	preserveDates?: boolean;
	preserveSlugs?: boolean;
	fetchRemoteMedia?: boolean;
	actor?: string;
}

export async function executeImportBatch(
	db: D1,
	bucket: Bucket | undefined,
	origin: string,
	bundle: NormalizedMigrationBundle,
	opts: ImportExecuteOptions,
): Promise<ImportBatchResult> {
	const counts: ImportBatchResult["counts"] = {
		authorsCreated: 0,
		termsCreated: 0,
		mediaImported: 0,
		postsCreated: 0,
		postsUpdated: 0,
		postsMerged: 0,
		postsSkipped: 0,
		pagesCreated: 0,
		pagesUpdated: 0,
		pagesMerged: 0,
		pagesSkipped: 0,
		commentsCreated: 0,
		redirectsCreated: 0,
		settingsUpdated: 0,
	};
	const warnings: string[] = [];
	const errors: string[] = [];

	const allEntries: NormalizedEntry[] = [
		...(opts.importPosts !== false ? bundle.posts : []),
		...(opts.importPages !== false ? bundle.pages : []),
	];
	const offset = Math.max(0, opts.offset || 0);
	const batchSize = Math.min(50, Math.max(1, opts.batchSize || 20));
	const batchEntries = allEntries.slice(offset, offset + batchSize);
	const nextOffset = offset + batchEntries.length;
	const done = nextOffset >= allEntries.length;
	const isFirstBatch = offset === 0;

	// Lookup caches
	const bylineIdBySlug = new Map<string, string>();
	for (const row of await safeSelectAll(db, "_emdash_bylines")) {
		bylineIdBySlug.set(String(row.slug), String(row.id));
	}

	if (isFirstBatch && opts.importAuthors !== false) {
		for (const author of bundle.authors) {
			const slug = normalizeSlug(author.slug || author.displayName);
			if (!slug || bylineIdBySlug.has(slug)) continue;
			const id = ulid();
			const now = new Date().toISOString();
			try {
				await db
					.prepare(
						"INSERT INTO _emdash_bylines (id, slug, display_name, bio, website_url, is_guest, created_at, updated_at, locale, translation_group) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'en', ?)",
					)
					.bind(id, slug, author.displayName || slug, author.bio || null, author.websiteUrl || null, author.isGuest ? 1 : 0, now, now, id)
					.run();
				bylineIdBySlug.set(slug, id);
				counts.authorsCreated++;
			} catch (err) {
				warnings.push(`Author "${slug}" skipped: ${err instanceof Error ? err.message : "conflict"}`);
			}
		}
	}

	const termIdByKey = new Map<string, string>();
	for (const row of await safeSelectAll(db, "taxonomies")) {
		termIdByKey.set(`${row.name}:${row.slug}`, String(row.id));
	}

	if (isFirstBatch && opts.importCategoriesAndTags !== false) {
		const pendingTerms = [...bundle.terms];
		// Two passes so child categories resolve parent_id cleanly
		for (let pass = 0; pass < 2; pass++) {
			for (const term of pendingTerms) {
				const key = `${term.taxonomy}:${term.slug}`;
				if (termIdByKey.has(key)) continue;
				if (pass === 0 && term.parentSlug && !termIdByKey.has(`${term.taxonomy}:${term.parentSlug}`)) {
					continue;
				}
				const id = ulid();
				const parentId = term.parentSlug ? termIdByKey.get(`${term.taxonomy}:${term.parentSlug}`) ?? null : null;
				try {
					await db
						.prepare(
							"INSERT INTO taxonomies (id, name, slug, label, parent_id, data, locale, translation_group, sort_order) VALUES (?, ?, ?, ?, ?, '{}', 'en', ?, ?)",
						)
						.bind(id, term.taxonomy, term.slug, term.label || term.slug, parentId, id, term.sortOrder ?? 0)
						.run();
					termIdByKey.set(key, id);
					counts.termsCreated++;
				} catch {
					/* already exists */
				}
			}
		}
	}

	// Media import (batch 0 uploads ZIP/base64 media binaries into R2 + media table)
	const mediaIdByKey = new Map<string, { id: string; storageKey: string; src: string }>();
	for (const row of await safeSelectAll(db, "media")) {
		const sk = String(row.storage_key || "");
		if (sk) {
			mediaIdByKey.set(sk, {
				id: String(row.id),
				storageKey: sk,
				src: `${origin}/_emdash/api/media/file/${sk}`,
			});
		}
	}

	if (isFirstBatch && opts.importMedia !== false) {
		for (const mediaItem of bundle.media) {
			if (mediaIdByKey.has(mediaItem.storageKey)) continue;
			let bytes = mediaItem.bytes ?? (mediaItem.bytesBase64 ? decodeBase64ToBytes(mediaItem.bytesBase64) : null);
			let mimeType = mediaItem.mimeType || "image/png";
			if (!bytes && opts.fetchRemoteMedia && mediaItem.sourceUrl) {
				const downloaded = await fetchRemoteMediaBytes(mediaItem.sourceUrl);
				if (downloaded) {
					bytes = downloaded.bytes;
					mimeType = downloaded.contentType;
				}
			}
			if (!bytes && !mediaItem.sourceUrl) continue;

			const mediaId = ulid();
			const storageKey = mediaItem.storageKey || `${mediaId}-${normalizeSlug(mediaItem.filename, "asset")}`;
			if (bytes && bucket) {
				try {
					await bucket.put(storageKey, bytes, { httpMetadata: { contentType: mimeType } });
				} catch {
					warnings.push(`Could not write media binary to R2: ${storageKey}`);
				}
			}
			try {
				await db
					.prepare(
						"INSERT INTO media (id, filename, mime_type, size, width, height, alt, caption, storage_key, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?)",
					)
					.bind(
						mediaId,
						mediaItem.filename || storageKey,
						mimeType,
						bytes?.byteLength ?? mediaItem.size ?? 0,
						mediaItem.width ?? null,
						mediaItem.height ?? null,
						mediaItem.alt ?? null,
						mediaItem.caption ?? null,
						storageKey,
						mediaItem.createdAt || new Date().toISOString(),
					)
					.run();
				mediaIdByKey.set(mediaItem.storageKey, {
					id: mediaId,
					storageKey,
					src: bytes ? `${origin}/_emdash/api/media/file/${storageKey}` : mediaItem.sourceUrl || `${origin}/_emdash/api/media/file/${storageKey}`,
				});
				counts.mediaImported++;
			} catch (err) {
				warnings.push(`Media record "${mediaItem.filename}" skipped: ${err instanceof Error ? err.message : "error"}`);
			}
		}
	}

	const mediaUrlLookup = new Map<string, { id: string; src: string; alt?: string }>();
	for (const m of bundle.media) {
		const saved = mediaIdByKey.get(m.storageKey);
		if (saved && m.sourceUrl) {
			mediaUrlLookup.set(m.sourceUrl, { id: saved.id, src: saved.src, alt: m.alt });
		}
	}

	const sourceOrigins = bundle.sourceSite?.url ? [bundle.sourceSite.url] : [];
	const postSeoOverridesPatch: Record<string, Record<string, unknown>> = {};
	const importedEntrySlugToId = new Map<string, string>();
	const tableColumnsCache = new Map<string, Set<string>>();
	const getCols = async (tbl: string) => {
		let cached = tableColumnsCache.get(tbl);
		if (!cached) {
			cached = await getTableColumns(db, tbl);
			tableColumnsCache.set(tbl, cached);
		}
		return cached;
	};

	for (const row of await safeSelectAll(db, "ec_posts", "deleted_at IS NULL")) {
		importedEntrySlugToId.set(`posts:${row.slug}`, String(row.id));
	}
	for (const row of await safeSelectAll(db, "ec_pages", "deleted_at IS NULL")) {
		importedEntrySlugToId.set(`pages:${row.slug}`, String(row.id));
	}

	for (const entry of batchEntries) {
		const col = entry.collection === "pages" ? "pages" : "posts";
		const tableName = col === "pages" ? "ec_pages" : "ec_posts";
		const ftsTable = col === "pages" ? "_emdash_fts_pages" : "_emdash_fts_posts";
		const slug = opts.preserveSlugs === false ? normalizeSlug(entry.title, entry.slug) : normalizeSlug(entry.slug, normalizeSlug(entry.title));
		const locale = entry.locale || "en";

		// Ensure author exists on demand
		let bylineId = entry.authorSlug ? bylineIdBySlug.get(normalizeSlug(entry.authorSlug)) ?? null : null;
		if (!bylineId && entry.authorName && opts.importAuthors !== false) {
			const aSlug = normalizeSlug(entry.authorSlug || entry.authorName);
			if (bylineIdBySlug.has(aSlug)) {
				bylineId = bylineIdBySlug.get(aSlug)!;
			} else {
				const newId = ulid();
				const nowIso = new Date().toISOString();
				try {
					await db
						.prepare(
							"INSERT INTO _emdash_bylines (id, slug, display_name, is_guest, created_at, updated_at, locale, translation_group) VALUES (?, ?, ?, 1, ?, ?, 'en', ?)",
						)
						.bind(newId, aSlug, entry.authorName, nowIso, nowIso, newId)
						.run();
					bylineIdBySlug.set(aSlug, newId);
					bylineId = newId;
					counts.authorsCreated++;
				} catch {
					/* ignore */
				}
			}
		}

		// Ensure categories/tags exist on demand
		const resolvedTermIds: string[] = [];
		if (opts.importCategoriesAndTags !== false) {
			for (const [tax, list] of [["category", entry.categories ?? []], ["tag", entry.tags ?? []]] as const) {
				for (const rawTerm of list) {
					const tSlug = normalizeSlug(rawTerm);
					if (!tSlug) continue;
					const tKey = `${tax}:${tSlug}`;
					if (!termIdByKey.has(tKey)) {
						const tid = ulid();
						try {
							await db
								.prepare("INSERT INTO taxonomies (id, name, slug, label, data, locale, translation_group, sort_order) VALUES (?, ?, ?, ?, '{}', 'en', ?, 0)")
								.bind(tid, tax, tSlug, rawTerm.trim() || tSlug, tid)
								.run();
							termIdByKey.set(tKey, tid);
							counts.termsCreated++;
						} catch {
							/* ignore */
						}
					}
					if (termIdByKey.has(tKey)) resolvedTermIds.push(termIdByKey.get(tKey)!);
				}
			}
		}

		// Featured image mapping
		let featuredImageJson: string | null = null;
		if (opts.importMedia !== false && (entry.featuredImageMediaKey || entry.featuredImageUrl)) {
			const mapped =
				(entry.featuredImageMediaKey && mediaIdByKey.get(entry.featuredImageMediaKey)) ||
				(entry.featuredImageUrl && mediaUrlLookup.get(entry.featuredImageUrl));
			if (mapped) {
				featuredImageJson = JSON.stringify({
					id: mapped.id,
					src: mapped.src,
					...(entry.featuredImageAlt ? { alt: entry.featuredImageAlt } : {}),
				});
			} else if (entry.featuredImageUrl) {
				let remoteSrc = entry.featuredImageUrl;
				let remoteId = "";
				if (opts.fetchRemoteMedia && isSafeRemoteMediaUrl(entry.featuredImageUrl)) {
					const dl = await fetchRemoteMediaBytes(entry.featuredImageUrl);
					if (dl) {
						const mid = ulid();
						const fname = (entry.featuredImageUrl.split("/").pop() || "cover.jpg").split("?")[0];
						const sk = `imported-${mid}-${normalizeSlug(fname, "cover")}`;
						if (bucket) {
							try {
								await bucket.put(sk, dl.bytes, { httpMetadata: { contentType: dl.contentType } });
							} catch {
								/* fallback URL */
							}
						}
						try {
							await db
								.prepare("INSERT INTO media (id, filename, mime_type, size, alt, storage_key, status) VALUES (?, ?, ?, ?, ?, ?, 'ready')")
								.bind(mid, fname, dl.contentType, dl.bytes.byteLength, entry.featuredImageAlt ?? null, sk)
								.run();
							remoteId = mid;
							remoteSrc = `${origin}/_emdash/api/media/file/${sk}`;
							counts.mediaImported++;
						} catch {
							/* fallback URL */
						}
					}
				}
				featuredImageJson = JSON.stringify({
					...(remoteId ? { id: remoteId } : {}),
					src: remoteSrc,
					...(entry.featuredImageAlt ? { alt: entry.featuredImageAlt } : {}),
				});
			}
		}

		const blocks =
			entry.portableText && entry.portableText.length > 0
				? entry.portableText
				: htmlToPortableText(entry.html || "", { sourceSiteUrls: sourceOrigins, mediaUrlMap: mediaUrlLookup });
		const contentJson = JSON.stringify(blocks);
		const plainText = portableTextToPlainText(blocks);
		const nowIso = new Date().toISOString();
		const publishedAt =
			opts.preserveDates !== false && entry.publishedAt
				? entry.publishedAt
				: entry.status === "published"
					? nowIso
					: null;
		const createdAt = opts.preserveDates !== false && entry.createdAt ? entry.createdAt : publishedAt || nowIso;

		try {
			const cols = await getCols(tableName);
			const candidateSelect = ["id", "title", "content", "excerpt", "published_at", "featured_image"];
			const selectCols = (cols.size > 0 ? candidateSelect.filter((c) => cols.has(c)) : candidateSelect).join(", ");
			const existing = await db
				.prepare(`SELECT ${selectCols} FROM "${tableName}" WHERE slug = ? AND locale = ? LIMIT 1`)
				.bind(slug, locale)
				.first<Record<string, unknown>>();

			let targetEntryId: string;
			const statusClean = entry.status === "trashed" ? "draft" : entry.status;

			if (existing) {
				if (opts.duplicateStrategy === "skip") {
					if (col === "posts") counts.postsSkipped++;
					else counts.pagesSkipped++;
					importedEntrySlugToId.set(`${col}:${slug}`, String(existing.id));
					continue;
				}
				targetEntryId = String(existing.id);

				if (opts.duplicateStrategy === "replace") {
					const replacePayload: Record<string, unknown> = {
						title: entry.title,
						status: statusClean,
						primary_byline_id: bylineId,
						published_at: publishedAt,
						updated_at: nowIso,
						deleted_at: null,
						content: contentJson,
						excerpt: entry.excerpt ?? null,
						featured_image: featuredImageJson,
						dek: entry.dek ?? null,
						is_featured: entry.isFeatured ? 1 : 0,
					};
					const activeKeys = Object.keys(replacePayload).filter((k) => cols.size === 0 || cols.has(k));
					const setSql = activeKeys.map((k) => `"${k}"=?`).join(", ");
					await db
						.prepare(`UPDATE "${tableName}" SET ${setSql} WHERE id=?`)
						.bind(...activeKeys.map((k) => replacePayload[k]), targetEntryId)
						.run();
					if (col === "posts") counts.postsUpdated++;
					else counts.pagesUpdated++;
					await db
						.prepare("DELETE FROM content_taxonomies WHERE collection = ? AND entry_id = ?")
						.bind(col, targetEntryId)
						.run();
				} else {
					// MERGE: preserve existing non-empty fields, fill gaps & append missing taxonomies
					const mergePayload: Record<string, unknown> = {
						updated_at: nowIso,
						content: existing.content && existing.content !== "[]" ? String(existing.content) : contentJson,
						published_at: existing.published_at || publishedAt,
						excerpt: existing.excerpt || entry.excerpt || null,
						featured_image: existing.featured_image || featuredImageJson,
					};
					const activeKeys = Object.keys(mergePayload).filter((k) => cols.size === 0 || cols.has(k));
					const setSql = activeKeys.map((k) => `"${k}"=?`).join(", ");
					await db
						.prepare(`UPDATE "${tableName}" SET ${setSql} WHERE id=?`)
						.bind(...activeKeys.map((k) => mergePayload[k]), targetEntryId)
						.run();
					if (col === "posts") counts.postsMerged++;
					else counts.pagesMerged++;
				}
			} else {
				targetEntryId = ulid();
				const revId = ulid();
				await db
					.prepare(
						"INSERT INTO revisions (id, collection, entry_id, data, created_at, kind) VALUES (?, ?, ?, ?, ?, 'snapshot')",
					)
					.bind(revId, col, targetEntryId, JSON.stringify({ title: entry.title, content: blocks, excerpt: entry.excerpt ?? null }), nowIso)
					.run();
				const insertPayload: Record<string, unknown> = {
					id: targetEntryId,
					slug,
					status: statusClean,
					primary_byline_id: bylineId,
					created_at: createdAt,
					updated_at: nowIso,
					published_at: publishedAt,
					scheduled_at: entry.scheduledAt ?? null,
					version: 1,
					live_revision_id: statusClean === "published" ? revId : null,
					draft_revision_id: revId,
					locale,
					translation_group: targetEntryId,
					title: entry.title,
					content: contentJson,
					featured_image: featuredImageJson,
					excerpt: entry.excerpt ?? null,
					dek: entry.dek ?? null,
					is_featured: entry.isFeatured ? 1 : 0,
				};
				const activeKeys = Object.keys(insertPayload).filter((k) => cols.size === 0 || cols.has(k));
				const colsSql = activeKeys.map((k) => `"${k}"`).join(", ");
				const placeholders = activeKeys.map(() => "?").join(", ");
				await db
					.prepare(`INSERT INTO "${tableName}" (${colsSql}) VALUES (${placeholders})`)
					.bind(...activeKeys.map((k) => insertPayload[k]))
					.run();
				if (col === "posts") counts.postsCreated++;
				else counts.pagesCreated++;
			}

			importedEntrySlugToId.set(`${col}:${slug}`, targetEntryId);

			// Sync FTS5 search index safely
			try {
				await db.prepare(`DELETE FROM "${ftsTable}" WHERE id = ?`).bind(targetEntryId).run();
				const ftsCols = await getCols(ftsTable);
				const ftsPayload: Record<string, unknown> = {
					id: targetEntryId,
					locale,
					title: entry.title,
					content: plainText,
					...(ftsCols.has("excerpt") ? { excerpt: entry.excerpt || "" } : {}),
				};
				const ftsKeys = Object.keys(ftsPayload).filter((k) => ftsCols.size === 0 || ftsCols.has(k));
				await db
					.prepare(`INSERT INTO "${ftsTable}" (${ftsKeys.join(", ")}) VALUES (${ftsKeys.map(() => "?").join(", ")})`)
					.bind(...ftsKeys.map((k) => ftsPayload[k]))
					.run();
			} catch {
				/* FTS table optional */
			}

			// Link taxonomies
			for (const tid of resolvedTermIds) {
				await db
					.prepare(
						"INSERT OR IGNORE INTO content_taxonomies (collection, entry_id, taxonomy_id, status, locale, published_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
					)
					.bind(col, targetEntryId, tid, entry.status, locale, publishedAt, createdAt)
					.run();
			}

			// Link primary byline
			if (bylineId) {
				await db
					.prepare(
						"INSERT OR IGNORE INTO _emdash_content_bylines (id, collection_slug, content_id, byline_id, sort_order, role_label, created_at) VALUES (?, ?, ?, ?, 0, 'Author', ?)",
					)
					.bind(ulid(), col, targetEntryId, bylineId, createdAt)
					.run();
			}

			// SEO metadata
			if (opts.importSeoAndCustomFields !== false && entry.seo) {
				if (entry.seo.seoTitle || entry.seo.seoDescription || entry.seo.seoCanonical || entry.seo.seoNoIndex) {
					await db
						.prepare(
							"INSERT OR REPLACE INTO _emdash_seo (collection, content_id, seo_title, seo_description, seo_image, seo_canonical, seo_no_index, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
						)
						.bind(
							col,
							targetEntryId,
							entry.seo.seoTitle ?? null,
							entry.seo.seoDescription ?? null,
							entry.seo.seoImage ?? null,
							entry.seo.seoCanonical ?? null,
							entry.seo.seoNoIndex ? 1 : 0,
							nowIso,
							nowIso,
						)
						.run();
				}
				if (entry.seo.focusKeyphrase || entry.seo.seoTitle || entry.seo.seoDescription || entry.seo.cornerstone) {
					postSeoOverridesPatch[slug] = {
						focusKeyphrase: entry.seo.focusKeyphrase || "",
						seoTitle: entry.seo.seoTitle || "",
						seoDescription: entry.seo.seoDescription || "",
						canonicalUrl: entry.seo.seoCanonical || "",
						noIndex: Boolean(entry.seo.seoNoIndex),
						cornerstone: Boolean(entry.seo.cornerstone),
					};
				}
			}
		} catch (err) {
			errors.push(`Failed importing ${col} "${entry.title}" (${slug}): ${err instanceof Error ? err.message : "DB error"}`);
		}
	}

	// Merge SEO keyphrase overrides on last batch or any batch with updates
	if (opts.importSeoAndCustomFields !== false && Object.keys(postSeoOverridesPatch).length > 0) {
		try {
			const existingOpt = await db
				.prepare("SELECT value FROM options WHERE name = 'plugin:mrkrn-studio:postSeoMeta' LIMIT 1")
				.first<{ value: string }>();
			const current = existingOpt?.value ? (JSON.parse(existingOpt.value) as Record<string, unknown>) : {};
			const merged = { ...current, ...postSeoOverridesPatch };
			await db
				.prepare("INSERT OR REPLACE INTO options (name, value, revision) VALUES ('plugin:mrkrn-studio:postSeoMeta', ?, '1')")
				.bind(JSON.stringify(merged))
				.run();
		} catch {
			warnings.push("Could not sync MRKRN SEO keyphrase overrides.");
		}
	}

	// Final batch tasks: comments, redirects, settings
	if (done) {
		if (opts.importComments !== false && bundle.comments.length > 0) {
			const commentIdMap = new Map<string, string>();
			for (const cm of bundle.comments) {
				const targetId = importedEntrySlugToId.get(`${cm.collection}:${normalizeSlug(cm.entrySlug)}`);
				if (!targetId) continue;
				const cid = ulid();
				const parentId = cm.parentSourceId ? commentIdMap.get(cm.parentSourceId) ?? null : null;
				const ts = cm.createdAt || new Date().toISOString();
				try {
					await db
						.prepare(
							"INSERT INTO _emdash_comments (id, collection, content_id, parent_id, author_name, author_email, body, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
						)
						.bind(cid, cm.collection, targetId, parentId, cm.authorName || "Reader", cm.authorEmail || "", cm.body, cm.status || "approved", ts, ts)
						.run();
					if (cm.sourceId) commentIdMap.set(cm.sourceId, cid);
					counts.commentsCreated++;
				} catch {
					/* ignore duplicate/invalid */
				}
			}
		}

		for (const redir of bundle.redirects) {
			if (!redir.source || !redir.destination) continue;
			try {
				await db
					.prepare(
						"INSERT OR IGNORE INTO _emdash_redirects (id, source, destination, type, is_pattern, enabled, group_name) VALUES (?, ?, ?, ?, ?, ?, ?)",
					)
					.bind(ulid(), redir.source, redir.destination, redir.type || 301, redir.isPattern ? 1 : 0, redir.enabled === false ? 0 : 1, redir.groupName ?? null)
					.run();
				counts.redirectsCreated++;
			} catch {
				/* ignore */
			}
		}

		if (opts.importSettings) {
			for (const [k, v] of Object.entries(bundle.siteSettings ?? {})) {
				const optName = k.startsWith("site:") || k.startsWith("emdash:") ? k : `site:${k}`;
				if (SENSITIVE_OPTION_RE.test(optName)) continue;
				try {
					await db
						.prepare("INSERT OR REPLACE INTO options (name, value, revision) VALUES (?, ?, '1')")
						.bind(optName, JSON.stringify(v))
						.run();
					counts.settingsUpdated++;
				} catch {
					/* ignore */
				}
			}
			for (const [k, v] of Object.entries(bundle.pluginSettings ?? {})) {
				const optName = k.startsWith("plugin:") ? k : `plugin:mrkrn-studio:${k}`;
				if (SENSITIVE_OPTION_RE.test(optName)) continue;
				try {
					await db
						.prepare("INSERT OR REPLACE INTO options (name, value, revision) VALUES (?, ?, '1')")
						.bind(optName, JSON.stringify(v))
						.run();
					counts.settingsUpdated++;
				} catch {
					/* ignore */
				}
			}
		}

		try {
			invalidateCollectionCache("posts");
			invalidateCollectionCache("pages");
			invalidateTaxonomyObjectCache();
			invalidateBylineObjectCache();
			invalidateMenuObjectCache();
		} catch {
			/* cache invalidation optional in tests */
		}

		await recordMigrationHistory(db, {
			kind: "import",
			platformOrScope: bundle.sourcePlatform,
			format: bundle.sourceFormat,
			status: errors.length > 0 ? "partial" : "success",
			summary: `Imported ${counts.postsCreated} new / ${counts.postsUpdated} updated / ${counts.postsMerged} merged / ${counts.postsSkipped} skipped posts; ${counts.pagesCreated + counts.pagesUpdated} pages; ${counts.commentsCreated} comments.`,
			actor: opts.actor || "admin",
			details: counts,
		});
	}

	return {
		ok: errors.length === 0,
		done,
		nextOffset,
		totalEntries: allEntries.length,
		processedEntries: Math.min(allEntries.length, nextOffset),
		counts,
		warnings,
		errors,
	};
}

export async function listStoredBackupsFromR2(bucket: Bucket | undefined): Promise<BackupArchiveSummary[]> {
	if (!bucket) return [];
	try {
		const listed = await bucket.list({ prefix: BACKUP_PREFIX, limit: 100 });
		const items: BackupArchiveSummary[] = [];
		for (const obj of listed.objects ?? []) {
			const name = obj.key.slice(BACKUP_PREFIX.length);
			if (!isValidBackupFilename(name)) continue;
			const meta = (obj.customMetadata ?? {}) as Record<string, string>;
			let counts: BackupArchiveSummary["counts"];
			if (meta.countsJson) {
				try {
					counts = JSON.parse(meta.countsJson);
				} catch {
					/* ignore */
				}
			}
			items.push({
				name,
				size: obj.size,
				lastModified: obj.uploaded.toISOString(),
				scope: (meta.scope as BackupScope) || (name.startsWith("emdash-backup-") ? "full-backup" : name.includes("full-backup") ? "full-backup" : name.includes("database") ? "database-backup" : name.includes("media") ? "media-backup" : name.includes("settings") ? "settings-backup" : name.includes("content") ? "content-backup" : "unknown"),
				format: name.startsWith("emdash-backup-") ? "emdash-backup" : name.endsWith(".zip") ? "zip" : "json",
				counts,
				siteTitle: meta.siteTitle,
				isPreRestore: name.startsWith("mrkrn-pre-restore-"),
			});
		}
		return items.sort((a, b) => (a.lastModified < b.lastModified ? 1 : -1));
	} catch {
		return [];
	}
}

export async function storeBackupInR2(
	bucket: Bucket | undefined,
	filename: string,
	bytes: Uint8Array,
	contentType: string,
	meta: { scope: string; siteTitle?: string; counts?: unknown },
): Promise<boolean> {
	if (!bucket || !isValidBackupFilename(filename)) return false;
	try {
		await bucket.put(`${BACKUP_PREFIX}${filename}`, bytes, {
			httpMetadata: { contentType },
			customMetadata: {
				scope: meta.scope,
				siteTitle: meta.siteTitle || "MRKRN",
				...(meta.counts ? { countsJson: JSON.stringify(meta.counts).slice(0, 1024) } : {}),
			},
		});
		return true;
	} catch {
		return false;
	}
}

export async function readBackupFromR2(bucket: Bucket | undefined, filename: string): Promise<Uint8Array | null> {
	if (!bucket || !isValidBackupFilename(filename)) return null;
	const obj = await bucket.get(`${BACKUP_PREFIX}${filename}`);
	if (!obj) return null;
	return new Uint8Array(await obj.arrayBuffer());
}

export async function deleteBackupFromR2(bucket: Bucket | undefined, filename: string): Promise<boolean> {
	if (!bucket || !isValidBackupFilename(filename)) return false;
	await bucket.delete(`${BACKUP_PREFIX}${filename}`);
	return true;
}

async function restoreTablesVerbatim(
	db: D1,
	tables: Record<string, Array<Record<string, unknown>>>,
	targetTables: readonly string[],
): Promise<number> {
	const existing = await listExistingTables(db);
	let restoredRows = 0;

	// Ensure live media usage capture rows remain active while triggers fire during restore
	if (existing.has("_emdash_media_usage_index_status")) {
		try {
			await db
				.prepare(
					"UPDATE _emdash_media_usage_index_status SET capture_state = 'active' WHERE adapter_id = 'content-media' AND capture_state <> 'active'",
				)
				.run();
		} catch {
			/* ignore if column/table differs */
		}
	}

	// Clear in reverse foreign-key order, skipping schema/collection tables referenced by live triggers
	const clearOrder = [...targetTables]
		.filter((t) => existing.has(t) && Array.isArray(tables[t]) && !PRESERVE_LIVE_SCHEMA_TABLES.has(t))
		.reverse();
	for (const tbl of clearOrder) {
		if (tbl === "options") {
			await db
				.prepare(
					"DELETE FROM options WHERE name LIKE 'site:%' OR name LIKE 'plugin:mrkrn-studio:%' OR name IN ('emdash:site_title', 'emdash:site_tagline', 'emdash:locale')",
				)
				.run();
		} else {
			await db.prepare(`DELETE FROM "${tbl}"`).run();
		}
	}

	const existingCollectionSlugs = new Set<string>();
	if (existing.has("_emdash_collections")) {
		for (const row of await safeSelectAll(db, "_emdash_collections")) {
			if (typeof row.slug === "string") existingCollectionSlugs.add(row.slug);
		}
	}

	// Insert in forward dependency order
	for (const tbl of targetTables) {
		if (!existing.has(tbl) || !Array.isArray(tables[tbl])) continue;
		const tblCols = await getTableColumns(db, tbl);
		const rows = tables[tbl];
		for (const row of rows) {
			if (tbl === "_emdash_collections" && typeof row.slug === "string" && existingCollectionSlugs.has(row.slug)) {
				continue;
			}
			const keys = Object.keys(row).filter((k) => /^[a-zA-Z0-9_]+$/.test(k) && (tblCols.size === 0 || tblCols.has(k)));
			if (keys.length === 0) continue;
			if (tbl === "options" && SENSITIVE_OPTION_RE.test(String(row.name || ""))) continue;
			const colsSql = keys.map((k) => `"${k}"`).join(", ");
			const placeholders = keys.map(() => "?").join(", ");
			const values = keys.map((k) => {
				if (tbl === "_emdash_redirects" && k === "write_generation") return 0;
				const v = row[k];
				if (v === undefined) return null;
				if (typeof v === "object" && v !== null) return JSON.stringify(v);
				return v;
			});
			const insertVerb = PRESERVE_LIVE_SCHEMA_TABLES.has(tbl) ? "INSERT OR IGNORE" : "INSERT OR REPLACE";
			await db
				.prepare(`${insertVerb} INTO "${tbl}" (${colsSql}) VALUES (${placeholders})`)
				.bind(...values)
				.run();
			restoredRows++;
		}
	}

	// Ensure every restored post/page with primary_byline_id keeps its _emdash_content_bylines link
	if (existing.has("_emdash_content_bylines") && existing.has("_emdash_bylines")) {
		const validBylineIds = new Set(
			(await safeSelectAll(db, "_emdash_bylines")).map((b) => String(b.id || "")).filter(Boolean),
		);
		const existingLinks = new Set(
			(await safeSelectAll(db, "_emdash_content_bylines")).map(
				(cb) => `${String(cb.collection_slug || "")}:${String(cb.content_id || "")}:${String(cb.byline_id || "")}`,
			),
		);
		const fallbackNow = new Date().toISOString();
		for (const [col, tbl] of [
			["posts", "ec_posts"],
			["pages", "ec_pages"],
		] as const) {
			if (!existing.has(tbl)) continue;
			for (const row of await safeSelectAll(db, tbl, "deleted_at IS NULL AND primary_byline_id IS NOT NULL")) {
				const contentId = String(row.id || "");
				const bylineId = String(row.primary_byline_id || "");
				if (!contentId || !bylineId || !validBylineIds.has(bylineId)) continue;
				if (existingLinks.has(`${col}:${contentId}:${bylineId}`)) continue;
				try {
					await db
						.prepare(
							"INSERT OR IGNORE INTO _emdash_content_bylines (id, collection_slug, content_id, byline_id, sort_order, role_label, created_at) VALUES (?, ?, ?, ?, 0, 'Author', ?)",
						)
						.bind(ulid(), col, contentId, bylineId, typeof row.created_at === "string" && row.created_at ? row.created_at : fallbackNow)
						.run();
					existingLinks.add(`${col}:${contentId}:${bylineId}`);
				} catch {
					/* ignore optional link conflict */
				}
			}
		}
	}

	// Rebuild FTS5 indexes cleanly from restored posts & pages
	try {
		if (existing.has("_emdash_fts_posts") && Array.isArray(tables.ec_posts)) {
			await db.prepare('DELETE FROM "_emdash_fts_posts"').run();
			for (const p of tables.ec_posts) {
				let plain = "";
				try {
					const blocks = typeof p.content === "string" ? JSON.parse(p.content) : p.content;
					plain = portableTextToPlainText(blocks);
				} catch {
					plain = String(p.content || "");
				}
				await db
					.prepare('INSERT INTO "_emdash_fts_posts" (id, locale, title, content) VALUES (?, ?, ?, ?)')
					.bind(p.id, p.locale || "en", p.title || "", plain)
					.run();
			}
		}
		if (existing.has("_emdash_fts_pages") && Array.isArray(tables.ec_pages)) {
			await db.prepare('DELETE FROM "_emdash_fts_pages"').run();
			const ftsPageCols = await getTableColumns(db, "_emdash_fts_pages");
			const hasExcerptCol = ftsPageCols.has("excerpt");
			for (const p of tables.ec_pages) {
				let plain = "";
				try {
					const blocks = typeof p.content === "string" ? JSON.parse(p.content) : p.content;
					plain = portableTextToPlainText(blocks);
				} catch {
					plain = String(p.content || "");
				}
				if (hasExcerptCol) {
					await db
						.prepare('INSERT INTO "_emdash_fts_pages" (id, locale, title, content, excerpt) VALUES (?, ?, ?, ?, ?)')
						.bind(p.id, p.locale || "en", p.title || "", plain, p.excerpt || "")
						.run();
				} else {
					await db
						.prepare('INSERT INTO "_emdash_fts_pages" (id, locale, title, content) VALUES (?, ?, ?, ?)')
						.bind(p.id, p.locale || "en", p.title || "", plain)
						.run();
				}
			}
		}
	} catch {
		/* FTS optional */
	}

	return restoredRows;
}

export async function restoreBackupWithRollback(
	db: D1,
	bucket: Bucket | undefined,
	origin: string,
	rawBytes: Uint8Array,
	filename: string,
	options: { confirmOverwrite: boolean; actor?: string },
): Promise<{
	ok: boolean;
	rolledBack: boolean;
	preRestoreBackupName: string | null;
	validation: BackupValidationResult;
	restoredRows: number;
	restoredMediaFiles: number;
	message: string;
}> {
	const { validation, bundle } = await validateBackupPackage(rawBytes, filename);
	if (!validation.valid || !bundle) {
		return {
			ok: false,
			rolledBack: false,
			preRestoreBackupName: null,
			validation,
			restoredRows: 0,
			restoredMediaFiles: 0,
			message: validation.errors[0] || "Backup integrity check failed.",
		};
	}
	if (!options.confirmOverwrite) {
		return {
			ok: false,
			rolledBack: false,
			preRestoreBackupName: null,
			validation,
			restoredRows: 0,
			restoredMediaFiles: 0,
			message: "Confirmation required before overwriting existing CMS data.",
		};
	}

	// 1. Always capture automatic pre-restore safety snapshot before touching D1/R2
	const safetySnapshot = await collectSiteSnapshot(db, bucket, origin, {
		includeDatabaseTables: true,
		includeMediaBinaries: false,
	});
	const preRestorePkg = await buildSystemBackupPackage(safetySnapshot, "full-backup", "json", "mrkrn-pre-restore");
	const storedPreBackup = await storeBackupInR2(bucket, preRestorePkg.filename, preRestorePkg.bytes, preRestorePkg.contentType, {
		scope: "full-backup",
		siteTitle: safetySnapshot.sourceSite?.title,
		counts: preRestorePkg.manifest.counts,
	});
	const preRestoreBackupName = storedPreBackup ? preRestorePkg.filename : null;

	let restoredRows = 0;
	let restoredMediaFiles = 0;

	try {
		// Restore R2 media binaries first if present
		if (bucket && bundle.media.length > 0) {
			for (const m of bundle.media) {
				const bytes = m.bytes ?? (m.bytesBase64 ? decodeBase64ToBytes(m.bytesBase64) : null);
				if (bytes && m.storageKey) {
					await bucket.put(m.storageKey, bytes, { httpMetadata: { contentType: m.mimeType || "application/octet-stream" } });
					restoredMediaFiles++;
				}
			}
		}

		// System Backup exact table restore vs Content/External Backup safe merge/replace
		if (bundle.databaseTables && validation.isSystemBackup) {
			const tableScope =
				validation.scope === "media-backup"
					? ["media_folders", "media"]
					: validation.scope === "settings-backup"
						? ["options", "_emdash_menus", "_emdash_menu_items", "_emdash_redirects"]
						: SYSTEM_BACKUP_TABLES;
			restoredRows = await restoreTablesVerbatim(db, bundle.databaseTables, tableScope);
		} else if (validation.scope === "settings-backup") {
			const res = await executeImportBatch(db, bucket, origin, bundle, {
				duplicateStrategy: "replace",
				offset: 0,
				batchSize: 50,
				importPosts: false,
				importPages: false,
				importCategoriesAndTags: false,
				importAuthors: false,
				importComments: false,
				importMedia: false,
				importSeoAndCustomFields: false,
				importSettings: true,
				actor: options.actor,
			});
			restoredRows = res.counts.settingsUpdated + res.counts.redirectsCreated;
		} else {
			let offset = 0;
			while (true) {
				const res = await executeImportBatch(db, bucket, origin, bundle, {
					duplicateStrategy: "replace",
					offset,
					batchSize: 25,
					importPosts: true,
					importPages: true,
					importCategoriesAndTags: true,
					importAuthors: true,
					importComments: true,
					importMedia: true,
					importSeoAndCustomFields: true,
					importSettings: Boolean(bundle.siteSettings || bundle.pluginSettings),
					preserveDates: true,
					preserveSlugs: true,
					actor: options.actor,
				});
				if (!res.ok && res.errors.length > 0) {
					throw new Error(res.errors[0]);
				}
				restoredRows +=
					res.counts.postsCreated +
					res.counts.postsUpdated +
					res.counts.pagesCreated +
					res.counts.pagesUpdated;
				if (res.done) break;
				offset = res.nextOffset;
			}
		}

		try {
			invalidateCollectionCache("posts");
			invalidateCollectionCache("pages");
			invalidateTaxonomyObjectCache();
			invalidateBylineObjectCache();
			invalidateMenuObjectCache();
		} catch {
			/* cache optional */
		}

		await recordMigrationHistory(db, {
			kind: "restore",
			platformOrScope: validation.scope,
			format: validation.format,
			status: "success",
			summary: `Restored ${restoredRows} records and ${restoredMediaFiles} media files from ${filename} (pre-restore backup: ${preRestoreBackupName || "in-memory"}).`,
			actor: options.actor || "admin",
		});

		return {
			ok: true,
			rolledBack: false,
			preRestoreBackupName,
			validation,
			restoredRows,
			restoredMediaFiles,
			message: `Successfully restored from ${filename}.`,
		};
	} catch (restoreErr) {
		// Automatic Rollback from the pre-restore safety snapshot
		let rolledBack = false;
		if (safetySnapshot.databaseTables) {
			try {
				await restoreTablesVerbatim(db, safetySnapshot.databaseTables, SYSTEM_BACKUP_TABLES);
				rolledBack = true;
			} catch {
				rolledBack = false;
			}
		}
		await recordMigrationHistory(db, {
			kind: "rollback",
			platformOrScope: validation.scope,
			format: validation.format,
			status: rolledBack ? "rolled_back" : "failed",
			summary: `Restore failed (${restoreErr instanceof Error ? restoreErr.message : "unknown error"}); automatic rollback ${rolledBack ? "succeeded" : "failed"}.`,
			actor: options.actor || "admin",
		});
		return {
			ok: false,
			rolledBack,
			preRestoreBackupName,
			validation,
			restoredRows: 0,
			restoredMediaFiles: 0,
			message: rolledBack
				? `Restore failed (${restoreErr instanceof Error ? restoreErr.message : "error"}). Automatically rolled back to pre-restore state.`
				: `Restore failed (${restoreErr instanceof Error ? restoreErr.message : "error"}). Please use pre-restore archive ${preRestoreBackupName || ""} to recover.`,
		};
	}
}

export function formatActor(user?: { email?: unknown; name?: unknown; id?: unknown } | null): string {
	return getActorLabel(user);
}
