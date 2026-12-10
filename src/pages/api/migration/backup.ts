import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import { buildSystemBackupPackage } from "../../../utils/migration/exporters";
import {
	collectSiteSnapshot,
	formatActor,
	jsonResponse,
	recordMigrationHistory,
	requireAdminAccess,
	storeBackupInR2,
} from "../../../utils/migration/server";
import type { BackupScope } from "../../../utils/migration/types";

export const prerender = false;

export const POST: APIRoute = async ({ locals, request, url }) => {
	const denied = requireAdminAccess(locals, request, true);
	if (denied) return denied;

	const db = env?.DB as D1Database | undefined;
	const bucket = env?.MEDIA as R2Bucket | undefined;
	if (!db) return jsonResponse({ ok: false, error: "Database binding unavailable." }, 503);

	try {
		const body = (await request.json()) as {
			scope?: BackupScope;
			format?: "json" | "zip" | "emdash-backup";
			saveToArchive?: boolean;
			download?: boolean;
		};
		const scope: BackupScope =
			body.scope &&
			["full-backup", "database-backup", "media-backup", "content-backup", "settings-backup"].includes(body.scope)
				? body.scope
				: "full-backup";
		const format: "json" | "zip" | "emdash-backup" =
			body.format === "emdash-backup" ? "emdash-backup" : body.format === "json" ? "json" : "zip";

		const snapshot = await collectSiteSnapshot(db, bucket, url.origin, {
			includeDatabaseTables: format === "emdash-backup" || scope === "full-backup" || scope === "database-backup" || scope === "media-backup",
			includeMediaBinaries: format !== "emdash-backup" && (scope === "full-backup" || scope === "media-backup"),
		});

		const pkg = await buildSystemBackupPackage(snapshot, scope, format);
		let savedToR2 = false;
		if (body.saveToArchive !== false && bucket) {
			savedToR2 = await storeBackupInR2(bucket, pkg.filename, pkg.bytes, pkg.contentType, {
				scope,
				siteTitle: snapshot.sourceSite?.title,
				counts: pkg.manifest.counts,
			});
		}

		await recordMigrationHistory(db, {
			kind: "backup",
			platformOrScope: scope,
			format,
			status: "success",
			summary: `Created ${scope} (${format}, ${(pkg.bytes.byteLength / 1024).toFixed(1)} KB${savedToR2 ? ", saved to server archive" : ""}).`,
			actor: formatActor(locals.user),
			details: pkg.manifest.counts,
		});

		if (body.download) {
			const bytes = new Uint8Array(pkg.bytes.byteLength);
			bytes.set(pkg.bytes);
			return new Response(bytes.buffer, {
				status: 200,
				headers: {
					"Content-Type": pkg.contentType,
					"Content-Disposition": `attachment; filename="${pkg.filename}"`,
					"Cache-Control": "private, no-store",
					"X-MRKRN-Backup-Saved": String(savedToR2),
				},
			});
		}

		return jsonResponse({
			ok: true,
			savedToArchive: savedToR2,
			archive: {
				name: pkg.filename,
				size: pkg.bytes.byteLength,
				lastModified: pkg.manifest.generatedAt,
				scope,
				format,
				counts: pkg.manifest.counts,
				siteTitle: pkg.manifest.siteTitle,
			},
			manifest: pkg.manifest,
		});
	} catch (err) {
		return jsonResponse(
			{ ok: false, error: err instanceof Error ? err.message : "Backup generation failed." },
			400,
		);
	}
};
