import { isValidHomepageModuleId, type HomepageSectionConfig } from "./theme-settings.mjs";

export const BUILT_IN_TOPIC_DEFINITIONS: ReadonlyArray<{
	key: string;
	label: string;
	matches: readonly string[];
}> = [
	{ key: "ai", label: "AI & Machine Learning", matches: ["ai-machine-learning", "ai", "artificial-intelligence", "machine-learning"] },
	{ key: "cybersecurity", label: "Cybersecurity & Privacy", matches: ["cybersecurity-privacy", "cybersecurity", "security", "privacy"] },
	{ key: "software", label: "Software & Development", matches: ["software-development", "software", "development"] },
	{ key: "cloud", label: "Cloud & Infrastructure", matches: ["cloud-infrastructure", "cloud", "infrastructure"] },
	{ key: "hardware", label: "Hardware & Devices", matches: ["hardware-devices", "hardware", "devices"] },
	{ key: "internet", label: "Internet & Networks", matches: ["internet-networks", "internet", "networks"] },
	{ key: "digital-policy", label: "Digital Policy & Society", matches: ["digital-policy-society", "digital-policy", "policy", "society"] },
];

export const BUILT_IN_EDITORIAL_DEFINITIONS: ReadonlyArray<{ key: string; label: string }> = [
	{ key: "analysis", label: "Analysis" },
	{ key: "reviews", label: "Reviews" },
	{ key: "guides", label: "Guides" },
	{ key: "explainers", label: "Explainers" },
];

export function resolveCategoryModuleId(slug: string, label = ""): string {
	const cleanSlug = slug.trim().toLowerCase();
	const slugifiedLabel = label.trim().toLowerCase().replace(/\s+/g, "-");
	const matched = BUILT_IN_TOPIC_DEFINITIONS.find(
		(def) => def.matches.includes(cleanSlug) || (slugifiedLabel && def.matches.includes(slugifiedLabel)),
	);
	if (matched) return `topic-${matched.key}`;
	const dynamicId = `cat:${cleanSlug}`;
	return isValidHomepageModuleId(dynamicId) ? dynamicId : "";
}

export function resolveEditorialModuleId(slug: string): string {
	const cleanSlug = slug.trim().toLowerCase();
	const matched = BUILT_IN_EDITORIAL_DEFINITIONS.find((def) => def.key === cleanSlug);
	if (matched) return `editorial-${matched.key}`;
	const dynamicId = `col:${cleanSlug}`;
	return isValidHomepageModuleId(dynamicId) ? dynamicId : "";
}

export function resolveTagModuleId(slug: string): string {
	const dynamicId = `tag:${slug.trim().toLowerCase()}`;
	return isValidHomepageModuleId(dynamicId) ? dynamicId : "";
}

export function extractMenuTaxonomyLink(
	url: string | undefined,
): { kind: "category" | "editorial" | "tag"; slug: string } | null {
	if (!url || typeof url !== "string") return null;
	const clean = url.trim().split(/[?#]/)[0].replace(/\/+$/, "");
	const catMatch = clean.match(/^\/category\/([a-z0-9-]+)$/i);
	if (catMatch) return { kind: "category", slug: catMatch[1].toLowerCase() };
	const colMatch = clean.match(/^\/editorial-collection\/([a-z0-9-]+)$/i);
	if (colMatch) return { kind: "editorial", slug: colMatch[1].toLowerCase() };
	const tagMatch = clean.match(/^\/tag\/([a-z0-9-]+)$/i);
	if (tagMatch) return { kind: "tag", slug: tagMatch[1].toLowerCase() };
	return null;
}

export function getHomepageAnchorId(id: string): string {
	if (id === "newsletter") return "newsletter";
	return `home-${id.replace(/[^a-z0-9-]/gi, "-")}`;
}

export function resolveSectionMenuLink(
	id: string,
	cfg: HomepageSectionConfig,
): { label: string; href: string } {
	const anchorHref = `/#${getHomepageAnchorId(id)}`;
	const label = cfg.menuLabel || cfg.title || id;
	if (cfg.ctaHref) return { label, href: cfg.ctaHref };
	if (id === "visual-stories") return { label: cfg.menuLabel || cfg.title || "Visual Stories", href: "/visual-stories" };
	if (cfg.kind === "popular" || id === "popular") return { label: cfg.menuLabel || cfg.title || "Popular", href: "/posts?sort=popular" };
	if (cfg.kind === "latest" || id === "latest") return { label: cfg.menuLabel || cfg.title || "Latest", href: "/posts" };
	if ((cfg.kind === "category" || id.startsWith("cat:")) && cfg.sourceSlug) {
		return { label, href: `/category/${cfg.sourceSlug}` };
	}
	if ((cfg.kind === "editorial" || id.startsWith("col:")) && cfg.sourceSlug) {
		return { label, href: `/editorial-collection/${cfg.sourceSlug}` };
	}
	if ((cfg.kind === "tag" || id.startsWith("tag:")) && cfg.sourceSlug) {
		return { label, href: `/tag/${cfg.sourceSlug}` };
	}
	if (id.startsWith("topic-")) {
		const def = BUILT_IN_TOPIC_DEFINITIONS.find((t) => `topic-${t.key}` === id);
		if (def) return { label: cfg.menuLabel || cfg.title || def.label, href: `/category/${def.matches[0]}` };
	}
	if (id.startsWith("editorial-")) {
		const def = BUILT_IN_EDITORIAL_DEFINITIONS.find((e) => `editorial-${e.key}` === id);
		if (def) return { label: cfg.menuLabel || cfg.title || def.label, href: `/editorial-collection/${def.key}` };
	}
	return { label, href: anchorHref };
}
