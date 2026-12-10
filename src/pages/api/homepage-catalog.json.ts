import type { APIRoute } from "astro";
import { getEmDashCollection, getMenuWithCacheHint, getTaxonomyTermsWithCacheHint } from "emdash";
import { env } from "virtual:emdash/env";
import { getEngagementPopularityScores, sortEntriesByPopularity } from "../../utils/engagement";
import {
	extractMenuTaxonomyLink,
	resolveCategoryModuleId,
	resolveEditorialModuleId,
	resolveTagModuleId,
} from "../../utils/homepage-sync";

export const prerender = false;

export const GET: APIRoute = async () => {
	const [menuResult, categoryResult, editorialResult, tagResult, postsResult] = await Promise.all([
		getMenuWithCacheHint("primary"),
		getTaxonomyTermsWithCacheHint("category", { includeCounts: true }),
		getTaxonomyTermsWithCacheHint("editorial-collection", { includeCounts: true }),
		getTaxonomyTermsWithCacheHint("tag", { includeCounts: true }),
		getEmDashCollection("posts", { status: "published", orderBy: { published_at: "desc" }, limit: 100 }),
	]);

	const db = (env as { DB?: D1Database } | undefined)?.DB;
	const scores = await getEngagementPopularityScores(db);
	const sortedPopular = sortEntriesByPopularity(postsResult.entries, scores).slice(0, 5);

	const menuItems = menuResult.data?.items ?? [];
	const menuLabelByModuleId = new Map<string, string>();
	const syncedOrderIds: string[] = [];

	for (const item of menuItems) {
		const link = extractMenuTaxonomyLink(item.url);
		if (!link) continue;
		const moduleId =
			link.kind === "category"
				? resolveCategoryModuleId(link.slug, item.label)
				: link.kind === "editorial"
					? resolveEditorialModuleId(link.slug)
					: resolveTagModuleId(link.slug);
		if (!moduleId) continue;
		if (!syncedOrderIds.includes(moduleId)) syncedOrderIds.push(moduleId);
		if (item.label?.trim() && !menuLabelByModuleId.has(moduleId)) {
			menuLabelByModuleId.set(moduleId, item.label.trim());
		}
	}

	const mapTerms = (
		terms: Array<{ slug: string; label: string; count?: number }>,
		resolveId: (slug: string, label: string) => string,
		prefix: string,
	) =>
		terms
			.map((term) => {
				const moduleId = resolveId(term.slug, term.label);
				if (moduleId && !syncedOrderIds.includes(moduleId) && prefix !== "/tag") {
					syncedOrderIds.push(moduleId);
				}
				return {
					moduleId,
					slug: term.slug,
					label: term.label,
					menuLabel: moduleId ? menuLabelByModuleId.get(moduleId) ?? null : null,
					count: Number(term.count ?? 0),
					href: `${prefix}/${term.slug}`,
				};
			})
			.filter((item) => Boolean(item.moduleId));

	const categories = mapTerms(categoryResult.data, resolveCategoryModuleId, "/category");
	const editorialCollections = mapTerms(
		editorialResult.data,
		(slug) => resolveEditorialModuleId(slug),
		"/editorial-collection",
	);
	const tags = mapTerms(tagResult.data, (slug) => resolveTagModuleId(slug), "/tag");

	const popularPreview = sortedPopular.map((post) => ({
		id: post.data.id,
		slug: post.data.slug,
		title: post.data.title,
		score: scores.get(post.data.id) ?? 0,
	}));

	return new Response(
		JSON.stringify({
			success: true,
			data: {
				menuSyncedModuleIds: syncedOrderIds,
				menuLabels: Object.fromEntries(menuLabelByModuleId),
				categories,
				editorialCollections,
				tags,
				popularPreview,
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
