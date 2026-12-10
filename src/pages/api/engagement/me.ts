import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";

export const prerender = false;

function json(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" },
	});
}

export const GET: APIRoute = async ({ locals }) => {
	const userId = locals.user?.id;
	const db = env?.DB as D1Database | undefined;
	if (!userId) return json({ error: "Sign in to view your library." }, 401);
	if (!db) return json({ error: "Engagement is not configured." }, 503);
	try {
		const [likes, saves, follows] = await Promise.all([
			db.prepare("SELECT p.id, p.title, p.slug FROM mrkrn_article_likes l JOIN ec_posts p ON p.id = l.post_id WHERE l.user_id = ? AND p.status = 'published' AND p.deleted_at IS NULL ORDER BY l.created_at DESC LIMIT 100").bind(userId).all<{ id: string; title: string; slug: string }>(),
			db.prepare("SELECT p.id, p.title, p.slug FROM mrkrn_saved_articles s JOIN ec_posts p ON p.id = s.post_id WHERE s.user_id = ? AND p.status = 'published' AND p.deleted_at IS NULL ORDER BY s.created_at DESC LIMIT 100").bind(userId).all<{ id: string; title: string; slug: string }>(),
			db.prepare("SELECT f.author_key AS key, MIN(b.display_name) AS display_name, MIN(b.slug) AS slug FROM mrkrn_author_follows f JOIN _emdash_bylines b ON COALESCE(NULLIF(b.translation_group, ''), b.id) = f.author_key WHERE f.user_id = ? GROUP BY f.author_key ORDER BY MIN(f.created_at) DESC LIMIT 100").bind(userId).all<{ key: string; display_name: string; slug: string }>(),
		]);
		return json({
			likes: likes.results,
			saved: saves.results,
			following: follows.results.map(({ key, display_name, slug }) => ({ id: key, name: display_name, slug })),
		});
	} catch {
		return json({ error: "Your library is not available yet." }, 503);
	}
};
