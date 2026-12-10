import { normalizeVisualStory, sanitizeStorySlug, type VisualStory } from "./visual-stories.mjs";

type D1LikeDatabase = {
	prepare: (sql: string) => {
		bind: (...values: unknown[]) => {
			all: <T = Record<string, unknown>>() => Promise<{ results?: T[] }>;
			first: <T = Record<string, unknown>>() => Promise<T | null>;
		};
	};
};

const PLUGIN_ID = "mrkrn-studio";
const COLLECTION = "web_stories";

/** Fetch all published Visual Stories directly from D1 _plugin_storage (zero HTTP loopback). */
export async function getPublishedVisualStories(db?: D1LikeDatabase | null, limit = 24): Promise<VisualStory[]> {
	if (!db) return [];
	const safeLimit = Math.max(1, Math.min(50, Number(limit) || 24));
	try {
		const res = await db
			.prepare("SELECT data FROM _plugin_storage WHERE plugin_id = ? AND collection = ? ORDER BY updated_at DESC LIMIT 100")
			.bind(PLUGIN_ID, COLLECTION)
			.all<{ data?: string }>();
		const rows = Array.isArray(res?.results) ? res.results : [];
		const stories: VisualStory[] = [];
		for (const row of rows) {
			if (typeof row?.data !== "string") continue;
			try {
				const parsed = normalizeVisualStory(JSON.parse(row.data));
				if (parsed && parsed.status === "published") stories.push(parsed);
			} catch {
				/* skip malformed story record */
			}
		}
		stories.sort((a, b) => Date.parse(b.publishedAt || b.updatedAt) - Date.parse(a.publishedAt || a.updatedAt));
		return stories.slice(0, safeLimit);
	} catch {
		return [];
	}
}

/** Fetch one published Visual Story by slug directly from D1 _plugin_storage. */
export async function getPublishedVisualStoryBySlug(
	db: D1LikeDatabase | null | undefined,
	rawSlug: string,
): Promise<VisualStory | null> {
	const slug = sanitizeStorySlug(rawSlug);
	if (!db || !slug) return null;
	try {
		const row = await db
			.prepare("SELECT data FROM _plugin_storage WHERE plugin_id = ? AND collection = ? AND id = ? LIMIT 1")
			.bind(PLUGIN_ID, COLLECTION, slug)
			.first<{ data?: string }>();
		if (!row || typeof row.data !== "string") return null;
		const parsed = normalizeVisualStory(JSON.parse(row.data));
		return parsed && parsed.status === "published" ? parsed : null;
	} catch {
		return null;
	}
}
