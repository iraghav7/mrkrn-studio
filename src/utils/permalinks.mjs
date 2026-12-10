import { RESERVED_PAGE_SLUGS, getPostUrl, isReservedPageSlug } from "./page-url.ts";

export const PERMALINK_PRESETS = Object.freeze([
	"post-name",
	"day-and-name",
	"month-and-name",
	"archives",
	"plain",
	"custom",
]);

export const PERMALINK_TRAILING_SLASH_MODES = Object.freeze(["preserve", "always", "never"]);

export const PERMALINK_STRUCTURE_TAGS = Object.freeze([
	"%year%",
	"%monthnum%",
	"%day%",
	"%hour%",
	"%minute%",
	"%second%",
	"%post_id%",
	"%postname%",
	"%category%",
	"%author%",
]);

export const PRESET_TEMPLATES = Object.freeze({
	"post-name": "/%postname%",
	"day-and-name": "/%year%/%monthnum%/%day%/%postname%/",
	"month-and-name": "/%year%/%monthnum%/%postname%/",
	archives: "/archives/%post_id%",
	plain: "/?p=%post_id%",
});

export const DEFAULT_PERMALINK_SETTINGS = Object.freeze({
	preset: "post-name",
	customStructure: "/%postname%/",
	trailingSlash: "preserve",
	categoryBase: "",
	tagBase: "",
	redirectOldUrls: true,
});

const ALLOWED_TAG_SET = new Set(PERMALINK_STRUCTURE_TAGS);

function sanitizeBaseSlug(value, defaultSlug) {
	if (typeof value !== "string") return "";
	const clean = value
		.trim()
		.toLowerCase()
		.replace(/^\/+|\/+$/g, "")
		.replace(/[^a-z0-9-]+/g, "-")
		.replace(/-{2,}/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 48);
	if (!clean || clean === defaultSlug) return "";
	if (RESERVED_PAGE_SLUGS.has(clean) || clean.startsWith("_")) return "";
	return clean;
}

export function sanitizePermalinkStructure(raw) {
	if (typeof raw !== "string") return DEFAULT_PERMALINK_SETTINGS.customStructure;
	let clean = raw
		.trim()
		.replace(/\\/g, "/")
		.replace(/[^a-zA-Z0-9_%\/.-]/g, "")
		.replace(/\/{2,}/g, "/")
		.slice(0, 140);
	if (!clean.startsWith("/")) clean = `/${clean}`;
	// Strip unknown %tokens%
	clean = clean.replace(/%[a-zA-Z0-9_]+%/g, (token) => (ALLOWED_TAG_SET.has(token) ? token : ""));
	clean = clean.replace(/\/{2,}/g, "/");
	if (!clean.includes("%postname%") && !clean.includes("%post_id%")) {
		clean = clean.endsWith("/") ? `${clean}%postname%/` : `${clean}/%postname%/`;
	}
	// Prevent root-level single segment from hijacking known static namespaces
	const segments = clean.split("/").filter(Boolean);
	if (segments.length > 1 && !segments[0].startsWith("%") && RESERVED_PAGE_SLUGS.has(segments[0].toLowerCase())) {
		segments[0] = "articles";
		clean = `/${segments.join("/")}${clean.endsWith("/") ? "/" : ""}`;
	}
	return clean || DEFAULT_PERMALINK_SETTINGS.customStructure;
}

/** Validate and normalize MRKRN Studio Permalink settings. */
export function normalizePermalinkSettings(raw) {
	const src = raw && typeof raw === "object" ? raw : {};
	const preset = PERMALINK_PRESETS.includes(src.preset) ? src.preset : DEFAULT_PERMALINK_SETTINGS.preset;
	const trailingSlash = PERMALINK_TRAILING_SLASH_MODES.includes(src.trailingSlash)
		? src.trailingSlash
		: DEFAULT_PERMALINK_SETTINGS.trailingSlash;
	const customStructure = sanitizePermalinkStructure(src.customStructure);
	const categoryBase = sanitizeBaseSlug(src.categoryBase, "category");
	let tagBase = sanitizeBaseSlug(src.tagBase, "tag");
	if (tagBase && (tagBase === categoryBase || tagBase === (categoryBase || "category"))) {
		tagBase = "";
	}
	const finalCategoryBase =
		categoryBase && categoryBase === (tagBase || "tag") ? "" : categoryBase;
	return {
		preset,
		customStructure,
		trailingSlash,
		categoryBase: finalCategoryBase,
		tagBase,
		redirectOldUrls: src.redirectOldUrls !== false,
	};
}

