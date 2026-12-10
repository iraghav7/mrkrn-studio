/** Root paths reserved by Astro routes or application endpoints. */
export const RESERVED_PAGE_SLUGS = new Set([
	"_emdash",
	"about",
	"admin",
	"ads.txt",
	"api",
	"author",
	"category",
	"contact",
	"disclaimer",
	"editorial-collection",
	"editorial-policy",
	"favicon.svg",
	"newsletter",
	"pages",
	"posts",
	"privacy",
	"robots.txt",
	"rss.xml",
	"search",
	"sitemap.xml",
	"tag",
	"terms",
	"visual-stories",
	"service-worker.js",
]);

/** Reserved root routes intentionally backed by EmDash Pages records. */
export const CMS_STATIC_PAGE_SLUGS = new Set([
	"about",
	"contact",
	"disclaimer",
	"editorial-policy",
	"privacy",
	"terms",
]);

/** Resolve a Pages slug to the root URL configured in seed/seed.json. */
export function getPageUrl(slug: string): string {
	return `/${encodeURIComponent(slug)}`;
}

/** Resolve a Posts slug to the root URL configured in seed/seed.json (falling back if reserved). */
export function getPostUrl(slug: string): string {
	return isReservedPageSlug(slug)
		? `/posts/${encodeURIComponent(slug)}`
		: `/${encodeURIComponent(slug)}`;
}

/** Resolve a Visual Story to its standalone /visual-stories/<slug> AMP URL. */
export function getVisualStoryUrl(slug: string): string {
	return `/visual-stories/${encodeURIComponent(slug)}`;
}

/** Root-routed CMS pages cannot take paths already owned by site routes. */
export function isReservedPageSlug(slug: string): boolean {
	return RESERVED_PAGE_SLUGS.has(slug.toLowerCase());
}
