import { normalizeBadgeShape, normalizeBoxShape, normalizeFontPreset, sanitizeFontFamily } from "./brand-svg.mjs";

export const BRAND_ORANGE = "#FF4500";
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export const FOOTER_ALIGNS = ["left", "center", "right"];
export const FOOTER_LAYOUTS = ["stack", "row"];
export const FOOTER_PAGE_STYLES = ["inline", "pills", "columns"];
export const FOOTER_ORDERS = ["pages-social-meta", "social-pages-meta", "meta-pages-social"];
export const NAV_ITEM_SHAPES = ["pill", "rounded", "square", "underline", "none"];
export const NAV_FILL_STYLES = ["semi", "solid", "outline", "ghost"];
export const PAGES_PLACEMENTS = ["footer-only", "header-and-footer", "header-only"];
export const HEADER_PAGES_POSITIONS = ["end", "start"];
export const FOOTER_PAGES_POSITIONS = ["auto", "left", "center", "right"];
export const AUTHOR_AVATAR_SHAPES = ["circle", "rounded", "square", "hexagon", "diamond", "shield", "none"];
export const AUTHOR_NAME_SHAPES = ["none", "pill", "rounded", "square"];
export const AUTHOR_BOX3_SHAPES = ["none", "pill", "rounded", "square", "circle"];
export const LOGO_BOX_SHAPES = ["none", "pill", "circle", "rounded", "square", "hexagon", "diamond", "shield"];
export const PACK_MASK_SHAPES = ["original", "circle", "rounded", "square"];
export const NEWSLETTER_CONTROL_SIZES = ["compact", "normal", "large"];
export const NEWSLETTER_INPUT_FILLS = ["glass", "transparent", "semi", "solid", "underline"];
export const NEWSLETTER_BUTTON_WIDTHS = ["auto", "half", "full"];
export const NEWSLETTER_BUTTON_FILLS = ["solid", "semi", "outline", "transparent", "ghost"];
export const NEWSLETTER_SHAPES = ["pill", "rounded", "square"];
export const GLOBAL_BUTTON_SHAPES = ["pill", "rounded", "square"];
export const GLOBAL_BUTTON_FILLS = ["solid", "semi", "outline", "glass"];
export const SCROLL_BUTTON_POSITIONS = ["bottom-right", "bottom-left"];
export const SCROLL_BUTTON_MODES = ["up-down", "smart", "top-only", "down-only"];
export const SCROLL_BUTTON_SHAPES = ["circle", "pill", "rounded", "square"];
export const SCROLL_BUTTON_SIZES = ["compact", "normal", "large"];
export const SCROLL_BEHAVIORS = ["smooth", "auto"];
export const SCROLLBAR_WIDTH_STYLES = ["auto", "thin", "hidden"];
export const DATE_FORMAT_STYLES = ["auto", "long", "short", "iso", "dmy", "mdy", "relative"];
export const SEO_TITLE_SEPARATORS = ["", "|", "—", "–", "•", "·", ">", ":", "/"];
export const SEO_ROBOTS_OPTIONS = ["index, follow", "noindex, follow", "index, nofollow", "noindex, nofollow"];
export const SEO_TWITTER_CARDS = ["summary_large_image", "summary"];
export const SEO_SCHEMA_TYPES = ["Organization", "NewsMediaOrganization", "Person"];
export const SEO_ARTICLE_SCHEMA_TYPES = ["Article", "NewsArticle", "BlogPosting", "TechArticle"];
export const PACK_ASSET_KEYS = [
	"customLogoUrl",
	"customFavicon32Url",
	"customAppleTouchUrl",
	"customPwa192Url",
	"customPwa512Url",
	"customPwaMaskableUrl",
];

export const APPEARANCE_DEFAULTS = {
	googleAnalyticsEnabled: false,
	googleAnalyticsMeasurementId: "",
	downloadUrl: "",
	downloadLabel: "Download",
	headerTaglineVisible: true,
	logoMaxWidth: 224,
	lightSurface: "#FFFFFF",
	lightText: "#171717",
	lightMutedText: "#525252",
	lightBorder: "#E5E5E5",
	darkSurface: "#171717",
	darkText: "#F5F5F5",
	darkMutedText: "#A3A3A3",
	darkBorder: "#343434",
	headingColor: "",
	siteFontPreset: "default",
	customFontFamily: "",
	logoBadgeFontFamily: "",
	logoWordmarkFontFamily: "",
	logoBox3FontFamily: "",
	headerFontFamily: "",
	headingFontFamily: "",
	bodyFontFamily: "",
	footerFontFamily: "",
	authorAvatarFontFamily: "",
	authorNameFontFamily: "",
	authorBox3FontFamily: "",
	navItemShape: "pill",
	navFillStyle: "semi",
	navTintOpacity: 12,
	navTextColor: "",
	navBgColor: "",
	navActiveTextColor: "",
	brandBadgeShape: "circle",
	brandBadgeText: "MR",
	brandBadgeFontSize: 0,
	brandBadgeOpacity: 100,
	brandWordmarkText: "KRN",
	brandWordmarkShape: "none",
	brandWordmarkBgColor: "",
	brandWordmarkColor: "",
	brandWordmarkFontSize: 0,
	brandWordmarkOpacity: 100,
	brandBox3Text: "",
	brandBox3Shape: "none",
	brandBox3BgColor: "",
	brandBox3Color: "",
	brandBox3FontSize: 0,
	brandBox3Opacity: 100,
	brandAccentColor: "#FF4500",
	brandBadgeTextColor: "#FFFFFF",
	brandHoverColor: "#FF4500",
	brandLogoOpacity: 100,
	brandFaviconOpacity: 100,
	autoFaviconEnabled: true,
	liquidGlassEnabled: true,
	hoverAccentHighlight: true,
	headerSearchVisible: true,
	headerThemeToggleVisible: true,
	headerFontControlsVisible: true,
	readingProgressBarVisible: true,
	articleTtsEnabled: true,
	articleShareEnabled: true,
	articleSelectionToolbarEnabled: true,
	articleReactionsEnabled: true,
	articleTocEnabled: true,
	articlePrevNextEnabled: true,
	articleLatestSectionEnabled: true,
	articlePopularSectionEnabled: true,
	archiveHeading: "All Posts",
	archiveSubtitle: "Stories, analysis, and guides from the MRKRN archive.",
	archiveSortVisible: true,
	archivePostsPerPage: 10,
	footerCustomHtml: "",
	footerTextColor: "",
	footerAccentColor: "",
	footerBgColor: "",
	footerAlign: "center",
	footerLayout: "stack",
	footerPagesVisible: true,
	footerPagesStyle: "inline",
	footerOrder: "pages-social-meta",
	footerSocialVisible: true,
	footerRssVisible: true,
	footerLogoVisible: false,
	footerLogoMaxWidth: 156,
	pagesPlacement: "footer-only",
	headerPagesPosition: "end",
	footerPagesPosition: "auto",
	authorAvatarLetterCount: 1,
	authorAvatarShape: "circle",
	authorAvatarBgColor: "",
	authorAvatarTextColor: "",
	authorAvatarScale: 100,
	authorAvatarOpacity: 100,
	authorNameShape: "none",
	authorNameBgColor: "",
	authorNameColor: "",
	authorNameFontSize: 0,
	authorNameOpacity: 100,
	authorBox3Text: "",
	authorBox3Shape: "none",
	authorBox3BgColor: "",
	authorBox3Color: "",
	authorBox3FontSize: 0,
	authorBox3Opacity: 100,
	faviconPackShape: "original",
	customLogoUrl: "",
	customFavicon32Url: "",
	customAppleTouchUrl: "",
	customPwa192Url: "",
	customPwa512Url: "",
	customPwaMaskableUrl: "",
	socialTwitter: "",
	socialGithub: "",
	socialInstagram: "",
	socialFacebook: "",
	socialLinkedin: "",
	socialYoutube: "",
	socialTelegram: "",
	browserTabColor: "",
	browserTabOpacity: 100,
	globalButtonBgColor: "",
	globalButtonTextColor: "",
	globalButtonOpacity: 100,
	globalButtonFillStyle: "solid",
	globalButtonShape: "pill",
	scrollToTopEnabled: true,
	scrollButtonMode: "up-down",
	scrollButtonPosition: "bottom-right",
	scrollButtonShape: "circle",
	scrollButtonSize: "normal",
	scrollButtonBgColor: "",
	scrollButtonTextColor: "",
	scrollButtonOpacity: 88,
	scrollBehavior: "smooth",
	scrollbarWidthStyle: "auto",
	scrollbarColor: "",
	scrollbarOpacity: 45,
	readingProgressColor: "",
	readingProgressOpacity: 100,
	readingProgressHeight: 3,
	newsletterBgColor: "",
	newsletterTextColor: "",
	newsletterEyebrowColor: "",
	newsletterBorderColor: "",
	newsletterButtonBgColor: "",
	newsletterButtonTextColor: "",
	newsletterEyebrow: "MRKRN Newsletter",
	newsletterTitle: "Stay in the loop",
	newsletterDescription: "Get notified when new stories are published. Confirm your email to subscribe; unsubscribe anytime.",
	newsletterPlaceholder: "you@example.com",
	newsletterButtonLabel: "Subscribe",
	newsletterConsentLabel: "I agree to receive MRKRN newsletter emails. I can unsubscribe at any time.",
	newsletterPrivacyNote: "MRKRN stores your email address and consent time to manage your subscription. Email delivery is handled by the configured provider. You can unsubscribe at any time.",
	newsletterInputSize: "normal",
	newsletterInputWidth: 100,
	newsletterInputFillStyle: "glass",
	newsletterInputOpacity: 68,
	newsletterInputShape: "pill",
	newsletterButtonSize: "normal",
	newsletterButtonWidth: "full",
	newsletterButtonFillStyle: "solid",
	newsletterButtonOpacity: 16,
	newsletterButtonShape: "pill",
	siteLanguage: "en",
	dateFormatStyle: "auto",
	siteMetaDescription: "",
	seoTitleSeparator: "",
	seoDefaultRobots: "index, follow",
	seoArchiveNoindex: false,
	seoDefaultOgImageUrl: "",
	seoTwitterCardType: "summary_large_image",
	seoSchemaOrgType: "Organization",
	readingWordsPerMinute: 200,
	showReadingTime: true,
	openExternalLinksNewTab: false,
	rssFeedEnabled: true,
	rssItemLimit: 20,
	rssIncludeExcerpts: true,
	seoPostTitleTemplate: "",
	seoCategoryTitleTemplate: "",
	seoTagTitleTemplate: "",
	seoArchiveTitleTemplate: "",
	seoArticleSchemaType: "Article",
	seoBreadcrumbSchemaEnabled: true,
	seoRichSnippetMaxPreview: true,
	seoRssFooterHtml: "",
};

