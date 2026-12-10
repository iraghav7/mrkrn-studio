import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import { buildSystemBackupPackage } from "../../../utils/migration/exporters";
import { parseUniversalMigrationFile } from "../../../utils/migration/parsers";
import {
	collectSiteSnapshot,
	executeImportBatch,
	formatActor,
	jsonResponse,
	requireAdminAccess,
	storeBackupInR2,
} from "../../../utils/migration/server";
import type { CmsPlatformId, DuplicateStrategy } from "../../../utils/migration/types";

export const prerender = false;

export const POST: APIRoute = async ({ locals, request, url }) => {
	const denied = requireAdminAccess(locals, request, true);
	if (denied) return denied;

	const db = env?.DB as D1Database | undefined;
	const bucket = env?.MEDIA as R2Bucket | undefined;
	if (!db) return jsonResponse({ ok: false, error: "Database binding unavailable." }, 503);

	try {
		const formData = await request.formData();
		const file = formData.get("file");
		if (!(file instanceof File)) {
			return jsonResponse({ ok: false, error: "Missing migration file payload." }, 400);
		}
		if (file.size === 0 || file.size > 64 * 1024 * 1024) {
			return jsonResponse({ ok: false, error: "File must be between 1 byte and 64 MB." }, 400);
		}
		const optionsJson = String(formData.get("options") || "{}");
		const parsedOpts = JSON.parse(optionsJson) as {
			platform?: CmsPlatformId;
			duplicateStrategy?: DuplicateStrategy;
			offset?: number;
			batchSize?: number;
			createPreImportBackup?: boolean;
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
		};

		const offset = Number(parsedOpts.offset ?? 0);
		const actor = formatActor(locals.user);
		let preImportBackupName: string | undefined;

		if (offset === 0 && parsedOpts.createPreImportBackup !== false) {
			const snap = await collectSiteSnapshot(db, bucket, url.origin, {
				includeDatabaseTables: true,
				includeMediaBinaries: false,
			});
			const pkg = await buildSystemBackupPackage(snap, "full-backup", "json", "mrkrn-pre-restore");
			const stored = await storeBackupInR2(bucket, pkg.filename, pkg.bytes, pkg.contentType, {
				scope: "full-backup",
				siteTitle: snap.sourceSite?.title,
				counts: pkg.manifest.counts,
			});
			if (stored) preImportBackupName = pkg.filename;
		}

		const bytes = new Uint8Array(await file.arrayBuffer());
		const bundle = await parseUniversalMigrationFile(file.name, bytes, parsedOpts.platform || "auto");
		const result = await executeImportBatch(db, bucket, url.origin, bundle, {
			duplicateStrategy: parsedOpts.duplicateStrategy || "skip",
			offset,
			batchSize: Number(parsedOpts.batchSize ?? 20),
			importPosts: parsedOpts.importPosts !== false,
			importPages: parsedOpts.importPages !== false,
			importCategoriesAndTags: parsedOpts.importCategoriesAndTags !== false,
			importAuthors: parsedOpts.importAuthors !== false,
			importComments: parsedOpts.importComments !== false,
			importMedia: parsedOpts.importMedia !== false,
			importSeoAndCustomFields: parsedOpts.importSeoAndCustomFields !== false,
			importSettings: Boolean(parsedOpts.importSettings),
			preserveDates: parsedOpts.preserveDates !== false,
			preserveSlugs: parsedOpts.preserveSlugs !== false,
			fetchRemoteMedia: Boolean(parsedOpts.fetchRemoteMedia),
			actor,
		});

		return jsonResponse({ ...result, preImportBackupName });
	} catch (err) {
		return jsonResponse(
			{ ok: false, error: err instanceof Error ? err.message : "Migration batch failed." },
			400,
		);
	}
};
