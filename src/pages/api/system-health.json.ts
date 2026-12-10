import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import { jsonResponse, requireAdminAccess } from "../../utils/migration/server";
import { collectSystemHealthReport } from "../../utils/system-health";

export const prerender = false;

export const GET: APIRoute = async ({ locals, request, url }) => {
	const denied = requireAdminAccess(locals, request, false);
	if (denied) return denied;

	const report = await collectSystemHealthReport(
		{
			DB: env?.DB as D1Database | undefined,
			MEDIA: env?.MEDIA as R2Bucket | undefined,
			SESSION: env?.SESSION as KVNamespace | undefined,
			IMAGES: env?.IMAGES,
			EMDASH_ROOMS: env?.EMDASH_ROOMS,
		},
		url.origin,
	);

	return jsonResponse(report, 200);
};