export const THEME_BOOLEAN_KEYS = [
	"headerTaglineVisible",
	"autoFaviconEnabled",
	"liquidGlassEnabled",
	"hoverAccentHighlight",
	"headerSearchVisible",
	"headerThemeToggleVisible",
	"headerFontControlsVisible",
	"readingProgressBarVisible",
	"scrollToTopEnabled",
	"articleTtsEnabled",
	"articleShareEnabled",
	"articleSelectionToolbarEnabled",
	"articleReactionsEnabled",
	"articleTocEnabled",
	"articlePrevNextEnabled",
	"articleLatestSectionEnabled",
	"articlePopularSectionEnabled",
	"archiveSortVisible",
	"footerPagesVisible",
	"footerSocialVisible",
	"footerRssVisible",
	"footerLogoVisible",
	"seoArchiveNoindex",
	"showReadingTime",
	"openExternalLinksNewTab",
	"rssFeedEnabled",
	"rssIncludeExcerpts",
	"seoBreadcrumbSchemaEnabled",
	"seoRichSnippetMaxPreview",
];

export const THEME_COLOR_KEYS = [
	"lightSurface",
	"lightText",
	"lightMutedText",
	"lightBorder",
	"darkSurface",
	"darkText",
	"darkMutedText",
	"darkBorder",
	"headingColor",
	"brandAccentColor",
	"brandBadgeTextColor",
	"brandWordmarkBgColor",
	"brandWordmarkColor",
	"brandBox3BgColor",
	"brandBox3Color",
	"brandHoverColor",
	"footerTextColor",
	"footerAccentColor",
	"footerBgColor",
	"navTextColor",
	"navBgColor",
	"navActiveTextColor",
	"browserTabColor",
	"globalButtonBgColor",
	"globalButtonTextColor",
	"scrollButtonBgColor",
	"scrollButtonTextColor",
	"scrollbarColor",
	"readingProgressColor",
	"newsletterBgColor",
	"newsletterTextColor",
	"newsletterEyebrowColor",
	"newsletterBorderColor",
	"newsletterButtonBgColor",
	"newsletterButtonTextColor",
	"authorAvatarBgColor",
	"authorAvatarTextColor",
	"authorNameBgColor",
	"authorNameColor",
	"authorBox3BgColor",
	"authorBox3Color",
];

export const NEWSLETTER_TEXT_KEYS = [
	{ key: "newsletterEyebrow", max: 60 },
	{ key: "newsletterTitle", max: 100 },
	{ key: "newsletterDescription", max: 240 },
	{ key: "newsletterPlaceholder", max: 80 },
	{ key: "newsletterButtonLabel", max: 32 },
	{ key: "newsletterConsentLabel", max: 240 },
	{ key: "newsletterPrivacyNote", max: 320 },
];

export const SOCIAL_SETTING_KEYS = [
	"socialTwitter",
	"socialGithub",
	"socialInstagram",
	"socialFacebook",
	"socialLinkedin",
	"socialYoutube",
	"socialTelegram",
];

export const FONT_FIELD_KEYS = [
	"logoBadgeFontFamily",
	"logoWordmarkFontFamily",
	"logoBox3FontFamily",
	"headerFontFamily",
	"headingFontFamily",
	"bodyFontFamily",
	"footerFontFamily",
	"authorAvatarFontFamily",
	"authorNameFontFamily",
	"authorBox3FontFamily",
];

export const OPTIONAL_COLOR_KEYS = [
	"headingColor",
	"brandWordmarkBgColor",
	"brandWordmarkColor",
	"brandBox3BgColor",
	"brandBox3Color",
	"footerTextColor",
	"footerAccentColor",
	"footerBgColor",
	"navTextColor",
	"navBgColor",
	"navActiveTextColor",
	"browserTabColor",
	"globalButtonBgColor",
	"globalButtonTextColor",
	"scrollButtonBgColor",
	"scrollButtonTextColor",
	"scrollbarColor",
	"readingProgressColor",
	"newsletterBgColor",
	"newsletterTextColor",
	"newsletterEyebrowColor",
	"newsletterBorderColor",
	"newsletterButtonBgColor",
	"newsletterButtonTextColor",
	"authorAvatarBgColor",
	"authorAvatarTextColor",
	"authorNameBgColor",
	"authorNameColor",
	"authorBox3BgColor",
	"authorBox3Color",
];

export const BOX_INT_RULES = [
	{ key: "brandBadgeFontSize", allowZero: true, min: 12, max: 48 },
	{ key: "brandBadgeOpacity", allowZero: false, min: 10, max: 100 },
	{ key: "brandWordmarkFontSize", allowZero: true, min: 12, max: 48 },
	{ key: "brandWordmarkOpacity", allowZero: false, min: 10, max: 100 },
	{ key: "brandBox3FontSize", allowZero: true, min: 12, max: 48 },
	{ key: "brandBox3Opacity", allowZero: false, min: 10, max: 100 },
	{ key: "authorAvatarScale", allowZero: false, min: 70, max: 160 },
	{ key: "authorAvatarOpacity", allowZero: false, min: 10, max: 100 },
	{ key: "authorNameFontSize", allowZero: true, min: 11, max: 28 },
	{ key: "authorNameOpacity", allowZero: false, min: 10, max: 100 },
	{ key: "authorBox3FontSize", allowZero: true, min: 10, max: 24 },
	{ key: "authorBox3Opacity", allowZero: false, min: 10, max: 100 },
	{ key: "browserTabOpacity", allowZero: false, min: 10, max: 100 },
	{ key: "globalButtonOpacity", allowZero: false, min: 10, max: 100 },
	{ key: "scrollButtonOpacity", allowZero: false, min: 10, max: 100 },
	{ key: "scrollbarOpacity", allowZero: false, min: 10, max: 100 },
	{ key: "readingProgressOpacity", allowZero: false, min: 10, max: 100 },
	{ key: "readingProgressHeight", allowZero: false, min: 2, max: 8 },
];

