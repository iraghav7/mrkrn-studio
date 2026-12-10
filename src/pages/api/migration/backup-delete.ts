import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import {
	deleteBackupFromR2,
	isValidBackupFilename,
	jsonResponse,
	requireAdminAccess,
} from "../../../utils/migration/server";

export const prerender = false;

export const POST: APIRoute = async ({ locals, request }) => {
	const denied = requireAdminAccess(locals, request, true);
	if (denied) return denied;

	const bucket = env?.MEDIA as R2Bucket | undefined;
	if (!bucket) return jsonResponse({ ok: false, error: "Storage binding unavailable." }, 503);

	try {
		const body = (await request.json()) as { name?: string; confirmed?: boolean };
		const name = String(body.name || "");
		if (!body.confirmed) {
			return jsonResponse({ ok: false, error: "Delete confirmation required." }, 400);
		}
		if (!isValidBackupFilename(name)) {
			return jsonResponse({ ok: false, error: "Invalid backup archive filename." }, 400);
		}
		const deleted = await deleteBackupFromR2(bucket, name);
		return jsonResponse({ ok: deleted });
	} catch {
		return jsonResponse({ ok: false, error: "Could not delete archive." }, 400);
	}
};
