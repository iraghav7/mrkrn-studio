import type { APIRoute } from "astro";
import { getEmDashCollection, getSiteSettings, getTaxonomyTermsWithCacheHint } from "emdash";
import { env } from "virtual:emdash/env";
import { CMS_STATIC_PAGE_SLUGS, getPageUrl, getVisualStoryUrl, isReservedPageSlug } from "../utils/page-url";
import { formatCategoryPermalink, formatPostPermalink } from "../utils/permalinks.mjs";
import { resolveBlogSiteIdentity } from "../utils/site-identity";
import { getServerThemeContext } from "../utils/theme-settings-ssr";
import { getPublishedVisualStories } from "../utils/visual-stories-ssr";

export const prerender = false;

function cleanLine(value: unknown, maxLen = 200): string {
	return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, maxLen);
}

export const GET: APIRoute = async ({ url }) => {
	const db = (env as { DB?: Parameters<typeof getPublishedVisualStories>[0] } | undefined)?.DB;
	const [postsRes, pagesRes, categoriesRes, siteSettings, { theme, permalink, postSeoMeta }, visualStories] = await Promise.all([
		getEmDashCollection("posts", { status: "published", orderBy: { published_at: "desc" }, limit: 100 }),
		getEmDashCollection("pages", { status: "published", limit: 50 }),
		getTaxonomyTermsWithCacheHint("category", { includeCounts: false }),
		getSiteSettings().catch(() => null),
		getServerThemeContext(url.origin),
		getPublishedVisualStories(db, 50),
	]);

	const { siteTitle, siteTagline, siteDescription } = resolveBlogSiteIdentity(siteSettings ?? undefined, {
		description: theme.siteMetaDescription,
	});
	const title = siteTitle || "MRKRN";
	const summary = [siteTagline, siteDescription].filter(Boolean).join(" — ");
	const staging = (siteSettings as { staging?: boolean } | null)?.staging === true;
	const disallowTraining = (siteSettings as { seo?: { disallowAiTraining?: boolean } } | null)?.seo?.disallowAiTraining === true;

	const lines: string[] = [
		`# ${title}`,
		"",
		`> ${summary || "Independent technology publication."}`,
		"",
	];

	if (staging) {
		lines.push("This site is currently marked as staging and requests no search indexing via robots.txt.", "");
	} else if (disallowTraining) {
		lines.push("Note: AI training crawlers are disallowed in robots.txt; public URLs below are listed for citation and search reference.", "");
	}

	const visiblePosts = (postsRes.entries ?? [])
		.filter((entry) => !postSeoMeta[entry.id]?.noindex)
		.sort((a, b) => {
			const aCornerstone = postSeoMeta[a.id]?.cornerstone ? 1 : 0;
			const bCornerstone = postSeoMeta[b.id]?.cornerstone ? 1 : 0;
			return bCornerstone - aCornerstone;
		});

	if (visiblePosts.length > 0) {
		lines.push("## Articles", "");
		for (const post of visiblePosts) {
			const override = postSeoMeta[post.id];
			const postUrl = new URL(formatPostPermalink(post, permalink), url).href;
			const postTitle = cleanLine(override?.seoTitle || post.data.title || "Untitled", 140);
			const desc = cleanLine(override?.metaDescription || post.data.excerpt || post.data.dek || "", 180);
			const tag = override?.cornerstone ? " [Cornerstone]" : "";
			lines.push(`- [${postTitle}](${postUrl})${tag}${desc ? `: ${desc}` : ""}`);
		}
		lines.push("");
	}

	const visibleStories = visualStories.filter((story) => !story.noindex);
	if (visibleStories.length > 0) {
		lines.push("## Visual Stories", "");
		for (const story of visibleStories) {
			const storyUrl = new URL(getVisualStoryUrl(story.slug), url).href;
			const storyTitle = cleanLine(story.seoTitle || story.title, 140);
			const desc = cleanLine(story.metaDescription || story.summary || "", 180);
			lines.push(`- [${storyTitle}](${storyUrl}) (${story.category})${desc ? `: ${desc}` : ""}`);
		}
		lines.push("");
	}

	const visiblePages = (pagesRes.entries ?? []).filter(
		(entry) =>
			typeof entry.data.slug === "string" &&
			entry.data.slug.trim() &&
			(!isReservedPageSlug(entry.data.slug) || CMS_STATIC_PAGE_SLUGS.has(entry.data.slug.toLowerCase())),
	);
	if (visiblePages.length > 0) {
		lines.push("## Pages", "");
		for (const page of visiblePages) {
			const slug = String(page.data.slug);
			const pagePath = CMS_STATIC_PAGE_SLUGS.has(slug.toLowerCase()) ? `${getPageUrl(slug)}/` : getPageUrl(slug);
			const pageUrl = new URL(pagePath, url).href;
			const pageTitle = cleanLine(page.data.title || slug, 120);
			lines.push(`- [${pageTitle}](${pageUrl})`);
		}
		lines.push("");
	}

	if (!theme.seoArchiveNoindex && categoriesRes.data.length > 0) {
		lines.push("## Topics", "");
		for (const term of categoriesRes.data) {
			const catUrl = new URL(formatCategoryPermalink(term.slug, permalink), url).href;
			lines.push(`- [${cleanLine(term.label || term.slug, 80)}](${catUrl})`);
		}
		lines.push("");
	}

	lines.push(
		"## Discovery & Feeds",
		"",
		`- [XML Sitemap](${new URL("/sitemap.xml", url).href})`,
		`- [RSS Feed](${new URL("/rss.xml", url).href})`,
		`- [Visual Stories Gallery](${new URL("/visual-stories", url).href})`,
		"",
	);

	return new Response(lines.join("\n"), {
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Cache-Control": "public, max-age=300, s-maxage=3600",
		},
	});
};
