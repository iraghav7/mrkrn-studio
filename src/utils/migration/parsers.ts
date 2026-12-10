import {
	decodeEntities,
	htmlToPortableText,
	normalizeSlug,
	parseDateToIso,
	stripHtml,
} from "./content-convert.ts";
import type {
	CmsPlatformId,
	MigrationManifest,
	NormalizedAuthor,
	NormalizedComment,
	NormalizedEntry,
	NormalizedMediaItem,
	NormalizedMenu,
	NormalizedMigrationBundle,
	NormalizedRedirect,
	NormalizedTerm,
	ResolvedCmsPlatform,
} from "./types.ts";
import { parseZipArchive, type ParsedZipEntry } from "./zip.ts";

function unwrapCdata(raw: string): string {
	const trimmed = String(raw || "").trim();
	const match = /^<!\[CDATA\[([\s\S]*)\]\]>$/.exec(trimmed);
	return match ? match[1] : decodeEntities(trimmed);
}

function getAllTags(xml: string, tagName: string): Array<{ attrs: string; body: string }> {
	const escaped = tagName.replace(":", "\\:");
	const re = new RegExp(
		`<${escaped}(?:\\s+([^>]*?))?\\/>|<${escaped}(?:\\s+([^>]*))?>([\\s\\S]*?)<\\/${escaped}>`,
		"gi",
	);
	const matches: Array<{ attrs: string; body: string }> = [];
	let m: RegExpExecArray | null;
	while ((m = re.exec(xml)) !== null) {
		if (m[1] !== undefined || m[3] === undefined) {
			matches.push({ attrs: (m[1] || m[2] || "").trim(), body: "" });
		} else {
			matches.push({ attrs: m[2] || "", body: m[3] || "" });
		}
	}
	return matches;
}

