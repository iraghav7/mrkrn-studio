import { listStoredBackupsFromR2 } from "./migration/server.ts";
import { normalizeAppearanceSettings } from "./theme-settings.mjs";

export type HealthCheckStatus = "pass" | "warn" | "fail" | "info";

export interface HealthCheckItem {
	id: string;
	category: "database" | "storage" | "runtime" | "seo" | "backups" | "analytics";
	label: string;
	status: HealthCheckStatus;
	summary: string;
	detail?: string;
	metric?: string;
}

export interface SystemHealthReport {
	ok: boolean;
	overallStatus: "healthy" | "attention" | "critical";
	score: number;
	checkedAt: string;
	environment: {
		emdashVersion: string;
		nodeCompat: boolean;
		origin: string;
	};
	counts: {
		posts: number;
		pages: number;
		collections: number;
		fields: number;
		categories: number;
		tags: number;
		authors: number;
		comments: number;
		media: number;
		menus: number;
		redirects: number;
		visualStories: number;
		storedBackups: number;
		storedBackupsBytes: number;
	};
	bindings: {
		d1: { connected: boolean; latencyMs: number | null };
		r2: { connected: boolean; latencyMs: number | null };
		kv: { connected: boolean; latencyMs: number | null };
		images: boolean;
		durableObjects: boolean;
	};
	checks: HealthCheckItem[];
}

export function computeHealthSummary(checks: readonly HealthCheckItem[]): {
	overallStatus: SystemHealthReport["overallStatus"];
	score: number;
} {
	const scorable = checks.filter((c) => c.status !== "info");
	if (scorable.length === 0) return { overallStatus: "healthy", score: 100 };

	let points = 0;
	let hasFail = false;
	let hasWarn = false;
	for (const c of scorable) {
		if (c.status === "pass") points += 100;
		else if (c.status === "warn") {
			points += 60;
			hasWarn = true;
		} else {
			hasFail = true;
		}
	}
	const score = Math.round(points / scorable.length);
	const overallStatus: SystemHealthReport["overallStatus"] = hasFail
		? "critical"
		: hasWarn
			? "attention"
			: "healthy";
	return { overallStatus, score };
}

async function safeCount(db: D1Database, table: string, where = ""): Promise<number> {
	try {
		const row = await db
			.prepare(`SELECT COUNT(*) AS c FROM "${table}"${where ? ` WHERE ${where}` : ""}`)
			.first<{ c: number }>();
		return Number(row?.c ?? 0);
	} catch {
		return 0;
	}
}

async function parseOptionMap(db: D1Database): Promise<Record<string, unknown>> {
	const map: Record<string, unknown> = {};
	try {
		const { results } = await db
			.prepare(
				"SELECT name, value FROM options WHERE name LIKE 'site:%' OR name LIKE 'plugin:mrkrn-studio:%' OR name IN ('emdash:site_title', 'emdash:site_tagline', 'emdash:site_url', 'emdash:locale')",
			)
			.all<{ name: string; value: string }>();
		for (const row of results ?? []) {
			try {
				map[row.name] = JSON.parse(row.value);
			} catch {
				map[row.name] = row.value;
			}
		}
	} catch {
		/* optional options */
	}
	return map;
}

