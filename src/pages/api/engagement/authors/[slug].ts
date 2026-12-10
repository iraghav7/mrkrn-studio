import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import { isSafeEngagementSlug, isSameOriginJsonMutation, readBoundedJsonBody } from "../../../../utils/engagement";

export const prerender = false;

type D1 = D1Database;

function json(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" },
	});
}

async function getAuthor(db: D1, slug: string) {
	const byline = await db.prepare("SELECT id, translation_group FROM _emdash_bylines WHERE slug = ? LIMIT 1")
		.bind(slug)
		.first<{ id: string; translation_group: string | null }>();
	return byline ? { id: byline.id, key: byline.translation_group?.trim() || byline.id } : null;
}

async function readFollow(db: D1, authorKey: string, userId?: string) {
	const [count, following] = await Promise.all([
		db.prepare("SELECT COUNT(*) AS count FROM mrkrn_author_follows WHERE author_key = ?").bind(authorKey).first<{ count: number }>(),
		userId
			? db.prepare("SELECT 1 AS present FROM mrkrn_author_follows WHERE author_key = ? AND user_id = ? LIMIT 1").bind(authorKey, userId).first<{ present: number }>()
			: Promise.resolve(null),
	]);
	return { followerCount: Number(count?.count ?? 0), following: following !== null };
}

export const GET: APIRoute = async ({ params, locals }) => {
	const { slug } = params;
	const db = env?.DB as D1 | undefined;
	if (!db) return json({ error: "Engagement is not configured." }, 503);
	if (!isSafeEngagementSlug(slug)) return json({ error: "Author not found." }, 404);
	try {
		const author = await getAuthor(db, slug);
		if (!author) return json({ error: "Author not found." }, 404);
		return json(await readFollow(db, author.key, locals.user?.id));
	} catch {
		return json({ error: "Engagement is not available yet." }, 503);
	}
};

export const POST: APIRoute = async ({ params, request, locals }) => {
	const { slug } = params;
	const db = env?.DB as D1 | undefined;
	if (!db) return json({ error: "Engagement is not configured." }, 503);
	if (!isSafeEngagementSlug(slug)) return json({ error: "Author not found." }, 404);
	if (!isSameOriginJsonMutation(request)) return json({ error: "Request could not be verified." }, 403);
	if (!locals.user?.id) return json({ error: "Sign in to follow authors.", loginRequired: true }, 401);
	const parsed = await readBoundedJsonBody(request);
	if (!parsed.ok) return json({ error: parsed.status === 413 ? "Request is too large." : "Invalid request." }, parsed.status);
	const body = parsed.value;
	if (body.action !== "follow" && body.action !== "unfollow") return json({ error: "Invalid follow action." }, 400);
	try {
		const author = await getAuthor(db, slug);
		if (!author) return json({ error: "Author not found." }, 404);
		if (body.action === "follow") {
			await db.prepare("INSERT INTO mrkrn_author_follows (author_key, user_id) VALUES (?, ?) ON CONFLICT (author_key, user_id) DO NOTHING").bind(author.key, locals.user.id).run();
		} else {
			await db.prepare("DELETE FROM mrkrn_author_follows WHERE author_key = ? AND user_id = ?").bind(author.key, locals.user.id).run();
		}
		return json(await readFollow(db, author.key, locals.user.id));
	} catch {
		return json({ error: "Engagement is not available yet." }, 503);
	}
};
