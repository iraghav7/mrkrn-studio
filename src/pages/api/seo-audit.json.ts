import type { APIRoute } from "astro";
import { getEmDashCollection, getSiteSettings, getTermsForEntries } from "emdash";
import { getServerThemeContext } from "../../utils/theme-settings-ssr";
import { extractText } from "../../utils/reading-time";
import { buildInternalLinkingReport } from "../../utils/seo-studio";

export const prerender = false;

interface BlockNode {
	_type?: string;
	style?: string;
	children?: Array<{ _type?: string; text?: string; marks?: string[] }>;
	markDefs?: Array<{ _key?: string; _type?: string; href?: string }>;
}

function extractPostSeoMetrics(blocks: unknown, origin: string) {
	const list = Array.isArray(blocks) ? (blocks as BlockNode[]) : [];
	const headings: string[] = [];
	const internalLinks: string[] = [];
	const outboundLinks: string[] = [];
	let imagesCount = 0;

	for (const block of list) {
		if (!block || typeof block !== "object") continue;
		if (block._type === "image") {
			imagesCount++;
			continue;
		}
		if (block._type === "block") {
			const text = Array.isArray(block.children)
				? block.children.map((c) => (typeof c.text === "string" ? c.text : "")).join("").trim()
				: "";
			if ((block.style === "h2" || block.style === "h3") && text) {
				headings.push(text);
			}
			if (Array.isArray(block.markDefs)) {
				for (const def of block.markDefs) {
					const href = typeof def?.href === "string" ? def.href.trim() : "";
					if (!href) continue;
					if (href.startsWith("/") && !href.startsWith("//")) {
						internalLinks.push(href.split(/[?#]/)[0]);
					} else if (/^https?:\/\//i.test(href)) {
						try {
							const parsed = new URL(href);
							if (parsed.origin === origin) internalLinks.push(parsed.pathname);
							else outboundLinks.push(href);
						} catch {
							/* ignore */
						}
					}
				}
			}
		}
	}

	const contentText = extractText(list as Parameters<typeof extractText>[0]);
	return {
		contentText,
		headings,
		internalLinks,
		outboundLinks,
		imagesCount,
	};
}

export const GET: APIRoute = async ({ url }) => {
	const [{ entries: posts }, siteSettings, { theme, postSeoMeta }] = await Promise.all([
		getEmDashCollection("posts", { status: "published", orderBy: { published_at: "desc" }, limit: 100 }),
		getSiteSettings(),
		getServerThemeContext(url.origin),
	]);

	const entryIds = posts.map((p) => p.data.id);
	const [tagsByEntry, catsByEntry] = await Promise.all([
		getTermsForEntries("posts", entryIds, "tag"),
		getTermsForEntries("posts", entryIds, "category"),
	]);

	const enriched = posts.map((post) => {
		const slug = post.id;
		const metrics = extractPostSeoMetrics(post.data.content, url.origin);
		const tags = (tagsByEntry.get(post.data.id) ?? []).map((t) => t.label);
		const categories = (catsByEntry.get(post.data.id) ?? []).map((c) => c.label);
		const meta = postSeoMeta[slug];
		const featuredImages = post.data.featured_image ? 1 : 0;
		return {
			id: post.data.id,
			slug,
			title: post.data.title || "Untitled",
			excerpt: post.data.excerpt || post.data.dek || "",
			contentText: metrics.contentText,
			headings: metrics.headings,
			internalLinksCount: metrics.internalLinks.length,
			outboundLinksCount: metrics.outboundLinks.length,
			imagesCount: metrics.imagesCount + featuredImages,
			tags,
			categories,
			linksOut: metrics.internalLinks,
			meta: meta ?? null,
		};
	});

	const corpus = enriched.map((p) => ({
		slug: p.slug,
		title: p.title,
		tags: p.tags,
		categories: p.categories,
		keyphrase: p.meta?.focusKeyphrase || "",
		cornerstone: p.meta?.cornerstone === true,
		linksOut: p.linksOut,
	}));

	const targetSlug = url.searchParams.get("slug")?.trim().toLowerCase() || enriched[0]?.slug || "";
	const linkingReport = buildInternalLinkingReport(corpus, targetSlug);

	return new Response(
		JSON.stringify({
			success: true,
			data: {
				posts: enriched,
				linkingReport,
				siteTitle: (siteSettings as { title?: string } | undefined)?.title || "MRKRN",
				siteTagline: (siteSettings as { tagline?: string } | undefined)?.tagline || "",
				defaultTitleSeparator: theme.seoTitleSeparator || "|",
				postTitleTemplate: theme.seoPostTitleTemplate || "",
			},
		}),
		{
			headers: {
				"Content-Type": "application/json; charset=utf-8",
				"Cache-Control": "no-store",
			},
		},
	);
};
