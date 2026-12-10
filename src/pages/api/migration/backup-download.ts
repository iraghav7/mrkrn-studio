import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import {
	isValidBackupFilename,
	jsonResponse,
	readBackupFromR2,
	requireAdminAccess,
} from "../../../utils/migration/server";

export const prerender = false;

export const GET: APIRoute = async ({ locals, request, url }) => {
	const denied = requireAdminAccess(locals, request, false);
	if (denied) return denied;

	const bucket = env?.MEDIA as R2Bucket | undefined;
	if (!bucket) return jsonResponse({ ok: false, error: "Storage binding unavailable." }, 503);

	const name = url.searchParams.get("name") || "";
	if (!isValidBackupFilename(name)) {
		return jsonResponse({ ok: false, error: "Invalid backup archive filename." }, 400);
	}

	const bytes = await readBackupFromR2(bucket, name);
	if (!bytes) {
		return jsonResponse({ ok: false, error: "Backup archive not found." }, 404);
	}

	const copy = new Uint8Array(bytes.byteLength);
	copy.set(bytes);
	return new Response(copy.buffer, {
		status: 200,
		headers: {
			"Content-Type": name.endsWith(".zip") ? "application/zip" : "application/json; charset=utf-8",
			"Content-Disposition": `attachment; filename="${name}"`,
			"Cache-Control": "private, no-store",
			"X-Content-Type-Options": "nosniff",
		},
	});
};
