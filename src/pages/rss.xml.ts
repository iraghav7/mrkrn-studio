import type { APIRoute } from "astro";
import { getEmDashCollection, getSiteSettings } from "emdash";

import { getSiteLocale } from "../utils/locale";
import { formatPostPermalink } from "../utils/permalinks.mjs";
import { resolveBlogSiteIdentity } from "../utils/site-identity";
import { getServerThemeContext } from "../utils/theme-settings-ssr";

export const GET: APIRoute = async ({ site, url }) => {
	const siteUrl = site ?? new URL(url.origin);
	const [siteSettings, { theme, permalink }] = await Promise.all([
		getSiteSettings(),
		getServerThemeContext(url.origin),
	]);
	const { siteTitle, siteDescription } = resolveBlogSiteIdentity(siteSettings, {
		description: theme.siteMetaDescription,
	});

	const { entries: posts } = await getEmDashCollection("posts", {
		status: "published",
		orderBy: { published_at: "desc" },
		limit: theme.rssItemLimit,
	});

	const items = posts
		.map((post) => {
			if (!post.data.publishedAt) return null;
			const pubDate = post.data.publishedAt.toUTCString();

			const postUrl = new URL(formatPostPermalink(post, permalink), siteUrl).href;
			const title = escapeXml(post.data.title || "Untitled");
			const baseDesc = theme.rssIncludeExcerpts ? post.data.excerpt || "" : "";
			const footerAttribution = theme.seoRssFooterHtml
				? theme.seoRssFooterHtml
						.replaceAll("%%postlink%%", `<a href="${postUrl}">${post.data.title || "this article"}</a>`)
						.replaceAll("%%sitename%%", siteTitle || "MRKRN")
						.replaceAll("%%sitelink%%", `<a href="${siteUrl.href}">${siteTitle || "MRKRN"}</a>`)
				: "";
			const description = escapeXml([baseDesc, footerAttribution].filter(Boolean).join("\n\n"));

			return `    <item>
      <title>${title}</title>
      <link>${postUrl}</link>
      <guid isPermaLink="true">${postUrl}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${description}</description>
    </item>`;
		})
		.filter(Boolean)
		.join("\n");

	const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(siteTitle)}</title>
    <description>${escapeXml(siteDescription)}</description>
	<link>${siteUrl.href}</link>
	<atom:link href="${new URL("/rss.xml", siteUrl).href}" rel="self" type="application/rss+xml"/>
    <language>${escapeXml((theme.siteLanguage || getSiteLocale() || "en-us").toLowerCase())}</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;

	return new Response(rss, {
		headers: {
			"Content-Type": "application/rss+xml; charset=utf-8",
			"Cache-Control": "public, max-age=3600",
		},
	});
};

const XML_ESCAPE_PATTERNS = [
	[/&/g, "&amp;"],
	[/</g, "&lt;"],
	[/>/g, "&gt;"],
	[/"/g, "&quot;"],
	[/'/g, "&apos;"],
] as const;

function escapeXml(str: string): string {
	let result = str;
	for (const [pattern, replacement] of XML_ESCAPE_PATTERNS) {
		result = result.replace(pattern, replacement);
	}
	return result;
}
