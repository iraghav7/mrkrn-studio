import type { APIRoute } from "astro";
import { env } from "virtual:emdash/env";
import {
	isReaderAction,
	isSafeEngagementId,
	isSameOriginJsonMutation,
	readBoundedJsonBody,
	isShareChannel,
	isShareEventId,
	shareOutcome,
} from "../../../../utils/engagement";

export const prerender = false;

type D1 = D1Database;

function database(): D1 | null {
	return (env?.DB as D1 | undefined) ?? null;
}

function json(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" },
	});
}

async function findPublishedPost(db: D1, id: string) {
	return db.prepare("SELECT id, slug, title, excerpt, dek FROM ec_posts WHERE id = ? AND status = 'published' AND deleted_at IS NULL LIMIT 1")
		.bind(id)
		.first<{ id: string; slug: string; title: string; excerpt: string | null; dek: string | null }>();
}

async function loadCounts(db: D1, postId: string, userId?: string) {
	const [likes, saves, shares, liked, saved] = await Promise.all([
		db.prepare("SELECT COUNT(*) AS count FROM mrkrn_article_likes WHERE post_id = ?").bind(postId).first<{ count: number }>(),
		db.prepare("SELECT COUNT(*) AS count FROM mrkrn_saved_articles WHERE post_id = ?").bind(postId).first<{ count: number }>(),
		db.prepare("SELECT COUNT(*) AS count FROM mrkrn_share_events WHERE post_id = ?").bind(postId).first<{ count: number }>(),
		userId ? db.prepare("SELECT 1 AS present FROM mrkrn_article_likes WHERE post_id = ? AND user_id = ? LIMIT 1").bind(postId, userId).first<{ present: number }>() : Promise.resolve(null),
		userId ? db.prepare("SELECT 1 AS present FROM mrkrn_saved_articles WHERE post_id = ? AND user_id = ? LIMIT 1").bind(postId, userId).first<{ present: number }>() : Promise.resolve(null),
	]);
	return {
		likeCount: Number(likes?.count ?? 0),
		saveCount: Number(saves?.count ?? 0),
		shareCount: Number(shares?.count ?? 0),
		liked: liked !== null,
		saved: saved !== null,
	};
}

export const GET: APIRoute = async ({ params, locals }) => {
	const { id } = params;
	const db = database();
	if (!db) return json({ error: "Engagement is not configured." }, 503);
	if (!isSafeEngagementId(id)) return json({ error: "Article not found." }, 404);
	try {
		const post = await findPublishedPost(db, id);
		if (!post) return json({ error: "Article not found." }, 404);
		return json({ ...await loadCounts(db, post.id, locals.user?.id), title: post.title });
	} catch {
		return json({ error: "Engagement is not available yet." }, 503);
	}
};

export const POST: APIRoute = async ({ params, request, locals }) => {
	const { id } = params;
	const db = database();
	if (!db) return json({ error: "Engagement is not configured." }, 503);
	if (!isSafeEngagementId(id)) return json({ error: "Article not found." }, 404);
	if (!isSameOriginJsonMutation(request)) return json({ error: "Request could not be verified." }, 403);
	const parsed = await readBoundedJsonBody(request);
	if (!parsed.ok) return json({ error: parsed.status === 413 ? "Request is too large." : "Invalid request." }, parsed.status);
	const body = parsed.value;

	try {
		const post = await findPublishedPost(db, id);
		if (!post) return json({ error: "Article not found." }, 404);

		if (body.action === "share") {
			if (!isShareChannel(body.channel) || !isShareEventId(body.eventId)) {
				return json({ error: "Invalid share event." }, 400);
			}
			const eventId = body.eventId;
			const existing = await db.prepare("SELECT 1 AS present FROM mrkrn_share_events WHERE id = ? LIMIT 1").bind(eventId).first<{ present: number }>();
			if (!existing) {
				const ip = request.headers.get("CF-Connecting-IP");
				const rateKey = env?.EMDASH_ENCRYPTION_KEY;
				if (ip && typeof rateKey === "string" && rateKey.length >= 32) {
					const windowStart = Math.floor(Date.now() / 900_000) * 900_000;
					const cryptoKey = await crypto.subtle.importKey(
						"raw",
						new TextEncoder().encode(rateKey),
						{ name: "HMAC", hash: "SHA-256" },
						false,
						["sign"],
					);
					const digest = await crypto.subtle.sign(
						"HMAC",
						cryptoKey,
						new TextEncoder().encode(`mrkrn:share-rate:v1:${windowStart}:${ip}`),
					);
					const actorHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
					await db.prepare("DELETE FROM mrkrn_share_rate_limits WHERE window_start < ?").bind(windowStart - 86_400_000).run();
					const rate = await db.prepare(`
						INSERT INTO mrkrn_share_rate_limits (actor_hash, window_start, attempts)
						VALUES (?, ?, 1)
						ON CONFLICT (actor_hash, window_start) DO UPDATE SET attempts = attempts + 1
						WHERE attempts < 60
						RETURNING attempts
					`).bind(actorHash, windowStart).all<{ attempts: number }>();
					if (rate.results.length === 0) return json({ error: "Too many share actions. Please try again later." }, 429);
				} else if (ip) {
					return json({ error: "Share counting is temporarily unavailable." }, 503);
				}
				const outcome = shareOutcome(body.channel);
				await db.prepare("INSERT INTO mrkrn_share_events (id, post_id, channel, outcome) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO NOTHING")
					.bind(eventId, post.id, body.channel, outcome)
					.run();
			}
			return json(await loadCounts(db, post.id, locals.user?.id));
		}

		const userId = locals.user?.id;
		if (!userId) return json({ error: "Sign in to use this action.", loginRequired: true }, 401);
		if (!isReaderAction(body.action)) return json({ error: "Invalid article action." }, 400);
		if (body.action === "like") {
			await db.prepare("INSERT INTO mrkrn_article_likes (post_id, user_id) VALUES (?, ?) ON CONFLICT (post_id, user_id) DO NOTHING").bind(post.id, userId).run();
		} else if (body.action === "unlike") {
			await db.prepare("DELETE FROM mrkrn_article_likes WHERE post_id = ? AND user_id = ?").bind(post.id, userId).run();
		} else if (body.action === "save") {
			await db.prepare("INSERT INTO mrkrn_saved_articles (post_id, user_id) VALUES (?, ?) ON CONFLICT (post_id, user_id) DO NOTHING").bind(post.id, userId).run();
		} else {
			await db.prepare("DELETE FROM mrkrn_saved_articles WHERE post_id = ? AND user_id = ?").bind(post.id, userId).run();
		}
		return json(await loadCounts(db, post.id, userId));
	} catch {
		return json({ error: "Engagement is not available yet." }, 503);
	}
};
