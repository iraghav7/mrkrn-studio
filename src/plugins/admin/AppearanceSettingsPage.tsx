import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import {
	BRAND_BADGE_SHAPES,
	CURATED_FONT_OPTIONS,
	SITE_FONT_PRESETS,
	buildGoogleFontsStylesheetUrl,
	getAuthorAvatarInitials,
	getLogoFontStacks,
	getLogoGeometry,
	resolveNoShapeTextColor,
	splitTitleToBrandParts,
	type BadgeShapeElement,
} from "../../utils/brand-svg.mjs";
import {
	APPEARANCE_DEFAULTS,
	AUTHOR_AVATAR_SHAPES,
	AUTHOR_BOX3_SHAPES,
	AUTHOR_NAME_SHAPES,
	FOOTER_ALIGNS,
	FOOTER_LAYOUTS,
	FOOTER_ORDERS,
	FOOTER_PAGES_POSITIONS,
	FOOTER_PAGE_STYLES,
	GLOBAL_BUTTON_FILLS,
	GLOBAL_BUTTON_SHAPES,
	HEADER_PAGES_POSITIONS,
	LOGO_BOX_SHAPES,
	NAV_FILL_STYLES,
	NAV_ITEM_SHAPES,
	NEWSLETTER_BUTTON_FILLS,
	NEWSLETTER_BUTTON_WIDTHS,
	NEWSLETTER_CONTROL_SIZES,
	NEWSLETTER_INPUT_FILLS,
	NEWSLETTER_SHAPES,
	PACK_MASK_SHAPES,
	PAGES_PLACEMENTS,
	SCROLLBAR_WIDTH_STYLES,
	SCROLL_BEHAVIORS,
	SCROLL_BUTTON_MODES,
	SCROLL_BUTTON_POSITIONS,
	SCROLL_BUTTON_SHAPES,
	SCROLL_BUTTON_SIZES,
	formatThemeColorWithOpacity,
	type ThemeAppearanceSettings,
} from "../../utils/theme-settings.mjs";
import { generateBrandPackFromFile, generateFaviconPackFromFile, generateLogoOnlyFromFile, generateSeoOgImageFromFile } from "../../utils/brand-pack";
import {
	DEFAULT_SITE_SETTINGS_DRAFT,
	SeoSettingsPanel,
	SiteSettingsFormattingPanel,
	type EmDashSiteSettingsDraft,
} from "./SettingsAndSeoPanels";

export type AppearanceSectionTab =
	| "all"
	| "branding"
	| "design"
	| "header"
	| "footer"
	| "newsletter-design"
	| "settings"
	| "seo"
	| "preview";

type AppearanceSettings = ThemeAppearanceSettings;

type AuditItem = {
	id: string;
	createdAt: string;
	actor: string;
	keys: string[];
};

type AppearanceResponse = { settings: Partial<AppearanceSettings>; history: AuditItem[] };

const {
	googleAnalyticsEnabled: _gaEnabled,
	googleAnalyticsMeasurementId: _gaMeasurementId,
	...DEFAULTS_BASE
} = APPEARANCE_DEFAULTS;
const DEFAULTS: AppearanceSettings = DEFAULTS_BASE;

type FieldDef = {
	key: keyof AppearanceSettings;
	label: string;
	type: "text" | "url" | "number" | "color" | "checkbox";
	min?: number;
	max?: number;
	maxLength?: number;
	placeholder?: string;
};

const BRAND_COLORS_FIELDS: FieldDef[] = [
	{ key: "lightSurface", label: "Light background / surface", type: "color" },
	{ key: "lightText", label: "Light primary text (font color)", type: "color" },
	{ key: "lightMutedText", label: "Light secondary / meta text", type: "color" },
	{ key: "lightBorder", label: "Light border", type: "color" },
	{ key: "darkSurface", label: "Dark background / surface", type: "color" },
	{ key: "darkText", label: "Dark primary text (font color)", type: "color" },
	{ key: "darkMutedText", label: "Dark secondary / meta text", type: "color" },
	{ key: "darkBorder", label: "Dark border", type: "color" },
	{ key: "logoMaxWidth", label: "Primary logo maximum width (px)", type: "number", min: 80, max: 280 },
	{ key: "downloadUrl", label: "Header download destination (optional)", type: "url" },
	{ key: "downloadLabel", label: "Download label", type: "text", maxLength: 32 },
];

const THEME_TOGGLE_GROUPS: Array<{ title: string; fields: FieldDef[] }> = [
	{
		title: "Theme Style & Global Header",
		fields: [
			{ key: "liquidGlassEnabled", label: "Liquid Glass UI (translucent blur, depth & glass pills)", type: "checkbox" },
			{ key: "hoverAccentHighlight", label: "Enable hover & active color highlights across UI", type: "checkbox" },
			{ key: "headerTaglineVisible", label: "Show header tagline (when enabled)", type: "checkbox" },
			{ key: "headerSearchVisible", label: "Show header Search bar", type: "checkbox" },
			{ key: "headerThemeToggleVisible", label: "Show Day/Night theme toggle button", type: "checkbox" },
			{ key: "headerFontControlsVisible", label: "Show A− / A+ text size buttons on article pages", type: "checkbox" },
			{ key: "readingProgressBarVisible", label: "Show top reading progress bar", type: "checkbox" },
		],
	},
	{
		title: "Article / Post Reader Features",
		fields: [
			{ key: "articleTtsEnabled", label: "Listen button (Play/Pause TTS + audio options drawer)", type: "checkbox" },
			{ key: "articleShareEnabled", label: "Share button & modern icon-row Share modal", type: "checkbox" },
			{ key: "articleSelectionToolbarEnabled", label: "Floating Copy & Share popup when selecting text", type: "checkbox" },
			{ key: "articleReactionsEnabled", label: "Like, Save & Author Follow buttons", type: "checkbox" },
			{ key: "articleTocEnabled", label: "Table of Contents (desktop sidebar & mobile toggle)", type: "checkbox" },
			{ key: "articlePrevNextEnabled", label: "Previous / Next post links below article", type: "checkbox" },
			{ key: "articleLatestSectionEnabled", label: "Latest stories grid below article", type: "checkbox" },
			{ key: "articlePopularSectionEnabled", label: "Popular stories grid below article", type: "checkbox" },
		],
	},
	{
		title: "All Posts Archive (/posts)",
		fields: [
			{ key: "archiveSortVisible", label: "Show Sort by filter (Newest, Popular, Oldest, Title)", type: "checkbox" },
			{ key: "archivePostsPerPage", label: "Posts per page (numbered pagination)", type: "number", min: 4, max: 30 },
			{ key: "archiveHeading", label: "Archive page heading", type: "text", maxLength: 60 },
			{ key: "archiveSubtitle", label: "Archive page subtitle", type: "text", maxLength: 200 },
		],
	},
];

function mergeWithDefaults(raw: Partial<AppearanceSettings> | undefined): AppearanceSettings {
	return { ...DEFAULTS, ...(raw ?? {}) };
}

function renderShapeJsx(element: BadgeShapeElement | null, fill: string) {
	if (!element) return null;
	if (element.tag === "rect") return <rect {...element.attrs} fill={fill} />;
	if (element.tag === "polygon") return <polygon {...element.attrs} fill={fill} />;
	if (element.tag === "path") return <path {...element.attrs} fill={fill} />;
	return <circle {...element.attrs} fill={fill} />;
}

const SOCIAL_PROFILE_FIELDS: Array<{ key: keyof AppearanceSettings; label: string; placeholder: string }> = [
	{ key: "socialTwitter", label: "X / Twitter", placeholder: "@handle or https://x.com/..." },
	{ key: "socialGithub", label: "GitHub", placeholder: "username or https://github.com/..." },
	{ key: "socialInstagram", label: "Instagram", placeholder: "username or https://instagram.com/..." },
	{ key: "socialFacebook", label: "Facebook", placeholder: "page or https://facebook.com/..." },
	{ key: "socialLinkedin", label: "LinkedIn", placeholder: "in/handle or https://linkedin.com/..." },
	{ key: "socialYoutube", label: "YouTube", placeholder: "@channel or https://youtube.com/..." },
	{ key: "socialTelegram", label: "Telegram", placeholder: "channel or https://t.me/..." },
];

type FontTargetKey =
	| "logoBadgeFontFamily"
	| "logoWordmarkFontFamily"
	| "logoBox3FontFamily"
	| "headerFontFamily"
	| "headingFontFamily"
	| "bodyFontFamily"
	| "footerFontFamily"
	| "authorAvatarFontFamily"
	| "authorNameFontFamily"
	| "authorBox3FontFamily";

const FONT_TARGET_FIELDS: Array<{ key: FontTargetKey; label: string; hint: string }> = [
	{ key: "logoBadgeFontFamily", label: "1. Logo Box 1 & Favicon Letters (e.g. MR)", hint: "Letters inside Logo Box 1 & browser tab favicon" },
	{ key: "logoWordmarkFontFamily", label: "2. Logo Box 2 Wordmark (e.g. KRN)", hint: "Middle segment rendered next to Box 1" },
	{ key: "logoBox3FontFamily", label: "3. Logo Box 3 Suffix / Tag (Optional)", hint: "Third brand logo segment (when Box 3 text is set)" },
	{ key: "headerFontFamily", label: "4. Header & Navigation Menu", hint: "Top category links, Search pill, Library & Admin buttons" },
	{ key: "headingFontFamily", label: "5. Headings & Post Titles (H1–H4)", hint: "Featured headline, article titles, archive & section headings" },
	{ key: "bodyFontFamily", label: "6. Body & Post Reading Prose", hint: "Article paragraphs, excerpts, cards, and UI body text" },
	{ key: "footerFontFamily", label: "7. Footer Links & Text", hint: "Footer page links, copyright line, and custom footer HTML" },
	{ key: "authorAvatarFontFamily", label: "8. Author Box 1 (Avatar Initials)", hint: "Font for monogram initials inside author avatar badges (defaults to Logo Box 1 font when blank)" },
	{ key: "authorNameFontFamily", label: "9. Author Box 2 (Author Name)", hint: "Font for author display name across bylines & author header (defaults to Logo font when blank)" },
	{ key: "authorBox3FontFamily", label: "10. Author Box 3 (Role / Custom Tag)", hint: "Font for author role / 3rd badge box" },
];

