import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import {
	clearMigrationHistory,
	jsonResponse,
	requireAdminAccess,
} from "../../../utils/migration/server";

export const prerender = false;

export const POST: APIRoute = async ({ locals, request }) => {
	const denied = requireAdminAccess(locals, request, true);
	if (denied) return denied;

	const db = env?.DB as D1Database | undefined;
	if (!db) return jsonResponse({ ok: false, error: "Database binding unavailable." }, 503);

	try {
		const body = (await request.json()) as { confirmed?: boolean; id?: string };
		if (body.confirmed !== true) {
			return jsonResponse({ ok: false, error: "Confirmation required before clearing history." }, 400);
		}
		const itemId = typeof body.id === "string" && body.id.trim() ? body.id.trim() : undefined;
		const cleared = await clearMigrationHistory(db, itemId);
		return jsonResponse({ ok: cleared });
	} catch {
		return jsonResponse({ ok: false, error: "Could not clear migration history." }, 400);
	}
};