export function getActivePermalinkTemplate(config) {
	const cfg = normalizePermalinkSettings(config);
	if (cfg.preset === "custom") return cfg.customStructure;
	return PRESET_TEMPLATES[cfg.preset] || PRESET_TEMPLATES["post-name"];
}

function applyTrailingSlash(path, mode, templateEndsWithSlash = false) {
	if (!path || path.includes("?") || path === "/") return path;
	const stripped = path.replace(/\/+$/, "");
	if (mode === "always") return `${stripped}/`;
	if (mode === "never") return stripped;
	return templateEndsWithSlash ? `${stripped}/` : stripped;
}

function extractPostParts(postInput) {
	if (typeof postInput === "string") {
		const clean = postInput.trim();
		return {
			id: clean,
			slug: clean,
			publishedAt: null,
			categorySlug: "uncategorized",
			authorSlug: "editorial",
		};
	}
	const entry = postInput && typeof postInput === "object" ? postInput : {};
	const data = entry.data && typeof entry.data === "object" ? entry.data : entry;
	const id = String(entry.id ?? data.id ?? entry.slug ?? data.slug ?? "").trim();
	const slug = String(data.slug ?? entry.slug ?? id).trim() || id;
	const publishedAt = data.publishedAt ?? data.published_at ?? entry.publishedAt ?? null;
	const termsCat = Array.isArray(data.terms?.category) ? data.terms.category[0]?.slug : undefined;
	const categorySlug = String(entry.categorySlug ?? data.categorySlug ?? termsCat ?? "uncategorized")
		.trim()
		.toLowerCase() || "uncategorized";
	const bylineSlug = Array.isArray(data.bylines) ? data.bylines[0]?.byline?.slug : undefined;
	const authorSlug = String(entry.authorSlug ?? data.authorSlug ?? bylineSlug ?? "editorial")
		.trim()
		.toLowerCase() || "editorial";
	return { id: id || slug, slug, publishedAt, categorySlug, authorSlug };
}

/** Resolve canonical relative URL for a post according to active permalink settings. */
export function formatPostPermalink(postInput, config) {
	const cfg = normalizePermalinkSettings(config);
	const parts = extractPostParts(postInput);
	const safeSlug = encodeURIComponent(parts.slug);
	const safeId = encodeURIComponent(parts.id || parts.slug);

	if (cfg.preset === "post-name") {
		const base = getPostUrl(parts.slug);
		return applyTrailingSlash(base, cfg.trailingSlash, false);
	}

	if (cfg.preset === "plain") {
		return `/?p=${safeId}`;
	}

	const template = getActivePermalinkTemplate(cfg);
	const d = parts.publishedAt ? new Date(parts.publishedAt) : new Date();
	const validDate = Number.isNaN(d.getTime()) ? new Date() : d;
	const pad2 = (n) => String(n).padStart(2, "0");

	const tokens = {
		"%year%": String(validDate.getUTCFullYear()),
		"%monthnum%": pad2(validDate.getUTCMonth() + 1),
		"%day%": pad2(validDate.getUTCDate()),
		"%hour%": pad2(validDate.getUTCHours()),
		"%minute%": pad2(validDate.getUTCMinutes()),
		"%second%": pad2(validDate.getUTCSeconds()),
		"%post_id%": safeId,
		"%postname%": safeSlug,
		"%category%": encodeURIComponent(parts.categorySlug),
		"%author%": encodeURIComponent(parts.authorSlug),
	};

	let built = template;
	for (const [token, val] of Object.entries(tokens)) {
		built = built.replaceAll(token, val);
	}
	built = built.replace(/\/{2,}/g, "/");
	// Avoid single-segment collision with reserved routes (e.g. /%postname% when slug === "about")
	const segs = built.split("/").filter(Boolean);
	if (segs.length === 1 && isReservedPageSlug(decodeURIComponent(segs[0]))) {
		built = `/posts/${segs[0]}`;
	}
	return applyTrailingSlash(built, cfg.trailingSlash, template.endsWith("/"));
}

