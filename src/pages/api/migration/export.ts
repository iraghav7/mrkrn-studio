import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import { buildContentExportPackage } from "../../../utils/migration/exporters";
import {
	collectSiteSnapshot,
	formatActor,
	jsonResponse,
	recordMigrationHistory,
	requireAdminAccess,
} from "../../../utils/migration/server";
import type { ExportFormat } from "../../../utils/migration/types";

export const prerender = false;

export const POST: APIRoute = async ({ locals, request, url }) => {
	const denied = requireAdminAccess(locals, request, true);
	if (denied) return denied;

	const db = env?.DB as D1Database | undefined;
	const bucket = env?.MEDIA as R2Bucket | undefined;
	if (!db) return jsonResponse({ ok: false, error: "Database binding unavailable." }, 503);

	try {
		const body = (await request.json()) as {
			format?: ExportFormat;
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
		};
		const format: ExportFormat =
			body.format && ["emdash-json", "emdash-zip", "json", "xml", "zip"].includes(body.format)
				? body.format
				: "emdash-json";

		const includeMediaBinaries = (format === "emdash-zip" || format === "zip") && body.includeMedia !== false;
		const snapshot = await collectSiteSnapshot(db, bucket, url.origin, {
			includeDatabaseTables: false,
			includeMediaBinaries,
		});

		const pkg = await buildContentExportPackage(snapshot, {
			format,
			includePosts: body.includePosts,
			includePages: body.includePages,
			includeCategories: body.includeCategories,
			includeTags: body.includeTags,
			includeMedia: body.includeMedia,
			includeComments: body.includeComments,
			includeSettings: body.includeSettings,
			selectedPostSlugs: body.selectedPostSlugs,
			selectedPageSlugs: body.selectedPageSlugs,
			selectedCategorySlugs: body.selectedCategorySlugs,
			selectedTagSlugs: body.selectedTagSlugs,
		});

		await recordMigrationHistory(db, {
			kind: "export",
			platformOrScope: "content-export",
			format,
			status: "success",
			summary: `Exported ${pkg.manifest.counts.posts} posts, ${pkg.manifest.counts.pages} pages, ${pkg.manifest.counts.categories} categories, ${pkg.manifest.counts.tags} tags, ${pkg.manifest.counts.media} media (${format}).`,
			actor: formatActor(locals.user),
			details: pkg.manifest.counts,
		});

		const bytes = new Uint8Array(pkg.bytes.byteLength);
		bytes.set(pkg.bytes);
		return new Response(bytes.buffer, {
			status: 200,
			headers: {
				"Content-Type": pkg.contentType,
				"Content-Disposition": `attachment; filename="${pkg.filename}"`,
				"Cache-Control": "private, no-store",
				"X-MRKRN-Manifest-Digest": pkg.manifest.sha256 || "",
			},
		});
	} catch (err) {
		return jsonResponse(
			{ ok: false, error: err instanceof Error ? err.message : "Export failed." },
			400,
		);
	}
};