export const APPEARANCE_SETTING_KEYS = [
	"downloadUrl",
	"downloadLabel",
	"logoMaxWidth",
	"siteFontPreset",
	"customFontFamily",
	...FONT_FIELD_KEYS,
	"navItemShape",
	"navFillStyle",
	"navTintOpacity",
	"brandBadgeShape",
	"brandBadgeText",
	"brandWordmarkText",
	"brandWordmarkShape",
	"brandBox3Text",
	"brandBox3Shape",
	"brandLogoOpacity",
	"brandFaviconOpacity",
	...BOX_INT_RULES.map((r) => r.key),
	...THEME_COLOR_KEYS,
	...THEME_BOOLEAN_KEYS,
	"archiveHeading",
	"archiveSubtitle",
	"archivePostsPerPage",
	"footerCustomHtml",
	"footerAlign",
	"footerLayout",
	"footerPagesStyle",
	"footerOrder",
	"footerLogoMaxWidth",
	"pagesPlacement",
	"headerPagesPosition",
	"footerPagesPosition",
	"authorAvatarLetterCount",
	"authorAvatarShape",
	"authorNameShape",
	"authorBox3Text",
	"authorBox3Shape",
	"faviconPackShape",
	...PACK_ASSET_KEYS,
	...SOCIAL_SETTING_KEYS,
	...NEWSLETTER_TEXT_KEYS.map((item) => item.key),
	"newsletterInputSize",
	"newsletterInputWidth",
	"newsletterInputFillStyle",
	"newsletterInputOpacity",
	"newsletterInputShape",
	"newsletterButtonSize",
	"newsletterButtonWidth",
	"newsletterButtonFillStyle",
	"newsletterButtonOpacity",
	"newsletterButtonShape",
	"globalButtonFillStyle",
	"globalButtonShape",
	"scrollButtonMode",
	"scrollButtonPosition",
	"scrollButtonShape",
	"scrollButtonSize",
	"scrollBehavior",
	"scrollbarWidthStyle",
	"siteLanguage",
	"dateFormatStyle",
	"siteMetaDescription",
	"seoTitleSeparator",
	"seoDefaultRobots",
	"seoDefaultOgImageUrl",
	"seoTwitterCardType",
	"seoSchemaOrgType",
	"readingWordsPerMinute",
	"rssItemLimit",
	"seoPostTitleTemplate",
	"seoCategoryTitleTemplate",
	"seoTagTitleTemplate",
	"seoArchiveTitleTemplate",
	"seoArticleSchemaType",
	"seoRssFooterHtml",
];

export function safeColor(value, fallback) {
	return typeof value === "string" && HEX_COLOR.test(value) ? value : fallback;
}

/** Format a #RRGGBB color with an integer percentage opacity (10-100) for <meta name="theme-color">. */
export function formatThemeColorWithOpacity(hexColor, opacity = 100, fallbackHex = BRAND_ORANGE) {
	const hex = safeColor(hexColor, fallbackHex);
	const pct = Number.isFinite(Number(opacity)) ? Math.min(100, Math.max(10, Math.round(Number(opacity)))) : 100;
	if (pct >= 100) return hex;
	const r = parseInt(hex.slice(1, 3), 16);
	const g = parseInt(hex.slice(3, 5), 16);
	const b = parseInt(hex.slice(5, 7), 16);
	return `rgba(${r}, ${g}, ${b}, ${Number((pct / 100).toFixed(2))})`;
}

function safeOptionalColor(value) {
	if (typeof value !== "string") return "";
	const trimmed = value.trim();
	if (!trimmed) return "";
	return HEX_COLOR.test(trimmed) ? trimmed : null;
}

function luminance(hex) {
	const channels = hex.slice(1).match(/.{2}/g).map((channel) => parseInt(channel, 16) / 255);
	const linear = channels.map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
	return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function safeTextColor(value, surface, fallback) {
	const color = safeColor(value, fallback);
	const base = safeColor(surface, "#FFFFFF");
	if (typeof color !== "string" || !HEX_COLOR.test(color) || !HEX_COLOR.test(base)) return fallback;
	const a = luminance(color);
	const b = luminance(base);
	const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
	return ratio >= 4.5 ? color : fallback;
}

export function safeDownloadUrl(value, siteUrl) {
	if (typeof value !== "string" || !value.trim()) return null;
	try {
		const url = new URL(value.trim(), siteUrl || "https://example.com");
		if (url.protocol !== "https:" && siteUrl && url.origin !== new URL(siteUrl).origin) return null;
		if (!siteUrl && url.protocol !== "https:" && !value.trim().startsWith("/")) return null;
		if (url.username || url.password) return null;
		return url.href;
	} catch {
		return null;
	}
}

export function safeAssetUrl(value, siteUrl) {
	if (typeof value !== "string") return "";
	const trimmed = value.trim();
	if (!trimmed) return "";
	if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed.slice(0, 300);
	return safeDownloadUrl(trimmed, siteUrl);
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function decodePngBase64(base64, maxBytes = 2 * 1024 * 1024) {
	if (typeof base64 !== "string" || !base64.trim()) return null;
	const clean = base64.replace(/^data:image\/png;base64,/i, "").replace(/\s+/g, "");
	if (!clean || clean.length > Math.ceil((maxBytes * 4) / 3) + 16) return null;
	let binary;
	try {
		binary = atob(clean);
	} catch {
		return null;
	}
	if (binary.length < 24 || binary.length > maxBytes) return null;
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	for (let i = 0; i < PNG_MAGIC.length; i++) {
		if (bytes[i] !== PNG_MAGIC[i]) return null;
	}
	return bytes;
}

const ALLOWED_FOOTER_TAGS = new Set(["a", "strong", "b", "em", "i", "span", "br", "p", "small", "u"]);
const VOID_FOOTER_TAGS = new Set(["br"]);

function sanitizeHrefAttr(raw) {
	const trimmed = raw.trim();
	if (!trimmed || /^javascript:/i.test(trimmed) || /^data:/i.test(trimmed) || /^vbscript:/i.test(trimmed)) return null;
	if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:") {
			return parsed.href;
		}
	} catch {
		return null;
	}
	return null;
}