export async function collectSystemHealthReport(
	bindings: {
		DB?: D1Database;
		MEDIA?: R2Bucket;
		SESSION?: KVNamespace;
		IMAGES?: unknown;
		EMDASH_ROOMS?: unknown;
	},
	origin: string,
): Promise<SystemHealthReport> {
	const checks: HealthCheckItem[] = [];
	const db = bindings.DB;
	const bucket = bindings.MEDIA;
	const kv = bindings.SESSION;

	// 1. Database probe + schema & trigger alignment
	let d1Connected = false;
	let d1LatencyMs: number | null = null;
	const counts: SystemHealthReport["counts"] = {
		posts: 0,
		pages: 0,
		collections: 0,
		fields: 0,
		categories: 0,
		tags: 0,
		authors: 0,
		comments: 0,
		media: 0,
		menus: 0,
		redirects: 0,
		visualStories: 0,
		storedBackups: 0,
		storedBackupsBytes: 0,
	};
	let optionsMap: Record<string, unknown> = {};

	if (db) {
		const t0 = Date.now();
		try {
			await db.prepare("SELECT 1 AS ok").first();
			d1LatencyMs = Math.max(0, Date.now() - t0);
			d1Connected = true;
			checks.push({
				id: "d1-connection",
				category: "database",
				label: "Cloudflare D1 Database",
				status: "pass",
				summary: `Connected cleanly (${d1LatencyMs} ms query latency).`,
				metric: `${d1LatencyMs} ms`,
			});

			const [
				posts,
				pages,
				collections,
				fields,
				categories,
				tags,
				authors,
				comments,
				media,
				menus,
				redirects,
				ftsPosts,
				ftsPages,
				opts,
			] = await Promise.all([
				safeCount(db, "ec_posts", "deleted_at IS NULL"),
				safeCount(db, "ec_pages", "deleted_at IS NULL"),
				safeCount(db, "_emdash_collections"),
				safeCount(db, "_emdash_fields"),
				safeCount(db, "taxonomies", "name = 'category'"),
				safeCount(db, "taxonomies", "name = 'tag'"),
				safeCount(db, "_emdash_bylines"),
				safeCount(db, "_emdash_comments"),
				safeCount(db, "media"),
				safeCount(db, "_emdash_menus"),
				safeCount(db, "_emdash_redirects", "enabled = 1"),
				safeCount(db, "_emdash_fts_posts"),
				safeCount(db, "_emdash_fts_pages"),
				parseOptionMap(db),
			]);
			counts.posts = posts;
			counts.pages = pages;
			counts.collections = collections;
			counts.fields = fields;
			counts.categories = categories;
			counts.tags = tags;
			counts.authors = authors;
			counts.comments = comments;
			counts.media = media;
			counts.menus = menus;
			counts.redirects = redirects;
			optionsMap = opts;

			try {
				const storyRow = await db
					.prepare("SELECT COUNT(*) AS c FROM _plugin_storage WHERE plugin_id = 'mrkrn-studio' AND collection = 'web_stories'")
					.first<{ c: number }>();
				counts.visualStories = Number(storyRow?.c ?? 0);
			} catch {
				counts.visualStories = 0;
			}

			// Verify _emdash_collections matches _emdash_media_usage_index_status triggers
			let triggerHealthy = collections > 0;
			let triggerDetail = `${collections} active collections, ${fields} fields`;
			try {
				const { results: colRows } = await db
					.prepare("SELECT id, slug FROM _emdash_collections")
					.all<{ id: string; slug: string }>();
				const colMap = new Map((colRows ?? []).map((r) => [r.slug, r.id]));
				const { results: capRows } = await db
					.prepare(
						"SELECT scope_key, collection_id, capture_state FROM _emdash_media_usage_index_status WHERE adapter_id = 'content-media' AND scope_type = 'collection'",
					)
					.all<{ scope_key: string; collection_id: string; capture_state: string }>();
				for (const cap of capRows ?? []) {
					const liveColId = colMap.get(cap.scope_key);
					if (!liveColId || liveColId !== cap.collection_id || cap.capture_state !== "active") {
						triggerHealthy = false;
						triggerDetail = `Mismatch on collection "${cap.scope_key}": capture_state=${cap.capture_state}, triggerId=${cap.collection_id}, collectionRow=${liveColId || "missing"}`;
						break;
					}
				}
			} catch {
				/* _emdash_media_usage_index_status optional in unit mocks */
			}

			checks.push({
				id: "schema-triggers",
				category: "database",
				label: "Collections Schema & Media Usage Triggers",
				status: triggerHealthy ? "pass" : "fail",
				summary: triggerHealthy
					? `Schema & triggers aligned (${collections} collections, ${fields} fields).`
					: "Collection metadata and media capture triggers are out of sync.",
				detail: triggerDetail,
				metric: `${collections} cols / ${fields} fields`,
			});

			checks.push({
				id: "fts-search",
				category: "database",
				label: "Full-Text Search Index (FTS5)",
				status: ftsPosts + ftsPages > 0 || posts + pages === 0 ? "pass" : "warn",
				summary:
					ftsPosts + ftsPages > 0 || posts + pages === 0
						? `Indexed ${ftsPosts} posts & ${ftsPages} pages for instant header search.`
						: "Content exists but FTS5 search index has 0 rows.",
				metric: `${ftsPosts + ftsPages} indexed`,
			});
		} catch (err) {
			checks.push({
				id: "d1-connection",
				category: "database",
				label: "Cloudflare D1 Database",
				status: "fail",
				summary: err instanceof Error ? err.message : "Database query failed.",
			});
		}
	} else {
		checks.push({
			id: "d1-connection",
			category: "database",
			label: "Cloudflare D1 Database",
			status: "fail",
			summary: "DB binding is missing from worker environment.",
		});
	}

	// 2. R2 Media & Backup Storage probe
	let r2Connected = false;
	let r2LatencyMs: number | null = null;
	if (bucket) {
		const t0 = Date.now();
		try {
			const backups = await listStoredBackupsFromR2(bucket);
			r2LatencyMs = Math.max(0, Date.now() - t0);
			r2Connected = true;
			counts.storedBackups = backups.length;
			counts.storedBackupsBytes = backups.reduce((acc, b) => acc + b.size, 0);

			checks.push({
				id: "r2-storage",
				category: "storage",
				label: "Cloudflare R2 Media & Archive Bucket",
				status: "pass",
				summary: `Connected (${r2LatencyMs} ms). Holding ${backups.length} backup archive(s).`,
				metric: `${r2LatencyMs} ms`,
			});

			const latestBackup = backups[0];
			const ageDays = latestBackup
				? (Date.now() - Date.parse(latestBackup.lastModified)) / (1000 * 60 * 60 * 24)
				: Number.POSITIVE_INFINITY;
			checks.push({
				id: "backup-freshness",
				category: "backups",
				label: "System Backup Readiness",
				status: backups.length === 0 ? "warn" : ageDays > 7 ? "warn" : "pass",
				summary:
					backups.length === 0
						? "No server backup archive stored yet. Create a verified ZIP or EmDash backup in Backup & Migration."
						: `Latest archive "${latestBackup.name}" (${latestBackup.scope}) recorded ${new Date(latestBackup.lastModified).toLocaleString()}.`,
				metric: `${backups.length} archives`,
			});
		} catch (err) {
			checks.push({
				id: "r2-storage",
				category: "storage",
				label: "Cloudflare R2 Media & Archive Bucket",
				status: "fail",
				summary: err instanceof Error ? err.message : "R2 storage check failed.",
			});
		}
	} else {
		checks.push({
			id: "r2-storage",
			category: "storage",
			label: "Cloudflare R2 Media & Archive Bucket",
			status: "warn",
			summary: "MEDIA R2 binding is unavailable in current context.",
		});
	}

	// 3. KV Session & Worker Bindings
	let kvConnected = false;
	let kvLatencyMs: number | null = null;
	if (kv) {
		const t0 = Date.now();
		try {
			await kv.get("__mrkrn_health_probe__");
			kvLatencyMs = Math.max(0, Date.now() - t0);
			kvConnected = true;
			checks.push({
				id: "kv-session",
				category: "runtime",
				label: "Cloudflare KV Session Store",
				status: "pass",
				summary: `Session KV responding cleanly (${kvLatencyMs} ms).`,
				metric: `${kvLatencyMs} ms`,
			});
		} catch (err) {
			checks.push({
				id: "kv-session",
				category: "runtime",
				label: "Cloudflare KV Session Store",
				status: "warn",
				summary: err instanceof Error ? err.message : "KV session probe failed.",
			});
		}
	} else {
		checks.push({
			id: "kv-session",
			category: "runtime",
			label: "Cloudflare KV Session Store",
			status: "warn",
			summary: "SESSION KV binding is not attached.",
		});
	}

	checks.push({
		id: "edge-bindings",
		category: "runtime",
		label: "Images & Durable Objects Bindings",
		status: bindings.IMAGES && bindings.EMDASH_ROOMS ? "pass" : "info",
		summary: `IMAGES: ${bindings.IMAGES ? "Active" : "Optional/Off"} · EMDASH_ROOMS: ${bindings.EMDASH_ROOMS ? "Active" : "Optional/Off"}`,
	});

	// 4. Site Identity, SEO, Appearance & Analytics Readiness
	const siteTitle = String(optionsMap["emdash:site_title"] || optionsMap["site:title"] || "").trim();
	const rawAppearance: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(optionsMap)) {
		if (k.startsWith("plugin:mrkrn-studio:")) {
			rawAppearance[k.slice("plugin:mrkrn-studio:".length)] = v;
		}
	}
	const appearance = normalizeAppearanceSettings(rawAppearance, origin);
	const robots = appearance?.seoDefaultRobots || "index, follow";
	const rssOn = appearance?.rssFeedEnabled !== false;
	const analyticsConfig = (optionsMap["plugin:mrkrn-studio:analyticsConsentConfig"] as Record<string, unknown> | undefined) ?? {};

	checks.push({
		id: "seo-indexability",
		category: "seo",
		label: "Search Indexing & RSS Feed",
		status: robots.includes("noindex") ? "warn" : "pass",
		summary: robots.includes("noindex")
			? `Default robots set to "${robots}" — search engines are blocked from indexing.`
			: `Indexable ("${robots}") · RSS feed ${rssOn ? "enabled (/rss.xml)" : "disabled"} · Title: ${siteTitle || "MRKRN"}`,
		metric: robots,
	});

	checks.push({
		id: "analytics-consent",
		category: "analytics",
		label: "Analytics, Tag Manager & Privacy Consent",
		status: "info",
		summary: `GA4: ${analyticsConfig.enabled ? String(analyticsConfig.measurementId || "ON") : "Off"} · GTM: ${analyticsConfig.gtmEnabled ? String(analyticsConfig.gtmContainerId || "ON") : "Off"} · Consent Banner: ${analyticsConfig.consentBannerEnabled ? "Active" : "Off"}`,
	});

	const { overallStatus, score } = computeHealthSummary(checks);

	return {
		ok: overallStatus !== "critical",
		overallStatus,
		score,
		checkedAt: new Date().toISOString(),
		environment: {
			emdashVersion: "1.7.1",
			nodeCompat: true,
			origin,
		},
		counts,
		bindings: {
			d1: { connected: d1Connected, latencyMs: d1LatencyMs },
			r2: { connected: r2Connected, latencyMs: r2LatencyMs },
			kv: { connected: kvConnected, latencyMs: kvLatencyMs },
			images: Boolean(bindings.IMAGES),
			durableObjects: Boolean(bindings.EMDASH_ROOMS),
		},
		checks,
	};
}
