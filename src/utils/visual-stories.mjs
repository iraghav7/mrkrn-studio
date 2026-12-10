import { safeHomepageHref } from "./theme-settings.mjs";

export const STORY_STATUS_VALUES = ["draft", "published"];
export const STORY_LAYOUT_PRESETS = [
	"bottom-gradient",
	"center-spotlight",
	"top-card",
	"split-clean",
	"minimal-caption",
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function cleanText(value, fallback, maxLen) {
	if (typeof value !== "string") return fallback;
	return value.replace(/[\r\n\0]+/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLen) || fallback;
}

function safeHex(value, fallback) {
	if (typeof value !== "string") return fallback;
	const trimmed = value.trim();
	return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function sanitizeStorySlug(raw) {
	if (typeof raw !== "string") return "";
	return raw
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9-]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 120);
}

export function safeStoryUrl(raw) {
	if (typeof raw !== "string") return "";
	const trimmed = raw.trim().slice(0, 320);
	if (!trimmed) return "";
	return safeHomepageHref(trimmed);
}

export function normalizeVisualStorySlide(raw, index = 0) {
	const src = raw && typeof raw === "object" ? raw : {};
	const layout = STORY_LAYOUT_PRESETS.includes(src.layout) ? src.layout : "bottom-gradient";
	const ctaUrl = safeStoryUrl(src.ctaUrl);
	const rawCtaLabel = cleanText(src.ctaLabel, "", 36);
	return {
		id: cleanText(src.id, `slide-${index + 1}`, 40).replace(/[^a-zA-Z0-9_-]/g, "") || `slide-${index + 1}`,
		kicker: cleanText(src.kicker, "", 36),
		headline: cleanText(src.headline, "", 90),
		caption: cleanText(src.caption, "", 280),
		imageUrl: safeStoryUrl(src.imageUrl),
		imageAlt: cleanText(src.imageAlt, "", 160),
		layout,
		bgColor: safeHex(src.bgColor, "#0F172A"),
		accentColor: safeHex(src.accentColor, "#FF4500"),
		ctaLabel: ctaUrl ? rawCtaLabel || "Read More" : "",
		ctaUrl,
	};
}

export function normalizeVisualStory(raw) {
	const src = raw && typeof raw === "object" ? raw : {};
	const slug = sanitizeStorySlug(src.slug || src.title || "");
	if (!slug || slug.length < 2) return null;
	const status = STORY_STATUS_VALUES.includes(src.status) ? src.status : "draft";
	const rawSlides = Array.isArray(src.slides) ? src.slides.slice(0, 20) : [];
	const slides = rawSlides.map((slide, index) => normalizeVisualStorySlide(slide, index));
	while (slides.length < 1) {
		slides.push(normalizeVisualStorySlide({ headline: cleanText(src.title, "Untitled Story", 90) }, 0));
	}
	const nowIso = new Date().toISOString();
	const publishedAt =
		status === "published"
			? typeof src.publishedAt === "string" && !Number.isNaN(Date.parse(src.publishedAt))
				? src.publishedAt
				: nowIso
			: typeof src.publishedAt === "string" && !Number.isNaN(Date.parse(src.publishedAt))
				? src.publishedAt
				: null;

	return {
		slug,
		title: cleanText(src.title, "Untitled Visual Story", 90),
		summary: cleanText(src.summary, "", 240),
		seoTitle: cleanText(src.seoTitle, "", 90),
		metaDescription: cleanText(src.metaDescription, "", 240),
		focusKeyphrase: cleanText(src.focusKeyphrase, "", 80),
		noindex: Boolean(src.noindex),
		status,
		authorName: cleanText(src.authorName, "MRKRN Editorial", 80),
		category: cleanText(src.category, "Featured", 50),
		posterPortraitUrl: safeStoryUrl(src.posterPortraitUrl) || slides.find((s) => s.imageUrl)?.imageUrl || "",
		publishedAt,
		updatedAt: nowIso,
		slides,
	};
}