function escapeHtmlAttr(value) {
	return String(value)
		.replace(/&/g, "&amp;")
		.replace(/"/g, "&quot;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

/**
 * Sanitize user-supplied footer HTML: allow basic formatting/links with optional hex color styles,
 * and strip scripts, event handlers, iframes, and unsafe protocols.
 */
export function sanitizeFooterHtml(raw) {
	if (typeof raw !== "string") return "";
	let html = raw.trim().slice(0, 1500);
	if (!html) return "";
	// Remove script/style/iframe/object blocks completely before tag pass.
	html = html.replace(/<\s*(script|style|iframe|object|embed|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
	html = html.replace(/<\s*(script|style|iframe|object|embed|svg|math)[^>]*\/?\s*>/gi, "");

	return html.replace(/<(\/?)\s*([a-zA-Z0-9-]+)([^>]*)>/g, (full, slash, rawTag, rawAttrs) => {
		const tag = rawTag.toLowerCase();
		if (!ALLOWED_FOOTER_TAGS.has(tag)) return "";
		if (slash) return VOID_FOOTER_TAGS.has(tag) ? "" : `</${tag}>`;
		if (VOID_FOOTER_TAGS.has(tag)) return `<${tag} />`;

		const attrs = [];
		const attrMatches = [...rawAttrs.matchAll(/([a-zA-Z0-9-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)];
		let hasBlankTarget = false;
		for (const match of attrMatches) {
			const attrName = match[1].toLowerCase();
			const attrVal = (match[2] ?? match[3] ?? match[4] ?? "").trim();
			if (attrName.startsWith("on")) continue;
			if (tag === "a" && attrName === "href") {
				const safeUrl = sanitizeHrefAttr(attrVal);
				if (safeUrl) attrs.push(`href="${escapeHtmlAttr(safeUrl)}"`);
			} else if (tag === "a" && attrName === "target" && attrVal === "_blank") {
				hasBlankTarget = true;
				attrs.push('target="_blank"');
			} else if (attrName === "style") {
				const colorMatch = attrVal.match(/(?:^|;)\s*color\s*:\s*(#[0-9a-fA-F]{3,8})\s*(?:;|$)/i);
				if (colorMatch) attrs.push(`style="color:${colorMatch[1]}"`);
			}
		}
		if (hasBlankTarget) attrs.push('rel="noopener noreferrer"');
		return attrs.length ? `<${tag} ${attrs.join(" ")}>` : `<${tag}>`;
	});
}

function sanitizeSocialValue(value) {
	if (typeof value !== "string") return "";
	const trimmed = value.trim().slice(0, 200);
	if (!trimmed) return "";
	if (/^https?:\/\//i.test(trimmed)) {
		try {
			const u = new URL(trimmed);
			return (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password ? u.href : "";
		} catch {
			return "";
		}
	}
	const clean = trimmed.replace(/^\/+/, "");
	return /^[a-zA-Z0-9._@/-]+$/.test(clean) && !clean.split("/").some((p) => p === "." || p === "..") ? clean : "";
}

export function normalizeAppearanceSettings(input, siteUrl) {
	if (!input || typeof input !== "object") return null;
	const downloadRaw = typeof input.downloadUrl === "string" ? input.downloadUrl.trim() : "";
	const downloadUrl = downloadRaw ? safeDownloadUrl(downloadRaw, siteUrl) : "";
	if (downloadRaw && !downloadUrl) return null;
	const downloadLabel = typeof input.downloadLabel === "string" ? input.downloadLabel.trim().slice(0, 32) : "";
	const logoMaxWidth = Number(input.logoMaxWidth ?? APPEARANCE_DEFAULTS.logoMaxWidth);
	const lightSurface = safeColor(input.lightSurface ?? APPEARANCE_DEFAULTS.lightSurface, "");
	const lightText = safeTextColor(input.lightText ?? APPEARANCE_DEFAULTS.lightText, lightSurface, "");
	const lightMutedText = safeColor(input.lightMutedText ?? APPEARANCE_DEFAULTS.lightMutedText, "");
	const lightBorder = safeColor(input.lightBorder ?? APPEARANCE_DEFAULTS.lightBorder, "");
	const darkSurface = safeColor(input.darkSurface ?? APPEARANCE_DEFAULTS.darkSurface, "");
	const darkText = safeTextColor(input.darkText ?? APPEARANCE_DEFAULTS.darkText, darkSurface, "");
	const darkMutedText = safeColor(input.darkMutedText ?? APPEARANCE_DEFAULTS.darkMutedText, "");
	const darkBorder = safeColor(input.darkBorder ?? APPEARANCE_DEFAULTS.darkBorder, "");
	if (!lightSurface || !lightText || !lightMutedText || !lightBorder || !darkSurface || !darkText || !darkMutedText || !darkBorder) return null;
	if (!Number.isInteger(logoMaxWidth) || logoMaxWidth < 80 || logoMaxWidth > 280) return null;

	const optionalColors = {};
	for (const key of OPTIONAL_COLOR_KEYS) {
		const c = safeOptionalColor(input[key] ?? APPEARANCE_DEFAULTS[key]);
		if (c === null) return null;
		optionalColors[key] = c;
	}

	const brandAccentColor = safeColor(input.brandAccentColor ?? APPEARANCE_DEFAULTS.brandAccentColor, "");
	const brandBadgeTextColor = safeColor(input.brandBadgeTextColor ?? APPEARANCE_DEFAULTS.brandBadgeTextColor, "");
	const brandHoverColor = safeColor(input.brandHoverColor ?? APPEARANCE_DEFAULTS.brandHoverColor, "");
	if (!brandAccentColor || !brandBadgeTextColor || !brandHoverColor) return null;

	const brandBadgeRaw = typeof input.brandBadgeText === "string" ? input.brandBadgeText.trim().slice(0, 4) : "";
	const brandBadgeText = brandBadgeRaw || APPEARANCE_DEFAULTS.brandBadgeText;
	const brandWordmarkText = typeof input.brandWordmarkText === "string"
		? input.brandWordmarkText.trim().slice(0, 18)
		: APPEARANCE_DEFAULTS.brandWordmarkText;
	const brandBox3Text = typeof input.brandBox3Text === "string"
		? input.brandBox3Text.trim().slice(0, 18)
		: APPEARANCE_DEFAULTS.brandBox3Text;

	const brandBadgeShape = normalizeBadgeShape(input.brandBadgeShape ?? APPEARANCE_DEFAULTS.brandBadgeShape);
	const brandWordmarkShape = normalizeBoxShape(input.brandWordmarkShape ?? APPEARANCE_DEFAULTS.brandWordmarkShape);
	const brandBox3Shape = normalizeBoxShape(input.brandBox3Shape ?? APPEARANCE_DEFAULTS.brandBox3Shape);
	const brandLogoOpacityRaw = Number(input.brandLogoOpacity ?? APPEARANCE_DEFAULTS.brandLogoOpacity);
	if (!Number.isInteger(brandLogoOpacityRaw) || brandLogoOpacityRaw < 10 || brandLogoOpacityRaw > 100) return null;
	const brandFaviconOpacityRaw = Number(input.brandFaviconOpacity ?? APPEARANCE_DEFAULTS.brandFaviconOpacity);
	if (!Number.isInteger(brandFaviconOpacityRaw) || brandFaviconOpacityRaw < 10 || brandFaviconOpacityRaw > 100) return null;

	const boxInts = {};
	for (const rule of BOX_INT_RULES) {
		const rawVal = Number(input[rule.key] ?? APPEARANCE_DEFAULTS[rule.key]);
		const validZero = rule.allowZero && rawVal === 0;
		if (!Number.isInteger(rawVal) || (!validZero && (rawVal < rule.min || rawVal > rule.max))) return null;
		boxInts[rule.key] = rawVal;
	}
	const siteFontPreset = normalizeFontPreset(input.siteFontPreset ?? APPEARANCE_DEFAULTS.siteFontPreset);
	const rawCustomFont = typeof input.customFontFamily === "string" ? input.customFontFamily.trim() : "";
	const customFontFamily = sanitizeFontFamily(rawCustomFont);
	if (rawCustomFont && !customFontFamily) return null;

	const archivePostsPerPageRaw = Number(input.archivePostsPerPage ?? APPEARANCE_DEFAULTS.archivePostsPerPage);
	if (!Number.isInteger(archivePostsPerPageRaw) || archivePostsPerPageRaw < 4 || archivePostsPerPageRaw > 30) return null;

	const archiveHeadingRaw = typeof input.archiveHeading === "string" ? input.archiveHeading.trim().slice(0, 60) : "";
	const archiveSubtitleRaw = typeof input.archiveSubtitle === "string" ? input.archiveSubtitle.trim().slice(0, 200) : "";

	const footerAlign = FOOTER_ALIGNS.includes(input.footerAlign) ? input.footerAlign : APPEARANCE_DEFAULTS.footerAlign;
	const footerLayout = FOOTER_LAYOUTS.includes(input.footerLayout) ? input.footerLayout : APPEARANCE_DEFAULTS.footerLayout;
	const footerPagesStyle = FOOTER_PAGE_STYLES.includes(input.footerPagesStyle) ? input.footerPagesStyle : APPEARANCE_DEFAULTS.footerPagesStyle;
	const footerOrder = FOOTER_ORDERS.includes(input.footerOrder) ? input.footerOrder : APPEARANCE_DEFAULTS.footerOrder;
	const footerCustomHtml = sanitizeFooterHtml(input.footerCustomHtml ?? APPEARANCE_DEFAULTS.footerCustomHtml);
	const navItemShape = NAV_ITEM_SHAPES.includes(input.navItemShape) ? input.navItemShape : APPEARANCE_DEFAULTS.navItemShape;
	const navFillStyle = NAV_FILL_STYLES.includes(input.navFillStyle) ? input.navFillStyle : APPEARANCE_DEFAULTS.navFillStyle;
	const navTintOpacityRaw = Number(input.navTintOpacity ?? APPEARANCE_DEFAULTS.navTintOpacity);
	if (!Number.isInteger(navTintOpacityRaw) || navTintOpacityRaw < 5 || navTintOpacityRaw > 100) return null;
	const footerLogoMaxWidthRaw = Number(input.footerLogoMaxWidth ?? APPEARANCE_DEFAULTS.footerLogoMaxWidth);
	if (!Number.isInteger(footerLogoMaxWidthRaw) || footerLogoMaxWidthRaw < 60 || footerLogoMaxWidthRaw > 240) return null;
	const pagesPlacement = PAGES_PLACEMENTS.includes(input.pagesPlacement) ? input.pagesPlacement : APPEARANCE_DEFAULTS.pagesPlacement;
	const headerPagesPosition = HEADER_PAGES_POSITIONS.includes(input.headerPagesPosition) ? input.headerPagesPosition : APPEARANCE_DEFAULTS.headerPagesPosition;
	const footerPagesPosition = FOOTER_PAGES_POSITIONS.includes(input.footerPagesPosition) ? input.footerPagesPosition : APPEARANCE_DEFAULTS.footerPagesPosition;
	const authorAvatarLetterCountRaw = Number(input.authorAvatarLetterCount ?? APPEARANCE_DEFAULTS.authorAvatarLetterCount);
	if (!Number.isInteger(authorAvatarLetterCountRaw) || authorAvatarLetterCountRaw < 1 || authorAvatarLetterCountRaw > 3) return null;
	const authorAvatarShape = AUTHOR_AVATAR_SHAPES.includes(input.authorAvatarShape) ? input.authorAvatarShape : APPEARANCE_DEFAULTS.authorAvatarShape;
	const authorNameShape = AUTHOR_NAME_SHAPES.includes(input.authorNameShape) ? input.authorNameShape : APPEARANCE_DEFAULTS.authorNameShape;
	const authorBox3Text = typeof input.authorBox3Text === "string" ? input.authorBox3Text.trim().slice(0, 24) : "";
	const authorBox3Shape = AUTHOR_BOX3_SHAPES.includes(input.authorBox3Shape) ? input.authorBox3Shape : APPEARANCE_DEFAULTS.authorBox3Shape;
	const faviconPackShape = PACK_MASK_SHAPES.includes(input.faviconPackShape) ? input.faviconPackShape : APPEARANCE_DEFAULTS.faviconPackShape;
	const newsletterInputSize = NEWSLETTER_CONTROL_SIZES.includes(input.newsletterInputSize) ? input.newsletterInputSize : APPEARANCE_DEFAULTS.newsletterInputSize;
	const newsletterInputWidthRaw = Number(input.newsletterInputWidth ?? APPEARANCE_DEFAULTS.newsletterInputWidth);
	if (!Number.isInteger(newsletterInputWidthRaw) || newsletterInputWidthRaw < 50 || newsletterInputWidthRaw > 100) return null;
	const newsletterInputFillStyle = NEWSLETTER_INPUT_FILLS.includes(input.newsletterInputFillStyle) ? input.newsletterInputFillStyle : APPEARANCE_DEFAULTS.newsletterInputFillStyle;
	const newsletterInputOpacityRaw = Number(input.newsletterInputOpacity ?? APPEARANCE_DEFAULTS.newsletterInputOpacity);
	if (!Number.isInteger(newsletterInputOpacityRaw) || newsletterInputOpacityRaw < 5 || newsletterInputOpacityRaw > 90) return null;
	const newsletterInputShape = NEWSLETTER_SHAPES.includes(input.newsletterInputShape) ? input.newsletterInputShape : APPEARANCE_DEFAULTS.newsletterInputShape;
	const newsletterButtonSize = NEWSLETTER_CONTROL_SIZES.includes(input.newsletterButtonSize) ? input.newsletterButtonSize : APPEARANCE_DEFAULTS.newsletterButtonSize;
	const newsletterButtonWidth = NEWSLETTER_BUTTON_WIDTHS.includes(input.newsletterButtonWidth) ? input.newsletterButtonWidth : APPEARANCE_DEFAULTS.newsletterButtonWidth;
	const newsletterButtonFillStyle = NEWSLETTER_BUTTON_FILLS.includes(input.newsletterButtonFillStyle) ? input.newsletterButtonFillStyle : APPEARANCE_DEFAULTS.newsletterButtonFillStyle;
	const newsletterButtonOpacityRaw = Number(input.newsletterButtonOpacity ?? APPEARANCE_DEFAULTS.newsletterButtonOpacity);
	if (!Number.isInteger(newsletterButtonOpacityRaw) || newsletterButtonOpacityRaw < 5 || newsletterButtonOpacityRaw > 90) return null;
	const newsletterButtonShape = NEWSLETTER_SHAPES.includes(input.newsletterButtonShape) ? input.newsletterButtonShape : APPEARANCE_DEFAULTS.newsletterButtonShape;
	const globalButtonFillStyle = GLOBAL_BUTTON_FILLS.includes(input.globalButtonFillStyle) ? input.globalButtonFillStyle : APPEARANCE_DEFAULTS.globalButtonFillStyle;
	const globalButtonShape = GLOBAL_BUTTON_SHAPES.includes(input.globalButtonShape) ? input.globalButtonShape : APPEARANCE_DEFAULTS.globalButtonShape;
	const scrollButtonMode = SCROLL_BUTTON_MODES.includes(input.scrollButtonMode) ? input.scrollButtonMode : APPEARANCE_DEFAULTS.scrollButtonMode;
	const scrollButtonPosition = SCROLL_BUTTON_POSITIONS.includes(input.scrollButtonPosition) ? input.scrollButtonPosition : APPEARANCE_DEFAULTS.scrollButtonPosition;
	const scrollButtonShape = SCROLL_BUTTON_SHAPES.includes(input.scrollButtonShape) ? input.scrollButtonShape : APPEARANCE_DEFAULTS.scrollButtonShape;
	const scrollButtonSize = SCROLL_BUTTON_SIZES.includes(input.scrollButtonSize) ? input.scrollButtonSize : APPEARANCE_DEFAULTS.scrollButtonSize;
	const scrollBehavior = SCROLL_BEHAVIORS.includes(input.scrollBehavior) ? input.scrollBehavior : APPEARANCE_DEFAULTS.scrollBehavior;
	const scrollbarWidthStyle = SCROLLBAR_WIDTH_STYLES.includes(input.scrollbarWidthStyle) ? input.scrollbarWidthStyle : APPEARANCE_DEFAULTS.scrollbarWidthStyle;
	const rawSiteLanguage = typeof input.siteLanguage === "string" ? input.siteLanguage.trim() : "";
	const siteLanguage = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/.test(rawSiteLanguage)
		? rawSiteLanguage
		: APPEARANCE_DEFAULTS.siteLanguage;
	const dateFormatStyle = DATE_FORMAT_STYLES.includes(input.dateFormatStyle) ? input.dateFormatStyle : APPEARANCE_DEFAULTS.dateFormatStyle;
	const siteMetaDescription = typeof input.siteMetaDescription === "string" ? input.siteMetaDescription.trim().slice(0, 300) : "";
	const rawSeparator = typeof input.seoTitleSeparator === "string" ? input.seoTitleSeparator.trim() : "";
	const seoTitleSeparator = SEO_TITLE_SEPARATORS.includes(rawSeparator) ? rawSeparator : APPEARANCE_DEFAULTS.seoTitleSeparator;
	const seoDefaultRobots = SEO_ROBOTS_OPTIONS.includes(input.seoDefaultRobots) ? input.seoDefaultRobots : APPEARANCE_DEFAULTS.seoDefaultRobots;
	const rawOgImage = input.seoDefaultOgImageUrl;
	let seoDefaultOgImageUrl = "";
	if (rawOgImage !== undefined && rawOgImage !== "") {
		const cleanOg = safeAssetUrl(rawOgImage, siteUrl);
		if (!cleanOg) return null;
		seoDefaultOgImageUrl = cleanOg;
	}
	const seoTwitterCardType = SEO_TWITTER_CARDS.includes(input.seoTwitterCardType) ? input.seoTwitterCardType : APPEARANCE_DEFAULTS.seoTwitterCardType;
	const seoSchemaOrgType = SEO_SCHEMA_TYPES.includes(input.seoSchemaOrgType) ? input.seoSchemaOrgType : APPEARANCE_DEFAULTS.seoSchemaOrgType;
	const readingWordsPerMinuteRaw = Number(input.readingWordsPerMinute ?? APPEARANCE_DEFAULTS.readingWordsPerMinute);
	if (!Number.isInteger(readingWordsPerMinuteRaw) || readingWordsPerMinuteRaw < 120 || readingWordsPerMinuteRaw > 350) return null;
	const rssItemLimitRaw = Number(input.rssItemLimit ?? APPEARANCE_DEFAULTS.rssItemLimit);
	if (!Number.isInteger(rssItemLimitRaw) || rssItemLimitRaw < 5 || rssItemLimitRaw > 50) return null;
	const seoPostTitleTemplate = typeof input.seoPostTitleTemplate === "string" ? input.seoPostTitleTemplate.trim().slice(0, 120) : "";
	const seoCategoryTitleTemplate = typeof input.seoCategoryTitleTemplate === "string" ? input.seoCategoryTitleTemplate.trim().slice(0, 120) : "";
	const seoTagTitleTemplate = typeof input.seoTagTitleTemplate === "string" ? input.seoTagTitleTemplate.trim().slice(0, 120) : "";
	const seoArchiveTitleTemplate = typeof input.seoArchiveTitleTemplate === "string" ? input.seoArchiveTitleTemplate.trim().slice(0, 120) : "";
	const seoArticleSchemaType = SEO_ARTICLE_SCHEMA_TYPES.includes(input.seoArticleSchemaType)
		? input.seoArticleSchemaType
		: APPEARANCE_DEFAULTS.seoArticleSchemaType;
	const seoRssFooterHtml = sanitizeFooterHtml(input.seoRssFooterHtml ?? APPEARANCE_DEFAULTS.seoRssFooterHtml);

	const normalized = {
		downloadUrl,
		downloadLabel: downloadLabel || APPEARANCE_DEFAULTS.downloadLabel,
		logoMaxWidth,
		lightSurface,
		lightText,
		lightMutedText,
		lightBorder,
		darkSurface,
		darkText,
		darkMutedText,
		darkBorder,
		...optionalColors,
		...boxInts,
		siteFontPreset,
		customFontFamily,
		brandBadgeShape,
		brandBadgeText,
		brandWordmarkText,
		brandWordmarkShape,
		brandBox3Text,
		brandBox3Shape,
		brandAccentColor,
		brandBadgeTextColor,
		brandHoverColor,
		brandLogoOpacity: brandLogoOpacityRaw,
		brandFaviconOpacity: brandFaviconOpacityRaw,
		archiveHeading: archiveHeadingRaw || APPEARANCE_DEFAULTS.archiveHeading,
		archiveSubtitle: archiveSubtitleRaw || APPEARANCE_DEFAULTS.archiveSubtitle,
		archivePostsPerPage: archivePostsPerPageRaw,
		footerCustomHtml,
		footerAlign,
		footerLayout,
		footerPagesStyle,
		footerOrder,
		navItemShape,
		navFillStyle,
		navTintOpacity: navTintOpacityRaw,
		footerLogoMaxWidth: footerLogoMaxWidthRaw,
		pagesPlacement,
		headerPagesPosition,
		footerPagesPosition,
		authorAvatarLetterCount: authorAvatarLetterCountRaw,
		authorAvatarShape,
		authorNameShape,
		authorBox3Text,
		authorBox3Shape,
		faviconPackShape,
		newsletterInputSize,
		newsletterInputWidth: newsletterInputWidthRaw,
		newsletterInputFillStyle,
		newsletterInputOpacity: newsletterInputOpacityRaw,
		newsletterInputShape,
		newsletterButtonSize,
		newsletterButtonWidth,
		newsletterButtonFillStyle,
		newsletterButtonOpacity: newsletterButtonOpacityRaw,
		newsletterButtonShape,
		globalButtonFillStyle,
		globalButtonShape,
		scrollButtonMode,
		scrollButtonPosition,
		scrollButtonShape,
		scrollButtonSize,
		scrollBehavior,
		scrollbarWidthStyle,
		siteLanguage,
		dateFormatStyle,
		siteMetaDescription,
		seoTitleSeparator,
		seoDefaultRobots,
		seoDefaultOgImageUrl,
		seoTwitterCardType,
		seoSchemaOrgType,
		readingWordsPerMinute: readingWordsPerMinuteRaw,
		rssItemLimit: rssItemLimitRaw,
		seoPostTitleTemplate,
		seoCategoryTitleTemplate,
		seoTagTitleTemplate,
		seoArchiveTitleTemplate,
		seoArticleSchemaType,
		seoRssFooterHtml,
	};

	for (const key of PACK_ASSET_KEYS) {
		const rawAsset = input[key];
		if (rawAsset === undefined || rawAsset === "") {
			normalized[key] = "";
		} else {
			const cleanAsset = safeAssetUrl(rawAsset, siteUrl);
			if (!cleanAsset) return null;
			normalized[key] = cleanAsset;
		}
	}

	for (const { key, max } of NEWSLETTER_TEXT_KEYS) {
		const rawText = typeof input[key] === "string" ? input[key].trim().slice(0, max) : "";
		normalized[key] = rawText || APPEARANCE_DEFAULTS[key];
	}

	for (const key of FONT_FIELD_KEYS) {
		const rawFont = typeof input[key] === "string" ? input[key].trim() : "";
		const cleanFont = sanitizeFontFamily(rawFont);
		if (rawFont && !cleanFont) return null;
		normalized[key] = cleanFont;
	}

	for (const key of SOCIAL_SETTING_KEYS) {
		normalized[key] = sanitizeSocialValue(input[key] ?? APPEARANCE_DEFAULTS[key]);
	}

	for (const key of THEME_BOOLEAN_KEYS) {
		const rawVal = input[key];
		if (rawVal === undefined) {
			normalized[key] = APPEARANCE_DEFAULTS[key];
		} else if (typeof rawVal === "boolean") {
			normalized[key] = rawVal;
		} else {
			return null;
		}
	}

	return normalized;
}

export const HOMEPAGE_SECTION_LAYOUTS = ["grid-3", "grid-2", "list"];
export const HOMEPAGE_SECTION_KINDS = ["builtin", "custom", "category", "editorial", "tag", "latest", "popular"];

export const HOMEPAGE_MODULE_IDS = [
	"featured",
	"visual-stories",
	"latest",
	"popular",
	"topic-ai",
	"topic-cybersecurity",
	"topic-software",
	"topic-cloud",
	"topic-hardware",
	"topic-internet",
	"topic-digital-policy",
	"editorial-analysis",
	"editorial-reviews",
	"editorial-guides",
	"editorial-explainers",
	"custom-html",
	"newsletter",
];

const DYNAMIC_HOMEPAGE_ID = /^(?:cat|col|tag|sec):[a-z0-9][a-z0-9-]{0,63}$/;

export function isValidHomepageModuleId(id) {
	return typeof id === "string" && (HOMEPAGE_MODULE_IDS.includes(id) || DYNAMIC_HOMEPAGE_ID.test(id));
}

export function safeHomepageHref(value) {
	if (typeof value !== "string") return "";
	const trimmed = value.trim().slice(0, 240);
	if (!trimmed) return "";
	if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !/[\r\n\0]/.test(trimmed)) return trimmed;
	if (trimmed.startsWith("#") && /^#[a-zA-Z0-9_-]{1,80}$/.test(trimmed)) return trimmed;
	try {
		const parsed = new URL(trimmed);
		return (parsed.protocol === "https:" || parsed.protocol === "http:") && !parsed.username && !parsed.password
			? parsed.href
			: "";
	} catch {
		return "";
	}
}

export function getHomepageSectionDefaultLimit(id, kind = "builtin") {
	if (id === "featured" || id === "custom-html" || id === "newsletter" || kind === "custom") return 1;
	if (id === "visual-stories") return 8;
	if (id === "latest" || id === "popular" || kind === "latest" || kind === "popular") return 6;
	return 3;
}

function inferHomepageSectionKind(id, rawKind) {
	if (HOMEPAGE_SECTION_KINDS.includes(rawKind)) return rawKind;
	if (id === "custom-html" || id.startsWith("sec:")) return "custom";
	if (id.startsWith("cat:")) return "category";
	if (id.startsWith("col:")) return "editorial";
	if (id.startsWith("tag:")) return "tag";
	return "builtin";
}

function defaultSourceSlug(id) {
	const colon = id.indexOf(":");
	return colon > 0 ? id.slice(colon + 1) : "";
}

export function normalizeHomepageSectionConfig(id, value) {
	const raw = value && typeof value === "object" ? value : {};
	const kind = inferHomepageSectionKind(id, raw.kind);
	const defaultLimit = getHomepageSectionDefaultLimit(id, kind);
	const rawSlug = typeof raw.sourceSlug === "string" ? raw.sourceSlug.trim().toLowerCase() : "";
	const sourceSlug = /^[a-z0-9][a-z0-9-]{0,63}$/.test(rawSlug) ? rawSlug : defaultSourceSlug(id);
	const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 80) : "";
	const subtitle = typeof raw.subtitle === "string" ? raw.subtitle.trim().slice(0, 160) : "";
	const ctaLabel = typeof raw.ctaLabel === "string" ? raw.ctaLabel.trim().slice(0, 40) : "";
	const ctaHref = safeHomepageHref(raw.ctaHref);
	const rawLimit = Number(raw.limit);
	const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 12 ? rawLimit : defaultLimit;
	const layout = HOMEPAGE_SECTION_LAYOUTS.includes(raw.layout) ? raw.layout : "grid-3";
	const showTags = typeof raw.showTags === "boolean" ? raw.showTags : true;
	const customHtml =
		id === "custom-html" || kind === "custom" ? sanitizeFooterHtml(raw.customHtml ?? "") : "";
	const syncToMenu = raw.syncToMenu === true;
	const menuLabel = typeof raw.menuLabel === "string" ? raw.menuLabel.trim().slice(0, 40) : "";
	const menuPosition = raw.menuPosition === "start" ? "start" : "end";
	return {
		kind,
		sourceSlug,
		title,
		subtitle,
		ctaLabel,
		ctaHref,
		limit,
		layout,
		showTags,
		customHtml,
		syncToMenu,
		menuLabel,
		menuPosition,
	};
}

export function normalizeHomepageModules(value) {
	const defaultEnabled = Object.fromEntries(
		HOMEPAGE_MODULE_IDS.map((id) => [id, id !== "custom-html"]),
	);
	const defaultSections = Object.fromEntries(
		HOMEPAGE_MODULE_IDS.map((id) => [id, normalizeHomepageSectionConfig(id, null)]),
	);
	const defaults = {
		enabled: defaultEnabled,
		order: [...HOMEPAGE_MODULE_IDS],
		deleted: [],
		autoSyncCategories: true,
		sections: defaultSections,
	};
	if (!value || typeof value !== "object") return defaults;
	const rawDeleted = Array.isArray(value.deleted)
		? [...new Set(value.deleted.filter((id) => isValidHomepageModuleId(id) && !id.startsWith("sec:")))]
		: [];
	const deletedSet = new Set(rawDeleted);
	const rawEnabled = value.enabled && typeof value.enabled === "object" ? value.enabled : {};
	const rawSections = value.sections && typeof value.sections === "object" ? value.sections : {};
	const rawOrder = Array.isArray(value.order)
		? [...new Set(value.order.filter((id) => isValidHomepageModuleId(id) && !deletedSet.has(id)))]
		: [];
	const dynamicIds = [
		...rawOrder.filter((id) => DYNAMIC_HOMEPAGE_ID.test(id)),
		...Object.keys(rawEnabled).filter((id) => DYNAMIC_HOMEPAGE_ID.test(id) && !deletedSet.has(id) && rawOrder.includes(id)),
		...Object.keys(rawSections).filter((id) => DYNAMIC_HOMEPAGE_ID.test(id) && !deletedSet.has(id) && !id.startsWith("sec:")),
	];
	const remainingBuiltins = HOMEPAGE_MODULE_IDS.filter((id) => !deletedSet.has(id));
	const allIds = [...new Set([...remainingBuiltins, ...dynamicIds])];
	const enabled = Object.fromEntries(
		allIds.map((id) => [id, id === "custom-html" ? rawEnabled[id] === true : rawEnabled[id] !== false]),
	);
	const order = [...new Set([...rawOrder.filter((id) => allIds.includes(id)), ...allIds.filter((id) => !rawOrder.includes(id))])];
	const sections = Object.fromEntries(
		allIds.map((id) => [id, normalizeHomepageSectionConfig(id, rawSections[id])]),
	);
	const autoSyncCategories = value.autoSyncCategories !== false;
	return { enabled, order, deleted: rawDeleted, autoSyncCategories, sections };
}

export function normalizePostSeoOverride(raw) {
	const src = raw && typeof raw === "object" ? raw : {};
	const canonicalRaw = typeof src.canonicalUrl === "string" ? src.canonicalUrl.trim().slice(0, 240) : "";
	let canonicalUrl = "";
	if (canonicalRaw.startsWith("/") && !canonicalRaw.startsWith("//")) {
		canonicalUrl = canonicalRaw;
	} else if (canonicalRaw) {
		try {
			const parsed = new URL(canonicalRaw);
			if (parsed.protocol === "https:" || parsed.protocol === "http:") canonicalUrl = parsed.href;
		} catch {
			canonicalUrl = "";
		}
	}
	return {
		focusKeyphrase: typeof src.focusKeyphrase === "string" ? src.focusKeyphrase.trim().slice(0, 80) : "",
		synonyms: typeof src.synonyms === "string" ? src.synonyms.trim().slice(0, 240) : "",
		seoTitle: typeof src.seoTitle === "string" ? src.seoTitle.trim().slice(0, 120) : "",
		metaDescription: typeof src.metaDescription === "string" ? src.metaDescription.trim().slice(0, 240) : "",
		canonicalUrl,
		cornerstone: src.cornerstone === true,
		noindex: src.noindex === true,
		ogTitle: typeof src.ogTitle === "string" ? src.ogTitle.trim().slice(0, 120) : "",
		ogDescription: typeof src.ogDescription === "string" ? src.ogDescription.trim().slice(0, 240) : "",
	};
}

export const GA4_MEASUREMENT_ID_RE = /^G-[A-Z0-9]{4,20}$/i;
export const GTM_CONTAINER_ID_RE = /^GTM-[A-Z0-9]{5,12}$/i;

export const DEFAULT_ANALYTICS_CONSENT_SETTINGS = Object.freeze({
	enabled: false,
	measurementId: "",
	gtmEnabled: false,
	gtmContainerId: "",
	consentModeV2Enabled: true,
	consentBannerEnabled: false,
	consentBannerTitle: "Privacy & Cookie Preferences",
	consentBannerBody: "We use essential storage for site functionality and optional analytics cookies to understand readership without slowing down your experience.",
	consentAcceptLabel: "Accept All",
	consentRejectLabel: "Reject Non-Essential",
	consentCustomizeLabel: "Customize",
	consentPrivacyPolicyPath: "/privacy",
});

function cleanPlainText(value, fallback, maxLen) {
	if (typeof value !== "string") return fallback;
	const cleaned = value.replace(/[\r\n\0<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLen);
	return cleaned || fallback;
}

/** Validate GA4, Google Tag Manager (GTM), and Built-in Cookie Consent Banner settings. */
export function normalizeAnalyticsAndConsentSettings(raw) {
	const src = raw && typeof raw === "object" ? raw : {};
	const enabled = src.enabled === true;
	const measurementId = typeof src.measurementId === "string" ? src.measurementId.trim().toUpperCase() : "";
	if (measurementId && !GA4_MEASUREMENT_ID_RE.test(measurementId)) {
		return { ok: false, code: "INVALID_MEASUREMENT_ID" };
	}
	if (enabled && !measurementId) {
		return { ok: false, code: "MEASUREMENT_ID_REQUIRED" };
	}

	const gtmEnabled = src.gtmEnabled === true;
	const gtmContainerId = typeof src.gtmContainerId === "string" ? src.gtmContainerId.trim().toUpperCase() : "";
	if (gtmContainerId && !GTM_CONTAINER_ID_RE.test(gtmContainerId)) {
		return { ok: false, code: "INVALID_GTM_ID" };
	}
	if (gtmEnabled && !gtmContainerId) {
		return { ok: false, code: "GTM_ID_REQUIRED" };
	}

	const rawPrivacy = typeof src.consentPrivacyPolicyPath === "string" ? src.consentPrivacyPolicyPath.trim() : "";
	const safePrivacy = rawPrivacy ? safeHomepageHref(rawPrivacy) : DEFAULT_ANALYTICS_CONSENT_SETTINGS.consentPrivacyPolicyPath;
	if (rawPrivacy && !safePrivacy) {
		return { ok: false, code: "INVALID_PRIVACY_URL" };
	}

	return {
		ok: true,
		value: {
			enabled,
			measurementId,
			gtmEnabled,
			gtmContainerId,
			consentModeV2Enabled: src.consentModeV2Enabled !== false,
			consentBannerEnabled: src.consentBannerEnabled === true,
			consentBannerTitle: cleanPlainText(src.consentBannerTitle, DEFAULT_ANALYTICS_CONSENT_SETTINGS.consentBannerTitle, 80),
			consentBannerBody: cleanPlainText(src.consentBannerBody, DEFAULT_ANALYTICS_CONSENT_SETTINGS.consentBannerBody, 280),
			consentAcceptLabel: cleanPlainText(src.consentAcceptLabel, DEFAULT_ANALYTICS_CONSENT_SETTINGS.consentAcceptLabel, 32),
			consentRejectLabel: cleanPlainText(src.consentRejectLabel, DEFAULT_ANALYTICS_CONSENT_SETTINGS.consentRejectLabel, 32),
			consentCustomizeLabel: cleanPlainText(src.consentCustomizeLabel, DEFAULT_ANALYTICS_CONSENT_SETTINGS.consentCustomizeLabel, 24),
			consentPrivacyPolicyPath: safePrivacy,
		},
	};
}

export const DEFAULT_ADMIN_THEME_CONFIG = Object.freeze({
	enabled: true,
	syncFrontendColors: true,
	accentColor: "",
	hoverColor: "",
	lightSurface: "",
	lightText: "",
	lightBorder: "",
	darkSurface: "",
	darkText: "",
	darkBorder: "",
	syncSidebarLogo: true,
	sidebarLogoMaxWidth: 170,
	sidebarLogoOpacity: 100,
	syncFavicon: true,
	syncBrowserTabColor: true,
	tabColor: "",
	tabOpacity: 100,
	syncAuthorAvatars: true,
	authorAvatarShape: "inherit",
	authorAvatarBgColor: "",
	authorAvatarTextColor: "",
	authorAvatarOpacity: 100,
	authorAvatarLetterCount: 0,
	syncAuthorNames: true,
	authorNameColor: "",
	authorNameOpacity: 100,
	authorNameFontFamily: "",
	authorAvatarFontFamily: "",
	recolorSwitchesAndBadges: true,
	liquidGlassMode: "inherit",
	glassOpacity: 82,
	buttonFillMode: "inherit",
	buttonShapeMode: "inherit",
	buttonBgColor: "",
	buttonTextColor: "",
	buttonOpacity: 0,
	navShapeMode: "inherit",
	navBgColor: "",
	navActiveTextColor: "",
	navTintOpacity: 0,
	bodyFontFamily: "",
	headingFontFamily: "",
	headerFontFamily: "",
	scrollbarMode: "inherit",
	scrollbarColor: "",
	scrollbarOpacity: 0,
	scrollProgressMode: "inherit",
	scrollProgressColor: "",
	scrollProgressOpacity: 0,
	scrollProgressHeight: 0,
	customCss: "",
});

function optHex(val) {
	if (typeof val !== "string") return "";
	const clean = val.trim();
	return HEX_COLOR.test(clean) ? clean.toUpperCase() : "";
}

function clampIntRange(val, min, max, fallback) {
	if (val === "" || val === null || val === undefined) return fallback;
	const n = Number(val);
	if (!Number.isFinite(n)) return fallback;
	return Math.max(min, Math.min(max, Math.round(n)));
}

function pickOne(val, allowed, fallback) {
	return typeof val === "string" && allowed.includes(val) ? val : fallback;
}

export function sanitizeAdminCustomCss(raw) {
	if (typeof raw !== "string") return "";
	return raw
		.replace(/<\/?style\b[^>]*>/gi, "")
		.replace(/@import\b[^;]*;?/gi, "")
		.replace(/javascript\s*:/gi, "")
		.replace(/expression\s*\(/gi, "")
		.trim()
		.slice(0, 4000);
}

/** Normalize & validate MRKRN Studio's full EmDash Admin Theme settings. */
export function normalizeAdminThemeConfig(raw) {
	const src = raw && typeof raw === "object" ? raw : {};
	return {
		enabled: src.enabled !== false,
		syncFrontendColors: src.syncFrontendColors !== false,
		accentColor: optHex(src.accentColor),
		hoverColor: optHex(src.hoverColor),
		lightSurface: optHex(src.lightSurface),
		lightText: optHex(src.lightText),
		lightBorder: optHex(src.lightBorder),
		darkSurface: optHex(src.darkSurface),
		darkText: optHex(src.darkText),
		darkBorder: optHex(src.darkBorder),
		syncSidebarLogo: src.syncSidebarLogo !== false,
		sidebarLogoMaxWidth: clampIntRange(src.sidebarLogoMaxWidth, 90, 220, DEFAULT_ADMIN_THEME_CONFIG.sidebarLogoMaxWidth),
		sidebarLogoOpacity: clampIntRange(src.sidebarLogoOpacity, 20, 100, DEFAULT_ADMIN_THEME_CONFIG.sidebarLogoOpacity),
		syncFavicon: src.syncFavicon !== false,
		syncBrowserTabColor: src.syncBrowserTabColor !== false,
		tabColor: optHex(src.tabColor),
		tabOpacity: clampIntRange(src.tabOpacity, 20, 100, DEFAULT_ADMIN_THEME_CONFIG.tabOpacity),
		syncAuthorAvatars: src.syncAuthorAvatars !== false,
		authorAvatarShape: pickOne(src.authorAvatarShape, ["inherit", ...AUTHOR_AVATAR_SHAPES], "inherit"),
		authorAvatarBgColor: optHex(src.authorAvatarBgColor),
		authorAvatarTextColor: optHex(src.authorAvatarTextColor),
		authorAvatarOpacity: clampIntRange(src.authorAvatarOpacity, 20, 100, DEFAULT_ADMIN_THEME_CONFIG.authorAvatarOpacity),
		authorAvatarLetterCount: clampIntRange(src.authorAvatarLetterCount, 0, 3, 0),
		syncAuthorNames: src.syncAuthorNames !== false,
		authorNameColor: optHex(src.authorNameColor),
		authorNameOpacity: clampIntRange(src.authorNameOpacity, 20, 100, DEFAULT_ADMIN_THEME_CONFIG.authorNameOpacity),
		authorNameFontFamily: sanitizeFontFamily(src.authorNameFontFamily),
		authorAvatarFontFamily: sanitizeFontFamily(src.authorAvatarFontFamily),
		recolorSwitchesAndBadges: src.recolorSwitchesAndBadges !== false,
		liquidGlassMode: pickOne(src.liquidGlassMode, ["inherit", "on", "off"], "inherit"),
		glassOpacity: clampIntRange(src.glassOpacity, 50, 100, DEFAULT_ADMIN_THEME_CONFIG.glassOpacity),
		buttonFillMode: pickOne(src.buttonFillMode, ["inherit", "solid", "semi", "outline", "glass"], "inherit"),
		buttonShapeMode: pickOne(src.buttonShapeMode, ["inherit", ...GLOBAL_BUTTON_SHAPES], "inherit"),
		buttonBgColor: optHex(src.buttonBgColor),
		buttonTextColor: optHex(src.buttonTextColor),
		buttonOpacity: Number(src.buttonOpacity) === 0 ? 0 : clampIntRange(src.buttonOpacity, 10, 100, 0),
		navShapeMode: pickOne(src.navShapeMode, ["inherit", ...NAV_ITEM_SHAPES], "inherit"),
		navBgColor: optHex(src.navBgColor),
		navActiveTextColor: optHex(src.navActiveTextColor),
		navTintOpacity: Number(src.navTintOpacity) === 0 ? 0 : clampIntRange(src.navTintOpacity, 5, 100, 0),
		bodyFontFamily: sanitizeFontFamily(src.bodyFontFamily),
		headingFontFamily: sanitizeFontFamily(src.headingFontFamily),
		headerFontFamily: sanitizeFontFamily(src.headerFontFamily),
		scrollbarMode: pickOne(src.scrollbarMode, ["inherit", "auto", "thin", "none"], "inherit"),
		scrollbarColor: optHex(src.scrollbarColor),
		scrollbarOpacity: Number(src.scrollbarOpacity) === 0 ? 0 : clampIntRange(src.scrollbarOpacity, 15, 100, 0),
		scrollProgressMode: pickOne(src.scrollProgressMode, ["inherit", "on", "off"], "inherit"),
		scrollProgressColor: optHex(src.scrollProgressColor),
		scrollProgressOpacity: Number(src.scrollProgressOpacity) === 0 ? 0 : clampIntRange(src.scrollProgressOpacity, 10, 100, 0),
		scrollProgressHeight: Number(src.scrollProgressHeight) === 0 ? 0 : clampIntRange(src.scrollProgressHeight, 2, 8, 0),
		customCss: sanitizeAdminCustomCss(src.customCss),
	};
}
