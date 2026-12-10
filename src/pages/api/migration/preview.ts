import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import { validateBackupPackage } from "../../../utils/migration/exporters";
import { parseUniversalMigrationFile } from "../../../utils/migration/parsers";
import { buildPreviewForBundle, jsonResponse, requireAdminAccess } from "../../../utils/migration/server";
import type { CmsPlatformId } from "../../../utils/migration/types";

export const prerender = false;

export const POST: APIRoute = async ({ locals, request }) => {
	const denied = requireAdminAccess(locals, request, true);
	if (denied) return denied;

	const db = env?.DB as D1Database | undefined;
	if (!db) return jsonResponse({ ok: false, error: "Database binding unavailable." }, 503);

	try {
		const formData = await request.formData();
		const file = formData.get("file");
		const platformRaw = String(formData.get("platform") || "auto") as CmsPlatformId;
		if (!(file instanceof File)) {
			return jsonResponse({ ok: false, error: "Upload a valid migration file (JSON, XML, CSV, HTML, or ZIP)." }, 400);
		}
		if (file.size === 0 || file.size > 64 * 1024 * 1024) {
			return jsonResponse({ ok: false, error: "File must be between 1 byte and 64 MB." }, 400);
		}
		const bytes = new Uint8Array(await file.arrayBuffer());
		const bundle = await parseUniversalMigrationFile(file.name, bytes, platformRaw);
		let integrityValid: boolean | null = null;
		if (bundle.sourcePlatform === "emdash") {
			const checked = await validateBackupPackage(bytes, file.name);
			if (checked.validation.integrityChecked) {
				integrityValid = checked.validation.integrityPassed;
			}
		}
		const preview = await buildPreviewForBundle(db, bundle, integrityValid);
		return jsonResponse({ ok: true, preview });
	} catch (err) {
		return jsonResponse(
			{ ok: false, error: err instanceof Error ? err.message : "Could not analyze migration file." },
			400,
		);
	}
};
