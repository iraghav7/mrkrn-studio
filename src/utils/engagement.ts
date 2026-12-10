export const SHARE_CHANNELS = [
	"copy",
	"native",
	"whatsapp",
	"facebook",
	"x",
	"telegram",
	"email",
] as const;

export type ShareChannel = (typeof SHARE_CHANNELS)[number];
export type ReaderAction = "like" | "unlike" | "save" | "unsave";

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const SAFE_SLUG = /^[\p{L}\p{N}_-]{1,160}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isSafeEngagementId(value: unknown): value is string {
	return typeof value === "string" && SAFE_ID.test(value);
}

export function isSafeEngagementSlug(value: unknown): value is string {
	return typeof value === "string" && SAFE_SLUG.test(value);
}

export function isShareChannel(value: unknown): value is ShareChannel {
	return typeof value === "string" && SHARE_CHANNELS.includes(value as ShareChannel);
}

export function isShareEventId(value: unknown): value is string {
	return typeof value === "string" && UUID.test(value);
}

export function isReaderAction(value: unknown): value is ReaderAction {
	return value === "like" || value === "unlike" || value === "save" || value === "unsave";
}

export function shareOutcome(channel: ShareChannel): "completed" | "initiated" {
	return channel === "copy" || channel === "native" ? "completed" : "initiated";
}

export function buildShareTarget(
	channel: Exclude<ShareChannel, "copy" | "native">,
	url: string,
	title: string,
	description = "",
): string {
	const text = [title.trim(), description.trim()].filter(Boolean).join("\n\n");
	switch (channel) {
		case "whatsapp":
			return `https://wa.me/?text=${encodeURIComponent([text, url].filter(Boolean).join("\n\n"))}`;
		case "facebook":
			return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
		case "x":
			return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
		case "telegram":
			return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
		case "email":
			return `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent([description, url].filter(Boolean).join("\n\n"))}`;
	}
}

export function isSameOriginJsonMutation(request: Request): boolean {
	if (request.method.toUpperCase() !== "POST") return false;
	if (request.headers.get("X-MRKRN-Request") !== "1") return false;
	if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return false;
	if (request.headers.get("sec-fetch-site") === "cross-site") return false;
	const origin = request.headers.get("origin");
	if (!origin) return false;
	try {
		return new URL(origin).origin === new URL(request.url).origin;
	} catch {
		return false;
	}
}

export function safeReturnPath(pathname: string, search = "", hash = ""): string {
	const path = pathname.startsWith("/") && !pathname.startsWith("//") ? pathname : "/";
	return `${path}${search}${hash}`;
}

export async function readBoundedJsonBody(
	request: Request,
	maxBytes = 2048,
): Promise<{ ok: true; value: Record<string, unknown> } | { ok: false; status: 400 | 413 }> {
	const reader = request.body?.getReader();
	if (!reader) return { ok: false, status: 400 };
	const decoder = new TextDecoder();
	let bytes = 0;
	let text = "";
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			bytes += value.byteLength;
			if (bytes > maxBytes) {
				await reader.cancel();
				return { ok: false, status: 413 };
			}
			text += decoder.decode(value, { stream: true });
		}
		text += decoder.decode();
		const parsed: unknown = JSON.parse(text);
		return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
			? { ok: true, value: parsed as Record<string, unknown> }
			: { ok: false, status: 400 };
	} catch {
		return { ok: false, status: 400 };
	}
}

export interface EngagementScoreQueryable {
	prepare(query: string): {
		all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
	};
}

/** Query D1 engagement scores (likes * 3 + saves * 2 + shares) for published posts. */
export async function getEngagementPopularityScores(
	db: EngagementScoreQueryable | undefined,
): Promise<Map<string, number>> {
	const scores = new Map<string, number>();
	if (!db) return scores;
	try {
		const { results } = await db
			.prepare(
				`SELECT p.id,
					COALESCE((SELECT COUNT(*) FROM mrkrn_article_likes l WHERE l.post_id = p.id), 0) * 3 +
					COALESCE((SELECT COUNT(*) FROM mrkrn_saved_articles s WHERE s.post_id = p.id), 0) * 2 +
					COALESCE((SELECT COUNT(*) FROM mrkrn_share_events sh WHERE sh.post_id = p.id), 0) AS score
				FROM ec_posts p
				WHERE p.status = 'published' AND p.deleted_at IS NULL`,
			)
			.all<{ id: string; score: number }>();
		for (const row of results ?? []) {
			scores.set(row.id, Number(row.score ?? 0));
		}
	} catch {
		/* Fallback gracefully when engagement tables are absent in minimal environments. */
	}
	return scores;
}

/** Sort post entries by engagement score descending, then featured status, then optional distinctness. */
export function sortEntriesByPopularity<T extends { data: { id: string; is_featured?: boolean } }>(
	entries: readonly T[],
	scores: ReadonlyMap<string, number>,
	deprioritizeIds?: ReadonlySet<string>,
): T[] {
	return [...entries].sort((a, b) => {
		const aScore = scores.get(a.data.id) ?? 0;
		const bScore = scores.get(b.data.id) ?? 0;
		const scoreDiff = bScore - aScore;
		if (scoreDiff !== 0) return scoreDiff;
		const aFeat = a.data.is_featured ? 1 : 0;
		const bFeat = b.data.is_featured ? 1 : 0;
		if (bFeat !== aFeat) return bFeat - aFeat;
		if (deprioritizeIds) {
			const aDistinct = deprioritizeIds.has(a.data.id) ? 0 : 1;
			const bDistinct = deprioritizeIds.has(b.data.id) ? 0 : 1;
			if (bDistinct !== aDistinct) return bDistinct - aDistinct;
		}
		return 0;
	});
}