export function AppearanceSettingsPage({ activeSection = "all" }: { activeSection?: AppearanceSectionTab }) {
	const [saved, setSaved] = React.useState<AppearanceSettings>(DEFAULTS);
	const [draft, setDraft] = React.useState<AppearanceSettings>(DEFAULTS);
	const [siteSaved, setSiteSaved] = React.useState<EmDashSiteSettingsDraft>(DEFAULT_SITE_SETTINGS_DRAFT);
	const [siteDraft, setSiteDraft] = React.useState<EmDashSiteSettingsDraft>(DEFAULT_SITE_SETTINGS_DRAFT);
	const [quickName, setQuickName] = React.useState("");
	const [history, setHistory] = React.useState<AuditItem[]>([]);
	const [loading, setLoading] = React.useState(true);
	const [saving, setSaving] = React.useState(false);
	const [error, setError] = React.useState("");
	const [notice, setNotice] = React.useState("");
	const [previewDevice, setPreviewDevice] = React.useState<"desktop" | "tablet" | "mobile">("desktop");
	const [previewContext, setPreviewContext] = React.useState<"homepage" | "article" | "author">("homepage");
	const [uploadingPack, setUploadingPack] = React.useState(false);
	const previewWidth = previewDevice === "desktop" ? "100%" : previewDevice === "tablet" ? "768px" : "390px";
	const showTab = (tab: AppearanceSectionTab) => activeSection === "all" || activeSection === tab;

	const load = React.useCallback(async (silent = false) => {
		if (!silent) setLoading(true);
		setError("");
		try {
			const [response, siteRes] = await Promise.all([
				apiFetch("/_emdash/api/plugins/mrkrn-studio/appearanceSettings"),
				apiFetch("/_emdash/api/settings").catch(() => null),
			]);
			const result = await parseApiResponse<AppearanceResponse>(response, "Could not load appearance settings");
			const normalized = mergeWithDefaults(result.settings);
			setSaved(normalized);
			setDraft(normalized);
			setHistory(result.history);
			if (typeof window !== "undefined") {
				window.dispatchEvent(new CustomEvent("mrkrn:studio-theme-updated", { detail: normalized }));
			}

			if (siteRes && siteRes.ok) {
				const rawSite = (await siteRes.json()) as { data?: Record<string, unknown>; title?: string };
				const s = (rawSite && typeof rawSite === "object" && "data" in rawSite && rawSite.data ? rawSite.data : rawSite) as Record<string, unknown>;
				const rawSeo = (s?.seo && typeof s.seo === "object" ? s.seo : {}) as Record<string, unknown>;
				const rawOg = rawSeo.defaultOgImage && typeof rawSeo.defaultOgImage === "object" ? (rawSeo.defaultOgImage as Record<string, unknown>) : null;
				const parsedOg = rawOg && typeof rawOg.mediaId === "string" && rawOg.mediaId
					? {
							mediaId: rawOg.mediaId,
							alt: typeof rawOg.alt === "string" ? rawOg.alt : "",
							url: typeof rawOg.url === "string" ? rawOg.url : "",
						}
					: null;
				const parsedSite: EmDashSiteSettingsDraft = {
					title: typeof s?.title === "string" ? s.title : "MRKRN",
					tagline: typeof s?.tagline === "string" ? s.tagline : "",
					url: typeof s?.url === "string" ? s.url : "",
					staging: s?.staging === true,
					postsPerPage: typeof s?.postsPerPage === "number" ? s.postsPerPage : normalized.archivePostsPerPage,
					dateFormat: typeof s?.dateFormat === "string" ? s.dateFormat : DEFAULT_SITE_SETTINGS_DRAFT.dateFormat,
					timezone: typeof s?.timezone === "string" && s.timezone ? s.timezone : "UTC",
					seo: {
						titleSeparator: typeof rawSeo.titleSeparator === "string" ? rawSeo.titleSeparator : "|",
						defaultOgImage: parsedOg,
						robotsTxt: typeof rawSeo.robotsTxt === "string" ? rawSeo.robotsTxt : "",
						disallowAiTraining: rawSeo.disallowAiTraining === true,
						googleVerification: typeof rawSeo.googleVerification === "string" ? rawSeo.googleVerification : "",
						bingVerification: typeof rawSeo.bingVerification === "string" ? rawSeo.bingVerification : "",
					},
				};
				setSiteSaved(parsedSite);
				setSiteDraft(parsedSite);
			}
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not load appearance settings");
		} finally {
			setLoading(false);
		}
	}, []);

	React.useEffect(() => { void load(); }, [load]);

	const setValue = (key: keyof AppearanceSettings, value: string | number | boolean) => {
		setDraft((current) => ({ ...current, [key]: value }) as AppearanceSettings);
		setNotice("");
	};

	const setSiteField = <K extends keyof EmDashSiteSettingsDraft>(key: K, value: EmDashSiteSettingsDraft[K]) => {
		setSiteDraft((current) => ({ ...current, [key]: value }));
		setNotice("");
	};

	const setSeoField = <K extends keyof EmDashSiteSettingsDraft["seo"]>(key: K, value: EmDashSiteSettingsDraft["seo"][K]) => {
		setSiteDraft((current) => ({ ...current, seo: { ...current.seo, [key]: value } }));
		setNotice("");
	};

	const generateFromName = () => {
		const target = quickName.trim();
		if (!target) return;
		const { badgeText, wordmarkText } = splitTitleToBrandParts(target);
		setDraft((current) => ({
			...current,
			brandBadgeText: badgeText,
			brandWordmarkText: wordmarkText,
		}));
		setNotice(`Auto-generated badge "${badgeText}" and wordmark "${wordmarkText}" from "${target}". Save to publish.`);
	};

	const handleBrandPackUpload = async (
		event: React.ChangeEvent<HTMLInputElement>,
		mode: "logo" | "favicon" | "both",
	) => {
		const file = event.currentTarget.files?.[0];
		event.currentTarget.value = "";
		if (!file) return;
		setUploadingPack(true);
		setError("");
		setNotice(
			mode === "logo"
				? "Generating & uploading Header/Footer Logo…"
				: mode === "favicon"
					? "Generating & uploading 32px Favicon + 180px Apple Touch + 192px/512px/Maskable PWA icon pack…"
					: "Generating & uploading full Logo + Favicon Pack…",
		);
		try {
			const pack = mode === "logo"
				? await generateLogoOnlyFromFile(file)
				: mode === "favicon"
					? await generateFaviconPackFromFile(file, draft.faviconPackShape, draft.brandAccentColor)
					: await generateBrandPackFromFile(file, draft.faviconPackShape, draft.brandAccentColor);
			const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/uploadBrandPack", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ pack, maskShape: draft.faviconPackShape }),
			});
			const result = await parseApiResponse<{ ok: boolean; settings?: Partial<AppearanceSettings>; code?: string }>(response, "Could not upload generated logo & favicon pack");
			if (!result.ok || !result.settings) {
				throw new Error(result.code === "MEDIA_UNAVAILABLE" ? "Media storage is unavailable." : "Upload failed. Try another PNG, JPG, WebP, or SVG image.");
			}
			const normalized = mergeWithDefaults(result.settings);
			setSaved(normalized);
			setDraft(normalized);
			setNotice(
				mode === "logo"
					? "Header & Footer Logo uploaded and published! (Favicon kept separate.)"
					: mode === "favicon"
						? "Full Favicon & PWA Pack (32px, 180px Apple, 192px, 512px, Maskable) generated and published! (Header Logo kept separate.)"
						: "Full Logo & Favicon Pack generated and published!",
			);
			await load();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not generate and upload logo pack");
			setNotice("");
		} finally {
			setUploadingPack(false);
		}
	};

	const handleSeoOgImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.currentTarget.files?.[0];
		event.currentTarget.value = "";
		if (!file) return;
		setUploadingPack(true);
		setError("");
		setNotice("Uploading SEO social preview image to EmDash Media…");
		try {
			const { pngBase64 } = await generateSeoOgImageFromFile(file);
			const res = await apiFetch("/_emdash/api/plugins/mrkrn-studio/uploadSeoOgImage", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ pngBase64 }),
			});
			const uploaded = await parseApiResponse<{ ok: boolean; mediaId?: string; url?: string; code?: string }>(res, "Could not upload SEO OG image");
			if (!uploaded.ok || !uploaded.mediaId || !uploaded.url) throw new Error(uploaded.code || "Could not upload SEO image");
			const nextOg = { mediaId: uploaded.mediaId, alt: siteDraft.title || "Site social preview", url: uploaded.url };
			await apiFetch("/_emdash/api/settings", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ seo: { defaultOgImage: { mediaId: nextOg.mediaId, alt: nextOg.alt } } }),
			});
			setSiteDraft((cur) => ({ ...cur, seo: { ...cur.seo, defaultOgImage: nextOg } }));
			setSiteSaved((cur) => ({ ...cur, seo: { ...cur.seo, defaultOgImage: nextOg } }));
			setValue("seoDefaultOgImageUrl", "");
			setNotice("EmDash Default SEO OG Image uploaded & linked!");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not upload SEO OG image");
			setNotice("");
		} finally {
			setUploadingPack(false);
		}
	};

	const clearSeoOgImage = async () => {
		setUploadingPack(true);
		setError("");
		try {
			await apiFetch("/_emdash/api/settings", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ seo: { defaultOgImage: null } }),
			});
			setSiteDraft((cur) => ({ ...cur, seo: { ...cur.seo, defaultOgImage: null } }));
			setSiteSaved((cur) => ({ ...cur, seo: { ...cur.seo, defaultOgImage: null } }));
			setNotice("Uploaded EmDash SEO OG image cleared.");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not clear SEO OG image");
		} finally {
			setUploadingPack(false);
		}
	};

	const clearUploadedLogoOnly = () => {
		setDraft((current) => ({ ...current, customLogoUrl: "" }));
		setNotice("Cleared uploaded Header/Footer Logo. Click Save to switch back to Auto SVG Logo.");
	};

	const clearUploadedFaviconOnly = () => {
		setDraft((current) => ({
			...current,
			customFavicon32Url: "",
			customAppleTouchUrl: "",
			customPwa192Url: "",
			customPwa512Url: "",
			customPwaMaskableUrl: "",
		}));
		setNotice("Cleared uploaded Favicon & PWA pack. Click Save to switch back to Auto SVG Favicon.");
	};

	const save = async () => {
		setSaving(true);
		setError("");
		setNotice("");
		try {
			const siteChanged = JSON.stringify(siteDraft) !== JSON.stringify(siteSaved);
			if (siteChanged) {
				const siteRes = await apiFetch("/_emdash/api/settings", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						title: siteDraft.title.trim(),
						tagline: siteDraft.tagline.trim(),
						url: siteDraft.url.trim(),
						staging: siteDraft.staging,
						postsPerPage: draft.archivePostsPerPage,
						dateFormat: siteDraft.dateFormat,
						timezone: siteDraft.timezone.trim() || "UTC",
						seo: {
							titleSeparator: draft.seoTitleSeparator || siteDraft.seo.titleSeparator || "|",
							defaultOgImage: siteDraft.seo.defaultOgImage
								? { mediaId: siteDraft.seo.defaultOgImage.mediaId, alt: siteDraft.seo.defaultOgImage.alt || "" }
								: null,
							robotsTxt: siteDraft.seo.robotsTxt,
							disallowAiTraining: siteDraft.seo.disallowAiTraining,
							googleVerification: siteDraft.seo.googleVerification.trim(),
							bingVerification: siteDraft.seo.bingVerification.trim(),
						},
					}),
				});
				if (!siteRes.ok) {
					const errJson = (await siteRes.json().catch(() => null)) as { error?: { message?: string }; message?: string } | null;
					throw new Error(errJson?.error?.message || errJson?.message || "Could not save Site Settings (check Timezone or Site URL).");
				}
			}

			const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/saveAppearance", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ settings: draft }),
			});
			const result = await parseApiResponse<{ ok: boolean; settings?: Partial<AppearanceSettings>; code?: string }>(response, "Could not save appearance settings");
			if (!result.ok || !result.settings) throw new Error(result.code === "INVALID_COLORS_OR_SETTINGS" ? "Check the URL, widths/counts, hex colors, and WCAG AA 4.5:1 primary text contrast for both themes." : result.code === "SAVE_FAILED" ? "The save failed. The previous settings were restored where possible; reload and try again." : "Settings were not saved.");
			const normalized = mergeWithDefaults(result.settings);
			setSaved(normalized);
			setDraft(normalized);
			setSiteSaved(siteDraft);
			if (typeof window !== "undefined") {
				window.dispatchEvent(new CustomEvent("mrkrn:studio-theme-updated", { detail: normalized }));
			}
			setNotice("All Theme, Site Settings, Formatting, and SEO changes saved live!");
			await load(true);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not save appearance settings");
		} finally {
			setSaving(false);
		}
	};

	const restore = async (id: string) => {
		if (!window.confirm("Restore the previous appearance configuration from this history item?")) return;
		setSaving(true);
		setError("");
		setNotice("");
		try {
			const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/restoreAppearance", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ id }),
			});
			const result = await parseApiResponse<{ ok: boolean }>(response, "Could not restore appearance settings");
			if (!result.ok) throw new Error("This history item could not be restored.");
			setNotice("Previous appearance settings restored.");
			await load(true);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not restore appearance settings");
		} finally {
			setSaving(false);
		}
	};

	const dirty = JSON.stringify(draft) !== JSON.stringify(saved) || JSON.stringify(siteDraft) !== JSON.stringify(siteSaved);
	const logoGeo = getLogoGeometry(draft.brandBadgeText, draft.brandWordmarkText, draft.brandBadgeShape, {
		badgeFontSize: draft.brandBadgeFontSize,
		badgeOpacity: draft.brandBadgeOpacity,
		wordmarkShape: draft.brandWordmarkShape,
		wordmarkFontSize: draft.brandWordmarkFontSize,
		wordmarkOpacity: draft.brandWordmarkOpacity,
		box3Text: draft.brandBox3Text,
		box3Shape: draft.brandBox3Shape,
		box3FontSize: draft.brandBox3FontSize,
		box3Opacity: draft.brandBox3Opacity,
	});
	const logoFonts = getLogoFontStacks(draft.siteFontPreset, draft.customFontFamily, {
		badgeFontFamily: draft.logoBadgeFontFamily,
		wordmarkFontFamily: draft.logoWordmarkFontFamily,
		box3FontFamily: draft.logoBox3FontFamily,
	});
	const previewBadgeFill = logoGeo.shape === "none"
		? resolveNoShapeTextColor(draft.brandBadgeTextColor, draft.brandAccentColor)
		: draft.brandBadgeTextColor;
	const previewFontFamily = draft.bodyFontFamily.trim() || draft.customFontFamily.trim() || logoFonts.wordmarkFont.replace(/var\([^)]+\),?\s*/g, "") || "sans-serif";
	const previewHeadingFontFamily = draft.headingFontFamily.trim() || draft.customFontFamily.trim() || "inherit";
	const previewFooterFontFamily = draft.footerFontFamily.trim() || draft.customFontFamily.trim() || "inherit";

	const adminGoogleFontsUrl = React.useMemo(
		() => buildGoogleFontsStylesheetUrl([
			draft.customFontFamily,
			draft.logoBadgeFontFamily,
			draft.logoWordmarkFontFamily,
			draft.logoBox3FontFamily,
			draft.headerFontFamily,
			draft.headingFontFamily,
			draft.bodyFontFamily,
			draft.footerFontFamily,
			draft.authorAvatarFontFamily,
			draft.authorNameFontFamily,
			draft.authorBox3FontFamily,
		]),
		[
			draft.customFontFamily,
			draft.logoBadgeFontFamily,
			draft.logoWordmarkFontFamily,
			draft.logoBox3FontFamily,
			draft.headerFontFamily,
			draft.headingFontFamily,
			draft.bodyFontFamily,
			draft.footerFontFamily,
			draft.authorAvatarFontFamily,
			draft.authorNameFontFamily,
			draft.authorBox3FontFamily,
		],
	);

	React.useEffect(() => {
		const id = "mrkrn-admin-google-fonts";
		let link = document.getElementById(id) as HTMLLinkElement | null;
		if (!adminGoogleFontsUrl) {
			if (link) link.remove();
			return;
		}
		if (!link) {
			link = document.createElement("link");
			link.id = id;
			link.rel = "stylesheet";
			document.head.appendChild(link);
		}
		if (link.href !== adminGoogleFontsUrl) {
			link.href = adminGoogleFontsUrl;
		}
	}, [adminGoogleFontsUrl]);

	const applyGlobalFontToAllFields = () => {
		const val = draft.customFontFamily.trim();
		setDraft((current) => ({
			...current,
			logoBadgeFontFamily: val,
			logoWordmarkFontFamily: val,
			logoBox3FontFamily: val,
			headerFontFamily: val,
			headingFontFamily: val,
			bodyFontFamily: val,
			footerFontFamily: val,
			authorAvatarFontFamily: val,
			authorNameFontFamily: val,
			authorBox3FontFamily: val,
		}));
		setNotice(val ? `Copied "${val}" to all 10 site, logo & author font fields. Click Save to apply live.` : "Cleared all 10 per-field font overrides (inheriting preset). Click Save to apply live.");
	};

	const renderCompactFontPicker = (fontKey: FontTargetKey, label = "Font") => {
		const currentVal = String(draft[fontKey] || "");
		const matchedOption = CURATED_FONT_OPTIONS.find((opt) => opt.css === currentVal);
		const selectVal = matchedOption ? matchedOption.css : currentVal ? "__custom__" : "";
		return (
			<div className="grid gap-1 text-xs">
				<span className="font-medium">{label}</span>
				<select
					className="w-full rounded-md border px-2 py-1 text-xs"
					value={selectVal}
					onChange={(event) => {
						const picked = event.currentTarget.value;
						if (picked !== "__custom__") setValue(fontKey, picked);
					}}
				>
					{CURATED_FONT_OPTIONS.map((opt) => (
						<option key={opt.id || "default"} value={opt.css}>
							{opt.label}
						</option>
					))}
					{selectVal === "__custom__" && <option value="__custom__">Custom: {currentVal}</option>}
				</select>
				<input
					className="w-full rounded-md border px-2 py-1 font-mono text-[11px]"
					type="text"
					maxLength={80}
					placeholder="Or type any Google Font (e.g. Georgia, serif)"
					value={currentVal}
					onChange={(event) => setValue(fontKey, event.currentTarget.value)}
				/>
			</div>
		);
	};

	const renderSectionSaveBar = (label = "Save section changes") => (
		<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-black/5 px-3 py-2 text-xs dark:bg-white/5">
			<span className={dirty ? "font-medium" : "text-kumo-muted"}>
				{error ? error : notice ? notice : dirty ? "Unsaved changes ready to save." : "All settings synced & saved."}
			</span>
			<div className="flex items-center gap-2">
				{dirty && (
					<button
						type="button"
						className="rounded-md border px-2.5 py-1 text-xs"
						disabled={saving}
						onClick={() => { setDraft(saved); setSiteDraft(siteSaved); setNotice("Unsaved changes discarded."); setError(""); }}
					>
						Discard
					</button>
				)}
				<button
					type="button"
					className="rounded-md bg-kumo-brand px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
					disabled={!dirty || saving}
					onClick={() => void save()}
				>
					{saving ? "Saving…" : label}
				</button>
			</div>
		</div>
	);

	const renderFontSelector = (key: "customFontFamily" | FontTargetKey, label: string, hint: string) => {
		const currentVal = String(draft[key] || "");
		const matchedOption = CURATED_FONT_OPTIONS.find((opt) => opt.css === currentVal);
		const selectVal = matchedOption ? matchedOption.css : currentVal ? "__custom__" : "";
		return (
			<div key={key} className="space-y-2 rounded-lg border p-3 text-sm">
				<div>
					<span className="block font-medium">{label}</span>
					<span className="block text-xs text-kumo-muted">{hint}</span>
				</div>
				<select
					className="w-full rounded-md border px-2.5 py-1.5 text-sm"
					value={selectVal}
					onChange={(event) => {
						const picked = event.currentTarget.value;
						if (picked === "__custom__") return;
						setValue(key, picked);
					}}
				>
					{CURATED_FONT_OPTIONS.map((opt) => (
						<option key={opt.id || "default"} value={opt.css}>
							{opt.label}{opt.category !== "Preset" ? ` [${opt.category}]` : ""}
						</option>
					))}
					{selectVal === "__custom__" && <option value="__custom__">Custom Font: {currentVal}</option>}
				</select>
				<input
					className="w-full rounded-md border px-2.5 py-1.5 font-mono text-xs"
					type="text"
					maxLength={80}
					placeholder="Or type any Google Font name (e.g. Montserrat, Playfair Display, Georgia)"
					value={currentVal}
					onChange={(event) => setValue(key, event.currentTarget.value)}
				/>
				<p
					className="rounded bg-black/5 px-2.5 py-1 text-xs dark:bg-white/5"
					style={{ fontFamily: currentVal || (key !== "customFontFamily" ? draft.customFontFamily : "") || "inherit" }}
				>
					Live sample: {draft.brandBadgeText || "MR"}{draft.brandWordmarkText || "KRN"} — The quick brown fox jumps over 123.
				</p>
			</div>
		);
	};

	const renderField = (field: FieldDef) => (
		<label key={field.key} className={field.type === "checkbox" ? "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm" : "grid gap-1 text-sm"}>
			{field.type === "checkbox" ? (
				<>
					<input type="checkbox" checked={Boolean(draft[field.key])} onChange={(event) => setValue(field.key, event.currentTarget.checked)} />
					<span className="font-medium">{field.label}</span>
				</>
			) : field.type === "color" ? (
				<>
					<span className="font-medium">{field.label}</span>
					<div className="flex items-center gap-2">
						<input type="color" value={String(draft[field.key])} onChange={(event) => setValue(field.key, event.currentTarget.value)} />
						<code>{String(draft[field.key])}</code>
					</div>
				</>
			) : (
				<>
					<span className="font-medium">{field.label}</span>
					<input
						className="w-full rounded-md border px-3 py-2"
						type={field.type}
						min={field.min}
						max={field.max}
						maxLength={field.maxLength}
						placeholder={field.placeholder}
						value={String(draft[field.key])}
						onChange={(event) => setValue(field.key, field.type === "number" ? Number(event.currentTarget.value) : event.currentTarget.value)}
					/>
				</>
			)}
		</label>
	);

	const renderPreviewLogo = (wordmarkFallback: string) => draft.customLogoUrl ? (
		<img src={draft.customLogoUrl} alt="Uploaded brand logo preview" style={{ height: "34px", width: "auto", maxWidth: draft.logoMaxWidth, objectFit: "contain" }} />
	) : (
		<svg viewBox={logoGeo.viewBox} style={{ height: "34px", width: "auto", maxWidth: draft.logoMaxWidth, opacity: draft.brandLogoOpacity / 100 }} role="img" aria-label={`${logoGeo.badge.text}${logoGeo.wordmark}${logoGeo.box3Text}`}>
			{logoGeo.boxes.map((box) => {
				const isBox1 = box.index === 1;
				const isBox2 = box.index === 2;
				const bgFill = isBox1
					? draft.brandAccentColor
					: isBox2
						? (draft.brandWordmarkBgColor || draft.brandAccentColor)
						: (draft.brandBox3BgColor || draft.brandAccentColor);
				const rawTextFill = isBox1
					? previewBadgeFill
					: isBox2
						? (draft.brandWordmarkColor || (box.shape !== "none" ? "#FFFFFF" : wordmarkFallback))
						: (draft.brandBox3Color || (box.shape !== "none" ? "#FFFFFF" : wordmarkFallback));
				const fontFamily = isBox1
					? logoFonts.faviconFont
					: isBox2
						? (draft.logoWordmarkFontFamily.trim() || draft.customFontFamily.trim() || logoFonts.faviconFont)
						: (draft.logoBox3FontFamily.trim() || draft.customFontFamily.trim() || logoFonts.faviconFont);
				return (
					<g key={box.index} opacity={box.opacity < 1 ? box.opacity : undefined}>
						{renderShapeJsx(box.shapeElement, bgFill)}
						<text
							x={box.textX}
							y={box.textY}
							textAnchor={box.textAnchor}
							fontFamily={fontFamily}
							fontSize={box.fontSize}
							fontWeight="700"
							fill={rawTextFill}
							letterSpacing={box.letterSpacing}
						>
							{box.text}
						</text>
					</g>
				);
			})}
		</svg>
	);

	return (
		<section className="space-y-6">
			{activeSection === "all" && (
				<header className="space-y-2">
					<h1 className="text-2xl font-semibold">MRKRN Studio — Design &amp; Appearance</h1>
					<p className="text-sm text-kumo-muted">Pick any badge icon shape (including No Shape / Text Only), auto-generate transparent Favicon &amp; Logo from your name, pick separate fonts for every site element (auto-loaded cleanly), customize Footer HTML/layout/social links, and save directly inside every section.</p>
				</header>
			)}
			{loading ? <p>Loading appearance settings…</p> : (
				<>
					{renderSectionSaveBar("Save changes")}
					{showTab("branding") && (
					<div className="space-y-4 rounded-xl border p-4">
						<div className="space-y-1">
							<h2 className="text-lg font-semibold">Auto Logo &amp; Transparent Icon / Favicon Studio</h2>
							<p className="text-xs text-kumo-muted">Choose any icon shape and type your site name or letters. Browser tab favicon always renders with a transparent outer background.</p>
						</div>
						<div className="space-y-2">
							<span className="block text-sm font-medium">Badge &amp; Favicon Shape</span>
							<div className="flex flex-wrap gap-2">
								{BRAND_BADGE_SHAPES.map((shape) => {
									const geo = getLogoGeometry(draft.brandBadgeText || "MR", "", shape.id);
									const active = draft.brandBadgeShape === shape.id;
									return (
										<button
											key={shape.id}
											type="button"
											onClick={() => setValue("brandBadgeShape", shape.id)}
											className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium"
											style={active ? { borderColor: draft.brandAccentColor, background: `${draft.brandAccentColor}18`, color: draft.brandAccentColor } : undefined}
										>
											<svg width="20" height="20" viewBox="0 0 64 64" aria-hidden="true">
												{renderShapeJsx(geo.shapeElement, draft.brandAccentColor)}
												<text x="32" y={geo.badge.logoY} textAnchor="middle" fontFamily={logoFonts.faviconFont} fontSize={geo.badge.logoFontSize} fontWeight="700" fill={shape.id === "none" ? resolveNoShapeTextColor(draft.brandBadgeTextColor, draft.brandAccentColor) : draft.brandBadgeTextColor}>{geo.badge.text}</text>
											</svg>
											<span>{shape.label}</span>
										</button>
									);
								})}
							</div>
						</div>
						<div className="flex flex-wrap items-end gap-2">
							<label className="grid flex-1 gap-1 text-sm" style={{ minWidth: "220px" }}>
								<span className="font-medium">Quick generate from site name</span>
								<input
									className="w-full rounded-md border px-3 py-2"
									type="text"
									placeholder="e.g. MRKRN, TechPulse, The Raghav"
									value={quickName}
									onChange={(event) => setQuickName(event.currentTarget.value)}
								/>
							</label>
							<button type="button" className="rounded-md border px-3 py-2 text-sm font-medium" disabled={!quickName.trim()} onClick={generateFromName}>
								Auto-split letters
							</button>
						</div>
						<div className="space-y-3">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div>
									<h3 className="text-sm font-semibold">3-Box Brand Logo Studio (Color, Size, Opacity &amp; Font per Box)</h3>
									<p className="text-xs text-kumo-muted">Customize Box 1 (Badge/Mark + Favicon), Box 2 (Middle Wordmark), and Box 3 (Optional Suffix/Tag). Every box has independent color, font size, opacity, shape, and font.</p>
								</div>
							</div>
							<div className="grid gap-3 lg:grid-cols-3">
								{(
									[
										{
											title: "Logo Box 1 (Primary Mark)",
											subtitle: "Used in Logo & Favicon",
											textKey: "brandBadgeText",
											maxLength: 4,
											placeholder: "MR",
											shapeKey: "brandBadgeShape",
											shapeOptions: BRAND_BADGE_SHAPES.map((s) => s.id),
											bgKey: "brandAccentColor",
											bgAutoAllowed: false,
											textColorKey: "brandBadgeTextColor",
											textColorAutoAllowed: false,
											sizeKey: "brandBadgeFontSize",
											sizeDefault: logoGeo.badge.logoFontSize,
											opacityKey: "brandBadgeOpacity",
											fontKey: "logoBadgeFontFamily" as FontTargetKey,
										},
										{
											title: "Logo Box 2 (Wordmark)",
											subtitle: "Next to Box 1 (blank = icon only)",
											textKey: "brandWordmarkText",
											maxLength: 18,
											placeholder: "KRN",
											shapeKey: "brandWordmarkShape",
											shapeOptions: LOGO_BOX_SHAPES,
											bgKey: "brandWordmarkBgColor",
											bgAutoAllowed: true,
											textColorKey: "brandWordmarkColor",
											textColorAutoAllowed: true,
											sizeKey: "brandWordmarkFontSize",
											sizeDefault: logoGeo.wordmarkFontSize,
											opacityKey: "brandWordmarkOpacity",
											fontKey: "logoWordmarkFontFamily" as FontTargetKey,
										},
										{
											title: "Logo Box 3 (Optional Tag)",
											subtitle: "3rd segment (blank = 2 boxes only)",
											textKey: "brandBox3Text",
											maxLength: 18,
											placeholder: "e.g. LAB, AI, PRO",
											shapeKey: "brandBox3Shape",
											shapeOptions: LOGO_BOX_SHAPES,
											bgKey: "brandBox3BgColor",
											bgAutoAllowed: true,
											textColorKey: "brandBox3Color",
											textColorAutoAllowed: true,
											sizeKey: "brandBox3FontSize",
											sizeDefault: logoGeo.wordmarkFontSize,
											opacityKey: "brandBox3Opacity",
											fontKey: "logoBox3FontFamily" as FontTargetKey,
										},
									] as const
								).map((boxCfg) => {
									const curSize = Number(draft[boxCfg.sizeKey]);
									const curOpacity = Number(draft[boxCfg.opacityKey]);
									const curShape = String(draft[boxCfg.shapeKey]);
									const curBg = String(draft[boxCfg.bgKey]);
									const curColor = String(draft[boxCfg.textColorKey]);
									return (
										<div key={boxCfg.title} className="space-y-2.5 rounded-xl border p-3">
											<div>
												<div className="text-xs font-semibold">{boxCfg.title}</div>
												<div className="text-[11px] text-kumo-muted">{boxCfg.subtitle}</div>
											</div>
											<label className="grid gap-1 text-xs">
												<span className="font-medium">Text / Letters</span>
												<input
													className="w-full rounded-md border px-2.5 py-1.5 text-sm"
													type="text"
													maxLength={boxCfg.maxLength}
													placeholder={boxCfg.placeholder}
													value={String(draft[boxCfg.textKey])}
													onChange={(e) => setValue(boxCfg.textKey, e.currentTarget.value)}
												/>
											</label>
											<label className="grid gap-1 text-xs">
												<span className="font-medium">Box Shape</span>
												<select
													className="w-full rounded-md border px-2 py-1 text-xs"
													value={curShape}
													onChange={(e) => setValue(boxCfg.shapeKey, e.currentTarget.value)}
												>
													{boxCfg.shapeOptions.map((sh) => (
														<option key={sh} value={sh}>
															{sh === "none" ? "No Shape (Text Only)" : sh.charAt(0).toUpperCase() + sh.slice(1)}
														</option>
													))}
												</select>
											</label>
											<div className="grid gap-2 sm:grid-cols-2">
												<div className="grid gap-1 text-xs">
													<span className="font-medium">Text Color</span>
													{boxCfg.textColorAutoAllowed ? (
														<div className="flex items-center gap-2">
															<label className="inline-flex items-center gap-1">
																<input
																	type="checkbox"
																	checked={!curColor}
																	onChange={(e) => setValue(boxCfg.textColorKey, e.currentTarget.checked ? "" : draft.lightText)}
																/>
																<span>Auto</span>
															</label>
															{curColor && (
																<input type="color" value={curColor} onChange={(e) => setValue(boxCfg.textColorKey, e.currentTarget.value)} />
															)}
														</div>
													) : (
														<div className="flex items-center gap-1.5">
															<input type="color" value={curColor} onChange={(e) => setValue(boxCfg.textColorKey, e.currentTarget.value)} />
															<code>{curColor}</code>
														</div>
													)}
												</div>
												<div className="grid gap-1 text-xs">
													<span className="font-medium">Shape Color</span>
													{boxCfg.bgAutoAllowed ? (
														<div className="flex items-center gap-2">
															<label className="inline-flex items-center gap-1">
																<input
																	type="checkbox"
																	checked={!curBg}
																	onChange={(e) => setValue(boxCfg.bgKey, e.currentTarget.checked ? "" : draft.brandAccentColor)}
																/>
																<span>Auto</span>
															</label>
															{curBg && (
																<input type="color" value={curBg} onChange={(e) => setValue(boxCfg.bgKey, e.currentTarget.value)} />
															)}
														</div>
													) : (
														<div className="flex items-center gap-1.5">
															<input type="color" value={curBg} onChange={(e) => setValue(boxCfg.bgKey, e.currentTarget.value)} />
															<code>{curBg}</code>
														</div>
													)}
												</div>
											</div>
											<label className="grid gap-1 text-xs">
												<span className="flex items-center justify-between font-medium">
													<span>Font Size</span>
													<code>{curSize === 0 ? `Auto (${boxCfg.sizeDefault})` : `${curSize}`}</code>
												</span>
												<div className="flex items-center gap-2">
													<input
														className="flex-1"
														type="range"
														min={12}
														max={48}
														value={curSize === 0 ? Math.round(boxCfg.sizeDefault) : curSize}
														onChange={(e) => setValue(boxCfg.sizeKey, Number(e.currentTarget.value))}
													/>
													{curSize !== 0 && (
														<button type="button" className="rounded border px-1.5 py-0.5 text-[10px]" onClick={() => setValue(boxCfg.sizeKey, 0)}>
															Auto
														</button>
													)}
												</div>
											</label>
											<label className="grid gap-1 text-xs">
												<span className="flex items-center justify-between font-medium">
													<span>Box Opacity</span>
													<code>{curOpacity}%</code>
												</span>
												<input
													type="range"
													min={10}
													max={100}
													value={curOpacity}
													onChange={(e) => setValue(boxCfg.opacityKey, Number(e.currentTarget.value))}
												/>
											</label>
											{renderCompactFontPicker(boxCfg.fontKey, "Box Font")}
										</div>
									);
								})}
							</div>
						</div>

						<div className="grid gap-3 md:grid-cols-3">
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Hover &amp; active highlight color</span>
								<div className="flex items-center gap-2">
									<input type="color" value={draft.brandHoverColor} onChange={(event) => setValue("brandHoverColor", event.currentTarget.value)} />
									<code>{draft.brandHoverColor}</code>
								</div>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="flex items-center justify-between font-medium">
									<span>Overall Logo Opacity</span>
									<code>{draft.brandLogoOpacity}%</code>
								</span>
								<input
									type="range"
									min={10}
									max={100}
									step={1}
									value={draft.brandLogoOpacity}
									onChange={(event) => setValue("brandLogoOpacity", Number(event.currentTarget.value))}
								/>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="flex items-center justify-between font-medium">
									<span>Browser Favicon Opacity</span>
									<code>{draft.brandFaviconOpacity}%</code>
								</span>
								<input
									type="range"
									min={10}
									max={100}
									step={1}
									value={draft.brandFaviconOpacity}
									onChange={(event) => setValue("brandFaviconOpacity", Number(event.currentTarget.value))}
								/>
							</label>
						</div>
						<label className="flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm">
							<input type="checkbox" checked={draft.autoFaviconEnabled} onChange={(event) => setValue("autoFaviconEnabled", event.currentTarget.checked)} />
							<span className="font-medium">Use auto-generated transparent {BRAND_BADGE_SHAPES.find((s) => s.id === draft.brandBadgeShape)?.label ?? "Circle"} SVG as browser tab Favicon</span>
						</label>
						<div className="space-y-4 rounded-lg border p-3">
							<div className="space-y-1">
								<h3 className="text-sm font-semibold">Separate Website Logo &amp; Browser Favicon Studio</h3>
								<p className="text-xs text-kumo-muted">Upload a wide Logo for your Header/Footer OR upload a separate square icon to auto-generate the complete Favicon, Apple Touch &amp; PWA pack (32px, 180px, 192px, 512px, Maskable) — or upload one image for both.</p>
							</div>

							<div className="grid gap-3 md:grid-cols-2">
								<div className="rounded-lg border p-3" style={{ background: draft.lightSurface, color: draft.lightText, borderColor: draft.lightBorder }}>
									<div className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider" style={{ color: draft.lightMutedText }}>
										<span>Active Website Header Logo</span>
										<span>{draft.customLogoUrl ? "Custom Image" : "Auto SVG"}</span>
									</div>
									<div className="flex items-center justify-between gap-2 rounded border px-3 py-2" style={{ borderColor: draft.lightBorder }}>
										{renderPreviewLogo(draft.lightText)}
										<span className="text-[11px]" style={{ color: draft.lightMutedText }}>Home · AI · Software</span>
									</div>
								</div>

								<div className="rounded-lg border p-3" style={{ background: draft.lightSurface, color: draft.lightText, borderColor: draft.lightBorder }}>
									<div className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider" style={{ color: draft.lightMutedText }}>
										<span>Active Browser Tab Favicon</span>
										<span>{draft.customFavicon32Url ? "Uploaded Pack" : draft.autoFaviconEnabled ? "Auto SVG" : "Static"}</span>
									</div>
									<div className="inline-flex items-center gap-2 rounded-t-lg border px-3 py-1.5 text-xs font-medium shadow-xs" style={{ borderColor: draft.lightBorder, background: draft.lightSurface }}>
										{draft.customFavicon32Url ? (
											<img src={draft.customFavicon32Url} alt="Browser tab favicon preview" style={{ width: "16px", height: "16px", objectFit: "contain" }} />
										) : (
											<svg width="16" height="16" viewBox="0 0 64 64" style={{ opacity: draft.brandFaviconOpacity / 100 }} aria-hidden="true">
												{renderShapeJsx(logoGeo.shapeElement, draft.brandAccentColor)}
												<text x="32" y={logoGeo.badge.logoY} textAnchor="middle" fontFamily={logoFonts.faviconFont} fontSize={logoGeo.badge.logoFontSize} fontWeight="700" fill={previewBadgeFill}>{logoGeo.badge.text}</text>
											</svg>
										)}
										<span>{draft.brandBadgeText || "MR"}{draft.brandWordmarkText || ""}</span>
										<span style={{ opacity: 0.45 }}>×</span>
									</div>
								</div>
							</div>

							<div className="grid gap-3 md:grid-cols-2">
								<div className="space-y-2 rounded-lg border p-3">
									<div className="text-xs font-semibold">1. Website Logo Only (Header &amp; Footer)</div>
									<p className="text-[11px] text-kumo-muted">Upload wide/horizontal logo (PNG, JPG, WebP, SVG). Does not overwrite your Favicon.</p>
									<div className="flex flex-wrap gap-2">
										<label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium">
											<span>{uploadingPack ? "Uploading…" : "Upload Logo Image"}</span>
											<input
												className="sr-only"
												type="file"
												accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
												disabled={uploadingPack || saving}
												onChange={(event) => void handleBrandPackUpload(event, "logo")}
											/>
										</label>
										{draft.customLogoUrl && (
											<button type="button" className="rounded-md border px-2.5 py-1.5 text-xs" disabled={uploadingPack || saving} onClick={clearUploadedLogoOnly}>
												Clear Logo
											</button>
										)}
									</div>
									{draft.customLogoUrl && (
										<div className="flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-[11px]">
											<img src={draft.customLogoUrl} alt="Uploaded Header/Footer Logo" style={{ height: "24px", width: "auto", objectFit: "contain" }} />
											<a className="underline" href={draft.customLogoUrl} download="brand-logo.png">Download Logo</a>
										</div>
									)}
								</div>

								<div className="space-y-2 rounded-lg border p-3">
									<div className="text-xs font-semibold">2. Favicon &amp; PWA Pack Only (Tab + Apple + PWA)</div>
									<p className="text-[11px] text-kumo-muted">Upload square icon to auto-create 32px, 180px, 192px, 512px &amp; Maskable icons. Does not overwrite your Logo.</p>
									<div className="flex flex-wrap items-center gap-1.5">
										{PACK_MASK_SHAPES.map((mask) => {
											const active = draft.faviconPackShape === mask;
											return (
												<button
													key={mask}
													type="button"
													onClick={() => setValue("faviconPackShape", mask)}
													className="rounded border px-2 py-0.5 text-[11px] font-medium"
													style={active ? { borderColor: draft.brandAccentColor, background: `${draft.brandAccentColor}18`, color: draft.brandAccentColor } : undefined}
												>
													{mask === "original" ? "Original" : mask.charAt(0).toUpperCase() + mask.slice(1)}
												</button>
											);
										})}
									</div>
									<div className="flex flex-wrap gap-2">
										<label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium">
											<span>{uploadingPack ? "Building Pack…" : "Upload Favicon Image (Auto Pack)"}</span>
											<input
												className="sr-only"
												type="file"
												accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
												disabled={uploadingPack || saving}
												onChange={(event) => void handleBrandPackUpload(event, "favicon")}
											/>
										</label>
										{draft.customFavicon32Url && (
											<button type="button" className="rounded-md border px-2.5 py-1.5 text-xs" disabled={uploadingPack || saving} onClick={clearUploadedFaviconOnly}>
												Clear Favicon Pack
											</button>
										)}
									</div>
								</div>
							</div>

							<div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
								<span className="text-[11px] text-kumo-muted">Have one square brand mark? Upload once to populate both Logo and the full Favicon pack:</span>
								<label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium">
									<span>{uploadingPack ? "Building…" : "Upload 1 Image for Both"}</span>
									<input
										className="sr-only"
										type="file"
										accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
										disabled={uploadingPack || saving}
										onChange={(event) => void handleBrandPackUpload(event, "both")}
									/>
								</label>
							</div>

							{draft.customFavicon32Url && (
								<div className="grid gap-2 sm:grid-cols-3 md:grid-cols-5">
									{[
										{ label: "Favicon 32×32", url: draft.customFavicon32Url, download: "favicon-32.png" },
										{ label: "Apple Touch 180×180", url: draft.customAppleTouchUrl, download: "apple-touch-icon.png" },
										{ label: "PWA 192×192", url: draft.customPwa192Url, download: "pwa-icon-192.png" },
										{ label: "PWA 512×512", url: draft.customPwa512Url, download: "pwa-icon-512.png" },
										{ label: "PWA Maskable 512", url: draft.customPwaMaskableUrl, download: "pwa-icon-maskable.png" },
									].map((item) => item.url ? (
										<div key={item.label} className="grid justify-items-center gap-1 rounded border p-2 text-center text-[11px]">
											<img src={item.url} alt={item.label} style={{ width: "34px", height: "34px", objectFit: "contain" }} />
											<span className="font-medium leading-tight">{item.label}</span>
											<a className="text-kumo-muted underline" href={item.url} download={item.download}>Download</a>
										</div>
									) : null)}
								</div>
							)}
						</div>
						{renderSectionSaveBar("Save Logo & Icon changes")}
					</div>
					)}

					{showTab("header") && (
					<div className="space-y-4 rounded-xl border p-4">
						<div className="space-y-1">
							<h2 className="text-lg font-semibold">Header Menu Shape &amp; Color (Semi-Transparent / Solid / Outline)</h2>
							<p className="text-xs text-kumo-muted">Choose menu item shape (Pill, Rounded, Square, Bottom Underline, or Text Only), highlight style (Semi-Transparent glass tint with adjustable %, Solid Fill, Outline Ring, or Ghost), and custom menu colors.</p>
						</div>
						<div className="grid gap-4 md:grid-cols-2">
							<div className="space-y-2">
								<span className="block text-sm font-medium">Menu Item Shape</span>
								<div className="flex flex-wrap gap-2">
									{NAV_ITEM_SHAPES.map((shape) => {
										const active = draft.navItemShape === shape;
										const label = shape === "pill" ? "Pill / Capsule"
											: shape === "rounded" ? "Rounded Box"
												: shape === "square" ? "Square"
													: shape === "underline" ? "Bottom Line"
														: "Plain Text";
										return (
											<button
												key={shape}
												type="button"
												onClick={() => setValue("navItemShape", shape)}
												className="border px-3 py-1.5 text-xs font-medium"
												style={{
													borderRadius: shape === "pill" ? "999px" : shape === "rounded" ? "10px" : shape === "square" ? "4px" : "0px",
													borderColor: active ? draft.brandHoverColor : undefined,
													background: active ? `${draft.brandHoverColor}1A` : undefined,
													color: active ? draft.brandHoverColor : undefined,
												}}
											>
												{label}
											</button>
										);
									})}
								</div>
							</div>
							<div className="space-y-2">
								<span className="block text-sm font-medium">Active / Hover Color Style</span>
								<div className="flex flex-wrap gap-2">
									{NAV_FILL_STYLES.map((styleMode) => {
										const active = draft.navFillStyle === styleMode;
										const accent = draft.navBgColor || draft.brandHoverColor;
										const label = styleMode === "semi" ? "Semi-Transparent Glass"
											: styleMode === "solid" ? "Solid Fill"
												: styleMode === "outline" ? "Outline Ring"
													: "Ghost Text Only";
										return (
											<button
												key={styleMode}
												type="button"
												onClick={() => setValue("navFillStyle", styleMode)}
												className="rounded-lg border px-3 py-1.5 text-xs font-medium"
												style={active ? {
													borderColor: accent,
													background: styleMode === "solid" ? accent : styleMode === "semi" ? `${accent}24` : "transparent",
													color: styleMode === "solid" ? (draft.navActiveTextColor || "#FFFFFF") : accent,
												} : undefined}
											>
												{label}
											</button>
										);
									})}
								</div>
							</div>
						</div>
						<div className="grid gap-3 md:grid-cols-2">
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Menu / Tab Tint Opacity ({draft.navTintOpacity}%)</span>
								<div className="flex items-center gap-3">
									<input
										className="flex-1"
										type="range"
										min={5}
										max={100}
										value={draft.navTintOpacity}
										onChange={(event) => setValue("navTintOpacity", Number(event.currentTarget.value))}
									/>
									<input
										className="w-20 rounded-md border px-2 py-1 text-xs"
										type="number"
										min={5}
										max={100}
										value={draft.navTintOpacity}
										onChange={(event) => setValue("navTintOpacity", Number(event.currentTarget.value))}
									/>
								</div>
							</label>
							{(
								[
									{ key: "navBgColor", label: "Menu Active/Hover Accent Color", autoLabel: "Auto (follow Hover/Brand color)" },
									{ key: "navTextColor", label: "Menu Normal Text Color", autoLabel: "Auto (follow theme text)" },
									{ key: "navActiveTextColor", label: "Menu Active/Hover Text Color", autoLabel: "Auto (White for Solid, Accent for Semi)" },
								] as const
							).map((item) => (
								<div key={item.key} className="grid gap-1 text-sm">
									<span className="font-medium">{item.label}</span>
									<div className="flex flex-wrap items-center gap-3">
										<label className="flex items-center gap-1.5 text-xs">
											<input
												type="checkbox"
												checked={!draft[item.key]}
												onChange={(event) => setValue(item.key, event.currentTarget.checked ? "" : item.key === "navTextColor" ? draft.lightMutedText : item.key === "navActiveTextColor" && draft.navFillStyle === "solid" ? "#FFFFFF" : draft.brandHoverColor)}
											/>
											{item.autoLabel}
										</label>
										{draft[item.key] && (
											<div className="flex items-center gap-2">
												<input type="color" value={String(draft[item.key])} onChange={(event) => setValue(item.key, event.currentTarget.value)} />
												<code>{String(draft[item.key])}</code>
											</div>
										)}
									</div>
								</div>
							))}
						</div>
						<div className="space-y-3 rounded-lg border p-3">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div>
									<h3 className="text-sm font-semibold">Mobile Browser Address Tab Color &amp; Opacity</h3>
									<p className="text-xs text-kumo-muted">Controls mobile browser tab / address bar tint (<code>&lt;meta name=&quot;theme-color&quot;&gt;</code>).</p>
								</div>
								<div className="flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs">
									<span>Tab bar:</span>
									<span
										className="inline-block h-4 w-12 rounded border"
										style={{ background: formatThemeColorWithOpacity(draft.browserTabColor || draft.brandAccentColor, draft.browserTabOpacity, draft.brandAccentColor) }}
									/>
									<code>{formatThemeColorWithOpacity(draft.browserTabColor || draft.brandAccentColor, draft.browserTabOpacity, draft.brandAccentColor)}</code>
								</div>
							</div>
							<div className="grid gap-3 md:grid-cols-2">
								<div className="grid gap-1 text-sm">
									<span className="font-medium">Mobile Browser Tab Color</span>
									<div className="flex flex-wrap items-center gap-3">
										<label className="flex items-center gap-1.5 text-xs">
											<input
												type="checkbox"
												checked={!draft.browserTabColor}
												onChange={(event) => setValue("browserTabColor", event.currentTarget.checked ? "" : draft.brandAccentColor)}
											/>
											Auto (follow Brand Accent {draft.brandAccentColor})
										</label>
										{draft.browserTabColor && (
											<div className="flex items-center gap-2">
												<input type="color" value={draft.browserTabColor} onChange={(event) => setValue("browserTabColor", event.currentTarget.value)} />
												<code>{draft.browserTabColor}</code>
											</div>
										)}
									</div>
								</div>
								<label className="grid gap-1 text-sm">
									<span className="font-medium">Mobile Browser Tab Opacity ({draft.browserTabOpacity}%)</span>
									<div className="flex items-center gap-3">
										<input
											className="flex-1"
											type="range"
											min={10}
											max={100}
											value={draft.browserTabOpacity}
											onChange={(event) => setValue("browserTabOpacity", Number(event.currentTarget.value))}
										/>
										<input
											className="w-20 rounded-md border px-2 py-1 text-xs"
											type="number"
											min={10}
											max={100}
											value={draft.browserTabOpacity}
											onChange={(event) => setValue("browserTabOpacity", Number(event.currentTarget.value))}
										/>
									</div>
								</label>
							</div>
						</div>
						<div className="rounded-lg border p-3" style={{ background: draft.lightSurface, borderColor: draft.lightBorder }}>
							<span className="mb-2 block text-xs font-medium uppercase tracking-wider" style={{ color: draft.lightMutedText }}>Live Menu Strip Preview</span>
							<div className="flex flex-wrap items-center gap-2 text-sm" style={{ fontFamily: draft.headerFontFamily.trim() || draft.customFontFamily.trim() || "inherit" }}>
								{["Home (Active)", "AI", "Cybersecurity", "Software"].map((label, idx) => {
									const isActive = idx === 0;
									const accent = draft.navBgColor || draft.brandHoverColor;
									const radius = draft.navItemShape === "pill" ? "999px" : draft.navItemShape === "rounded" ? "10px" : draft.navItemShape === "square" ? "4px" : "0px";
									const tintHex = Math.round((draft.navTintOpacity / 100) * 255).toString(16).padStart(2, "0");
									const activeBg = draft.navItemShape === "none" || draft.navItemShape === "underline" || draft.navFillStyle === "outline" || draft.navFillStyle === "ghost"
										? "transparent"
										: draft.navFillStyle === "solid" ? accent : `${accent}${tintHex}`;
									const activeColor = draft.navActiveTextColor || (draft.navFillStyle === "solid" && draft.navItemShape !== "underline" && draft.navItemShape !== "none" ? "#FFFFFF" : accent);
									const shadow = !isActive || draft.navItemShape === "none"
										? "none"
										: draft.navItemShape === "underline"
											? `inset 0 -2.5px 0 0 ${accent}`
											: draft.navFillStyle === "outline"
												? `inset 0 0 0 1.5px ${accent}`
												: draft.navFillStyle === "semi"
													? `inset 0 0 0 1px ${accent}52`
													: "none";
									return (
										<span
											key={label}
											style={{
												padding: "6px 12px",
												borderRadius: radius,
												fontWeight: isActive ? 600 : 500,
												color: isActive ? activeColor : (draft.navTextColor || draft.lightMutedText),
												background: isActive ? activeBg : "transparent",
												boxShadow: shadow,
											}}
										>
											{label}
										</span>
									);
								})}
							</div>
						</div>
						<div className="grid gap-3 border-t pt-3 md:grid-cols-2">
							{THEME_TOGGLE_GROUPS[0].fields
								.filter((f) => f.key !== "liquidGlassEnabled" && f.key !== "hoverAccentHighlight")
								.map(renderField)}
							{renderField({ key: "logoMaxWidth", label: "Header logo max width (px)", type: "number", min: 80, max: 280 })}
							{renderField({ key: "downloadUrl", label: "Header download destination (optional)", type: "url" })}
							{renderField({ key: "downloadLabel", label: "Download button label", type: "text", maxLength: 32 })}
						</div>
						{renderSectionSaveBar("Save Menu & Header settings")}
					</div>
					)}

					{showTab("design") && (
					<div className="space-y-5">
					<div className="space-y-4 rounded-xl border p-4">
						<div className="space-y-1">
							<h2 className="text-lg font-semibold">Fonts &amp; Typography (Per-Field Control + Auto Webfont Loader)</h2>
							<p className="text-xs text-kumo-muted">How fonts apply: Pick a ready-made Google Font / system font from any dropdown OR type any Google Font family name (for example <code>Montserrat</code>, <code>Playfair Display</code>, or <code>JetBrains Mono</code>). Selected Google Fonts load automatically across live pages—zero CSS or code edits needed.</p>
						</div>
						<div className="grid gap-3 md:grid-cols-2">
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Base Typography Preset (Fallback when field = Default)</span>
								<select
									className="w-full rounded-md border px-3 py-2"
									value={draft.siteFontPreset}
									onChange={(event) => setValue("siteFontPreset", event.currentTarget.value)}
								>
									{SITE_FONT_PRESETS.map((preset) => (
										<option key={preset.id} value={preset.id}>{preset.label}</option>
									))}
								</select>
							</label>
							<div className="space-y-2 rounded-lg border p-3 text-sm">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div>
										<span className="block font-medium">Global Master Font (Fallback / Quick Apply)</span>
										<span className="block text-xs text-kumo-muted">Used anywhere a field below stays on Default, or copy to all 6 fields in one click.</span>
									</div>
								</div>
								<select
									className="w-full rounded-md border px-2.5 py-1.5 text-sm"
									value={CURATED_FONT_OPTIONS.some((opt) => opt.css === draft.customFontFamily) ? draft.customFontFamily : draft.customFontFamily ? "__custom__" : ""}
									onChange={(event) => {
										const picked = event.currentTarget.value;
										if (picked === "__custom__") return;
										setValue("customFontFamily", picked);
									}}
								>
									{CURATED_FONT_OPTIONS.map((opt) => (
										<option key={opt.id || "default-master"} value={opt.css}>
											{opt.label}{opt.category !== "Preset" ? ` [${opt.category}]` : ""}
										</option>
									))}
									{draft.customFontFamily && !CURATED_FONT_OPTIONS.some((opt) => opt.css === draft.customFontFamily) && (
										<option value="__custom__">Custom Font: {draft.customFontFamily}</option>
									)}
								</select>
								<div className="flex flex-wrap gap-2">
									<input
										className="flex-1 rounded-md border px-2.5 py-1.5 font-mono text-xs"
										style={{ minWidth: "180px" }}
										type="text"
										maxLength={80}
										placeholder="e.g. Inter, Poppins, Playfair Display"
										value={draft.customFontFamily}
										onChange={(event) => setValue("customFontFamily", event.currentTarget.value)}
									/>
									<button type="button" className="rounded-md border px-2.5 py-1.5 text-xs font-medium" onClick={applyGlobalFontToAllFields}>
										Apply to all 6 fields
									</button>
								</div>
							</div>
						</div>
						<div className="grid gap-3 md:grid-cols-2">
							{FONT_TARGET_FIELDS.map((item) => renderFontSelector(item.key, item.label, item.hint))}
						</div>
						{renderSectionSaveBar("Save Font settings")}
					</div>

					<div className="space-y-4 border-t pt-5">
						<h2 className="text-lg font-semibold">Site Text, Heading, Surface &amp; Border Colors</h2>
						<div className="grid gap-3 md:grid-cols-2">
							{renderField({ key: "liquidGlassEnabled", label: "Liquid Glass UI (translucent blur, depth & glass pills)", type: "checkbox" })}
							{renderField({ key: "hoverAccentHighlight", label: "Enable hover & active color highlights across UI", type: "checkbox" })}
						</div>
						<div className="grid gap-3 md:grid-cols-2">
							<div className="grid gap-1 text-sm">
								<span className="font-medium">Site Headings color (optional custom override)</span>
								<div className="flex flex-wrap items-center gap-3">
									<label className="flex items-center gap-1.5 text-xs">
										<input
											type="checkbox"
											checked={!draft.headingColor}
											onChange={(event) => setValue("headingColor", event.currentTarget.checked ? "" : draft.lightText)}
										/>
										Auto (follow Light/Dark text color)
									</label>
									{draft.headingColor && (
										<div className="flex items-center gap-2">
											<input type="color" value={draft.headingColor} onChange={(event) => setValue("headingColor", event.currentTarget.value)} />
											<code>{draft.headingColor}</code>
										</div>
									)}
								</div>
							</div>
							<div className="grid gap-1 text-sm">
								<span className="font-medium">Global Primary Buttons fill color (optional override)</span>
								<div className="flex flex-wrap items-center gap-3">
									<label className="flex items-center gap-1.5 text-xs">
										<input
											type="checkbox"
											checked={!draft.globalButtonBgColor}
											onChange={(event) => setValue("globalButtonBgColor", event.currentTarget.checked ? "" : draft.brandAccentColor)}
										/>
										Auto (follow Brand Accent color)
									</label>
									{draft.globalButtonBgColor && (
										<div className="flex items-center gap-2">
											<input type="color" value={draft.globalButtonBgColor} onChange={(event) => setValue("globalButtonBgColor", event.currentTarget.value)} />
											<code>{draft.globalButtonBgColor}</code>
										</div>
									)}
								</div>
							</div>
							<div className="grid gap-1 text-sm">
								<span className="font-medium">Global Primary Buttons text color (optional override)</span>
								<div className="flex flex-wrap items-center gap-3">
									<label className="flex items-center gap-1.5 text-xs">
										<input
											type="checkbox"
											checked={!draft.globalButtonTextColor}
											onChange={(event) => setValue("globalButtonTextColor", event.currentTarget.checked ? "" : "#FFFFFF")}
										/>
										Auto (White #FFFFFF)
									</label>
									{draft.globalButtonTextColor && (
										<div className="flex items-center gap-2">
											<input type="color" value={draft.globalButtonTextColor} onChange={(event) => setValue("globalButtonTextColor", event.currentTarget.value)} />
											<code>{draft.globalButtonTextColor}</code>
										</div>
									)}
								</div>
							</div>
						</div>
						<div className="space-y-3 rounded-lg border p-3">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div>
									<h3 className="text-sm font-semibold">Global Buttons Opacity, Shape &amp; Fill Style</h3>
									<p className="text-xs text-kumo-muted">Customize button color opacity (10%–100%), fill style (Solid, Semi-Transparent, Outline, Liquid Glass), and corner shape across primary site buttons.</p>
								</div>
								<div className="flex items-center gap-2">
									<span
										style={{
											display: "inline-flex",
											alignItems: "center",
											padding: "7px 16px",
											fontSize: "12px",
											fontWeight: 600,
											borderRadius: draft.globalButtonShape === "pill" ? "999px" : draft.globalButtonShape === "rounded" ? "10px" : "4px",
											background: draft.globalButtonFillStyle === "outline"
												? "transparent"
												: formatThemeColorWithOpacity(draft.globalButtonBgColor || draft.brandAccentColor, draft.globalButtonOpacity, draft.brandAccentColor),
											color: draft.globalButtonFillStyle === "outline" || draft.globalButtonFillStyle === "semi"
												? (draft.globalButtonTextColor || draft.globalButtonBgColor || draft.brandAccentColor)
												: (draft.globalButtonTextColor || "#FFFFFF"),
											border: draft.globalButtonFillStyle === "outline"
												? `1.5px solid ${formatThemeColorWithOpacity(draft.globalButtonBgColor || draft.brandAccentColor, draft.globalButtonOpacity, draft.brandAccentColor)}`
												: "1px solid transparent",
										}}
									>
										Button Preview ({draft.globalButtonOpacity}%)
									</span>
								</div>
							</div>
							<div className="grid gap-3 md:grid-cols-3">
								<label className="grid gap-1 text-sm">
									<span className="font-medium">Button Opacity ({draft.globalButtonOpacity}%)</span>
									<div className="flex items-center gap-2">
										<input
											className="flex-1"
											type="range"
											min={10}
											max={100}
											value={draft.globalButtonOpacity}
											onChange={(event) => setValue("globalButtonOpacity", Number(event.currentTarget.value))}
										/>
										<input
											className="w-16 rounded-md border px-2 py-1 text-xs"
											type="number"
											min={10}
											max={100}
											value={draft.globalButtonOpacity}
											onChange={(event) => setValue("globalButtonOpacity", Number(event.currentTarget.value))}
										/>
									</div>
								</label>
								<div className="grid gap-1 text-sm">
									<span className="font-medium">Button Fill Style</span>
									<div className="flex flex-wrap gap-1.5">
										{GLOBAL_BUTTON_FILLS.map((fill) => {
											const active = draft.globalButtonFillStyle === fill;
											return (
												<button
													key={fill}
													type="button"
													onClick={() => setValue("globalButtonFillStyle", fill)}
													className="rounded-md border px-2.5 py-1 text-xs font-medium capitalize"
													style={active ? { borderColor: draft.brandAccentColor, background: `${draft.brandAccentColor}1A`, color: draft.brandAccentColor } : undefined}
												>
													{fill}
												</button>
											);
										})}
									</div>
								</div>
								<div className="grid gap-1 text-sm">
									<span className="font-medium">Button Shape</span>
									<div className="flex flex-wrap gap-1.5">
										{GLOBAL_BUTTON_SHAPES.map((shape) => {
											const active = draft.globalButtonShape === shape;
											return (
												<button
													key={shape}
													type="button"
													onClick={() => setValue("globalButtonShape", shape)}
													className="border px-2.5 py-1 text-xs font-medium capitalize"
													style={{
														borderRadius: shape === "pill" ? "999px" : shape === "rounded" ? "10px" : "4px",
														borderColor: active ? draft.brandAccentColor : undefined,
														background: active ? `${draft.brandAccentColor}1A` : undefined,
														color: active ? draft.brandAccentColor : undefined,
													}}
												>
													{shape}
												</button>
											);
										})}
									</div>
								</div>
							</div>
						</div>
						<div className="grid gap-3 md:grid-cols-2">
							{BRAND_COLORS_FIELDS.map(renderField)}
						</div>
						<div className="space-y-4 border-t pt-5">
							<div className="space-y-1">
								<h2 className="text-lg font-semibold">Site Scrolling, Top Progress Bar (Near Tab) &amp; Floating Scroll Button Studio</h2>
								<p className="text-xs text-kumo-muted">Customize the top scroll progress bar that moves under the browser tab while scrolling, page scroll behavior, scrollbar style/color/opacity, and the floating Scroll-to-Top button.</p>
							</div>
							<div className="rounded-lg border p-3" style={{ background: draft.lightSurface, borderColor: draft.lightBorder }}>
								<span className="mb-2 block text-xs font-medium uppercase tracking-wider" style={{ color: draft.lightMutedText }}>Live Tab + Scroll Progress &amp; Floating Button Preview</span>
								<div className="overflow-hidden rounded-lg border" style={{ borderColor: draft.lightBorder }}>
									<div
										className="flex items-center justify-between px-3 py-1.5 text-xs font-medium text-white"
										style={{ background: formatThemeColorWithOpacity(draft.browserTabColor || draft.brandAccentColor, draft.browserTabOpacity, draft.brandAccentColor) }}
									>
										<span>Mobile Address Tab ({draft.browserTabColor || draft.brandAccentColor} · {draft.browserTabOpacity}%)</span>
										<span>mrkrn.com</span>
									</div>
									{draft.readingProgressBarVisible && (
										<div style={{ background: "rgba(0,0,0,0.06)", width: "100%", height: `${draft.readingProgressHeight}px` }}>
											<div
												style={{
													width: "62%",
													height: "100%",
													background: formatThemeColorWithOpacity(draft.readingProgressColor || draft.brandAccentColor, draft.readingProgressOpacity, draft.brandAccentColor),
												}}
											/>
										</div>
									)}
									<div className="flex items-center justify-between px-3 py-2 text-xs" style={{ color: draft.lightMutedText }}>
										<span>Page scroll: <strong>{draft.scrollBehavior}</strong> · Scrollbar: <strong>{draft.scrollbarWidthStyle}</strong> · Floating: <strong>{draft.scrollButtonMode}</strong></span>
										{draft.scrollToTopEnabled && (
											<div className="flex items-center gap-1.5">
												{draft.scrollButtonMode !== "down-only" && (
													<span
														title="Scroll Up"
														style={{
															display: "inline-grid",
															placeItems: "center",
															width: draft.scrollButtonSize === "compact" ? "28px" : draft.scrollButtonSize === "large" ? "40px" : "34px",
															height: draft.scrollButtonSize === "compact" ? "28px" : draft.scrollButtonSize === "large" ? "40px" : "34px",
															borderRadius: draft.scrollButtonShape === "circle" || draft.scrollButtonShape === "pill" ? "999px" : draft.scrollButtonShape === "rounded" ? "10px" : "4px",
															background: formatThemeColorWithOpacity(draft.scrollButtonBgColor || draft.brandAccentColor, draft.scrollButtonOpacity, draft.brandAccentColor),
															color: draft.scrollButtonTextColor || "#FFFFFF",
															fontWeight: 700,
														}}
													>
														↑
													</span>
												)}
												{draft.scrollButtonMode !== "top-only" && (
													<span
														title="Scroll Down"
														style={{
															display: "inline-grid",
															placeItems: "center",
															width: draft.scrollButtonSize === "compact" ? "28px" : draft.scrollButtonSize === "large" ? "40px" : "34px",
															height: draft.scrollButtonSize === "compact" ? "28px" : draft.scrollButtonSize === "large" ? "40px" : "34px",
															borderRadius: draft.scrollButtonShape === "circle" || draft.scrollButtonShape === "pill" ? "999px" : draft.scrollButtonShape === "rounded" ? "10px" : "4px",
															background: formatThemeColorWithOpacity(draft.scrollButtonBgColor || draft.brandAccentColor, draft.scrollButtonOpacity, draft.brandAccentColor),
															color: draft.scrollButtonTextColor || "#FFFFFF",
															fontWeight: 700,
														}}
													>
														↓
													</span>
												)}
											</div>
										)}
									</div>
								</div>
							</div>
							<div className="grid gap-3 md:grid-cols-2">
								{renderField({ key: "readingProgressBarVisible", label: "Show top scroll progress strip under tab", type: "checkbox" })}
								{renderField({ key: "scrollToTopEnabled", label: "Show floating Scroll button(s) (Up / Down)", type: "checkbox" })}
							</div>
							<div className="grid gap-3 rounded-lg border p-3 md:grid-cols-2">
								<div className="grid gap-1 text-sm md:col-span-2">
									<span className="font-medium">Floating Scroll Button Direction Mode</span>
									<div className="flex flex-wrap gap-1.5">
										{SCROLL_BUTTON_MODES.map((mode) => {
											const active = draft.scrollButtonMode === mode;
											const label = mode === "up-down" ? "Up & Down (Auto ↑ ↓)"
												: mode === "smart" ? "Smart Flip (↓ Top / ↑ Bottom)"
													: mode === "top-only" ? "Up Only (↑)"
														: "Down Only (↓)";
											return (
												<button
													key={mode}
													type="button"
													onClick={() => setValue("scrollButtonMode", mode)}
													className="rounded-md border px-2.5 py-1 text-xs font-medium"
													style={active ? { borderColor: draft.brandAccentColor, background: `${draft.brandAccentColor}1A`, color: draft.brandAccentColor } : undefined}
												>
													{label}
												</button>
											);
										})}
									</div>
								</div>
							</div>
							<div className="grid gap-3 rounded-lg border p-3 md:grid-cols-3">
								<div className="grid gap-1 text-sm">
									<span className="font-medium">Scroll Progress Strip Color</span>
									<div className="flex flex-wrap items-center gap-2">
										<label className="flex items-center gap-1.5 text-xs">
											<input
												type="checkbox"
												checked={!draft.readingProgressColor}
												onChange={(event) => setValue("readingProgressColor", event.currentTarget.checked ? "" : draft.brandAccentColor)}
											/>
											Auto (Brand Accent)
										</label>
										{draft.readingProgressColor && (
											<div className="flex items-center gap-2">
												<input type="color" value={draft.readingProgressColor} onChange={(event) => setValue("readingProgressColor", event.currentTarget.value)} />
												<code>{draft.readingProgressColor}</code>
											</div>
										)}
									</div>
								</div>
								<label className="grid gap-1 text-sm">
									<span className="font-medium">Progress Strip Opacity ({draft.readingProgressOpacity}%)</span>
									<div className="flex items-center gap-2">
										<input className="flex-1" type="range" min={10} max={100} value={draft.readingProgressOpacity} onChange={(event) => setValue("readingProgressOpacity", Number(event.currentTarget.value))} />
										<input className="w-16 rounded-md border px-2 py-1 text-xs" type="number" min={10} max={100} value={draft.readingProgressOpacity} onChange={(event) => setValue("readingProgressOpacity", Number(event.currentTarget.value))} />
									</div>
								</label>
								<label className="grid gap-1 text-sm">
									<span className="font-medium">Progress Strip Thickness ({draft.readingProgressHeight}px)</span>
									<div className="flex items-center gap-2">
										<input className="flex-1" type="range" min={2} max={8} value={draft.readingProgressHeight} onChange={(event) => setValue("readingProgressHeight", Number(event.currentTarget.value))} />
										<input className="w-16 rounded-md border px-2 py-1 text-xs" type="number" min={2} max={8} value={draft.readingProgressHeight} onChange={(event) => setValue("readingProgressHeight", Number(event.currentTarget.value))} />
									</div>
								</label>
							</div>
							<div className="grid gap-3 rounded-lg border p-3 md:grid-cols-2">
								<div className="grid gap-1 text-sm">
									<span className="font-medium">Floating Scroll Button Position</span>
									<div className="flex flex-wrap gap-1.5">
										{SCROLL_BUTTON_POSITIONS.map((pos) => {
											const active = draft.scrollButtonPosition === pos;
											return (
												<button
													key={pos}
													type="button"
													onClick={() => setValue("scrollButtonPosition", pos)}
													className="rounded-md border px-2.5 py-1 text-xs font-medium capitalize"
													style={active ? { borderColor: draft.brandAccentColor, background: `${draft.brandAccentColor}1A`, color: draft.brandAccentColor } : undefined}
												>
													{pos.replace("-", " ")}
												</button>
											);
										})}
									</div>
								</div>
								<div className="grid gap-1 text-sm">
									<span className="font-medium">Floating Scroll Button Shape &amp; Size</span>
									<div className="flex flex-wrap gap-1.5">
										{SCROLL_BUTTON_SHAPES.map((shape) => {
											const active = draft.scrollButtonShape === shape;
											return (
												<button
													key={shape}
													type="button"
													onClick={() => setValue("scrollButtonShape", shape)}
													className="rounded-md border px-2 py-1 text-xs font-medium capitalize"
													style={active ? { borderColor: draft.brandAccentColor, background: `${draft.brandAccentColor}1A`, color: draft.brandAccentColor } : undefined}
												>
													{shape}
												</button>
											);
										})}
										<select
											className="rounded-md border px-2 py-1 text-xs"
											value={draft.scrollButtonSize}
											onChange={(event) => setValue("scrollButtonSize", event.currentTarget.value as AppearanceSettings["scrollButtonSize"])}
										>
											{SCROLL_BUTTON_SIZES.map((sz) => (
												<option key={sz} value={sz}>{sz} size</option>
											))}
										</select>
									</div>
								</div>
								<div className="grid gap-1 text-sm">
									<span className="font-medium">Floating Scroll Button Color</span>
									<div className="flex flex-wrap items-center gap-2">
										<label className="flex items-center gap-1.5 text-xs">
											<input
												type="checkbox"
												checked={!draft.scrollButtonBgColor}
												onChange={(event) => setValue("scrollButtonBgColor", event.currentTarget.checked ? "" : draft.brandAccentColor)}
											/>
											Auto (Brand Accent)
										</label>
										{draft.scrollButtonBgColor && (
											<div className="flex items-center gap-2">
												<input type="color" value={draft.scrollButtonBgColor} onChange={(event) => setValue("scrollButtonBgColor", event.currentTarget.value)} />
												<code>{draft.scrollButtonBgColor}</code>
											</div>
										)}
									</div>
								</div>
								<div className="grid gap-1 text-sm">
									<span className="font-medium">Floating Scroll Button Icon Color</span>
									<div className="flex flex-wrap items-center gap-2">
										<label className="flex items-center gap-1.5 text-xs">
											<input
												type="checkbox"
												checked={!draft.scrollButtonTextColor}
												onChange={(event) => setValue("scrollButtonTextColor", event.currentTarget.checked ? "" : "#FFFFFF")}
											/>
											Auto (White #FFFFFF)
										</label>
										{draft.scrollButtonTextColor && (
											<div className="flex items-center gap-2">
												<input type="color" value={draft.scrollButtonTextColor} onChange={(event) => setValue("scrollButtonTextColor", event.currentTarget.value)} />
												<code>{draft.scrollButtonTextColor}</code>
											</div>
										)}
									</div>
								</div>
								<label className="grid gap-1 text-sm">
									<span className="font-medium">Floating Scroll Button Opacity ({draft.scrollButtonOpacity}%)</span>
									<div className="flex items-center gap-2">
										<input className="flex-1" type="range" min={10} max={100} value={draft.scrollButtonOpacity} onChange={(event) => setValue("scrollButtonOpacity", Number(event.currentTarget.value))} />
										<input className="w-16 rounded-md border px-2 py-1 text-xs" type="number" min={10} max={100} value={draft.scrollButtonOpacity} onChange={(event) => setValue("scrollButtonOpacity", Number(event.currentTarget.value))} />
									</div>
								</label>
								<div className="grid gap-1 text-sm">
									<span className="font-medium">Page Scroll Motion &amp; Scrollbar Style</span>
									<div className="flex flex-wrap gap-2">
										<select
											className="rounded-md border px-2 py-1 text-xs"
											value={draft.scrollBehavior}
											onChange={(event) => setValue("scrollBehavior", event.currentTarget.value as AppearanceSettings["scrollBehavior"])}
										>
											{SCROLL_BEHAVIORS.map((mode) => (
												<option key={mode} value={mode}>{mode === "smooth" ? "Smooth scrolling" : "Instant (auto)"}</option>
											))}
										</select>
										<select
											className="rounded-md border px-2 py-1 text-xs"
											value={draft.scrollbarWidthStyle}
											onChange={(event) => setValue("scrollbarWidthStyle", event.currentTarget.value as AppearanceSettings["scrollbarWidthStyle"])}
										>
											{SCROLLBAR_WIDTH_STYLES.map((sb) => (
												<option key={sb} value={sb}>Scrollbar: {sb}</option>
											))}
										</select>
									</div>
								</div>
								<div className="grid gap-1 text-sm">
									<span className="font-medium">Scrollbar Thumb Color</span>
									<div className="flex flex-wrap items-center gap-2">
										<label className="flex items-center gap-1.5 text-xs">
											<input
												type="checkbox"
												checked={!draft.scrollbarColor}
												onChange={(event) => setValue("scrollbarColor", event.currentTarget.checked ? "" : draft.brandAccentColor)}
											/>
											Auto (Muted theme)
										</label>
										{draft.scrollbarColor && (
											<div className="flex items-center gap-2">
												<input type="color" value={draft.scrollbarColor} onChange={(event) => setValue("scrollbarColor", event.currentTarget.value)} />
												<code>{draft.scrollbarColor}</code>
											</div>
										)}
									</div>
								</div>
								<label className="grid gap-1 text-sm">
									<span className="font-medium">Scrollbar Opacity ({draft.scrollbarOpacity}%)</span>
									<div className="flex items-center gap-2">
										<input className="flex-1" type="range" min={10} max={100} value={draft.scrollbarOpacity} onChange={(event) => setValue("scrollbarOpacity", Number(event.currentTarget.value))} />
										<input className="w-16 rounded-md border px-2 py-1 text-xs" type="number" min={10} max={100} value={draft.scrollbarOpacity} onChange={(event) => setValue("scrollbarOpacity", Number(event.currentTarget.value))} />
									</div>
								</label>
							</div>
						</div>
						{renderSectionSaveBar("Save Colors & Dimensions")}
					</div>
					</div>
					)}

					{showTab("newsletter-design") && (
					<div className="space-y-4 rounded-xl border p-4">
						<div className="space-y-1">
							<h2 className="text-lg font-semibold">Newsletter Section (Texts, Colors &amp; Live Preview)</h2>
							<p className="text-xs text-kumo-muted">Edit every text inside the homepage Newsletter box (eyebrow, heading, description, placeholder, consent, privacy note, button text) and customize its background, text, border, and Subscribe button colors.</p>
						</div>
						<div className="grid gap-3 md:grid-cols-2">
							{renderField({ key: "newsletterEyebrow", label: "Eyebrow label", type: "text", maxLength: 60 })}
							{renderField({ key: "newsletterTitle", label: "Newsletter heading", type: "text", maxLength: 100 })}
							{renderField({ key: "newsletterPlaceholder", label: "Email input placeholder", type: "text", maxLength: 80 })}
							{renderField({ key: "newsletterButtonLabel", label: "Subscribe button text", type: "text", maxLength: 32 })}
						</div>
						<div className="grid gap-3">
							{renderField({ key: "newsletterDescription", label: "Description text", type: "text", maxLength: 240 })}
							{renderField({ key: "newsletterConsentLabel", label: "Consent checkbox label", type: "text", maxLength: 240 })}
							{renderField({ key: "newsletterPrivacyNote", label: "Privacy notice below consent", type: "text", maxLength: 320 })}
						</div>
						<div className="grid gap-3 md:grid-cols-3">
							{(
								[
									{ key: "newsletterBgColor", label: "Newsletter Background color", autoLabel: "Auto (transparent)", fallback: draft.lightSurface },
									{ key: "newsletterTextColor", label: "Newsletter Text color", autoLabel: "Auto (theme text)", fallback: draft.lightText },
									{ key: "newsletterEyebrowColor", label: "Eyebrow Accent color", autoLabel: "Auto (Brand Accent)", fallback: draft.brandAccentColor },
									{ key: "newsletterBorderColor", label: "Border & Input ring color", autoLabel: "Auto (theme border)", fallback: draft.lightBorder },
									{ key: "newsletterButtonBgColor", label: "Subscribe Button color", autoLabel: "Auto (Global Button)", fallback: draft.globalButtonBgColor || draft.brandAccentColor },
									{ key: "newsletterButtonTextColor", label: "Subscribe Button text color", autoLabel: "Auto (White #FFFFFF)", fallback: "#FFFFFF" },
								] as const
							).map((item) => (
								<div key={item.key} className="grid gap-1 text-sm">
									<span className="font-medium">{item.label}</span>
									<div className="flex flex-wrap items-center gap-3">
										<label className="flex items-center gap-1.5 text-xs">
											<input
												type="checkbox"
												checked={!draft[item.key]}
												onChange={(event) => setValue(item.key, event.currentTarget.checked ? "" : item.fallback)}
											/>
											{item.autoLabel}
										</label>
										{draft[item.key] && (
											<div className="flex items-center gap-2">
												<input type="color" value={String(draft[item.key])} onChange={(event) => setValue(item.key, event.currentTarget.value)} />
												<code>{String(draft[item.key])}</code>
											</div>
										)}
									</div>
								</div>
							))}
						</div>
						<div className="grid gap-4 border-t pt-4 md:grid-cols-2">
							<div className="space-y-3 rounded-lg border p-3">
								<span className="block text-sm font-semibold">Email Input Bar (Size, Width &amp; Transparency)</span>
								<div className="grid gap-2.5 sm:grid-cols-2">
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Input Size</span>
										<select className="rounded-md border px-2.5 py-1.5" value={draft.newsletterInputSize} onChange={(event) => setValue("newsletterInputSize", event.currentTarget.value)}>
											{NEWSLETTER_CONTROL_SIZES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
										</select>
									</label>
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Input Shape</span>
										<select className="rounded-md border px-2.5 py-1.5" value={draft.newsletterInputShape} onChange={(event) => setValue("newsletterInputShape", event.currentTarget.value)}>
											{NEWSLETTER_SHAPES.map((s) => <option key={s} value={s}>{s === "pill" ? "Pill" : s === "rounded" ? "Rounded" : "Square"}</option>)}
										</select>
									</label>
									<label className="grid gap-1 text-xs sm:col-span-2">
										<span className="font-medium">Input Transparency / Style</span>
										<select className="rounded-md border px-2.5 py-1.5" value={draft.newsletterInputFillStyle} onChange={(event) => setValue("newsletterInputFillStyle", event.currentTarget.value)}>
											{NEWSLETTER_INPUT_FILLS.map((m) => (
												<option key={m} value={m}>
													{m === "glass" ? "Liquid Glass Blur"
														: m === "transparent" ? "Clear Transparent (Outline)"
															: m === "semi" ? "Semi-Transparent Fill"
																: m === "solid" ? "Solid Fill"
																	: "Bottom Underline Only"}
												</option>
											))}
										</select>
									</label>
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Width ({draft.newsletterInputWidth}%)</span>
										<input type="range" min={50} max={100} value={draft.newsletterInputWidth} onChange={(event) => setValue("newsletterInputWidth", Number(event.currentTarget.value))} />
									</label>
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Fill Opacity ({draft.newsletterInputOpacity}%)</span>
										<input type="range" min={5} max={90} value={draft.newsletterInputOpacity} onChange={(event) => setValue("newsletterInputOpacity", Number(event.currentTarget.value))} />
									</label>
								</div>
							</div>

							<div className="space-y-3 rounded-lg border p-3">
								<span className="block text-sm font-semibold">Subscribe Button (Size, Width &amp; Transparency)</span>
								<div className="grid gap-2.5 sm:grid-cols-2">
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Button Size</span>
										<select className="rounded-md border px-2.5 py-1.5" value={draft.newsletterButtonSize} onChange={(event) => setValue("newsletterButtonSize", event.currentTarget.value)}>
											{NEWSLETTER_CONTROL_SIZES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
										</select>
									</label>
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Button Width</span>
										<select className="rounded-md border px-2.5 py-1.5" value={draft.newsletterButtonWidth} onChange={(event) => setValue("newsletterButtonWidth", event.currentTarget.value)}>
											{NEWSLETTER_BUTTON_WIDTHS.map((w) => (
												<option key={w} value={w}>{w === "auto" ? "Compact (Auto)" : w === "half" ? "Half (50%)" : "Full Width (100%)"}</option>
											))}
										</select>
									</label>
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Button Shape</span>
										<select className="rounded-md border px-2.5 py-1.5" value={draft.newsletterButtonShape} onChange={(event) => setValue("newsletterButtonShape", event.currentTarget.value)}>
											{NEWSLETTER_SHAPES.map((s) => <option key={s} value={s}>{s === "pill" ? "Pill" : s === "rounded" ? "Rounded" : "Square"}</option>)}
										</select>
									</label>
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Tint Opacity ({draft.newsletterButtonOpacity}%)</span>
										<input type="range" min={5} max={90} value={draft.newsletterButtonOpacity} onChange={(event) => setValue("newsletterButtonOpacity", Number(event.currentTarget.value))} />
									</label>
									<label className="grid gap-1 text-xs sm:col-span-2">
										<span className="font-medium">Button Transparency / Style</span>
										<select className="rounded-md border px-2.5 py-1.5" value={draft.newsletterButtonFillStyle} onChange={(event) => setValue("newsletterButtonFillStyle", event.currentTarget.value)}>
											{NEWSLETTER_BUTTON_FILLS.map((m) => (
												<option key={m} value={m}>
													{m === "solid" ? "Solid Filled Button"
														: m === "semi" ? "Semi-Transparent Glass Tint"
															: m === "outline" ? "Outline Ring (Transparent Center)"
																: m === "transparent" ? "Transparent Soft Tint"
																	: "Ghost Text Only"}
												</option>
											))}
										</select>
									</label>
								</div>
							</div>
						</div>
						{(() => {
							const inputRadius = draft.newsletterInputFillStyle === "underline"
								? "0px"
								: draft.newsletterInputShape === "pill" ? "999px" : draft.newsletterInputShape === "rounded" ? "12px" : "4px";
							const inputPadding = draft.newsletterInputSize === "compact" ? "5px 12px" : draft.newsletterInputSize === "large" ? "11px 18px" : "8px 14px";
							const inputFontSize = draft.newsletterInputSize === "compact" ? "12px" : draft.newsletterInputSize === "large" ? "15px" : "13px";
							const inputBg = draft.newsletterInputFillStyle === "transparent" || draft.newsletterInputFillStyle === "underline"
								? "transparent"
								: draft.newsletterInputFillStyle === "solid"
									? draft.lightSurface
									: `${draft.newsletterBorderColor || draft.lightBorder}${Math.round((draft.newsletterInputOpacity / 100) * 255).toString(16).padStart(2, "0")}`;
							const btnRadius = draft.newsletterButtonShape === "pill" ? "999px" : draft.newsletterButtonShape === "rounded" ? "10px" : "4px";
							const btnPadding = draft.newsletterButtonSize === "compact" ? "5px 14px" : draft.newsletterButtonSize === "large" ? "11px 22px" : "8px 18px";
							const btnAccent = draft.newsletterButtonBgColor || draft.globalButtonBgColor || draft.brandAccentColor;
							const btnAlphaHex = Math.round((draft.newsletterButtonOpacity / 100) * 255).toString(16).padStart(2, "0");
							const btnBg = draft.newsletterButtonFillStyle === "solid"
								? btnAccent
								: draft.newsletterButtonFillStyle === "outline" || draft.newsletterButtonFillStyle === "ghost"
									? "transparent"
									: `${btnAccent}${btnAlphaHex}`;
							const btnColor = draft.newsletterButtonTextColor || (draft.newsletterButtonFillStyle === "solid" ? (draft.globalButtonTextColor || "#FFFFFF") : btnAccent);
							const btnBorder = draft.newsletterButtonFillStyle === "outline"
								? `1.5px solid ${btnAccent}`
								: draft.newsletterButtonFillStyle === "semi"
									? `1px solid ${btnAccent}66`
									: "1px solid transparent";
							const btnWidth = draft.newsletterButtonWidth === "full" ? "100%" : draft.newsletterButtonWidth === "half" ? "50%" : "fit-content";
							return (
								<div
									className="rounded-xl border p-4"
									style={{
										background: draft.newsletterBgColor || draft.lightSurface,
										color: draft.newsletterTextColor || draft.lightText,
										borderColor: draft.newsletterBorderColor || draft.lightBorder,
									}}
								>
									<p className="text-xs font-semibold uppercase tracking-widest" style={{ color: draft.newsletterEyebrowColor || draft.brandAccentColor }}>
										{draft.newsletterEyebrow}
									</p>
									<h3 className="mt-1 text-lg font-semibold" style={{ color: draft.newsletterTextColor || draft.lightText }}>
										{draft.newsletterTitle}
									</h3>
									<p className="mt-1 text-xs opacity-90">{draft.newsletterDescription}</p>
									<div className="mt-3 grid gap-2">
										<span
											className="border opacity-85"
											style={{
												width: `${draft.newsletterInputWidth}%`,
												borderRadius: inputRadius,
												padding: inputPadding,
												fontSize: inputFontSize,
												background: inputBg,
												borderColor: draft.newsletterBorderColor || draft.lightBorder,
												borderWidth: draft.newsletterInputFillStyle === "underline" ? "0 0 1.5px 0" : "1px",
											}}
										>
											{draft.newsletterPlaceholder}
										</span>
										<span
											className="text-center font-medium"
											style={{
												width: btnWidth,
												borderRadius: btnRadius,
												padding: btnPadding,
												fontSize: draft.newsletterButtonSize === "compact" ? "12px" : draft.newsletterButtonSize === "large" ? "15px" : "13px",
												background: btnBg,
												color: btnColor,
												border: btnBorder,
											}}
										>
											{draft.newsletterButtonLabel}
										</span>
									</div>
									<p className="mt-2 text-xs opacity-80">[ ] {draft.newsletterConsentLabel}</p>
									<p className="mt-1 text-[11px] opacity-70">{draft.newsletterPrivacyNote}</p>
								</div>
							);
						})()}
						{renderSectionSaveBar("Save Newsletter settings")}
					</div>
					)}

					{activeSection === "all" && THEME_TOGGLE_GROUPS.map((group) => (
						<div key={group.title} className="space-y-3 border-t pt-5">
							<h2 className="text-lg font-semibold">{group.title}</h2>
							<div className="grid gap-3 md:grid-cols-2">
								{group.fields.map(renderField)}
							</div>
						</div>
					))}

					{showTab("settings") && (
						<SiteSettingsFormattingPanel
							draft={draft}
							siteDraft={siteDraft}
							setValue={setValue}
							setSiteField={setSiteField}
							setSeoField={setSeoField}
							renderField={renderField}
							renderSectionSaveBar={renderSectionSaveBar}
						/>
					)}

					{showTab("seo") && (
						<SeoSettingsPanel
							draft={draft}
							siteDraft={siteDraft}
							setValue={setValue}
							setSiteField={setSiteField}
							setSeoField={setSeoField}
							renderField={renderField}
							renderSectionSaveBar={renderSectionSaveBar}
							uploadingSeoImage={uploadingPack}
							onUploadSeoImage={(event) => void handleSeoOgImageUpload(event)}
							onClearSeoImage={() => void clearSeoOgImage()}
						/>
					)}

					{showTab("footer") && (
					<div className="space-y-5">
					<div className="space-y-4 border-t pt-5">
						<div className="space-y-1">
							<h2 className="text-lg font-semibold">3-Box Author Identity Studio (Color, Size, Opacity &amp; Font per Box)</h2>
							<p className="text-xs text-kumo-muted">Customize all 3 Author parts independently: Box 1 (Avatar Initials Badge), Box 2 (Author Name), and Box 3 (Role / Custom Tag Badge). Each box has independent color, size, opacity, shape, and font.</p>
						</div>
						<div className="grid gap-3 lg:grid-cols-3">
							{/* Author Box 1 */}
							<div className="space-y-2.5 rounded-xl border p-3">
								<div>
									<div className="text-xs font-semibold">Author Box 1 (Avatar Initials Badge)</div>
									<div className="text-[11px] text-kumo-muted">1–3 letters from author display name</div>
								</div>
								<div className="flex flex-wrap gap-1.5">
									{([1, 2, 3] as const).map((count) => {
										const active = draft.authorAvatarLetterCount === count;
										return (
											<button
												key={count}
												type="button"
												onClick={() => setValue("authorAvatarLetterCount", count)}
												className="rounded border px-2 py-1 text-[11px] font-medium"
												style={active ? { borderColor: draft.brandAccentColor, background: `${draft.brandAccentColor}18`, color: draft.brandAccentColor } : undefined}
											>
												{count} {count === 1 ? "Letter" : "Letters"} ({getAuthorAvatarInitials("Elena Rostova", count)})
											</button>
										);
									})}
								</div>
								<label className="grid gap-1 text-xs">
									<span className="font-medium">Badge Shape</span>
									<select className="w-full rounded-md border px-2 py-1 text-xs" value={draft.authorAvatarShape} onChange={(e) => setValue("authorAvatarShape", e.currentTarget.value)}>
										{AUTHOR_AVATAR_SHAPES.map((s) => (
											<option key={s} value={s}>{s === "none" ? "No Shape (Text Only)" : s.charAt(0).toUpperCase() + s.slice(1)}</option>
										))}
									</select>
								</label>
								<div className="grid gap-2 sm:grid-cols-2">
									{(
										[
											{ key: "authorAvatarTextColor", label: "Text Color", fallback: "#FFFFFF" },
											{ key: "authorAvatarBgColor", label: "Shape Color", fallback: draft.brandAccentColor },
										] as const
									).map((c) => (
										<div key={c.key} className="grid gap-1 text-xs">
											<span className="font-medium">{c.label}</span>
											<div className="flex items-center gap-1.5">
												<label className="inline-flex items-center gap-1">
													<input type="checkbox" checked={!draft[c.key]} onChange={(e) => setValue(c.key, e.currentTarget.checked ? "" : c.fallback)} />
													<span>Auto</span>
												</label>
												{draft[c.key] && <input type="color" value={String(draft[c.key])} onChange={(e) => setValue(c.key, e.currentTarget.value)} />}
											</div>
										</div>
									))}
								</div>
								<label className="grid gap-1 text-xs">
									<span className="flex items-center justify-between font-medium"><span>Badge Size Scale</span><code>{draft.authorAvatarScale}%</code></span>
									<input type="range" min={70} max={160} value={draft.authorAvatarScale} onChange={(e) => setValue("authorAvatarScale", Number(e.currentTarget.value))} />
								</label>
								<label className="grid gap-1 text-xs">
									<span className="flex items-center justify-between font-medium"><span>Box 1 Opacity</span><code>{draft.authorAvatarOpacity}%</code></span>
									<input type="range" min={10} max={100} value={draft.authorAvatarOpacity} onChange={(e) => setValue("authorAvatarOpacity", Number(e.currentTarget.value))} />
								</label>
								{renderCompactFontPicker("authorAvatarFontFamily", "Box 1 Font")}
							</div>

							{/* Author Box 2 & Author Box 3 */}
							{(
								[
									{
										title: "Author Box 2 (Author Name)",
										subtitle: "Byline & author header display name",
										hasTextInput: false,
										shapeKey: "authorNameShape",
										shapeOptions: AUTHOR_NAME_SHAPES,
										textColorKey: "authorNameColor",
										textColorFallback: draft.lightText,
										bgKey: "authorNameBgColor",
										bgFallback: draft.brandAccentColor,
										sizeKey: "authorNameFontSize",
										minSize: 11,
										maxSize: 28,
										opacityKey: "authorNameOpacity",
										fontKey: "authorNameFontFamily" as FontTargetKey,
									},
									{
										title: "Author Box 3 (Role / Custom Tag)",
										subtitle: "Blank = shows Author role in article footer",
										hasTextInput: true,
										textKey: "authorBox3Text",
										shapeKey: "authorBox3Shape",
										shapeOptions: AUTHOR_BOX3_SHAPES,
										textColorKey: "authorBox3Color",
										textColorFallback: draft.lightMutedText,
										bgKey: "authorBox3BgColor",
										bgFallback: draft.brandAccentColor,
										sizeKey: "authorBox3FontSize",
										minSize: 10,
										maxSize: 24,
										opacityKey: "authorBox3Opacity",
										fontKey: "authorBox3FontFamily" as FontTargetKey,
									},
								] as const
							).map((aBox) => {
								const curSize = Number(draft[aBox.sizeKey]);
								const curOpacity = Number(draft[aBox.opacityKey]);
								const curShape = String(draft[aBox.shapeKey]);
								const curTextColor = String(draft[aBox.textColorKey]);
								const curBgColor = String(draft[aBox.bgKey]);
								return (
									<div key={aBox.title} className="space-y-2.5 rounded-xl border p-3">
										<div>
											<div className="text-xs font-semibold">{aBox.title}</div>
											<div className="text-[11px] text-kumo-muted">{aBox.subtitle}</div>
										</div>
										{aBox.hasTextInput ? (
											<label className="grid gap-1 text-xs">
												<span className="font-medium">Custom Box 3 Label (Optional)</span>
												<input
													className="w-full rounded-md border px-2.5 py-1 text-xs"
													type="text"
													maxLength={24}
													placeholder="e.g. Verified, Senior Editor, AI Desk"
													value={draft.authorBox3Text}
													onChange={(e) => setValue("authorBox3Text", e.currentTarget.value)}
												/>
											</label>
										) : (
											<div className="rounded bg-black/5 px-2.5 py-1.5 text-[11px] text-kumo-muted dark:bg-white/5">
												Displays each article author&apos;s CMS display name (e.g. Elena Rostova)
											</div>
										)}
										<label className="grid gap-1 text-xs">
											<span className="font-medium">Box Shape</span>
											<select className="w-full rounded-md border px-2 py-1 text-xs" value={curShape} onChange={(e) => setValue(aBox.shapeKey, e.currentTarget.value)}>
												{aBox.shapeOptions.map((sh) => (
													<option key={sh} value={sh}>{sh === "none" ? "No Shape (Text Only)" : sh.charAt(0).toUpperCase() + sh.slice(1)}</option>
												))}
											</select>
										</label>
										<div className="grid gap-2 sm:grid-cols-2">
											<div className="grid gap-1 text-xs">
												<span className="font-medium">Text Color</span>
												<div className="flex items-center gap-1.5">
													<label className="inline-flex items-center gap-1">
														<input type="checkbox" checked={!curTextColor} onChange={(e) => setValue(aBox.textColorKey, e.currentTarget.checked ? "" : aBox.textColorFallback)} />
														<span>Auto</span>
													</label>
													{curTextColor && <input type="color" value={curTextColor} onChange={(e) => setValue(aBox.textColorKey, e.currentTarget.value)} />}
												</div>
											</div>
											<div className="grid gap-1 text-xs">
												<span className="font-medium">Shape Color</span>
												<div className="flex items-center gap-1.5">
													<label className="inline-flex items-center gap-1">
														<input type="checkbox" checked={!curBgColor} onChange={(e) => setValue(aBox.bgKey, e.currentTarget.checked ? "" : aBox.bgFallback)} />
														<span>Auto</span>
													</label>
													{curBgColor && <input type="color" value={curBgColor} onChange={(e) => setValue(aBox.bgKey, e.currentTarget.value)} />}
												</div>
											</div>
										</div>
										<label className="grid gap-1 text-xs">
											<span className="flex items-center justify-between font-medium"><span>Font Size</span><code>{curSize === 0 ? "Auto" : `${curSize}px`}</code></span>
											<div className="flex items-center gap-2">
												<input
													className="flex-1"
													type="range"
													min={aBox.minSize}
													max={aBox.maxSize}
													value={curSize === 0 ? (aBox.minSize + 3) : curSize}
													onChange={(e) => setValue(aBox.sizeKey, Number(e.currentTarget.value))}
												/>
												{curSize !== 0 && <button type="button" className="rounded border px-1.5 py-0.5 text-[10px]" onClick={() => setValue(aBox.sizeKey, 0)}>Auto</button>}
											</div>
										</label>
										<label className="grid gap-1 text-xs">
											<span className="flex items-center justify-between font-medium"><span>Opacity</span><code>{curOpacity}%</code></span>
											<input type="range" min={10} max={100} value={curOpacity} onChange={(e) => setValue(aBox.opacityKey, Number(e.currentTarget.value))} />
										</label>
										{renderCompactFontPicker(aBox.fontKey, "Box Font")}
									</div>
								);
							})}
						</div>
						<div className="flex flex-wrap items-center gap-4 rounded-lg border p-3" style={{ background: draft.lightSurface, borderColor: draft.lightBorder }}>
							<span className="text-xs font-medium uppercase tracking-wider" style={{ color: draft.lightMutedText }}>Live 3-Box Author Preview:</span>
							{["Elena Rostova", "Raghav"].map((authorName) => {
								const initials = getAuthorAvatarInitials(authorName, draft.authorAvatarLetterCount);
								const bg = draft.authorAvatarShape === "none" ? "transparent" : (draft.authorAvatarBgColor || draft.brandAccentColor);
								const fg = draft.authorAvatarShape === "none"
									? (draft.authorAvatarTextColor || draft.authorAvatarBgColor || draft.brandAccentColor)
									: (draft.authorAvatarTextColor || "#FFFFFF");
								const radius = draft.authorAvatarShape === "circle" ? "50%"
									: draft.authorAvatarShape === "rounded" ? "26%"
										: draft.authorAvatarShape === "square" ? "12%" : "0";
								const clipPath = draft.authorAvatarShape === "hexagon" ? "polygon(50% 2%, 93% 26%, 93% 74%, 50% 98%, 7% 74%, 7% 26%)"
									: draft.authorAvatarShape === "diamond" ? "polygon(50% 2%, 98% 50%, 50% 98%, 2% 50%)"
										: draft.authorAvatarShape === "shield" ? "polygon(10% 8%, 90% 8%, 90% 52%, 50% 96%, 10% 52%)"
											: undefined;
								const box1SizePx = Math.round(28 * (draft.authorAvatarScale / 100));
								const box2ShapeRadius = draft.authorNameShape === "pill" ? "999px" : draft.authorNameShape === "rounded" ? "7px" : draft.authorNameShape === "square" ? "3px" : undefined;
								const box3Text = draft.authorBox3Text || "Author";
								const box3HasShape = draft.authorBox3Shape !== "none";
								const box3Radius = draft.authorBox3Shape === "pill" || draft.authorBox3Shape === "circle" ? "999px" : draft.authorBox3Shape === "rounded" ? "6px" : draft.authorBox3Shape === "square" ? "3px" : undefined;
								return (
									<span key={authorName} className="inline-flex items-center gap-2">
										<span
											style={{
												display: "inline-grid",
												placeItems: "center",
												width: `${box1SizePx}px`,
												height: `${box1SizePx}px`,
												background: bg,
												color: fg,
												borderRadius: radius,
												clipPath,
												fontWeight: 700,
												opacity: draft.authorAvatarOpacity / 100,
												fontFamily: draft.authorAvatarFontFamily || logoFonts.badgeFont.replace(/var\(--font-reading\)/g, "'Source Serif 4'").replace(/var\(--font-body\)/g, "'Plus Jakarta Sans'") || "Georgia, serif",
												fontSize: `${Math.round(box1SizePx * (initials.length === 1 ? 0.44 : initials.length === 2 ? 0.34 : 0.27))}px`,
											}}
										>
											{initials}
										</span>
										<span
											style={{
												color: draft.authorNameColor || draft.lightText,
												background: draft.authorNameShape !== "none" ? (draft.authorNameBgColor || `${draft.brandAccentColor}1F`) : undefined,
												borderRadius: box2ShapeRadius,
												padding: draft.authorNameShape !== "none" ? "2px 8px" : undefined,
												fontWeight: 600,
												fontSize: draft.authorNameFontSize > 0 ? `${draft.authorNameFontSize}px` : "13px",
												opacity: draft.authorNameOpacity / 100,
												fontFamily: draft.authorNameFontFamily || logoFonts.wordmarkFont.replace(/var\(--font-reading\)/g, "'Source Serif 4'").replace(/var\(--font-body\)/g, "'Plus Jakarta Sans'") || "Georgia, serif",
											}}
										>
											{authorName}
										</span>
										<span
											style={{
												color: draft.authorBox3Color || (box3HasShape ? "#FFFFFF" : draft.lightMutedText),
												background: box3HasShape ? (draft.authorBox3BgColor || draft.brandAccentColor) : undefined,
												borderRadius: box3Radius,
												padding: box3HasShape ? "2px 7px" : undefined,
												fontWeight: box3HasShape ? 600 : 500,
												fontSize: draft.authorBox3FontSize > 0 ? `${draft.authorBox3FontSize}px` : "11px",
												opacity: draft.authorBox3Opacity / 100,
												fontFamily: draft.authorBox3FontFamily || draft.customFontFamily || "inherit",
											}}
										>
											{box3Text}
										</span>
									</span>
								);
							})}
						</div>
						{renderSectionSaveBar("Save Author 3-Box settings")}
					</div>

					<div className="space-y-4 border-t pt-5">
						<div className="space-y-1">
							<h2 className="text-lg font-semibold">Footer Builder, Footer Logo &amp; Page Position (Header / Footer)</h2>
							<p className="text-xs text-kumo-muted">Enable a brand logo in the footer, choose where published Pages sit (Footer only, Header &amp; Footer, or Header Start/End + Footer Left/Center/Right), set layout/order/HTML/colors, and manage social media links.</p>
						</div>
						<div className="grid gap-3 md:grid-cols-2">
							{renderField({ key: "footerLogoVisible", label: "Show Brand Logo inside Footer", type: "checkbox" })}
							{renderField({ key: "footerLogoMaxWidth", label: "Footer Logo maximum width (px)", type: "number", min: 60, max: 240 })}
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Where Pages Appear (Page Placement)</span>
								<select className="w-full rounded-md border px-3 py-2" value={draft.pagesPlacement} onChange={(event) => setValue("pagesPlacement", event.currentTarget.value)}>
									{PAGES_PLACEMENTS.map((mode) => (
										<option key={mode} value={mode}>
											{mode === "footer-only" ? "Footer Only (Clean Category Header)"
												: mode === "header-and-footer" ? "Both Header Navigation & Footer"
													: "Header Navigation Only (Hide Footer Pages)"}
										</option>
									))}
								</select>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Header Pages Position (when shown in Header)</span>
								<select className="w-full rounded-md border px-3 py-2" value={draft.headerPagesPosition} onChange={(event) => setValue("headerPagesPosition", event.currentTarget.value)}>
									{HEADER_PAGES_POSITIONS.map((pos) => (
										<option key={pos} value={pos}>
											{pos === "start" ? "Header Start (Before Categories)" : "Header End (After Categories)"}
										</option>
									))}
								</select>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Footer Pages Horizontal Position</span>
								<select className="w-full rounded-md border px-3 py-2" value={draft.footerPagesPosition} onChange={(event) => setValue("footerPagesPosition", event.currentTarget.value)}>
									{FOOTER_PAGES_POSITIONS.map((pos) => (
										<option key={pos} value={pos}>
											{pos === "auto" ? "Follow Footer Alignment" : pos.charAt(0).toUpperCase() + pos.slice(1)}
										</option>
									))}
								</select>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Footer Alignment</span>
								<select className="w-full rounded-md border px-3 py-2" value={draft.footerAlign} onChange={(event) => setValue("footerAlign", event.currentTarget.value)}>
									{FOOTER_ALIGNS.map((align) => (
										<option key={align} value={align}>{align === "left" ? "Left" : align === "right" ? "Right" : "Center"}</option>
									))}
								</select>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Footer Layout</span>
								<select className="w-full rounded-md border px-3 py-2" value={draft.footerLayout} onChange={(event) => setValue("footerLayout", event.currentTarget.value)}>
									{FOOTER_LAYOUTS.map((layout) => (
										<option key={layout} value={layout}>{layout === "row" ? "Side-by-Side Row (Desktop)" : "Centered / Aligned Vertical Stack"}</option>
									))}
								</select>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Footer Pages Display Style</span>
								<select className="w-full rounded-md border px-3 py-2" value={draft.footerPagesStyle} onChange={(event) => setValue("footerPagesStyle", event.currentTarget.value)}>
									{FOOTER_PAGE_STYLES.map((styleName) => (
										<option key={styleName} value={styleName}>{styleName === "pills" ? "Liquid Glass Pills" : styleName === "columns" ? "Multi-Column Grid" : "Inline Links"}</option>
									))}
								</select>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Footer Vertical Order (Pages Top / Middle / Bottom)</span>
								<select className="w-full rounded-md border px-3 py-2" value={draft.footerOrder} onChange={(event) => setValue("footerOrder", event.currentTarget.value)}>
									{FOOTER_ORDERS.map((order) => (
										<option key={order} value={order}>
											{order === "pages-social-meta" ? "Pages Top → Social Icons → Footer Text/HTML"
												: order === "social-pages-meta" ? "Social Top → Pages Middle → Footer Text/HTML"
													: "Footer Text/HTML Top → Pages Middle → Social Bottom"}
										</option>
									))}
								</select>
							</label>
						</div>
						<div className="grid gap-3 md:grid-cols-3">
							{renderField({ key: "footerPagesVisible", label: "Show Footer Pages Links", type: "checkbox" })}
							{renderField({ key: "footerSocialVisible", label: "Show Footer Social Row", type: "checkbox" })}
							{renderField({ key: "footerRssVisible", label: "Show RSS Feed Icon", type: "checkbox" })}
						</div>
						<div className="grid gap-3 md:grid-cols-3">
							{(
								[
									{ key: "footerTextColor", label: "Footer text color", autoLabel: "Auto (theme muted)" },
									{ key: "footerAccentColor", label: "Footer link/hover color", autoLabel: "Auto (brand accent)" },
									{ key: "footerBgColor", label: "Footer background color", autoLabel: "Auto (transparent)" },
								] as const
							).map((item) => (
								<div key={item.key} className="grid gap-1 text-sm">
									<span className="font-medium">{item.label}</span>
									<div className="flex flex-wrap items-center gap-3">
										<label className="flex items-center gap-1.5 text-xs">
											<input
												type="checkbox"
												checked={!draft[item.key]}
												onChange={(event) => setValue(item.key, event.currentTarget.checked ? "" : item.key === "footerBgColor" ? draft.lightSurface : draft.brandAccentColor)}
											/>
											{item.autoLabel}
										</label>
										{draft[item.key] && (
											<div className="flex items-center gap-2">
												<input type="color" value={String(draft[item.key])} onChange={(event) => setValue(item.key, event.currentTarget.value)} />
												<code>{String(draft[item.key])}</code>
											</div>
										)}
									</div>
								</div>
							))}
						</div>
						<label className="grid gap-1 text-sm">
							<span className="font-medium">Custom Footer HTML (blank = default Copyright © Year)</span>
							<textarea
								className="w-full rounded-md border px-3 py-2 font-mono text-xs"
								rows={3}
								maxLength={1500}
								placeholder='Example: Made with ❤️ by <a href="/about" style="color:#FF4500">Your Name</a> · <span style="color:#0EA5E9">Independent Tech Media</span>'
								value={draft.footerCustomHtml}
								onChange={(event) => setValue("footerCustomHtml", event.currentTarget.value)}
							/>
							<span className="text-xs text-kumo-muted">Allowed tags: <code>a, strong, b, em, i, u, small, span, p, br</code> with optional <code>style="color:#HEX"</code>. Scripts &amp; unsafe URLs are stripped automatically.</span>
						</label>
						<div className="space-y-2">
							<span className="block text-sm font-medium">Social Media Profiles (username or full URL; blank falls back to Site Settings)</span>
							<div className="grid gap-3 md:grid-cols-2">
								{SOCIAL_PROFILE_FIELDS.map((social) => (
									<label key={social.key} className="grid gap-1 text-sm">
										<span className="font-medium">{social.label}</span>
										<input
											className="w-full rounded-md border px-3 py-2"
											type="text"
											maxLength={200}
											placeholder={social.placeholder}
											value={String(draft[social.key])}
											onChange={(event) => setValue(social.key, event.currentTarget.value)}
										/>
									</label>
								))}
							</div>
						</div>
						{renderSectionSaveBar("Save Footer & Social changes")}
					</div>
					</div>
					)}

					{showTab("preview") && (
					<div className="space-y-5">
					<div className="space-y-3 border-t pt-5">
						<h2 className="text-lg font-semibold">Live preview (Shape, Transparent Favicon, Per-Field Fonts, Footer &amp; Hover Color)</h2>
						<div className="flex flex-wrap gap-3">
							<label className="grid gap-1 text-sm"><span>Viewport</span><select className="rounded-md border px-3 py-2" value={previewDevice} onChange={(event) => setPreviewDevice(event.currentTarget.value as typeof previewDevice)}><option value="desktop">Desktop</option><option value="tablet">Tablet</option><option value="mobile">Mobile</option></select></label>
							<label className="grid gap-1 text-sm"><span>Page context</span><select className="rounded-md border px-3 py-2" value={previewContext} onChange={(event) => setPreviewContext(event.currentTarget.value as typeof previewContext)}><option value="homepage">Homepage</option><option value="article">Article</option><option value="author">Author</option></select></label>
						</div>
						<div className="grid gap-3 md:grid-cols-2">
							<div className="mx-auto w-full rounded-xl border p-4" style={{ maxWidth: previewWidth, background: draft.lightSurface, color: draft.lightText, borderColor: draft.lightBorder, fontFamily: previewFontFamily }}>
								<div className="flex items-center justify-between gap-3 border-b pb-3" style={{ borderColor: draft.lightBorder, fontFamily: draft.headerFontFamily.trim() || draft.customFontFamily.trim() || "inherit" }}>
									{renderPreviewLogo(draft.lightText)}
									<div className="flex items-center gap-2 text-xs">
										<span className="rounded-full px-2.5 py-1 font-medium" style={{ color: draft.hoverAccentHighlight ? draft.brandHoverColor : draft.lightText, background: draft.hoverAccentHighlight ? `${draft.brandHoverColor}1A` : "transparent", border: `1px solid ${draft.hoverAccentHighlight ? `${draft.brandHoverColor}55` : draft.lightBorder}` }}>Active Hover</span>
										{draft.customFavicon32Url ? (
											<img src={draft.customFavicon32Url} alt="Favicon preview" style={{ width: "20px", height: "20px", objectFit: "contain" }} />
										) : (
											<svg width="20" height="20" viewBox="0 0 64 64" aria-label="Favicon preview">
												{renderShapeJsx(logoGeo.shapeElement, draft.brandAccentColor)}
												<text x="32" y={logoGeo.badge.logoY} textAnchor="middle" fontFamily={logoFonts.faviconFont} fontSize={logoGeo.badge.logoFontSize} fontWeight="700" fill={previewBadgeFill} letterSpacing={logoGeo.badge.logoSpacing}>{logoGeo.badge.text}</text>
											</svg>
										)}
									</div>
								</div>
								<p className="mt-4 text-xs uppercase tracking-widest" style={{ color: draft.lightMutedText }}>Light · {draft.brandBadgeShape} · {draft.headingFontFamily || draft.bodyFontFamily || draft.customFontFamily || draft.siteFontPreset}</p>
								<h3 className="mt-2 text-xl font-semibold" style={{ fontFamily: previewHeadingFontFamily, color: draft.headingColor || (draft.hoverAccentHighlight ? draft.brandHoverColor : draft.lightText) }}>{previewContext === "homepage" ? "Featured story" : previewContext === "article" ? "Inside modern technology" : "Author profile"}</h3>
								<p className="mt-2 text-sm" style={{ color: draft.lightMutedText }}>Secondary &amp; excerpt text preview in Light mode.</p>
								<div className="mt-4 rounded-lg border p-2.5 text-xs" style={{ fontFamily: previewFooterFontFamily, background: draft.footerBgColor || "transparent", color: draft.footerTextColor || draft.lightMutedText, borderColor: draft.lightBorder, textAlign: draft.footerAlign }}>
									<span>Footer{draft.footerLogoVisible ? " + Logo" : ""}: {draft.footerLayout} · {draft.footerAlign} · Pages: {draft.pagesPlacement}/{draft.footerPagesPosition}</span>
								</div>
							</div>
							<div className="mx-auto w-full rounded-xl border p-4" style={{ maxWidth: previewWidth, background: draft.darkSurface, color: draft.darkText, borderColor: draft.darkBorder, fontFamily: previewFontFamily }}>
								<div className="flex items-center justify-between gap-3 border-b pb-3" style={{ borderColor: draft.darkBorder, fontFamily: draft.headerFontFamily.trim() || draft.customFontFamily.trim() || "inherit" }}>
									{renderPreviewLogo(draft.darkText)}
									<div className="flex items-center gap-2 text-xs">
										<span className="rounded-full px-2.5 py-1 font-medium" style={{ color: draft.hoverAccentHighlight ? draft.brandHoverColor : draft.darkText, background: draft.hoverAccentHighlight ? `${draft.brandHoverColor}1A` : "transparent", border: `1px solid ${draft.hoverAccentHighlight ? `${draft.brandHoverColor}55` : draft.darkBorder}` }}>Active Hover</span>
										{draft.customFavicon32Url ? (
											<img src={draft.customFavicon32Url} alt="Dark favicon preview" style={{ width: "20px", height: "20px", objectFit: "contain" }} />
										) : (
											<svg width="20" height="20" viewBox="0 0 64 64" aria-label="Dark favicon preview">
												{renderShapeJsx(logoGeo.shapeElement, draft.brandAccentColor)}
												<text x="32" y={logoGeo.badge.logoY} textAnchor="middle" fontFamily={logoFonts.faviconFont} fontSize={logoGeo.badge.logoFontSize} fontWeight="700" fill={previewBadgeFill} letterSpacing={logoGeo.badge.logoSpacing}>{logoGeo.badge.text}</text>
											</svg>
										)}
									</div>
								</div>
								<p className="mt-4 text-xs uppercase tracking-widest" style={{ color: draft.darkMutedText }}>Dark · {draft.brandBadgeShape} · {draft.headingFontFamily || draft.bodyFontFamily || draft.customFontFamily || draft.siteFontPreset}</p>
								<h3 className="mt-2 text-xl font-semibold" style={{ fontFamily: previewHeadingFontFamily, color: draft.headingColor || (draft.hoverAccentHighlight ? draft.brandHoverColor : draft.darkText) }}>{draft.archiveHeading} ({draft.archivePostsPerPage}/page)</h3>
								<p className="mt-2 text-sm" style={{ color: draft.darkMutedText }}>Secondary &amp; excerpt text preview in Dark mode.</p>
								<div className="mt-4 rounded-lg border p-2.5 text-xs" style={{ fontFamily: previewFooterFontFamily, background: draft.footerBgColor || "transparent", color: draft.footerTextColor || draft.darkMutedText, borderColor: draft.darkBorder, textAlign: draft.footerAlign }}>
									<span>Footer{draft.footerLogoVisible ? " + Logo" : ""}: {draft.footerLayout} · {draft.footerAlign} · Pages: {draft.pagesPlacement}/{draft.footerPagesPosition}</span>
								</div>
							</div>
						</div>
					</div>
					{error && <p role="alert" className="text-sm text-kumo-danger">{error}</p>}
					{notice && <p role="status" className="text-sm text-kumo-success">{notice}</p>}
					<div className="flex flex-wrap gap-2">
						<button type="button" className="rounded-md bg-kumo-brand px-4 py-2 text-sm font-medium text-white" disabled={!dirty || saving} onClick={() => void save()}>{saving ? "Saving…" : "Save changes"}</button>
						<button type="button" className="rounded-md border px-4 py-2 text-sm" disabled={!dirty || saving} onClick={() => { setDraft(saved); setNotice("Unsaved changes discarded."); setError(""); }}>Discard changes</button>
						<button type="button" className="rounded-md border px-4 py-2 text-sm" disabled={saving} onClick={() => { setDraft(DEFAULTS); setNotice("Defaults are previewed. Save to publish them."); }}>Preview defaults</button>
					</div>
					<section className="space-y-3 border-t pt-5">
						<h2 className="text-lg font-semibold">Change history</h2>
						{history.length ? history.map((item) => (
							<div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm">
								<div><strong>{new Date(item.createdAt).toLocaleString()}</strong><p className="text-kumo-muted">{item.actor} · {item.keys.join(", ")}</p></div>
								<button type="button" className="rounded-md border px-3 py-2" disabled={saving} onClick={() => void restore(item.id)}>Restore previous values</button>
							</div>
						)) : <p className="text-sm text-kumo-muted">No saved changes yet.</p>}
					</section>
					</div>
					)}
				</>
			)}
		</section>
	);
}
