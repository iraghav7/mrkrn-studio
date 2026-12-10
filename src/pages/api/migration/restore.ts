import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import {
	formatActor,
	isValidBackupFilename,
	jsonResponse,
	readBackupFromR2,
	requireAdminAccess,
	restoreBackupWithRollback,
} from "../../../utils/migration/server";

export const prerender = false;

export const POST: APIRoute = async ({ locals, request, url }) => {
	const denied = requireAdminAccess(locals, request, true);
	if (denied) return denied;

	const db = env?.DB as D1Database | undefined;
	const bucket = env?.MEDIA as R2Bucket | undefined;
	if (!db) return jsonResponse({ ok: false, error: "Database binding unavailable." }, 503);

	try {
		const ct = (request.headers.get("content-type") || "").toLowerCase();
		let filename = "";
		let bytes: Uint8Array | null = null;
		let confirmOverwrite = false;

		if (ct.includes("application/json")) {
			const body = (await request.json()) as { backupName?: string; confirmOverwrite?: boolean };
			const name = String(body.backupName || "");
			confirmOverwrite = body.confirmOverwrite === true;
			if (!isValidBackupFilename(name)) {
				return jsonResponse({ ok: false, error: "Invalid backup archive name." }, 400);
			}
			bytes = await readBackupFromR2(bucket, name);
			if (!bytes) return jsonResponse({ ok: false, error: "Backup archive not found." }, 404);
			filename = name;
		} else {
			const formData = await request.formData();
			const file = formData.get("file");
			confirmOverwrite = formData.get("confirmOverwrite") === "true";
			if (!(file instanceof File)) {
				return jsonResponse({ ok: false, error: "Provide a backup file to restore." }, 400);
			}
			if (file.size === 0 || file.size > 64 * 1024 * 1024) {
				return jsonResponse({ ok: false, error: "Backup file must be between 1 byte and 64 MB." }, 400);
			}
			filename = file.name;
			bytes = new Uint8Array(await file.arrayBuffer());
		}

		const outcome = await restoreBackupWithRollback(db, bucket, url.origin, bytes, filename, {
			confirmOverwrite,
			actor: formatActor(locals.user),
		});
		return jsonResponse(outcome, outcome.ok ? 200 : 400);
	} catch (err) {
		return jsonResponse(
			{ ok: false, error: err instanceof Error ? err.message : "Restore failed." },
			400,
		);
	}
};
