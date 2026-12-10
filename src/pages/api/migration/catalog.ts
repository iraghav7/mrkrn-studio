import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import {
	collectSiteSnapshot,
	jsonResponse,
	listMigrationHistory,
	listStoredBackupsFromR2,
	requireAdminAccess,
} from "../../../utils/migration/server";

export const prerender = false;

export const GET: APIRoute = async ({ locals, request, url }) => {
	const denied = requireAdminAccess(locals, request, false);
	if (denied) return denied;

	const db = env?.DB as D1Database | undefined;
	const bucket = env?.MEDIA as R2Bucket | undefined;
	if (!db) return jsonResponse({ ok: false, error: "Database binding unavailable." }, 503);

	const [snapshot, backups, history] = await Promise.all([
		collectSiteSnapshot(db, bucket, url.origin, { includeDatabaseTables: false, includeMediaBinaries: false }),
		listStoredBackupsFromR2(bucket),
		listMigrationHistory(db, 30),
	]);

	return jsonResponse({
		ok: true,
		site: snapshot.sourceSite,
		counts: {
			posts: snapshot.posts.length,
			pages: snapshot.pages.length,
			categories: snapshot.terms.filter((t) => t.taxonomy === "category").length,
			tags: snapshot.terms.filter((t) => t.taxonomy === "tag").length,
			authors: snapshot.authors.length,
			comments: snapshot.comments.length,
			media: snapshot.media.length,
			redirects: snapshot.redirects.length,
			menus: snapshot.menus.length,
			visualStories: snapshot.visualStories?.length ?? 0,
		},
		selectable: {
			posts: snapshot.posts.map((p) => ({ slug: p.slug, title: p.title, status: p.status })),
			pages: snapshot.pages.map((p) => ({ slug: p.slug, title: p.title, status: p.status })),
			categories: snapshot.terms.filter((t) => t.taxonomy === "category").map((t) => ({ slug: t.slug, label: t.label })),
			tags: snapshot.terms.filter((t) => t.taxonomy === "tag").map((t) => ({ slug: t.slug, label: t.label })),
		},
		backups,
		history,
	});
};
