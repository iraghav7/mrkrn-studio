import { escapeXml, portableTextToHtml } from "./content-convert.ts";
import { parseUniversalMigrationFile } from "./parsers.ts";
import type {
	BackupScope,
	BackupValidationResult,
	ExportFormat,
	MigrationManifest,
	NormalizedMigrationBundle,
} from "./types.ts";
import { buildZipArchive, parseZipArchive, type ZipEntryInput } from "./zip.ts";

export const BACKUP_FORMAT_ID = "mrkrn-system-backup";
export const EXPORT_FORMAT_ID = "emdash-export";
export const MIGRATION_FORMAT_VERSION = "1.0.0";

export async function sha256Hex(data: string | Uint8Array): Promise<string> {
	const raw = typeof data === "string" ? new TextEncoder().encode(data) : data;
	const copy = new Uint8Array(raw.byteLength);
	copy.set(raw);
	const digest = await crypto.subtle.digest("SHA-256", copy);
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function buildCountsFromBundle(bundle: NormalizedMigrationBundle): MigrationManifest["counts"] {
	return {
		posts: bundle.posts.length,
		pages: bundle.pages.length,
		categories: bundle.terms.filter((t) => t.taxonomy === "category").length,
		tags: bundle.terms.filter((t) => t.taxonomy === "tag").length,
		authors: bundle.authors.length,
		comments: bundle.comments.length,
		media: bundle.media.length,
		mediaBinaries: bundle.media.filter((m) => Boolean(m.bytes?.byteLength || m.bytesBase64)).length,
		redirects: bundle.redirects.length,
		menus: bundle.menus.length,
		settingsKeys:
			Object.keys(bundle.siteSettings ?? {}).length + Object.keys(bundle.pluginSettings ?? {}).length,
		databaseTables: bundle.databaseTables ? Object.keys(bundle.databaseTables).length : 0,
	};
}

function buildWxrXmlFromBundle(bundle: NormalizedMigrationBundle, manifest: MigrationManifest): string {
	const siteTitle = escapeXml(bundle.sourceSite?.title || manifest.siteTitle || "MRKRN");
	const siteUrl = escapeXml(bundle.sourceSite?.url || manifest.siteUrl || "https://mrkrn.com");
	const siteDesc = escapeXml(bundle.sourceSite?.tagline || "");

	const authorXml = bundle.authors
		.map(
			(a, idx) => `    <wp:author>
      <wp:author_id>${idx + 1}</wp:author_id>
      <wp:author_login><![CDATA[${a.slug}]]></wp:author_login>
      <wp:author_email><![CDATA[${a.email || ""}]]></wp:author_email>
      <wp:author_display_name><![CDATA[${a.displayName}]]></wp:author_display_name>
    </wp:author>`,
		)
		.join("\n");

	const categoryXml = bundle.terms
		.filter((t) => t.taxonomy === "category")
		.map(
			(c, idx) => `    <wp:category>
      <wp:term_id>${idx + 10}</wp:term_id>
      <wp:category_nicename><![CDATA[${c.slug}]]></wp:category_nicename>
      <wp:category_parent><![CDATA[${c.parentSlug || ""}]]></wp:category_parent>
      <wp:cat_name><![CDATA[${c.label}]]></wp:cat_name>
    </wp:category>`,
		)
		.join("\n");

	const tagXml = bundle.terms
		.filter((t) => t.taxonomy === "tag")
		.map(
			(t, idx) => `    <wp:tag>
      <wp:term_id>${idx + 500}</wp:term_id>
      <wp:tag_slug><![CDATA[${t.slug}]]></wp:tag_slug>
      <wp:tag_name><![CDATA[${t.label}]]></wp:tag_name>
    </wp:tag>`,
		)
		.join("\n");

	const termLabelMap = new Map(bundle.terms.map((t) => [`${t.taxonomy}:${t.slug}`, t.label]));
	const commentsByKey = new Map<string, typeof bundle.comments>();
	for (const cm of bundle.comments) {
		const k = `${cm.collection}:${cm.entrySlug}`;
		const arr = commentsByKey.get(k) ?? [];
		arr.push(cm);
		commentsByKey.set(k, arr);
	}

	const entriesXml = [...bundle.posts, ...bundle.pages]
		.map((entry, idx) => {
			const html = entry.html || portableTextToHtml(entry.portableText ?? []);
			const wpStatus =
				entry.status === "published"
					? "publish"
					: entry.status === "scheduled"
						? "future"
						: entry.status === "trashed"
							? "trash"
							: "draft";
			const postType = entry.collection === "pages" ? "page" : "post";
			const catsXml = entry.categories
				.map(
					(slug) =>
						`      <category domain="category" nicename="${escapeXml(slug)}"><![CDATA[${termLabelMap.get(`category:${slug}`) || slug}]]></category>`,
				)
				.join("\n");
			const tagsXml = entry.tags
				.map(
					(slug) =>
						`      <category domain="post_tag" nicename="${escapeXml(slug)}"><![CDATA[${termLabelMap.get(`tag:${slug}`) || slug}]]></category>`,
				)
				.join("\n");
			const seoMetaXml: string[] = [];
			if (entry.seo?.seoTitle) {
				seoMetaXml.push(`<wp:postmeta><wp:meta_key>_yoast_wpseo_title</wp:meta_key><wp:meta_value><![CDATA[${entry.seo.seoTitle}]]></wp:meta_value></wp:postmeta>`);
			}
			if (entry.seo?.seoDescription) {
				seoMetaXml.push(`<wp:postmeta><wp:meta_key>_yoast_wpseo_metadesc</wp:meta_key><wp:meta_value><![CDATA[${entry.seo.seoDescription}]]></wp:meta_value></wp:postmeta>`);
			}
			if (entry.seo?.focusKeyphrase) {
				seoMetaXml.push(`<wp:postmeta><wp:meta_key>_yoast_wpseo_focuskw</wp:meta_key><wp:meta_value><![CDATA[${entry.seo.focusKeyphrase}]]></wp:meta_value></wp:postmeta>`);
			}
			const comments = commentsByKey.get(`${entry.collection}:${entry.slug}`) ?? [];
			const commentsXml = comments
				.map(
					(cm, ci) => `      <wp:comment>
        <wp:comment_id>${idx * 100 + ci + 1}</wp:comment_id>
        <wp:comment_author><![CDATA[${cm.authorName}]]></wp:comment_author>
        <wp:comment_author_email><![CDATA[${cm.authorEmail}]]></wp:comment_author_email>
        <wp:comment_date_gmt><![CDATA[${cm.createdAt || new Date().toISOString()}]]></wp:comment_date_gmt>
        <wp:comment_content><![CDATA[${cm.body}]]></wp:comment_content>
        <wp:comment_approved>${cm.status === "approved" ? "1" : cm.status}</wp:comment_approved>
        <wp:comment_parent>0</wp:comment_parent>
      </wp:comment>`,
				)
				.join("\n");

			return `    <item>
      <title><![CDATA[${entry.title}]]></title>
      <link>${siteUrl}/${escapeXml(entry.slug)}</link>
      <dc:creator><![CDATA[${entry.authorSlug || entry.authorName || "editorial"}]]></dc:creator>
      <content:encoded><![CDATA[${html}]]></content:encoded>
      <excerpt:encoded><![CDATA[${entry.excerpt || ""}]]></excerpt:encoded>
      <wp:post_id>${idx + 1000}</wp:post_id>
      <wp:post_date_gmt>${escapeXml(entry.publishedAt || entry.createdAt || new Date().toISOString())}</wp:post_date_gmt>
      <wp:post_name><![CDATA[${entry.slug}]]></wp:post_name>
      <wp:status>${wpStatus}</wp:status>
      <wp:post_type>${postType}</wp:post_type>
${catsXml}
${tagsXml}
${seoMetaXml.map((s) => `      ${s}`).join("\n")}
${commentsXml}
    </item>`;
		})
		.join("\n");

	return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
  xmlns:excerpt="http://wordpress.org/export/1.2/excerpt/"
  xmlns:content="http://purl.org/rss/1.0/modules/content/"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:wp="http://wordpress.org/export/1.2/">
  <channel>
    <title>${siteTitle}</title>
    <link>${siteUrl}</link>
    <description>${siteDesc}</description>
    <wp:wxr_version>1.2</wp:wxr_version>
    <generator>EmDash MRKRN Studio ${MIGRATION_FORMAT_VERSION}</generator>
${authorXml}
${categoryXml}
${tagXml}
${entriesXml}
  </channel>
</rss>
`;
}

function serializeMediaMetadataOnly(bundle: NormalizedMigrationBundle) {
	return bundle.media.map((m) => ({
		sourceId: m.sourceId,
		storageKey: m.storageKey,
		filename: m.filename,
		mimeType: m.mimeType,
		size: m.size,
		width: m.width,
		height: m.height,
		alt: m.alt,
		caption: m.caption,
		sourceUrl: m.sourceUrl,
		archivePath: m.bytes ? `media/files/${m.storageKey}` : m.archivePath,
		...(m.bytesBase64 ? { bytesBase64: m.bytesBase64 } : {}),
		createdAt: m.createdAt,
	}));
}

export interface ContentExportBuildOptions {
	format: ExportFormat;
	includePosts?: boolean;
	includePages?: boolean;
	includeCategories?: boolean;
	includeTags?: boolean;
	includeMedia?: boolean;
	includeComments?: boolean;
	includeSettings?: boolean;
	selectedPostSlugs?: string[];
	selectedPageSlugs?: string[];
	selectedCategorySlugs?: string[];
	selectedTagSlugs?: string[];
}

export async function buildContentExportPackage(
	sourceBundle: NormalizedMigrationBundle,
	options: ContentExportBuildOptions,
): Promise<{ filename: string; contentType: string; bytes: Uint8Array; manifest: MigrationManifest }> {
	const postFilter = options.selectedPostSlugs?.length ? new Set(options.selectedPostSlugs) : null;
	const pageFilter = options.selectedPageSlugs?.length ? new Set(options.selectedPageSlugs) : null;
	const catFilter = options.selectedCategorySlugs?.length ? new Set(options.selectedCategorySlugs) : null;
	const tagFilter = options.selectedTagSlugs?.length ? new Set(options.selectedTagSlugs) : null;

	const filtered: NormalizedMigrationBundle = {
		sourcePlatform: "emdash",
		sourceFormat: options.format,
		sourceSite: sourceBundle.sourceSite,
		authors: sourceBundle.authors,
		posts:
			options.includePosts === false
				? []
				: sourceBundle.posts.filter((p) => !postFilter || postFilter.has(p.slug)),
		pages:
			options.includePages === false
				? []
				: sourceBundle.pages.filter((p) => !pageFilter || pageFilter.has(p.slug)),
		terms: sourceBundle.terms.filter((t) => {
			if (t.taxonomy === "category") {
				if (options.includeCategories === false) return false;
				return !catFilter || catFilter.has(t.slug);
			}
			if (options.includeTags === false) return false;
			return !tagFilter || tagFilter.has(t.slug);
		}),
		media: options.includeMedia === false ? [] : sourceBundle.media,
		comments: options.includeComments === false ? [] : sourceBundle.comments,
		redirects: options.includeSettings === false ? [] : sourceBundle.redirects,
		menus: options.includeSettings === false ? [] : sourceBundle.menus,
		siteSettings: options.includeSettings === false ? undefined : sourceBundle.siteSettings,
		pluginSettings: options.includeSettings === false ? undefined : sourceBundle.pluginSettings,
		visualStories: options.includePosts === false ? [] : sourceBundle.visualStories,
		warnings: [],
	};

	const counts = buildCountsFromBundle(filtered);
	const bodyPayload = {
		sourceSite: filtered.sourceSite,
		authors: filtered.authors,
		terms: filtered.terms,
		posts: filtered.posts,
		pages: filtered.pages,
		comments: filtered.comments,
		media: serializeMediaMetadataOnly(filtered),
		redirects: filtered.redirects,
		menus: filtered.menus,
		...(filtered.siteSettings ? { siteSettings: filtered.siteSettings } : {}),
		...(filtered.pluginSettings ? { pluginSettings: filtered.pluginSettings } : {}),
		...(filtered.visualStories?.length ? { visualStories: filtered.visualStories } : {}),
	};
	const payloadJson = JSON.stringify(bodyPayload);
	const digest = await sha256Hex(payloadJson);

	const manifest: MigrationManifest = {
		format: options.format === "xml" ? "wordpress-wxr-compatible" : EXPORT_FORMAT_ID,
		formatVersion: MIGRATION_FORMAT_VERSION,
		scope: "content-export",
		sourcePlatform: "emdash",
		emdashVersion: "1.7.1",
		generatedAt: new Date().toISOString(),
		siteTitle: sourceBundle.sourceSite?.title || "MRKRN",
		siteUrl: sourceBundle.sourceSite?.url || "",
		counts,
		sha256: digest,
	};

	const stamp = manifest.generatedAt.slice(0, 10);
	if (options.format === "xml") {
		const xml = buildWxrXmlFromBundle(filtered, manifest);
		return {
			filename: `mrkrn-content-export-${stamp}.xml`,
			contentType: "application/xml; charset=utf-8",
			bytes: new TextEncoder().encode(xml),
			manifest,
		};
	}

	if (options.format === "emdash-zip" || options.format === "zip") {
		const entries: ZipEntryInput[] = [
			{ path: "manifest.json", data: JSON.stringify(manifest, null, 2) },
			{ path: "emdash-export.json", data: JSON.stringify({ manifest, ...bodyPayload }, null, 2) },
			{ path: "content/posts.json", data: JSON.stringify(filtered.posts, null, 2) },
			{ path: "content/pages.json", data: JSON.stringify(filtered.pages, null, 2) },
			{ path: "taxonomies.json", data: JSON.stringify(filtered.terms, null, 2) },
			{ path: "comments.json", data: JSON.stringify(filtered.comments, null, 2) },
		];
		if (options.format === "zip") {
			entries.push({ path: "export.xml", data: buildWxrXmlFromBundle(filtered, manifest) });
		}
		if (filtered.siteSettings || filtered.pluginSettings) {
			entries.push({
				path: "settings.json",
				data: JSON.stringify({ siteSettings: filtered.siteSettings, pluginSettings: filtered.pluginSettings }, null, 2),
			});
		}
		for (const item of filtered.media) {
			if (item.bytes && item.bytes.byteLength > 0) {
				entries.push({
					path: `media/files/${item.storageKey}`,
					data: item.bytes,
					compress: false,
				});
			}
		}
		const zipBytes = await buildZipArchive(entries);
		return {
			filename: `mrkrn-${options.format}-${stamp}.zip`,
			contentType: "application/zip",
			bytes: zipBytes,
			manifest,
		};
	}

	const jsonEnvelope = JSON.stringify({ format: EXPORT_FORMAT_ID, manifest, ...bodyPayload }, null, 2);
	return {
		filename: `mrkrn-${options.format}-${stamp}.json`,
		contentType: "application/json; charset=utf-8",
		bytes: new TextEncoder().encode(jsonEnvelope),
		manifest,
	};
}

export async function buildSystemBackupPackage(
	sourceBundle: NormalizedMigrationBundle,
	scope: BackupScope,
	format: "json" | "zip" | "emdash-backup" = "zip",
	filenamePrefix = "mrkrn",
): Promise<{ filename: string; contentType: string; bytes: Uint8Array; manifest: MigrationManifest }> {
	const counts = buildCountsFromBundle(sourceBundle);
	if (format === "emdash-backup") {
		const generatedAt = new Date().toISOString();
		const ts = generatedAt.slice(0, 19).replaceAll(":", "-");
		const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 8);
		const tables = sourceBundle.databaseTables ?? {};
		const schemaTables = Object.keys(tables).map((name) => ({ name }));
		const nativeJson = JSON.stringify(
			{
				format: "emdash-backup",
				formatVersion: 1,
				emdashVersion: "1.7.1",
				generatedAt,
				schema: { dialect: "sqlite", tables: schemaTables },
				tables,
			},
			null,
			2,
		);
		const sha256 = await sha256Hex(nativeJson);
		const manifest: MigrationManifest = {
			format: "emdash-backup",
			formatVersion: "1",
			scope,
			sourcePlatform: "emdash",
			emdashVersion: "1.7.1",
			generatedAt,
			siteTitle: sourceBundle.sourceSite?.title || "MRKRN",
			siteUrl: sourceBundle.sourceSite?.url || "",
			counts,
			sha256,
		};
		return {
			filename: `emdash-backup-${ts}-${suffix}.json`,
			contentType: "application/json; charset=utf-8",
			bytes: new TextEncoder().encode(nativeJson),
			manifest,
		};
	}

	const body: Record<string, unknown> = {
		format: BACKUP_FORMAT_ID,
		formatVersion: MIGRATION_FORMAT_VERSION,
		scope,
		sourceSite: sourceBundle.sourceSite,
	};

	if (scope === "full-backup") {
		body.databaseTables = sourceBundle.databaseTables ?? {};
		body.authors = sourceBundle.authors;
		body.terms = sourceBundle.terms;
		body.posts = sourceBundle.posts;
		body.pages = sourceBundle.pages;
		body.comments = sourceBundle.comments;
		body.media = serializeMediaMetadataOnly(sourceBundle);
		body.redirects = sourceBundle.redirects;
		body.menus = sourceBundle.menus;
		body.siteSettings = sourceBundle.siteSettings ?? {};
		body.pluginSettings = sourceBundle.pluginSettings ?? {};
		body.visualStories = sourceBundle.visualStories ?? [];
	} else if (scope === "database-backup") {
		body.databaseTables = sourceBundle.databaseTables ?? {};
	} else if (scope === "media-backup") {
		body.media = serializeMediaMetadataOnly(sourceBundle);
		if (sourceBundle.databaseTables?.media) {
			body.databaseTables = {
				media: sourceBundle.databaseTables.media,
				media_folders: sourceBundle.databaseTables.media_folders ?? [],
			};
		}
	} else if (scope === "content-backup") {
		body.authors = sourceBundle.authors;
		body.terms = sourceBundle.terms;
		body.posts = sourceBundle.posts;
		body.pages = sourceBundle.pages;
		body.comments = sourceBundle.comments;
		body.visualStories = sourceBundle.visualStories ?? [];
		body.media = serializeMediaMetadataOnly(sourceBundle);
	} else if (scope === "settings-backup") {
		body.siteSettings = sourceBundle.siteSettings ?? {};
		body.pluginSettings = sourceBundle.pluginSettings ?? {};
		body.menus = sourceBundle.menus;
		body.redirects = sourceBundle.redirects;
	}

	if (format === "json" && (scope === "full-backup" || scope === "media-backup")) {
		const embeddedMedia = sourceBundle.media.map((m) => {
			if (m.bytes && !m.bytesBase64) {
				let bin = "";
				for (let i = 0; i < m.bytes.length; i++) bin += String.fromCharCode(m.bytes[i]);
				return { ...m, bytes: undefined, bytesBase64: btoa(bin) };
			}
			return { ...m, bytes: undefined };
		});
		body.media = embeddedMedia;
	}

	const canonicalPayloadJson = JSON.stringify(body);
	const sha256 = await sha256Hex(canonicalPayloadJson);

	const manifest: MigrationManifest = {
		format: BACKUP_FORMAT_ID,
		formatVersion: MIGRATION_FORMAT_VERSION,
		scope,
		sourcePlatform: "emdash",
		emdashVersion: "1.7.1",
		generatedAt: new Date().toISOString(),
		siteTitle: sourceBundle.sourceSite?.title || "MRKRN",
		siteUrl: sourceBundle.sourceSite?.url || "",
		counts,
		sha256,
	};

	const ts = manifest.generatedAt.slice(0, 19).replaceAll(":", "-");
	const name = `${filenamePrefix}-${scope}-${ts}.${format}`;

	if (format === "zip") {
		const zipEntries: ZipEntryInput[] = [
			{ path: "manifest.json", data: JSON.stringify(manifest, null, 2) },
			{ path: "backup.json", data: canonicalPayloadJson },
		];
		if (scope === "full-backup" || scope === "media-backup") {
			for (const item of sourceBundle.media) {
				if (item.bytes && item.bytes.byteLength > 0) {
					zipEntries.push({
						path: `media/files/${item.storageKey}`,
						data: item.bytes,
						compress: false,
					});
				}
			}
		}
		const zipBytes = await buildZipArchive(zipEntries);
		return { filename: name, contentType: "application/zip", bytes: zipBytes, manifest };
	}

	const envelope = JSON.stringify({ manifest, payload: body }, null, 2);
	return {
		filename: name,
		contentType: "application/json; charset=utf-8",
		bytes: new TextEncoder().encode(envelope),
		manifest,
	};
}

/**
 * Validates any backup or compatible external CMS archive before restoration: checks ZIP/JSON/XML
 * structure, verifies SHA-256 manifest digest when present, and clearly distinguishes System Backups
 * from simple Content Exports.
 */
export async function validateBackupPackage(
	bytes: Uint8Array,
	filename: string,
): Promise<{ validation: BackupValidationResult; bundle: NormalizedMigrationBundle | null }> {
	const warnings: string[] = [];
	const errors: string[] = [];
	let format = "unknown";
	let scope: BackupValidationResult["scope"] = "unknown";
	let sourcePlatform = "unknown";
	let generatedAt = "";
	let siteTitle = "";
	let siteUrl = "";
	let integrityChecked = false;
	let integrityPassed = true;

	const isZip =
		filename.toLowerCase().endsWith(".zip") ||
		(bytes.byteLength >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04);

	let bundle: NormalizedMigrationBundle | null = null;
	try {
		if (isZip) {
			const entries = await parseZipArchive(bytes);
			const manifestFile = entries.find((e) => e.path === "manifest.json");
			const backupFile = entries.find((e) => e.path === "backup.json");
			if (manifestFile) {
				const manifest = JSON.parse(new TextDecoder().decode(manifestFile.data)) as MigrationManifest;
				format = manifest.format || "zip";
				scope = manifest.scope || "unknown";
				sourcePlatform = manifest.sourcePlatform || "emdash";
				generatedAt = manifest.generatedAt || "";
				siteTitle = manifest.siteTitle || "";
				siteUrl = manifest.siteUrl || "";
				if (manifest.sha256 && backupFile) {
					integrityChecked = true;
					const actual = await sha256Hex(backupFile.data);
					if (actual !== manifest.sha256) {
						integrityPassed = false;
						errors.push("Backup SHA-256 integrity verification failed (file corrupted or modified).");
					}
				}
			}
			bundle = await parseUniversalMigrationFile(filename, bytes, "auto");
		} else {
			const text = new TextDecoder().decode(bytes);
			if (text.trim().startsWith("{")) {
				const parsed = JSON.parse(text) as Record<string, unknown>;
				const manifest = parsed.manifest as MigrationManifest | undefined;
				if (manifest && typeof manifest === "object") {
					format = manifest.format || String(parsed.format || "json");
					scope = manifest.scope || "unknown";
					sourcePlatform = manifest.sourcePlatform || "emdash";
					generatedAt = manifest.generatedAt || "";
					siteTitle = manifest.siteTitle || "";
					siteUrl = manifest.siteUrl || "";
					if (manifest.sha256 && parsed.payload) {
						integrityChecked = true;
						const actual = await sha256Hex(JSON.stringify(parsed.payload));
						if (actual !== manifest.sha256) {
							integrityPassed = false;
							errors.push("Backup SHA-256 integrity verification failed (payload mismatch).");
						}
					}
					const unwrapTarget = (parsed.payload as Record<string, unknown> | undefined) ?? parsed;
					bundle = await parseUniversalMigrationFile(
						filename,
						new TextEncoder().encode(JSON.stringify({ manifest, ...unwrapTarget })),
						"auto",
					);
				} else {
					if (parsed.format === "emdash-backup") {
						format = "emdash-backup";
						sourcePlatform = "emdash";
						scope = "full-backup";
						if (typeof parsed.generatedAt === "string") generatedAt = parsed.generatedAt;
						const optRows = Array.isArray((parsed.tables as Record<string, unknown> | undefined)?.options)
							? ((parsed.tables as Record<string, unknown>).options as Array<Record<string, unknown>>)
							: [];
						const titleOpt = optRows.find((r) => r.name === "site:title" || r.name === "emdash:site_title");
						if (titleOpt && typeof titleOpt.value === "string") {
							try {
								siteTitle = String(JSON.parse(titleOpt.value));
							} catch {
								siteTitle = titleOpt.value;
							}
						}
					}
					bundle = await parseUniversalMigrationFile(filename, bytes, "auto");
				}
			} else {
				bundle = await parseUniversalMigrationFile(filename, bytes, "auto");
			}
		}
	} catch (err) {
		errors.push(err instanceof Error ? err.message : "Could not parse backup or migration file.");
	}

	if (bundle) {
		if (sourcePlatform === "unknown") sourcePlatform = bundle.sourcePlatform;
		if (format === "unknown") format = bundle.sourceFormat;
		if (!siteTitle) siteTitle = bundle.sourceSite?.title || "";
		if (!siteUrl) siteUrl = bundle.sourceSite?.url || "";
		if (scope === "unknown") {
			scope = bundle.sourcePlatform === "emdash" && bundle.databaseTables ? "full-backup" : "external";
		}
	}

	const isSystemBackup =
		scope === "full-backup" ||
		scope === "database-backup" ||
		scope === "media-backup" ||
		scope === "settings-backup";

	if (scope === "content-export" || scope === "external") {
		warnings.push("This file is a Content Export / External CMS archive, not a full-system EmDash database backup. Restoring will import/merge content without wiping system auth tables.");
	}

	const counts = bundle ? buildCountsFromBundle(bundle) : { posts: 0, pages: 0, categories: 0, tags: 0, authors: 0, comments: 0, media: 0 };
	const tableCounts: Record<string, number> = {};
	if (bundle?.databaseTables) {
		for (const [tbl, rows] of Object.entries(bundle.databaseTables)) {
			if (Array.isArray(rows)) tableCounts[tbl] = rows.length;
		}
	}

	const hasAnyData =
		counts.posts > 0 ||
		counts.pages > 0 ||
		counts.categories > 0 ||
		counts.tags > 0 ||
		counts.media > 0 ||
		Boolean(bundle?.databaseTables && Object.keys(bundle.databaseTables).length > 0) ||
		Boolean(bundle?.siteSettings && Object.keys(bundle.siteSettings).length > 0) ||
		Boolean(bundle?.pluginSettings && Object.keys(bundle.pluginSettings).length > 0);

	if (!hasAnyData && errors.length === 0) {
		errors.push("Backup archive contains no restorable content, media, database tables, or settings.");
	}

	return {
		validation: {
			valid: errors.length === 0 && integrityPassed,
			filename,
			sizeBytes: bytes.byteLength,
			format,
			scope,
			sourcePlatform,
			generatedAt,
			siteTitle,
			siteUrl,
			integrityChecked,
			integrityPassed,
			isSystemBackup,
			counts: { ...counts, tables: tableCounts },
			warnings,
			errors,
		},
		bundle,
	};
}