function getTagText(xml: string, tagName: string): string {
	const escaped = tagName.replace(":", "\\:");
	const m = new RegExp(`<${escaped}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i").exec(xml);
	return m ? unwrapCdata(m[1]) : "";
}

function getAttr(attrs: string, name: string): string {
	const m = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(attrs);
	return decodeEntities(m?.[1] ?? m?.[2] ?? "");
}

function guessMimeFromName(filename: string): string {
	const ext = filename.toLowerCase().split(".").pop() || "";
	switch (ext) {
		case "png":
			return "image/png";
		case "jpg":
		case "jpeg":
			return "image/jpeg";
		case "webp":
			return "image/webp";
		case "gif":
			return "image/gif";
		case "svg":
			return "image/svg+xml";
		case "avif":
			return "image/avif";
		case "mp4":
			return "video/mp4";
		case "mp3":
			return "audio/mpeg";
		case "pdf":
			return "application/pdf";
		case "json":
			return "application/json";
		default:
			return "application/octet-stream";
	}
}

export function parseCsvRows(csvText: string): Array<Record<string, string>> {
	const rows: string[][] = [];
	let currentRow: string[] = [];
	let field = "";
	let inQuotes = false;
	const text = csvText.replace(/^\uFEFF/, "");

	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		const next = text[i + 1];
		if (inQuotes) {
			if (ch === '"' && next === '"') {
				field += '"';
				i++;
			} else if (ch === '"') {
				inQuotes = false;
			} else {
				field += ch;
			}
		} else if (ch === '"') {
			inQuotes = true;
		} else if (ch === ",") {
			currentRow.push(field);
			field = "";
		} else if (ch === "\r" && next === "\n") {
			currentRow.push(field);
			rows.push(currentRow);
			currentRow = [];
			field = "";
			i++;
		} else if (ch === "\n" || ch === "\r") {
			currentRow.push(field);
			rows.push(currentRow);
			currentRow = [];
			field = "";
		} else {
			field += ch;
		}
	}
	if (field.length > 0 || currentRow.length > 0) {
		currentRow.push(field);
		rows.push(currentRow);
	}
	if (rows.length < 2) return [];
	const headers = rows[0].map((h) => h.trim());
	return rows
		.slice(1)
		.filter((r) => r.some((cell) => cell.trim() !== ""))
		.map((r) => {
			const record: Record<string, string> = {};
			for (let c = 0; c < headers.length; c++) {
				if (headers[c]) record[headers[c]] = (r[c] ?? "").trim();
			}
			return record;
		});
}

function splitList(raw: string): string[] {
	return String(raw || "")
		.split(/[,;|]/)
		.map((s) => s.trim())
		.filter(Boolean);
}

function extractArchiveMediaMap(zipEntries: ParsedZipEntry[]): Map<string, ParsedZipEntry> {
	const map = new Map<string, ParsedZipEntry>();
	for (const entry of zipEntries) {
		if (/\.(png|jpe?g|webp|gif|svg|avif|pdf|mp3|mp4|webm)$/i.test(entry.path)) {
			map.set(entry.path.toLowerCase(), entry);
			const basename = entry.path.split("/").pop()?.toLowerCase();
			if (basename && !map.has(basename)) map.set(basename, entry);
		}
	}
	return map;
}

function attachMediaFromZip(
	zipMedia: Map<string, ParsedZipEntry>,
	targetMedia: NormalizedMediaItem[],
	seenKeys: Set<string>,
) {
	for (const entry of zipMedia.values()) {
		if (!entry.path.includes("/")) continue;
		const key = entry.path.replace(/^media\/(?:files\/)?/i, "");
		if (seenKeys.has(key)) continue;
		seenKeys.add(key);
		const filename = entry.path.split("/").pop() || "asset";
		targetMedia.push({
			storageKey: key,
			filename,
			mimeType: guessMimeFromName(filename),
			size: entry.size,
			archivePath: entry.path,
			bytes: entry.data,
		});
	}
}

export function detectPlatformFromInputs(
	filename: string,
	textSample: string,
	zipEntries?: ParsedZipEntry[],
): ResolvedCmsPlatform {
	const lowerName = filename.toLowerCase();
	if (zipEntries?.length) {
		const paths = zipEntries.map((z) => z.path.toLowerCase());
		if (paths.some((p) => p === "manifest.json" || p === "emdash-export.json" || p === "backup.json")) {
			return "emdash";
		}
		if (paths.some((p) => p === "posts.csv") && paths.some((p) => p.startsWith("posts/") && p.endsWith(".html"))) {
			return "substack";
		}
		if (paths.some((p) => p.startsWith("posts/") && p.endsWith(".html")) && paths.some((p) => p.startsWith("profile/"))) {
			return "medium";
		}
		if (paths.some((p) => p.endsWith(".xml") && !p.startsWith("__macosx"))) {
			const xmlEntry = zipEntries.find((z) => z.path.toLowerCase().endsWith(".xml"));
			if (xmlEntry) {
				const xmlText = new TextDecoder().decode(xmlEntry.data.subarray(0, 8192));
				if (xmlText.includes("wordpress.org/export") || xmlText.includes("<wp:")) return "wordpress";
				if (xmlText.includes("schemas.google.com/g/2005#kind") || xmlText.includes("blogger.com")) return "blogger";
			}
		}
		const jsonEntry = zipEntries.find((z) => z.path.toLowerCase().endsWith(".json"));
		if (jsonEntry) {
			const sample = new TextDecoder().decode(jsonEntry.data.subarray(0, 8192));
			if (sample.includes('"db"') && sample.includes('"posts_tags"')) return "ghost";
			if (sample.includes("emdash")) return "emdash";
		}
	}

	const trimmed = textSample.trim();
	if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
		if (
			trimmed.includes("emdash-backup") ||
			trimmed.includes("emdash-export") ||
			trimmed.includes("mrkrn-system-backup") ||
			trimmed.includes("emdashcms.com/seed") ||
			trimmed.includes('"_emdash_collections"') ||
			trimmed.includes('"ec_posts"')
		) {
			return "emdash";
		}
		if (trimmed.includes('"db"') && (trimmed.includes('"posts"') || trimmed.includes('"posts_tags"'))) {
			return "ghost";
		}
		if (trimmed.includes('"feed"') && trimmed.includes("blogger")) {
			return "blogger";
		}
		if (trimmed.includes('"rendered"') && trimmed.includes('"slug"')) {
			return "wordpress";
		}
		return "generic";
	}
	if (trimmed.startsWith("<")) {
		if (trimmed.includes("wordpress.org/export") || trimmed.includes("<wp:")) return "wordpress";
		if (trimmed.includes("schemas.google.com/g/2005#kind") || trimmed.includes("blogger.com") || trimmed.includes("blogspot")) {
			return "blogger";
		}
		if (trimmed.includes("medium.com") || trimmed.includes('class="h-entry"')) return "medium";
		return "generic";
	}
	if (lowerName.endsWith(".csv") || trimmed.includes("post_id,post_date,is_published")) {
		if (trimmed.includes("post_id") && trimmed.includes("is_published")) return "substack";
		return "generic";
	}
	if (lowerName.endsWith(".html") || lowerName.endsWith(".htm")) {
		if (trimmed.includes("dt-published") || trimmed.includes("p-canonical") || trimmed.includes("medium.com")) {
			return "medium";
		}
	}
	return "generic";
}

function emptyBundle(platform: ResolvedCmsPlatform, format: string): NormalizedMigrationBundle {
	return {
		sourcePlatform: platform,
		sourceFormat: format,
		authors: [],
		terms: [],
		media: [],
		posts: [],
		pages: [],
		comments: [],
		redirects: [],
		menus: [],
		warnings: [],
	};
}

function parseEmDashPayload(
	rawJson: Record<string, unknown>,
	zipEntries?: ParsedZipEntry[],
): NormalizedMigrationBundle {
	const manifest = (rawJson.manifest as MigrationManifest | undefined) ?? undefined;
	const format = String(manifest?.format || rawJson.format || "emdash-json");
	const bundle = emptyBundle("emdash", format);
	bundle.manifest = manifest;

	const zipFileMap = new Map<string, ParsedZipEntry>();
	for (const z of zipEntries ?? []) zipFileMap.set(z.path, z);

	// 1. Seed schema format (seed.json)
	const seedContent = (rawJson.content && typeof rawJson.content === "object" ? rawJson.content : undefined) as
		| Record<string, unknown>
		| undefined;
	if ((rawJson.collections && Array.isArray(seedContent?.posts || seedContent?.pages)) || typeof rawJson.$schema === "string") {
		const settings = (rawJson.settings as Record<string, unknown> | undefined) ?? {};
		bundle.sourceSite = {
			title: typeof settings.title === "string" ? settings.title : String((rawJson.meta as Record<string, unknown>)?.name || "EmDash Site"),
			tagline: typeof settings.tagline === "string" ? settings.tagline : "",
		};
		bundle.siteSettings = settings;

		const taxonomies = Array.isArray(rawJson.taxonomies) ? rawJson.taxonomies : [];
		for (const tax of taxonomies as Array<Record<string, unknown>>) {
			const name = tax.name === "tag" ? "tag" : "category";
			const terms = Array.isArray(tax.terms) ? tax.terms : [];
			for (const t of terms as Array<Record<string, unknown>>) {
				const slug = normalizeSlug(t.slug || t.label);
				bundle.terms.push({
					taxonomy: name,
					slug,
					label: String(t.label || slug),
					parentSlug: typeof t.parent === "string" ? normalizeSlug(t.parent) : undefined,
				});
			}
		}

		const bylines = Array.isArray((rawJson.content as Record<string, unknown>)?.bylines)
			? ((rawJson.content as Record<string, unknown>).bylines as Array<Record<string, unknown>>)
			: [];
		for (const b of bylines) {
			const slug = normalizeSlug(b.slug || b.displayName || b.display_name);
			bundle.authors.push({
				sourceId: typeof b.id === "string" ? b.id : undefined,
				slug,
				displayName: String(b.displayName || b.display_name || slug),
				bio: typeof b.bio === "string" ? b.bio : undefined,
				isGuest: Boolean(b.isGuest ?? b.is_guest),
			});
		}

		const contentObj = (rawJson.content as Record<string, unknown>) ?? {};
		for (const col of ["posts", "pages"] as const) {
			const rows = Array.isArray(contentObj[col]) ? (contentObj[col] as Array<Record<string, unknown>>) : [];
			for (const item of rows) {
				const data = (item.data as Record<string, unknown>) ?? item;
				const slug = normalizeSlug(item.slug || data.slug || data.title);
				const blocks = Array.isArray(data.content) ? data.content : undefined;
				const entry: NormalizedEntry = {
					sourceId: typeof item.id === "string" ? item.id : undefined,
					collection: col,
					slug,
					title: String(data.title || slug),
					status: (item.status as NormalizedEntry["status"]) || "published",
					excerpt: typeof data.excerpt === "string" ? data.excerpt : undefined,
					dek: typeof data.dek === "string" ? data.dek : undefined,
					isFeatured: Boolean(data.is_featured),
					portableText: blocks as NormalizedEntry["portableText"],
					html: typeof data.content === "string" ? data.content : undefined,
					publishedAt: parseDateToIso(item.published_at || item.publishedAt || item.created_at),
					categories: Array.isArray(item.categories) ? item.categories.map(String) : [],
					tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
				};
				if (col === "posts") bundle.posts.push(entry);
				else bundle.pages.push(entry);
			}
		}
		return bundle;
	}

	// 2. Database table backup format (`tables` or `databaseTables`)
	const tables = (rawJson.tables ?? rawJson.databaseTables) as Record<string, Array<Record<string, unknown>>> | undefined;
	if (tables && typeof tables === "object") {
		bundle.databaseTables = tables;
		const bylines = tables._emdash_bylines ?? [];
		const bylineById = new Map<string, NormalizedAuthor>();
		for (const row of bylines) {
			const author: NormalizedAuthor = {
				sourceId: String(row.id || ""),
				slug: String(row.slug || normalizeSlug(row.display_name)),
				displayName: String(row.display_name || "Author"),
				bio: typeof row.bio === "string" ? row.bio : undefined,
				websiteUrl: typeof row.website_url === "string" ? row.website_url : undefined,
				isGuest: Boolean(row.is_guest),
			};
			bundle.authors.push(author);
			if (author.sourceId) bylineById.set(author.sourceId, author);
		}

		const termRows = tables.taxonomies ?? [];
		const termById = new Map<string, NormalizedTerm>();
		const parentLookup = new Map<string, string>();
		for (const row of termRows) {
			if (row.parent_id) parentLookup.set(String(row.id), String(row.parent_id));
		}
		for (const row of termRows) {
			const tax: "category" | "tag" = row.name === "category" ? "category" : "tag";
			const term: NormalizedTerm = {
				sourceId: String(row.id || ""),
				taxonomy: tax,
				slug: String(row.slug || normalizeSlug(row.label)),
				label: String(row.label || row.slug || "Term"),
				sortOrder: Number(row.sort_order ?? 0),
			};
			termById.set(String(row.id), term);
			bundle.terms.push(term);
		}
		for (const term of bundle.terms) {
			const pid = term.sourceId ? parentLookup.get(term.sourceId) : undefined;
			if (pid && termById.has(pid)) term.parentSlug = termById.get(pid)!.slug;
		}

		const mediaRows = tables.media ?? [];
		const mediaById = new Map<string, NormalizedMediaItem>();
		for (const row of mediaRows) {
			const storageKey = String(row.storage_key || row.id || "");
			const archiveEntry = zipFileMap.get(`media/files/${storageKey}`) || zipFileMap.get(`media/${storageKey}`);
			const item: NormalizedMediaItem = {
				sourceId: String(row.id || ""),
				storageKey,
				filename: String(row.filename || storageKey.split("/").pop() || "media"),
				mimeType: String(row.mime_type || guessMimeFromName(String(row.filename || storageKey))),
				size: typeof row.size === "number" ? row.size : archiveEntry?.size,
				width: typeof row.width === "number" ? row.width : null,
				height: typeof row.height === "number" ? row.height : null,
				alt: typeof row.alt === "string" ? row.alt : undefined,
				caption: typeof row.caption === "string" ? row.caption : undefined,
				archivePath: archiveEntry?.path,
				bytes: archiveEntry?.data,
				createdAt: typeof row.created_at === "string" ? row.created_at : undefined,
			};
			bundle.media.push(item);
			if (item.sourceId) mediaById.set(item.sourceId, item);
		}

		const contentTaxRows = tables.content_taxonomies ?? [];
		const seoRows = tables._emdash_seo ?? [];
		const seoMap = new Map<string, Record<string, unknown>>();
		for (const s of seoRows) {
			seoMap.set(`${s.collection}:${s.content_id}`, s);
		}
		const contentBylineMap = new Map<string, string>();
		for (const cb of tables._emdash_content_bylines ?? []) {
			const key = `${cb.collection_slug}:${cb.content_id}`;
			if (!contentBylineMap.has(key)) contentBylineMap.set(key, String(cb.byline_id));
		}

		for (const [col, tableName] of [["posts", "ec_posts"], ["pages", "ec_pages"]] as const) {
			const rows = tables[tableName] ?? [];
			const entrySlugById = new Map<string, string>();
			for (const row of rows) {
				const id = String(row.id || "");
				const slug = String(row.slug || normalizeSlug(row.title || id));
				entrySlugById.set(id, slug);
				const cats: string[] = [];
				const tags: string[] = [];
				for (const rel of contentTaxRows) {
					if (rel.collection === col && rel.entry_id === id) {
						const t = termById.get(String(rel.taxonomy_id));
						if (t) {
							if (t.taxonomy === "category") cats.push(t.slug);
							else tags.push(t.slug);
						}
					}
				}

				const bylineId = String(row.primary_byline_id || contentBylineMap.get(`${col}:${id}`) || "");
				const authorObj = bylineId ? bylineById.get(bylineId) : undefined;
				const seoRow = seoMap.get(`${col}:${id}`);
				let parsedContent: NormalizedEntry["portableText"];
				if (Array.isArray(row.content)) parsedContent = row.content as NormalizedEntry["portableText"];
				else if (typeof row.content === "string") {
					try {
						const parsed = JSON.parse(row.content);
						if (Array.isArray(parsed)) parsedContent = parsed;
					} catch {
						/* ignore */
					}
				}

				let featuredImageUrl: string | undefined;
				let featuredImageMediaKey: string | undefined;
				if (row.featured_image) {
					try {
						const fi = typeof row.featured_image === "string" ? JSON.parse(row.featured_image) : row.featured_image;
						if (fi && typeof fi === "object") {
							featuredImageUrl = typeof fi.src === "string" ? fi.src : typeof fi.url === "string" ? fi.url : undefined;
							const refId = typeof fi.id === "string" ? fi.id : typeof fi._ref === "string" ? fi._ref : "";
							if (refId && mediaById.has(refId)) featuredImageMediaKey = mediaById.get(refId)!.storageKey;
						}
					} catch {
						/* ignore */
					}
				}

				const statusRaw = String(row.status || "published");
				const status: NormalizedEntry["status"] =
					row.deleted_at
						? "trashed"
						: statusRaw === "draft" || statusRaw === "scheduled" || statusRaw === "published"
							? statusRaw
							: "published";

				const entry: NormalizedEntry = {
					sourceId: id,
					collection: col,
					slug,
					title: String(row.title || slug),
					status,
					excerpt: typeof row.excerpt === "string" ? row.excerpt : undefined,
					dek: typeof row.dek === "string" ? row.dek : undefined,
					isFeatured: Boolean(row.is_featured),
					portableText: parsedContent,
					publishedAt: parseDateToIso(row.published_at),
					createdAt: parseDateToIso(row.created_at),
					updatedAt: parseDateToIso(row.updated_at),
					scheduledAt: parseDateToIso(row.scheduled_at),
					authorSlug: authorObj?.slug,
					authorName: authorObj?.displayName,
					categories: cats,
					tags,
					featuredImageUrl,
					featuredImageMediaKey,
					locale: typeof row.locale === "string" ? row.locale : "en",
					seo: seoRow
						? {
								seoTitle: typeof seoRow.seo_title === "string" ? seoRow.seo_title : undefined,
								seoDescription: typeof seoRow.seo_description === "string" ? seoRow.seo_description : undefined,
								seoImage: typeof seoRow.seo_image === "string" ? seoRow.seo_image : undefined,
								seoCanonical: typeof seoRow.seo_canonical === "string" ? seoRow.seo_canonical : undefined,
								seoNoIndex: Boolean(seoRow.seo_no_index),
							}
						: undefined,
				};
				if (col === "posts") bundle.posts.push(entry);
				else bundle.pages.push(entry);
			}

			for (const c of tables._emdash_comments ?? []) {
				if (c.collection === col && entrySlugById.has(String(c.content_id))) {
					bundle.comments.push({
						sourceId: String(c.id || ""),
						collection: col,
						entrySlug: entrySlugById.get(String(c.content_id))!,
						parentSourceId: c.parent_id ? String(c.parent_id) : undefined,
						authorName: String(c.author_name || "Commenter"),
						authorEmail: String(c.author_email || ""),
						body: String(c.body || ""),
						status: (["approved", "pending", "spam", "trash"].includes(String(c.status)) ? String(c.status) : "approved") as NormalizedComment["status"],
						createdAt: parseDateToIso(c.created_at) ?? undefined,
					});
				}
			}
		}

		const optionSite: Record<string, unknown> = {};
		const optionPlugin: Record<string, unknown> = {};
		for (const opt of tables.options ?? []) {
			const name = String(opt.name || "");
			if (!name || name.includes("secret") || name.includes("aiApiKey") || name.includes("ApiKey")) continue;
			let parsedVal: unknown = opt.value;
			if (typeof opt.value === "string") {
				try {
					parsedVal = JSON.parse(opt.value);
				} catch {
					parsedVal = opt.value;
				}
			}
			if (name.startsWith("site:") || name === "emdash:site_title" || name === "emdash:site_tagline" || name === "emdash:locale") {
				optionSite[name] = parsedVal;
			} else if (name.startsWith("plugin:mrkrn-studio:")) {
				optionPlugin[name] = parsedVal;
			}
		}
		if (Object.keys(optionSite).length) bundle.siteSettings = optionSite;
		if (Object.keys(optionPlugin).length) bundle.pluginSettings = optionPlugin;
		bundle.sourceSite = {
			title:
				typeof optionSite["site:title"] === "string"
					? String(optionSite["site:title"])
					: typeof optionSite["emdash:site_title"] === "string"
						? String(optionSite["emdash:site_title"])
						: manifest?.siteTitle,
			tagline:
				typeof optionSite["site:tagline"] === "string"
					? String(optionSite["site:tagline"])
					: typeof optionSite["emdash:site_tagline"] === "string"
						? String(optionSite["emdash:site_tagline"])
						: "",
			url: manifest?.siteUrl,
		};

		for (const r of tables._emdash_redirects ?? []) {
			bundle.redirects.push({
				source: String(r.source || ""),
				destination: String(r.destination || "/"),
				type: ([301, 302, 307, 308].includes(Number(r.type)) ? Number(r.type) : 301) as 301 | 302 | 307 | 308,
				isPattern: Boolean(r.is_pattern),
				enabled: r.enabled !== 0,
				groupName: typeof r.group_name === "string" ? r.group_name : undefined,
			});
		}
		return bundle;
	}

	// 3. EmDash Content Export v1 JSON (`emdash-export-v1`)
	bundle.sourceSite = (rawJson.sourceSite as NormalizedMigrationBundle["sourceSite"]) ?? {
		title: manifest?.siteTitle,
		url: manifest?.siteUrl,
	};
	if (Array.isArray(rawJson.authors)) bundle.authors = rawJson.authors as NormalizedAuthor[];
	if (Array.isArray(rawJson.terms)) bundle.terms = rawJson.terms as NormalizedTerm[];
	if (Array.isArray(rawJson.posts)) bundle.posts = rawJson.posts as NormalizedEntry[];
	if (Array.isArray(rawJson.pages)) bundle.pages = rawJson.pages as NormalizedEntry[];
	if (Array.isArray(rawJson.comments)) bundle.comments = rawJson.comments as NormalizedComment[];
	if (Array.isArray(rawJson.redirects)) bundle.redirects = rawJson.redirects as NormalizedRedirect[];
	if (Array.isArray(rawJson.menus)) bundle.menus = rawJson.menus as NormalizedMenu[];
	if (rawJson.siteSettings && typeof rawJson.siteSettings === "object") {
		bundle.siteSettings = rawJson.siteSettings as Record<string, unknown>;
	}
	if (rawJson.pluginSettings && typeof rawJson.pluginSettings === "object") {
		bundle.pluginSettings = rawJson.pluginSettings as Record<string, unknown>;
	}
	if (Array.isArray(rawJson.visualStories)) {
		bundle.visualStories = rawJson.visualStories as Array<Record<string, unknown>>;
	}
	if (Array.isArray(rawJson.media)) {
		bundle.media = (rawJson.media as NormalizedMediaItem[]).map((m) => {
			const zipEntry = (m.archivePath && zipFileMap.get(m.archivePath)) || zipFileMap.get(`media/files/${m.storageKey}`);
			return {
				...m,
				bytes: zipEntry?.data ?? m.bytes,
			};
		});
	}
	return bundle;
}

function parseWordPressWxr(xml: string, zipEntries?: ParsedZipEntry[]): NormalizedMigrationBundle {
	const bundle = emptyBundle("wordpress", "wordpress-wxr");
	const channel = getTagText(xml, "title") ? xml : "";
	const siteTitle = getTagText(channel, "title") || "WordPress Site";
	const siteLink = getTagText(channel, "link") || "";
	bundle.sourceSite = {
		title: siteTitle,
		tagline: getTagText(channel, "description"),
		url: siteLink,
		language: getTagText(channel, "language") || "en",
	};

	const zipMedia = zipEntries ? extractArchiveMediaMap(zipEntries) : new Map<string, ParsedZipEntry>();

	// Authors
	for (const a of getAllTags(xml, "wp:author")) {
		const login = getTagText(a.body, "wp:author_login") || "author";
		const displayName = getTagText(a.body, "wp:author_display_name") || login;
		bundle.authors.push({
			sourceId: getTagText(a.body, "wp:author_id") || undefined,
			slug: normalizeSlug(login),
			displayName,
			email: getTagText(a.body, "wp:author_email") || undefined,
		});
	}

	// Categories & Tags
	const seenTerms = new Set<string>();
	for (const c of getAllTags(xml, "wp:category")) {
		const slug = normalizeSlug(getTagText(c.body, "wp:category_nicename") || getTagText(c.body, "wp:cat_name"));
		const parent = getTagText(c.body, "wp:category_parent");
		const key = `category:${slug}`;
		if (!seenTerms.has(key)) {
			seenTerms.add(key);
			bundle.terms.push({
				taxonomy: "category",
				slug,
				label: getTagText(c.body, "wp:cat_name") || slug,
				parentSlug: parent ? normalizeSlug(parent) : undefined,
				description: getTagText(c.body, "wp:category_description") || undefined,
			});
		}
	}
	for (const t of getAllTags(xml, "wp:tag")) {
		const slug = normalizeSlug(getTagText(t.body, "wp:tag_slug") || getTagText(t.body, "wp:tag_name"));
		const key = `tag:${slug}`;
		if (!seenTerms.has(key)) {
			seenTerms.add(key);
			bundle.terms.push({
				taxonomy: "tag",
				slug,
				label: getTagText(t.body, "wp:tag_name") || slug,
			});
		}
	}

	// Attachments map (post_id -> NormalizedMediaItem)
	const items = getAllTags(xml, "item");
	const attachmentById = new Map<string, NormalizedMediaItem>();
	const seenMediaKeys = new Set<string>();

	for (const item of items) {
		const postType = getTagText(item.body, "wp:post_type") || "post";
		if (postType !== "attachment") continue;
		const wpId = getTagText(item.body, "wp:post_id");
		const attUrl = getTagText(item.body, "wp:attachment_url") || getTagText(item.body, "guid");
		const filename = (attUrl.split("/").pop() || getTagText(item.body, "title") || `wp-media-${wpId}`).split("?")[0];
		const baseKey = normalizeSlug(filename.replace(/\.[^.]+$/, ""), "media");
		const ext = filename.includes(".") ? "." + filename.split(".").pop()!.toLowerCase() : "";
		const storageKey = `wp-${wpId || Date.now()}-${baseKey}${ext}`;
		const zipHit = zipMedia.get(filename.toLowerCase());
		let alt = "";
		for (const meta of getAllTags(item.body, "wp:postmeta")) {
			if (getTagText(meta.body, "wp:meta_key") === "_wp_attachment_image_alt") {
				alt = getTagText(meta.body, "wp:meta_value");
			}
		}
		const mediaObj: NormalizedMediaItem = {
			sourceId: wpId || undefined,
			storageKey,
			filename,
			mimeType: guessMimeFromName(filename),
			alt: alt || undefined,
			caption: getTagText(item.body, "excerpt:encoded") || undefined,
			sourceUrl: attUrl || undefined,
			archivePath: zipHit?.path,
			bytes: zipHit?.data,
			size: zipHit?.size,
		};
		if (!seenMediaKeys.has(storageKey)) {
			seenMediaKeys.add(storageKey);
			bundle.media.push(mediaObj);
		}
		if (wpId) attachmentById.set(wpId, mediaObj);
	}

	// Posts & Pages
	for (const item of items) {
		const postType = getTagText(item.body, "wp:post_type") || "post";
		if (postType !== "post" && postType !== "page") continue;
		const collection: "posts" | "pages" = postType === "page" ? "pages" : "posts";
		const title = getTagText(item.body, "title") || "Untitled";
		const wpId = getTagText(item.body, "wp:post_id");
		const rawSlug = getTagText(item.body, "wp:post_name") || getTagText(item.body, "link") || title;
		const slug = normalizeSlug(rawSlug, `${postType}-${wpId || bundle.posts.length + 1}`);
		const wpStatus = getTagText(item.body, "wp:status") || "publish";
		const status: NormalizedEntry["status"] =
			wpStatus === "publish"
				? "published"
				: wpStatus === "future"
					? "scheduled"
					: wpStatus === "trash"
						? "trashed"
						: "draft";

		const cats: string[] = [];
		const tags: string[] = [];
		for (const catTag of getAllTags(item.body, "category")) {
			const domain = getAttr(catTag.attrs, "domain");
			const nicename = getAttr(catTag.attrs, "nicename") || unwrapCdata(catTag.body);
			const termSlug = normalizeSlug(nicename);
			if (!termSlug) continue;
			if (domain === "post_tag") {
				tags.push(termSlug);
				if (!seenTerms.has(`tag:${termSlug}`)) {
					seenTerms.add(`tag:${termSlug}`);
					bundle.terms.push({ taxonomy: "tag", slug: termSlug, label: unwrapCdata(catTag.body) || termSlug });
				}
			} else if (domain === "category" || !domain) {
				cats.push(termSlug);
				if (!seenTerms.has(`category:${termSlug}`)) {
					seenTerms.add(`category:${termSlug}`);
					bundle.terms.push({ taxonomy: "category", slug: termSlug, label: unwrapCdata(catTag.body) || termSlug });
				}
			}
		}

		const customFields: Record<string, unknown> = {};
		const seo: NormalizedEntry["seo"] = {};
		let thumbId = "";
		for (const pm of getAllTags(item.body, "wp:postmeta")) {
			const k = getTagText(pm.body, "wp:meta_key");
			const v = getTagText(pm.body, "wp:meta_value");
			if (!k) continue;
			if (k === "_thumbnail_id") thumbId = v;
			else if (k === "_yoast_wpseo_title" || k === "rank_math_title" || k === "_aioseo_title") seo.seoTitle = v;
			else if (k === "_yoast_wpseo_metadesc" || k === "rank_math_description" || k === "_aioseo_description") seo.seoDescription = v;
			else if (k === "_yoast_wpseo_focuskw" || k === "rank_math_focus_keyword") seo.focusKeyphrase = v;
			else if (k === "_yoast_wpseo_canonical" || k === "rank_math_canonical_url") seo.seoCanonical = v;
			else if (k === "_yoast_wpseo_meta-robots-noindex" && v === "1") seo.seoNoIndex = true;
			else if (!k.startsWith("_edit_") && !k.startsWith("_wp_old_")) customFields[k] = v;
		}

		const featuredMedia = thumbId ? attachmentById.get(thumbId) : undefined;
		const html = getTagText(item.body, "content:encoded");
		const creator = getTagText(item.body, "dc:creator");
		const publishedAt =
			parseDateToIso(getTagText(item.body, "wp:post_date_gmt")) ||
			parseDateToIso(getTagText(item.body, "wp:post_date")) ||
			parseDateToIso(getTagText(item.body, "pubDate"));

		const entry: NormalizedEntry = {
			sourceId: wpId || undefined,
			collection,
			slug,
			title,
			status,
			excerpt: getTagText(item.body, "excerpt:encoded") || undefined,
			html,
			portableText: htmlToPortableText(html, { sourceSiteUrls: siteLink ? [siteLink] : [] }),
			publishedAt,
			authorSlug: creator ? normalizeSlug(creator) : undefined,
			authorName: creator || undefined,
			categories: cats,
			tags,
			featuredImageUrl: featuredMedia?.sourceUrl,
			featuredImageAlt: featuredMedia?.alt,
			featuredImageMediaKey: featuredMedia?.storageKey,
			seo: Object.keys(seo).length ? seo : undefined,
			customFields: Object.keys(customFields).length ? customFields : undefined,
		};
		if (collection === "posts") bundle.posts.push(entry);
		else bundle.pages.push(entry);

		// Comments
		for (const cm of getAllTags(item.body, "wp:comment")) {
			const commentType = getTagText(cm.body, "wp:comment_type");
			if (commentType === "pingback" || commentType === "trackback") continue;
			const approvedRaw = getTagText(cm.body, "wp:comment_approved");
			const commentStatus: NormalizedComment["status"] =
				approvedRaw === "1" ? "approved" : approvedRaw === "spam" ? "spam" : approvedRaw === "trash" ? "trash" : "pending";
			const parentId = getTagText(cm.body, "wp:comment_parent");
			bundle.comments.push({
				sourceId: getTagText(cm.body, "wp:comment_id") || undefined,
				collection,
				entrySlug: slug,
				parentSourceId: parentId && parentId !== "0" ? parentId : undefined,
				authorName: getTagText(cm.body, "wp:comment_author") || "Reader",
				authorEmail: getTagText(cm.body, "wp:comment_author_email") || "",
				body: stripHtml(getTagText(cm.body, "wp:comment_content")),
				status: commentStatus,
				createdAt:
					parseDateToIso(getTagText(cm.body, "wp:comment_date_gmt")) ||
					parseDateToIso(getTagText(cm.body, "wp:comment_date")) ||
					undefined,
			});
		}
	}

	attachMediaFromZip(zipMedia, bundle.media, seenMediaKeys);
	return bundle;
}

function parseBloggerAtom(xml: string): NormalizedMigrationBundle {
	const bundle = emptyBundle("blogger", "blogger-atom-xml");
	const feedTitle = getTagText(xml, "title") || "Blogger Export";
	bundle.sourceSite = { title: feedTitle };

	const seenAuthors = new Set<string>();
	const seenTerms = new Set<string>();
	const entries = getAllTags(xml, "entry");
	const entrySlugById = new Map<string, { collection: "posts" | "pages"; slug: string }>();
	const pendingComments: Array<{ inReplyTo: string; comment: NormalizedComment }> = [];

	for (const entryTag of entries) {
		const b = entryTag.body;
		const cats = getAllTags(b, "category");
		const kindCat = cats.find((c) => getAttr(c.attrs, "scheme").includes("2005#kind"));
		const kindTerm = kindCat ? getAttr(kindCat.attrs, "term") : "";

		if (kindTerm.endsWith("#settings") || kindTerm.endsWith("#template")) continue;

		if (kindTerm.endsWith("#comment")) {
			const inReplyMatch = /<thr:in-reply-to\b([^>]*)>/i.exec(b);
			const targetRef = inReplyMatch ? getAttr(inReplyMatch[1], "ref") : "";
			const authorBlock = getTagText(b, "author");
			pendingComments.push({
				inReplyTo: targetRef,
				comment: {
					sourceId: getTagText(b, "id") || undefined,
					collection: "posts",
					entrySlug: "",
					authorName: getTagText(authorBlock || b, "name") || "Commenter",
					authorEmail: getTagText(authorBlock || b, "email") || "",
					body: stripHtml(getTagText(b, "content")),
					status: "approved",
					createdAt: parseDateToIso(getTagText(b, "published")) || undefined,
				},
			});
			continue;
		}

		const isPage = kindTerm.endsWith("#page");
		const collection: "posts" | "pages" = isPage ? "pages" : "posts";
		const id = getTagText(b, "id");
		const title = getTagText(b, "title") || "Untitled";
		let altUrl = "";
		for (const linkMatch of b.matchAll(/<link\b([^>]*)\/?\s*>/gi)) {
			if (getAttr(linkMatch[1], "rel") === "alternate") {
				altUrl = getAttr(linkMatch[1], "href");
				break;
			}
		}
		const slug = normalizeSlug(altUrl || title, `${collection}-${bundle.posts.length + bundle.pages.length + 1}`);
		if (id) entrySlugById.set(id, { collection, slug });

		const authorBlock = /<author\b[^>]*>([\s\S]*?)<\/author>/i.exec(b)?.[1] || "";
		const authorName = getTagText(authorBlock, "name") || "Blogger Author";
		const authorSlug = normalizeSlug(authorName);
		if (!seenAuthors.has(authorSlug)) {
			seenAuthors.add(authorSlug);
			bundle.authors.push({ slug: authorSlug, displayName: authorName });
		}

		const tags: string[] = [];
		for (const c of cats) {
			if (getAttr(c.attrs, "scheme").includes("atom/ns")) {
				const label = getAttr(c.attrs, "term").trim();
				const tSlug = normalizeSlug(label);
				if (tSlug) {
					tags.push(tSlug);
					if (!seenTerms.has(tSlug)) {
						seenTerms.add(tSlug);
						bundle.terms.push({ taxonomy: "tag", slug: tSlug, label });
					}
				}
			}
		}

		const html = getTagText(b, "content");
		const thumbMatch = /<media:thumbnail\b([^>]*)/i.exec(b);
		const thumbUrl = thumbMatch ? getAttr(thumbMatch[1], "url") : "";
		const isDraft = /<app:draft>\s*yes\s*<\/app:draft>/i.test(b);
		const publishedAt = parseDateToIso(getTagText(b, "published"));

		const normalized: NormalizedEntry = {
			sourceId: id || undefined,
			collection,
			slug,
			title,
			status: isDraft ? "draft" : "published",
			html,
			portableText: htmlToPortableText(html),
			excerpt: stripHtml(html).slice(0, 220),
			publishedAt,
			updatedAt: parseDateToIso(getTagText(b, "updated")),
			authorSlug,
			authorName,
			categories: [],
			tags,
			featuredImageUrl: thumbUrl || undefined,
		};
		if (collection === "posts") bundle.posts.push(normalized);
		else bundle.pages.push(normalized);
	}

	for (const pending of pendingComments) {
		const target = entrySlugById.get(pending.inReplyTo);
		if (target) {
			pending.comment.collection = target.collection;
			pending.comment.entrySlug = target.slug;
			bundle.comments.push(pending.comment);
		}
	}
	return bundle;
}

function extractTextFromGhostLexicalOrMobiledoc(raw: unknown): string {
	if (typeof raw !== "string" || !raw.trim()) return "";
	try {
		const parsed = JSON.parse(raw) as Record<string, unknown>;
		if (Array.isArray(parsed.cards)) {
			// Mobiledoc
			const parts: string[] = [];
			for (const card of parsed.cards as Array<[string, Record<string, unknown>]>) {
				if (Array.isArray(card) && typeof card[1]?.html === "string") parts.push(card[1].html);
				else if (Array.isArray(card) && typeof card[1]?.markdown === "string") parts.push(`<p>${card[1].markdown}</p>`);
			}
			for (const sec of (parsed.sections as unknown[]) ?? []) {
				if (Array.isArray(sec) && typeof sec[2] === "object" && Array.isArray(sec[2])) {
					const text = (sec[2] as Array<unknown[]>).map((m) => (typeof m[3] === "string" ? m[3] : "")).join("");
					if (text) parts.push(`<p>${text}</p>`);
				}
			}
			return parts.join("\n");
		}
		if (parsed.root && typeof parsed.root === "object") {
			const walk = (node: unknown): string[] => {
				if (!node || typeof node !== "object") return [];
				const n = node as { type?: string; text?: string; tag?: string; children?: unknown[] };
				if (typeof n.text === "string") return [n.text];
				const kids = Array.isArray(n.children) ? n.children.flatMap(walk).join("") : "";
				if (n.type === "paragraph") return [`<p>${kids}</p>`];
				if (n.type === "heading") return [`<${n.tag || "h2"}>${kids}</${n.tag || "h2"}>`];
				return kids ? [kids] : [];
			};
			return walk(parsed.root).join("\n");
		}
	} catch {
		/* fallback */
	}
	return "";
}

function parseGhostExport(rawJson: Record<string, unknown>, zipEntries?: ParsedZipEntry[]): NormalizedMigrationBundle {
	const bundle = emptyBundle("ghost", "ghost-json");
	const dbEntry = Array.isArray(rawJson.db) ? (rawJson.db[0] as Record<string, unknown> | undefined) : rawJson;
	const data = ((dbEntry?.data ?? rawJson) as Record<string, unknown>) || {};
	const zipMedia = zipEntries ? extractArchiveMediaMap(zipEntries) : new Map<string, ParsedZipEntry>();
	const seenMediaKeys = new Set<string>();

	const settingsRows = Array.isArray(data.settings) ? (data.settings as Array<Record<string, unknown>>) : [];
	const settingMap = new Map(settingsRows.map((s) => [String(s.key || ""), s.value]));
	bundle.sourceSite = {
		title: String(settingMap.get("title") || "Ghost Site"),
		tagline: String(settingMap.get("description") || ""),
	};

	const users = Array.isArray(data.users) ? (data.users as Array<Record<string, unknown>>) : [];
	const userById = new Map<string, NormalizedAuthor>();
	for (const u of users) {
		const author: NormalizedAuthor = {
			sourceId: String(u.id || ""),
			slug: normalizeSlug(u.slug || u.name),
			displayName: String(u.name || "Ghost Author"),
			email: typeof u.email === "string" ? u.email : undefined,
			bio: typeof u.bio === "string" ? u.bio : undefined,
			websiteUrl: typeof u.website === "string" ? u.website : undefined,
		};
		bundle.authors.push(author);
		if (author.sourceId) userById.set(author.sourceId, author);
	}

	const tags = Array.isArray(data.tags) ? (data.tags as Array<Record<string, unknown>>) : [];
	const tagById = new Map<string, NormalizedTerm>();
	for (const t of tags) {
		const term: NormalizedTerm = {
			sourceId: String(t.id || ""),
			taxonomy: "tag",
			slug: normalizeSlug(t.slug || t.name),
			label: String(t.name || t.slug),
			description: typeof t.description === "string" ? t.description : undefined,
		};
		bundle.terms.push(term);
		if (term.sourceId) tagById.set(term.sourceId, term);
	}

	const postsTags = Array.isArray(data.posts_tags) ? (data.posts_tags as Array<Record<string, unknown>>) : [];
	const postsAuthors = Array.isArray(data.posts_authors) ? (data.posts_authors as Array<Record<string, unknown>>) : [];
	const postsMeta = Array.isArray(data.posts_meta) ? (data.posts_meta as Array<Record<string, unknown>>) : [];
	const metaByPostId = new Map(postsMeta.map((m) => [String(m.post_id || ""), m]));

	const posts = Array.isArray(data.posts) ? (data.posts as Array<Record<string, unknown>>) : [];
	for (const p of posts) {
		const pid = String(p.id || "");
		const isPage = p.type === "page";
		const collection: "posts" | "pages" = isPage ? "pages" : "posts";
		const slug = normalizeSlug(p.slug || p.title);
		const tagSlugs = postsTags
			.filter((pt) => String(pt.post_id) === pid)
			.map((pt) => tagById.get(String(pt.tag_id))?.slug)
			.filter((s): s is string => Boolean(s));

		const primaryAuthorRel = postsAuthors.find((pa) => String(pa.post_id) === pid);
		const author = primaryAuthorRel ? userById.get(String(primaryAuthorRel.author_id)) : undefined;
		const pm = metaByPostId.get(pid);
		const html =
			(typeof p.html === "string" && p.html) ||
			extractTextFromGhostLexicalOrMobiledoc(p.lexical) ||
			extractTextFromGhostLexicalOrMobiledoc(p.mobiledoc);

		const featRaw = typeof p.feature_image === "string" ? p.feature_image.replace(/^__GHOST_URL__/, "") : "";
		const featFilename = featRaw ? featRaw.split("/").pop()?.split("?")[0]?.toLowerCase() || "" : "";
		const zipHit = featFilename ? zipMedia.get(featFilename) : undefined;
		if (zipHit && !seenMediaKeys.has(zipHit.path)) {
			seenMediaKeys.add(zipHit.path);
			bundle.media.push({
				storageKey: zipHit.path,
				filename: zipHit.path.split("/").pop() || featFilename,
				mimeType: guessMimeFromName(featFilename),
				archivePath: zipHit.path,
				bytes: zipHit.data,
				size: zipHit.size,
			});
		}

		const status: NormalizedEntry["status"] =
			p.status === "published" ? "published" : p.status === "scheduled" ? "scheduled" : "draft";

		const entry: NormalizedEntry = {
			sourceId: pid || undefined,
			collection,
			slug,
			title: String(p.title || slug),
			status,
			excerpt: typeof p.custom_excerpt === "string" ? p.custom_excerpt : typeof p.plaintext === "string" ? String(p.plaintext).slice(0, 220) : undefined,
			html,
			portableText: htmlToPortableText(html),
			publishedAt: parseDateToIso(p.published_at),
			createdAt: parseDateToIso(p.created_at),
			updatedAt: parseDateToIso(p.updated_at),
			isFeatured: Boolean(p.featured),
			authorSlug: author?.slug,
			authorName: author?.displayName,
			categories: [],
			tags: tagSlugs,
			featuredImageUrl: featRaw || undefined,
			featuredImageMediaKey: zipHit?.path,
			seo: {
				seoTitle: typeof pm?.meta_title === "string" ? pm.meta_title : undefined,
				seoDescription: typeof pm?.meta_description === "string" ? pm.meta_description : undefined,
				ogImageUrl: typeof pm?.og_image === "string" ? pm.og_image : undefined,
				seoCanonical: typeof p.canonical_url === "string" ? p.canonical_url : undefined,
			},
		};
		if (collection === "posts") bundle.posts.push(entry);
		else bundle.pages.push(entry);
	}

	attachMediaFromZip(zipMedia, bundle.media, seenMediaKeys);
	return bundle;
}

function parseMediumHtmlFile(html: string, filename: string): NormalizedEntry {
	const titleMatch = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html) || /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
	const title = stripHtml(titleMatch?.[1] || filename.replace(/\.html?$/i, "")) || "Medium Story";
	const subMatch = /<h2[^>]*class="[^"]*subtitle[^"]*"[^>]*>([\s\S]*?)<\/h2>/i.exec(html);
	const canonicalMatch = /<a[^>]*class="[^"]*p-canonical[^"]*"[^>]*href="([^"]+)"/i.exec(html);
	const timeMatch = /<time[^>]*datetime="([^"]+)"/i.exec(html);
	const authorMatch = /<a[^>]*class="[^"]*p-author[^"]*"[^>]*>([\s\S]*?)<\/a>/i.exec(html);
	const bodyMatch = /<section[^>]*data-field="body"[^>]*>([\s\S]*?)<\/section>/i.exec(html) || /<article[^>]*>([\s\S]*?)<\/article>/i.exec(html);
	const tags = [...html.matchAll(/<a[^>]*class="[^"]*p-category[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)]
		.map((m) => normalizeSlug(stripHtml(m[1])))
		.filter(Boolean);
	const slug = normalizeSlug(canonicalMatch?.[1] || filename.replace(/\.html?$/i, "").replace(/^[0-9-]+/, "") || title);
	const bodyHtml = bodyMatch?.[1] || html;
	const firstImg = /<img[^>]*src="([^"]+)"/i.exec(bodyHtml)?.[1];
	const isDraft = /^draft_/i.test(filename);

	return {
		collection: "posts",
		slug,
		title,
		status: isDraft ? "draft" : "published",
		excerpt: subMatch ? stripHtml(subMatch[1]) : stripHtml(bodyHtml).slice(0, 220),
		html: bodyHtml,
		portableText: htmlToPortableText(bodyHtml),
		publishedAt: parseDateToIso(timeMatch?.[1]) || parseDateToIso(filename.slice(0, 10)),
		authorName: authorMatch ? stripHtml(authorMatch[1]) : undefined,
		authorSlug: authorMatch ? normalizeSlug(stripHtml(authorMatch[1])) : undefined,
		categories: [],
		tags,
		featuredImageUrl: firstImg,
	};
}

function parseSubstackArchive(
	postsCsvText: string | null,
	htmlEntries: Map<string, string>,
	zipMedia: Map<string, ParsedZipEntry>,
): NormalizedMigrationBundle {
	const bundle = emptyBundle("substack", "substack-export");
	const seenMedia = new Set<string>();

	if (postsCsvText) {
		const rows = parseCsvRows(postsCsvText);
		for (const row of rows) {
			const postId = row.post_id || row.id || "";
			const slug = normalizeSlug(postId.replace(/^\d+\./, "") || row.title || "substack-post");
			const matchingHtmlKey = [...htmlEntries.keys()].find(
				(k) => k === `posts/${postId}.html` || k.endsWith(`/${postId}.html`) || k.includes(slug),
			);
			const html = (matchingHtmlKey ? htmlEntries.get(matchingHtmlKey) : "") || row.body || row.content || "";
			const published = row.is_published === "true" || row.is_published === "1";
			const entry: NormalizedEntry = {
				sourceId: postId || undefined,
				collection: "posts",
				slug,
				title: row.title || slug,
				status: published ? "published" : "draft",
				excerpt: row.subtitle || stripHtml(html).slice(0, 220),
				html,
				portableText: htmlToPortableText(html),
				publishedAt: parseDateToIso(row.post_date || row.published_at),
				categories: row.type ? [normalizeSlug(row.type)] : [],
				tags: splitList(row.tags || ""),
				customFields: row.podcast_url ? { podcast_url: row.podcast_url, audience: row.audience } : undefined,
			};
			bundle.posts.push(entry);
		}
	} else {
		for (const [path, html] of htmlEntries.entries()) {
			const name = path.split("/").pop()?.replace(/\.html?$/i, "") || "post";
			const titleMatch = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
			bundle.posts.push({
				collection: "posts",
				slug: normalizeSlug(name.replace(/^\d+\./, "")),
				title: stripHtml(titleMatch?.[1] || name),
				status: "published",
				html,
				portableText: htmlToPortableText(html),
				categories: [],
				tags: [],
			});
		}
	}

	attachMediaFromZip(zipMedia, bundle.media, seenMedia);
	return bundle;
}

function parseGenericCsvOrJsonOrXml(filename: string, text: string, zipEntries?: ParsedZipEntry[]): NormalizedMigrationBundle {
	const trimmed = text.trim();
	const zipMedia = zipEntries ? extractArchiveMediaMap(zipEntries) : new Map<string, ParsedZipEntry>();
	const seenMedia = new Set<string>();
	const seenTerms = new Set<string>();
	const addTerm = (bundle: NormalizedMigrationBundle, tax: "category" | "tag", raw: string) => {
		const slug = normalizeSlug(raw);
		if (!slug || seenTerms.has(`${tax}:${slug}`)) return;
		seenTerms.add(`${tax}:${slug}`);
		bundle.terms.push({ taxonomy: tax, slug, label: raw.trim() || slug });
	};

	if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
		const bundle = emptyBundle("generic", "generic-json");
		const parsed = JSON.parse(trimmed) as unknown;
		const root = Array.isArray(parsed) ? { posts: parsed } : (parsed as Record<string, unknown>);
		const processList = (items: unknown, defaultCol: "posts" | "pages") => {
			if (!Array.isArray(items)) return;
			for (const rawItem of items as Array<Record<string, unknown>>) {
				const col: "posts" | "pages" = rawItem.type === "page" || rawItem.collection === "pages" ? "pages" : defaultCol;
				const html = String(rawItem.html || rawItem.content || rawItem.body || "");
				const cats = Array.isArray(rawItem.categories) ? rawItem.categories.map(String) : splitList(String(rawItem.category || ""));
				const tags = Array.isArray(rawItem.tags) ? rawItem.tags.map(String) : splitList(String(rawItem.tag || ""));
				cats.forEach((c) => addTerm(bundle, "category", c));
				tags.forEach((t) => addTerm(bundle, "tag", t));
				const entry: NormalizedEntry = {
					sourceId: rawItem.id ? String(rawItem.id) : undefined,
					collection: col,
					slug: normalizeSlug(rawItem.slug || rawItem.url || rawItem.title || `item-${bundle.posts.length + 1}`),
					title: String(rawItem.title || rawItem.name || "Untitled"),
					status: rawItem.status === "draft" ? "draft" : "published",
					excerpt: typeof rawItem.excerpt === "string" ? rawItem.excerpt : typeof rawItem.description === "string" ? rawItem.description : undefined,
					html,
					portableText: Array.isArray(rawItem.portableText) ? (rawItem.portableText as NormalizedEntry["portableText"]) : htmlToPortableText(html),
					publishedAt: parseDateToIso(rawItem.publishedAt || rawItem.published_at || rawItem.date),
					authorName: typeof rawItem.author === "string" ? rawItem.author : undefined,
					authorSlug: typeof rawItem.author === "string" ? normalizeSlug(rawItem.author) : undefined,
					categories: cats.map((c) => normalizeSlug(c)),
					tags: tags.map((t) => normalizeSlug(t)),
					featuredImageUrl: typeof rawItem.featuredImage === "string" ? rawItem.featuredImage : typeof rawItem.image === "string" ? rawItem.image : undefined,
					seo: {
						seoTitle: typeof rawItem.seoTitle === "string" ? rawItem.seoTitle : undefined,
						seoDescription: typeof rawItem.seoDescription === "string" ? rawItem.seoDescription : undefined,
					},
				};
				if (col === "posts") bundle.posts.push(entry);
				else bundle.pages.push(entry);
			}
		};
		processList(root.posts ?? root.articles ?? root.items ?? [], "posts");
		processList(root.pages ?? [], "pages");
		attachMediaFromZip(zipMedia, bundle.media, seenMedia);
		return bundle;
	}

	if (trimmed.startsWith("<")) {
		const bundle = emptyBundle("generic", "generic-xml");
		const items = [...getAllTags(trimmed, "item"), ...getAllTags(trimmed, "entry"), ...getAllTags(trimmed, "post")];
		for (const item of items) {
			const title = getTagText(item.body, "title") || "Untitled";
			const link = getTagText(item.body, "link") || getTagText(item.body, "slug") || title;
			const html = getTagText(item.body, "content:encoded") || getTagText(item.body, "content") || getTagText(item.body, "description");
			const cats = getAllTags(item.body, "category").map((c) => unwrapCdata(c.body)).filter(Boolean);
			cats.forEach((c) => addTerm(bundle, "category", c));
			bundle.posts.push({
				collection: getTagText(item.body, "type") === "page" ? "pages" : "posts",
				slug: normalizeSlug(link),
				title,
				status: getTagText(item.body, "status") === "draft" ? "draft" : "published",
				excerpt: getTagText(item.body, "summary") || stripHtml(html).slice(0, 220),
				html,
				portableText: htmlToPortableText(html),
				publishedAt: parseDateToIso(getTagText(item.body, "pubDate") || getTagText(item.body, "published")),
				authorName: getTagText(item.body, "dc:creator") || getTagText(item.body, "author") || undefined,
				categories: cats.map((c) => normalizeSlug(c)),
				tags: [],
			});
		}
		attachMediaFromZip(zipMedia, bundle.media, seenMedia);
		return bundle;
	}

	// CSV fallback
	const bundle = emptyBundle("generic", filename.toLowerCase().endsWith(".csv") ? "generic-csv" : "generic-text");
	const rows = parseCsvRows(text);
	for (const row of rows) {
		const col: "posts" | "pages" = (row.type || row.collection || "").toLowerCase() === "page" ? "pages" : "posts";
		const title = row.title || row.name || "Untitled";
		const html = row.content || row.html || row.body || "";
		const cats = splitList(row.categories || row.category || "");
		const tags = splitList(row.tags || row.tag || "");
		cats.forEach((c) => addTerm(bundle, "category", c));
		tags.forEach((t) => addTerm(bundle, "tag", t));
		const entry: NormalizedEntry = {
			collection: col,
			slug: normalizeSlug(row.slug || row.url || title),
			title,
			status: (row.status || "").toLowerCase() === "draft" ? "draft" : "published",
			excerpt: row.excerpt || row.summary || row.description || undefined,
			html,
			portableText: htmlToPortableText(html),
			publishedAt: parseDateToIso(row.published_at || row.publishedAt || row.date || row.created_at),
			authorName: row.author || row.author_name || undefined,
			authorSlug: row.author || row.author_name ? normalizeSlug(row.author || row.author_name) : undefined,
			categories: cats.map((c) => normalizeSlug(c)),
			tags: tags.map((t) => normalizeSlug(t)),
			featuredImageUrl: row.featured_image || row.image || undefined,
			seo: {
				seoTitle: row.seo_title || undefined,
				seoDescription: row.seo_description || undefined,
			},
		};
		if (col === "posts") bundle.posts.push(entry);
		else bundle.pages.push(entry);
	}
	attachMediaFromZip(zipMedia, bundle.media, seenMedia);
	return bundle;
}

/**
 * Parses an uploaded migration/backup file (JSON, XML, CSV, HTML, or ZIP) across EmDash,
 * WordPress, Blogger, Ghost, Medium, Substack, and Generic CMS formats.
 */
export async function parseUniversalMigrationFile(
	filename: string,
	bytes: Uint8Array,
	requestedPlatform: CmsPlatformId = "auto",
): Promise<NormalizedMigrationBundle> {
	const isZip =
		filename.toLowerCase().endsWith(".zip") ||
		(bytes.byteLength >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04);

	let zipEntries: ParsedZipEntry[] | undefined;
	let primaryText = "";

	if (isZip) {
		zipEntries = await parseZipArchive(bytes);
		const decoder = new TextDecoder();
		const candidate =
			zipEntries.find((z) => z.path === "emdash-export.json" || z.path === "backup.json") ||
			zipEntries.find((z) => z.path.toLowerCase().endsWith(".xml") && !z.path.startsWith("__MACOSX")) ||
			zipEntries.find((z) => z.path.toLowerCase().endsWith(".json") && z.path !== "manifest.json") ||
			zipEntries.find((z) => z.path.toLowerCase() === "posts.csv");
		if (candidate) primaryText = decoder.decode(candidate.data);
	} else {
		primaryText = new TextDecoder().decode(bytes);
	}

	let parsedJsonForAuto: Record<string, unknown> | null = null;
	if (requestedPlatform === "auto" && primaryText.trimStart().startsWith("{")) {
		try {
			const parsed = JSON.parse(primaryText) as Record<string, unknown>;
			if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
				parsedJsonForAuto = parsed;
			}
		} catch {
			/* fallback to signature detection */
		}
	}

	const isEmDashJson = Boolean(
		parsedJsonForAuto &&
			(parsedJsonForAuto.format === "emdash-backup" ||
				parsedJsonForAuto.format === "emdash-export" ||
				parsedJsonForAuto.format === "mrkrn-system-backup" ||
				(typeof parsedJsonForAuto.manifest === "object" &&
					parsedJsonForAuto.manifest !== null &&
					String((parsedJsonForAuto.manifest as Record<string, unknown>).format || "").includes("emdash")) ||
				(typeof parsedJsonForAuto.manifest === "object" &&
					parsedJsonForAuto.manifest !== null &&
					(parsedJsonForAuto.manifest as Record<string, unknown>).format === "mrkrn-system-backup") ||
				(parsedJsonForAuto.tables && typeof parsedJsonForAuto.tables === "object") ||
				(parsedJsonForAuto.databaseTables && typeof parsedJsonForAuto.databaseTables === "object") ||
				(parsedJsonForAuto.collections && parsedJsonForAuto.content)),
	);

	const platform: ResolvedCmsPlatform =
		requestedPlatform === "auto"
			? isEmDashJson
				? "emdash"
				: detectPlatformFromInputs(filename, primaryText.slice(0, 16384), zipEntries)
			: requestedPlatform;

	if (platform === "emdash") {
		if (zipEntries) {
			const decoder = new TextDecoder();
			const mainJson =
				zipEntries.find((z) => z.path === "emdash-export.json" || z.path === "backup.json") ||
				zipEntries.find((z) => z.path.endsWith(".json") && z.path !== "manifest.json");
			const manifestEntry = zipEntries.find((z) => z.path === "manifest.json");
			if (mainJson) {
				const parsed = JSON.parse(decoder.decode(mainJson.data)) as Record<string, unknown>;
				if (manifestEntry && !parsed.manifest) {
					parsed.manifest = JSON.parse(decoder.decode(manifestEntry.data));
				}
				return parseEmDashPayload(parsed, zipEntries);
			}
		}
		const rawObj = parsedJsonForAuto ?? (JSON.parse(primaryText) as Record<string, unknown>);
		if (rawObj.manifest && rawObj.payload && typeof rawObj.payload === "object") {
			return parseEmDashPayload({ manifest: rawObj.manifest, ...(rawObj.payload as Record<string, unknown>) }, zipEntries);
		}
		return parseEmDashPayload(rawObj, zipEntries);
	}

	if (platform === "wordpress") {
		if (primaryText.trim().startsWith("{")) {
			return parseGenericCsvOrJsonOrXml(filename, primaryText, zipEntries);
		}
		return parseWordPressWxr(primaryText, zipEntries);
	}

	if (platform === "blogger") {
		return parseBloggerAtom(primaryText);
	}

	if (platform === "ghost") {
		return parseGhostExport(JSON.parse(primaryText) as Record<string, unknown>, zipEntries);
	}

	if (platform === "medium") {
		const bundle = emptyBundle("medium", zipEntries ? "medium-zip" : "medium-html");
		const decoder = new TextDecoder();
		if (zipEntries) {
			const htmlFiles = zipEntries.filter((z) => /^posts\/.*\.html?$/i.test(z.path));
			for (const file of htmlFiles) {
				const entry = parseMediumHtmlFile(decoder.decode(file.data), file.path.split("/").pop() || "post.html");
				bundle.posts.push(entry);
				for (const tag of entry.tags) {
					if (!bundle.terms.some((t) => t.taxonomy === "tag" && t.slug === tag)) {
						bundle.terms.push({ taxonomy: "tag", slug: tag, label: tag });
					}
				}
			}
			attachMediaFromZip(extractArchiveMediaMap(zipEntries), bundle.media, new Set());
			return bundle;
		}
		const entry = parseMediumHtmlFile(primaryText, filename);
		bundle.posts.push(entry);
		return bundle;
	}

	if (platform === "substack") {
		const decoder = new TextDecoder();
		const htmlMap = new Map<string, string>();
		let csvText: string | null = primaryText.includes("post_id") ? primaryText : null;
		const zipMedia = zipEntries ? extractArchiveMediaMap(zipEntries) : new Map<string, ParsedZipEntry>();
		if (zipEntries) {
			const csvEntry = zipEntries.find((z) => z.path.toLowerCase() === "posts.csv");
			if (csvEntry) csvText = decoder.decode(csvEntry.data);
			for (const z of zipEntries) {
				if (/\.html?$/i.test(z.path)) htmlMap.set(z.path, decoder.decode(z.data));
			}
		}
		return parseSubstackArchive(csvText, htmlMap, zipMedia);
	}

	return parseGenericCsvOrJsonOrXml(filename, primaryText, zipEntries);
}