/** Check AMP / Google Discover Visual Stories compliance rules. */
export function validateVisualStoryForDiscover(story) {
	const errors = [];
	const warnings = [];
	if (!story || !story.title.trim()) errors.push("Story title is required.");
	if (story && story.title.length > 90) errors.push("Story title must stay 90 characters or fewer.");
	if (!story || !story.posterPortraitUrl) errors.push("Cover Poster Portrait image (3:4, min 640×853px) is required for Discover.");
	if (!story || story.slides.length < 4) errors.push("Add at least 4 slides (recommended 5–15) for Visual Story eligibility.");

	const ctaCount = story ? story.slides.filter((s) => Boolean(s.ctaUrl)).length : 0;
	if (ctaCount > 3) {
		warnings.push(`You have ${ctaCount} swipe-up links across slides. Keeping 1–3 focused outlinks prevents spam signals.`);
	}
	if (story) {
		story.slides.forEach((slide, idx) => {
			if (!slide.headline && !slide.caption) {
				warnings.push(`Slide ${idx + 1} has no headline or caption.`);
			}
			if (slide.imageUrl && !slide.imageAlt && !slide.headline) {
				warnings.push(`Slide ${idx + 1} image needs alt text or headline for accessibility.`);
			}
		});
	}

	return {
		readyForDiscover: errors.length === 0,
		errors,
		warnings,
		ctaCount,
	};
}

