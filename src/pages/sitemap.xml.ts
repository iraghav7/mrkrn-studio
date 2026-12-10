import type { APIRoute } from "astro";
import { getEmDashCollection, getTaxonomyTermsWithCacheHint } from "emdash";
import { env } from "virtual:emdash/env";
import { CMS_STATIC_PAGE_SLUGS, getPageUrl, getPostUrl, getVisualStoryUrl, isReservedPageSlug } from "../utils/page-url";
import { formatCategoryPermalink, formatPostPermalink, formatTagPermalink } from "../utils/permalinks.mjs";
import { getServerThemeContext } from "../utils/theme-settings-ssr";
import { getPublishedVisualStories } from "../utils/visual-stories-ssr";

async function collectPublished(collection: "posts" | "pages") {
	const entries = [];
	let cursor: string | undefined;
	let pageCount = 0;
	do {
		const result = await getEmDashCollection(collection, { status: "published", limit: 100, cursor });
		if (result.error) throw result.error;
		entries.push(...result.entries);
		cursor = result.nextCursor;
		pageCount++;
	} while (cursor && pageCount < 100);
	if (cursor) {
		throw new Error(`Sitemap ${collection} pagination exceeded the 100-page safety limit; refusing to publish an incomplete sitemap.`);
	}
	return entries;
}

function escapeXml(value: string) {
	return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export const GET: APIRoute = async ({ url }) => {
	const db = (env as { DB?: Parameters<typeof getPublishedVisualStories>[0] } | undefined)?.DB;
	const [posts, pages, categories, tags, collections, { permalink, postSeoMeta }, visualStories] = await Promise.all([
		collectPublished("posts"),
		collectPublished("pages"),
		getTaxonomyTermsWithCacheHint("category", { includeCounts: false }),
		getTaxonomyTermsWithCacheHint("tag", { includeCounts: false }),
		getTaxonomyTermsWithCacheHint("editorial-collection", { includeCounts: false }),
		getServerThemeContext(url.origin),
		getPublishedVisualStories(db, 50),
	]);

	const authorSlugs = new Set<string>();
	for (const post of posts) {
		for (const byline of post.data.bylines ?? []) {
			if (typeof byline.byline.slug === "string" && byline.byline.slug) authorSlugs.add(byline.byline.slug);
		}
	}

	const urlEntries: Array<{ path: string; cornerstone?: boolean }> = [
		{ path: "/" },
		...posts.flatMap((entry) => {
			const override = postSeoMeta[entry.id];
			if (override?.noindex) return [];
			const path =
				permalink.preset === "post-name" && permalink.trailingSlash === "preserve"
					? getPostUrl(entry.id)
					: formatPostPermalink(entry, permalink);
			return [{ path, cornerstone: override?.cornerstone === true }];
		}),
		...pages.flatMap((entry) =>
			typeof entry.data.slug === "string" &&
			entry.data.slug.trim() &&
			(!isReservedPageSlug(entry.data.slug) || CMS_STATIC_PAGE_SLUGS.has(entry.data.slug.toLowerCase()))
				? [{ path: CMS_STATIC_PAGE_SLUGS.has(entry.data.slug.toLowerCase()) ? `${getPageUrl(entry.data.slug)}/` : getPageUrl(entry.data.slug) }]
				: [],
		),
		...categories.data.map((term) => ({ path: formatCategoryPermalink(term.slug, permalink) })),
		...tags.data.map((term) => ({ path: formatTagPermalink(term.slug, permalink) })),
		...collections.data.map((term) => ({ path: "/editorial-collection/" + encodeURIComponent(term.slug) })),
		...visualStories.filter((story) => !story.noindex).map((story) => ({ path: getVisualStoryUrl(story.slug) })),
		...[...authorSlugs].map((slug) => ({ path: "/author/" + encodeURIComponent(slug) })),
	];

	const seenPaths = new Set<string>();
	const urls = urlEntries
		.filter((item) => {
			if (seenPaths.has(item.path)) return false;
			seenPaths.add(item.path);
			return true;
		})
		.map((item) => {
			const loc = `<loc>${escapeXml(new URL(item.path, url).href)}</loc>`;
			const extra = item.cornerstone ? "<changefreq>daily</changefreq><priority>1.0</priority>" : "";
			return `<url>${loc}${extra}</url>`;
		})
		.join("");

	const xml = '<?xml version="1.0" encoding="UTF-8"?>' +
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls + "</urlset>";

	return new Response(xml, {
		headers: {
			"Content-Type": "application/xml; charset=utf-8",
			"Cache-Control": "public, max-age=300, s-maxage=3600",
		},
	});
};