/** Resolve category archive URL using optional Category base. */
export function formatCategoryPermalink(slug, config) {
	const cfg = normalizePermalinkSettings(config);
	const base = cfg.categoryBase || "category";
	const rawPath = `/${base}/${encodeURIComponent(String(slug || "").trim())}`;
	return applyTrailingSlash(rawPath, cfg.trailingSlash, false);
}

/** Resolve tag archive URL using optional Tag base. */
export function formatTagPermalink(slug, config) {
	const cfg = normalizePermalinkSettings(config);
	const base = cfg.tagBase || "tag";
	const rawPath = `/${base}/${encodeURIComponent(String(slug || "").trim())}`;
	return applyTrailingSlash(rawPath, cfg.trailingSlash, false);
}

/** Match an incoming request pathname against custom taxonomy bases or active permalink templates. */
export function matchIncomingPermalink(pathname, config) {
	const cfg = normalizePermalinkSettings(config);
	const cleanPath = String(pathname || "").replace(/^\/+|\/+$/g, "");
	if (!cleanPath) return null;

	const firstSeg = cleanPath.split("/")[0]?.toLowerCase() ?? "";
	if (RESERVED_PAGE_SLUGS.has(firstSeg) && firstSeg !== "archives") {
		return null;
	}

	const segments = cleanPath.split("/");
	if (cfg.categoryBase && segments.length === 2 && segments[0].toLowerCase() === cfg.categoryBase) {
		try {
			return { kind: "category", slug: decodeURIComponent(segments[1]) };
		} catch {
			return null;
		}
	}
	if (cfg.tagBase && segments.length === 2 && segments[0].toLowerCase() === cfg.tagBase) {
		try {
			return { kind: "tag", slug: decodeURIComponent(segments[1]) };
		} catch {
			return null;
		}
	}

	if (cfg.preset === "post-name" || cfg.preset === "plain") {
		return null;
	}

	const templateClean = getActivePermalinkTemplate(cfg).replace(/^\/+|\/+$/g, "");
	if (!templateClean || templateClean.includes("?")) return null;

	const tmplSegments = templateClean.split("/").filter(Boolean);
	if (tmplSegments.length !== segments.length) return null;

	const captures = {};
	for (let i = 0; i < tmplSegments.length; i++) {
		const tmplSeg = tmplSegments[i];
		const reqSeg = segments[i];
		let decodedSeg = reqSeg;
		try {
			decodedSeg = decodeURIComponent(reqSeg);
		} catch {
			return null;
		}
		if (!tmplSeg.includes("%")) {
			if (tmplSeg.toLowerCase() !== decodedSeg.toLowerCase()) return null;
			continue;
		}
		// Escape regex chars in static pieces and convert known tokens inside segment into named captures
		const tokenOrder = [];
		const regexSrc = tmplSeg
			.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
			.replace(/%[a-z_]+%/g, (tok) => {
				if (!ALLOWED_TAG_SET.has(tok)) return "";
				tokenOrder.push(tok);
				if (tok === "%year%") return "(\\d{4})";
				if (tok === "%monthnum%" || tok === "%day%" || tok === "%hour%" || tok === "%minute%" || tok === "%second%") {
					return "(\\d{2})";
				}
				return "([^/]+)";
			});
		const m = new RegExp(`^${regexSrc}$`).exec(decodedSeg);
		if (!m) return null;
		tokenOrder.forEach((tok, idx) => {
			captures[tok] = m[idx + 1];
		});
	}

	const slug = captures["%postname%"] || captures["%post_id%"] || "";
	if (!slug) return null;
	return {
		kind: "post",
		slug,
		postId: captures["%post_id%"] || "",
		year: captures["%year%"] || "",
		monthnum: captures["%monthnum%"] || "",
		day: captures["%day%"] || "",
		category: captures["%category%"] || "",
		author: captures["%author%"] || "",
	};
}