function escapeHtml(value) {
	return String(value ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function toAbsoluteUrl(url, origin) {
	if (!url) return "";
	try {
		return new URL(url, origin).toString();
	} catch {
		return "";
	}
}

/** Render strict, standalone AMP HTML (`<amp-story>`) for /visual-stories/<slug>. */
export function renderAmpStoryHtml(story, siteCtx) {
	const origin = (siteCtx?.origin || "https://mrkrn.com").replace(/\/$/, "");
	const lang = /^[a-zA-Z-]{2,15}$/.test(siteCtx?.lang || "") ? siteCtx.lang : "en";
	const publisher = cleanText(siteCtx?.siteTitle, "MRKRN", 80);
	const canonicalUrl = `${origin}/visual-stories/${encodeURIComponent(story.slug)}`;
	const publisherLogoUrl =
		toAbsoluteUrl(siteCtx?.publisherLogoUrl || "/pwa-icon-192.png", origin) || `${origin}/pwa-icon-192.png`;
	const posterUrl =
		toAbsoluteUrl(story.posterPortraitUrl || "/og-mrkrn.svg", origin) || `${origin}/og-mrkrn.svg`;
	const publishedIso = story.publishedAt || story.updatedAt || new Date().toISOString();
	const gaId =
		siteCtx?.googleAnalyticsEnabled &&
		typeof siteCtx?.googleAnalyticsMeasurementId === "string" &&
		/^G-[A-Z0-9]{4,20}$/i.test(siteCtx.googleAnalyticsMeasurementId)
			? siteCtx.googleAnalyticsMeasurementId
			: "";

	const resolvedTitle = story.seoTitle || story.title;
	const resolvedDesc = story.metaDescription || story.summary || story.title;
	const robotsContent = story.noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large, max-snippet:-1";

	const jsonLd = JSON.stringify({
		"@context": "https://schema.org",
		"@type": "NewsArticle",
		headline: resolvedTitle,
		description: resolvedDesc,
		image: [posterUrl],
		datePublished: publishedIso,
		dateModified: story.updatedAt || publishedIso,
		author: [{ "@type": "Person", name: story.authorName || publisher }],
		publisher: {
			"@type": "Organization",
			name: publisher,
			logo: { "@type": "ImageObject", url: publisherLogoUrl },
		},
		mainEntityOfPage: canonicalUrl,
	}).replace(/<\/script/gi, "<\\/script");

	const pagesMarkup = story.slides
		.map((slide, idx) => {
			const pageId = `slide-${idx + 1}`;
			const imgSrc = toAbsoluteUrl(slide.imageUrl, origin);
			const altText = slide.imageAlt || slide.headline || story.title;
			const outlinkHref = toAbsoluteUrl(slide.ctaUrl, origin);

			const bgLayer = imgSrc
				? `<amp-story-grid-layer template="fill"><amp-img src="${escapeHtml(imgSrc)}" width="720" height="1280" layout="responsive" alt="${escapeHtml(altText)}"></amp-img></amp-story-grid-layer>`
				: `<amp-story-grid-layer template="fill"><div class="vs-solid-bg" style="background:linear-gradient(160deg, ${escapeHtml(slide.bgColor)} 0%, ${escapeHtml(slide.accentColor)}55 100%)"></div></amp-story-grid-layer>`;

			const contentHtml = [
				slide.kicker ? `<span class="vs-kicker" style="background:${escapeHtml(slide.accentColor)}">${escapeHtml(slide.kicker)}</span>` : "",
				slide.headline ? `<h1 class="vs-headline">${escapeHtml(slide.headline)}</h1>` : "",
				slide.caption ? `<p class="vs-caption">${escapeHtml(slide.caption)}</p>` : "",
			]
				.filter(Boolean)
				.join("");

			const textLayer = `<amp-story-grid-layer template="vertical" class="vs-layer vs-layer--${escapeHtml(slide.layout)}"><div class="vs-card">${contentHtml}<div class="vs-brand">${escapeHtml(publisher)}</div></div></amp-story-grid-layer>`;
			const outlinkTag = outlinkHref
				? `<amp-story-page-outlink layout="nodisplay"><a href="${escapeHtml(outlinkHref)}">${escapeHtml(slide.ctaLabel || "Read Full Story")}</a></amp-story-page-outlink>`
				: "";

			return `<amp-story-page id="${pageId}">${bgLayer}${textLayer}${outlinkTag}</amp-story-page>`;
		})
		.join("\n    ");

	const analyticsMarkup = gaId
		? `<amp-analytics type="gtag" data-credentials="include"><script type="application/json">${JSON.stringify({
				vars: { gtag_id: gaId, config: { [gaId]: { groups: "default" } } },
			}).replace(/<\/script/gi, "<\\/script")}</script></amp-analytics>`
		: "";

	return `<!doctype html>
<html ⚡ lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(resolvedTitle)} — ${escapeHtml(publisher)}</title>
  <meta name="viewport" content="width=device-width,minimum-scale=1,initial-scale=1" />
  <meta name="description" content="${escapeHtml(resolvedDesc)}" />${story.focusKeyphrase ? `\n  <meta name="keywords" content="${escapeHtml(story.focusKeyphrase)}" />` : ""}
  <meta name="robots" content="${robotsContent}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeHtml(resolvedTitle)}" />
  <meta property="og:description" content="${escapeHtml(resolvedDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:site_name" content="${escapeHtml(publisher)}" />${posterUrl ? `\n  <meta property="og:image" content="${escapeHtml(posterUrl)}" />` : ""}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(resolvedTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(resolvedDesc)}" />${posterUrl ? `\n  <meta name="twitter:image" content="${escapeHtml(posterUrl)}" />` : ""}
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <script async src="https://cdn.ampproject.org/v0.js"></script>
  <script async custom-element="amp-story" src="https://cdn.ampproject.org/v0/amp-story-1.0.js"></script>${gaId ? '\n  <script async custom-element="amp-analytics" src="https://cdn.ampproject.org/v0/amp-analytics-0.1.js"></script>' : ""}
  <script type="application/ld+json">${jsonLd}</script>
  <style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-o-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style><noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>
  <style amp-custom>
    amp-story { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #FFFFFF; }
    amp-story-page { background: #0B1120; }
    .vs-solid-bg { width: 100%; height: 100%; }
    .vs-layer { padding: 28px 20px 44px; align-content: end; background: linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.84) 100%); }
    .vs-layer--top-card { align-content: start; padding-top: 56px; background: linear-gradient(180deg, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0) 60%); }
    .vs-layer--center-spotlight { align-content: center; background: rgba(7, 11, 22, 0.56); }
    .vs-layer--split-clean .vs-card { background: rgba(15, 23, 42, 0.86); padding: 18px; border-radius: 16px; border: 1px solid rgba(255,255,255,0.16); }
    .vs-layer--minimal-caption { padding-bottom: 36px; background: linear-gradient(180deg, rgba(0,0,0,0) 60%, rgba(0,0,0,0.72) 100%); }
    .vs-card { display: grid; gap: 10px; }
    .vs-kicker { display: inline-block; justify-self: start; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #FFFFFF; }
    .vs-headline { margin: 0; font-size: 26px; line-height: 1.18; font-weight: 800; color: #FFFFFF; text-shadow: 0 2px 12px rgba(0,0,0,0.45); }
    .vs-caption { margin: 0; font-size: 15px; line-height: 1.48; color: rgba(255,255,255,0.92); }
    .vs-brand { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(255,255,255,0.72); margin-top: 4px; }
  </style>
</head>
<body>
  <amp-story standalone title="${escapeHtml(story.title)}" publisher="${escapeHtml(publisher)}" publisher-logo-src="${escapeHtml(publisherLogoUrl)}" poster-portrait-src="${escapeHtml(posterUrl)}">
    ${pagesMarkup}
    ${analyticsMarkup}
  </amp-story>
</body>
</html>`;
}
