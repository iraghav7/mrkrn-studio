import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import { validateBackupPackage } from "../../../utils/migration/exporters";
import {
	isValidBackupFilename,
	jsonResponse,
	readBackupFromR2,
	requireAdminAccess,
} from "../../../utils/migration/server";

export const prerender = false;

export const POST: APIRoute = async ({ locals, request }) => {
	const denied = requireAdminAccess(locals, request, true);
	if (denied) return denied;

	const bucket = env?.MEDIA as R2Bucket | undefined;

	try {
		const ct = (request.headers.get("content-type") || "").toLowerCase();
		let filename = "";
		let bytes: Uint8Array | null = null;

		if (ct.includes("application/json")) {
			const body = (await request.json()) as { backupName?: string };
			const name = String(body.backupName || "");
			if (!isValidBackupFilename(name)) {
				return jsonResponse({ ok: false, error: "Invalid backup archive name." }, 400);
			}
			bytes = await readBackupFromR2(bucket, name);
			if (!bytes) return jsonResponse({ ok: false, error: "Backup archive not found." }, 404);
			filename = name;
		} else {
			const formData = await request.formData();
			const file = formData.get("file");
			if (!(file instanceof File)) {
				return jsonResponse({ ok: false, error: "Provide a backup file to validate." }, 400);
			}
			if (file.size === 0 || file.size > 64 * 1024 * 1024) {
				return jsonResponse({ ok: false, error: "Backup file must be between 1 byte and 64 MB." }, 400);
			}
			filename = file.name;
			bytes = new Uint8Array(await file.arrayBuffer());
		}

		const { validation } = await validateBackupPackage(bytes, filename);
		return jsonResponse({ ok: validation.valid, validation });
	} catch (err) {
		return jsonResponse(
			{ ok: false, error: err instanceof Error ? err.message : "Validation failed." },
			400,
		);
	}
};
