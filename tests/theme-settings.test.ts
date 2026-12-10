import assert from "node:assert/strict";
import test from "node:test";
import {
	BRAND_BADGE_SHAPES,
	buildGoogleFontsStylesheetUrl,
	getAuthorAvatarInitials,
	getLogoFontStacks,
	getLogoGeometry,
	renderFaviconSvg,
	renderLogoBoxesSvgInner,
	resolveNoShapeTextColor,
	splitTitleToBrandParts,
} from "../src/utils/brand-svg.mjs";
import {
	buildAdminBrandMarkHtml,
	buildAdminBrandSyncScript,
	buildAdminHeadInjection,
	buildAdminThemeCss,
	buildAdminThemeVars,
	injectAdminThemeIntoHtml,
	resolveAdminFaviconSpec,
	resolveAdminFontStacks,
} from "../src/plugins/admin-theme.mjs";
import {
	APPEARANCE_DEFAULTS,
	DEFAULT_ADMIN_THEME_CONFIG,
	decodePngBase64,
	formatThemeColorWithOpacity,
	normalizeAdminThemeConfig,
	normalizeAnalyticsAndConsentSettings,
	normalizeAppearanceSettings,
	normalizeHomepageModules,
	sanitizeAdminCustomCss,
	sanitizeFooterHtml,
} from "../src/utils/theme-settings.mjs";
import { sortEntriesByPopularity } from "../src/utils/engagement.ts";
import { getVisualStoryUrl, isReservedPageSlug } from "../src/utils/page-url.ts";
import {
	normalizeVisualStory,
	renderAmpStoryHtml,
	sanitizeStorySlug,
	validateVisualStoryForDiscover,
} from "../src/utils/visual-stories.mjs";
import { formatDate, isRtlLanguage } from "../src/utils/locale.ts";
import { getReadingTime } from "../src/utils/reading-time.ts";
import {
	analyzeContentSeo,
	buildInternalLinkingReport,
	extractHeuristicSeoSuggestions,
	normalizePostSeoOverride,
	parseAiSeoJsonResponse,
	resolveSeoTemplate,
} from "../src/utils/seo-studio.ts";
import {
	extractMenuTaxonomyLink,
	resolveCategoryModuleId,
	resolveEditorialModuleId,
	resolveSectionMenuLink,
	resolveTagModuleId,
} from "../src/utils/homepage-sync.ts";

test("old saved appearance settings remain valid and default new UI/UX, shape, font, footer, social, and color fields safely", () => {
	const legacySaved = {
		downloadUrl: "",
		downloadLabel: "Download",
		headerTaglineVisible: false,
		logoMaxWidth: 196,
		lightSurface: "#FFFFFF",
		lightText: "#171717",
		lightBorder: "#E5E5E5",
		darkSurface: "#171717",
		darkText: "#F5F5F5",
		darkBorder: "#343434",
	};

	const normalized = normalizeAppearanceSettings(legacySaved, "https://mrkrn.com");
	assert.ok(normalized);
	assert.equal(normalized.headerTaglineVisible, false);
	assert.equal(normalized.logoMaxWidth, 196);
	assert.equal(normalized.brandBadgeShape, "circle");
	assert.equal(normalized.siteFontPreset, "default");
	assert.equal(normalized.customFontFamily, "");
	assert.equal(normalized.lightMutedText, "#525252");
	assert.equal(normalized.darkMutedText, "#A3A3A3");
	assert.equal(normalized.headingColor, "");
	assert.equal(normalized.brandBadgeText, "MR");
	assert.equal(normalized.brandWordmarkText, "KRN");
	assert.equal(normalized.brandAccentColor, "#FF4500");
	assert.equal(normalized.brandBadgeTextColor, "#FFFFFF");
	assert.equal(normalized.brandWordmarkColor, "");
	assert.equal(normalized.brandHoverColor, "#FF4500");
	assert.equal(normalized.autoFaviconEnabled, true);
	assert.equal(normalized.liquidGlassEnabled, true);
	assert.equal(normalized.hoverAccentHighlight, true);
	assert.equal(normalized.archivePostsPerPage, 10);
	assert.equal(normalized.footerAlign, "center");
	assert.equal(normalized.footerLayout, "stack");
	assert.equal(normalized.footerPagesStyle, "inline");
	assert.equal(normalized.footerOrder, "pages-social-meta");
	assert.equal(normalized.footerPagesVisible, true);
	assert.equal(normalized.footerSocialVisible, true);
	assert.equal(normalized.footerRssVisible, true);
	assert.equal(normalized.footerCustomHtml, "");
	assert.equal(normalized.socialTelegram, "");
});

test("all badge shapes, fonts, customFontFamily, footer builder, social links, and colors validate cleanly", () => {
	const custom = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			brandBadgeShape: "none",
			siteFontPreset: "editorial-serif",
			customFontFamily: "'Georgia', serif",
			lightMutedText: "#475569",
			darkMutedText: "#94A3B8",
			headingColor: "#0F172A",
			brandBadgeText: "TH",
			brandWordmarkText: "ECH",
			brandAccentColor: "#2563EB",
			brandBadgeTextColor: "#FEF08A",
			brandWordmarkColor: "#0F172A",
			brandHoverColor: "#1D4ED8",
			archivePostsPerPage: 16,
			footerAlign: "left",
			footerLayout: "row",
			footerPagesStyle: "pills",
			footerOrder: "social-pages-meta",
			footerTextColor: "#CBD5E1",
			footerAccentColor: "#38BDF8",
			footerBgColor: "#0F172A",
			footerCustomHtml: '<p>Built by <a href="https://example.com" style="color:#38BDF8" target="_blank">Raghav</a></p>',
			socialTwitter: "@iraghav",
			socialTelegram: "https://t.me/mrkrn",
		},
		"https://mrkrn.com",
	);
	assert.ok(custom);
	assert.equal(custom.brandBadgeShape, "none");
	assert.equal(custom.siteFontPreset, "editorial-serif");
	assert.equal(custom.customFontFamily, "'Georgia', serif");
	assert.equal(custom.lightMutedText, "#475569");
	assert.equal(custom.darkMutedText, "#94A3B8");
	assert.equal(custom.headingColor, "#0F172A");
	assert.equal(custom.footerAlign, "left");
	assert.equal(custom.footerLayout, "row");
	assert.equal(custom.footerPagesStyle, "pills");
	assert.equal(custom.footerOrder, "social-pages-meta");
	assert.equal(custom.footerBgColor, "#0F172A");
	assert.equal(custom.socialTwitter, "@iraghav");
	assert.equal(custom.socialTelegram, "https://t.me/mrkrn");
	assert.ok(custom.footerCustomHtml.includes('style="color:#38BDF8"'));

	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, brandBadgeShape: "unknown" }, "https://mrkrn.com")?.brandBadgeShape, "circle");
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, siteFontPreset: "unknown" }, "https://mrkrn.com")?.siteFontPreset, "default");
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, footerAlign: "justify" }, "https://mrkrn.com")?.footerAlign, "center");
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, headingColor: "not-hex" }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, lightMutedText: "bad" }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, customFontFamily: "Georgia; url(bad)" }, "https://mrkrn.com"), null);
});

test("sanitizeFooterHtml allows safe formatted links & colors while stripping scripts and unsafe protocols", () => {
	const cleaned = sanitizeFooterHtml(
		'<p>Hello <a href="javascript:alert(1)" onclick="alert(2)">bad</a> and <a href="/about" style="color:#FF4500"><strong>Good</strong></a></p><script>evil()</script>',
	);
	assert.doesNotMatch(cleaned, /script/i);
	assert.doesNotMatch(cleaned, /javascript:/i);
	assert.doesNotMatch(cleaned, /onclick/i);
	assert.ok(cleaned.includes('<a href="/about" style="color:#FF4500"><strong>Good</strong></a>'));
});

test("auto favicon & logo generators produce transparent shape SVGs, support none shape, and share global font stack", () => {
	for (const shape of BRAND_BADGE_SHAPES) {
		const svg = renderFaviconSvg({
			badgeText: "AB",
			accentColor: "#2563EB",
			badgeTextColor: "#FFFFFF",
			shape: shape.id,
			fontFamily: getLogoFontStacks("mono-tech").faviconFont,
		});
		if (shape.id === "none") {
			assert.equal(resolveNoShapeTextColor("#FFFFFF", "#2563EB"), "#2563EB");
			assert.ok(svg.includes('fill="#2563EB"'), "none shape switches white badge text to accent color");
		} else {
			assert.ok(svg.includes('fill="#2563EB"'), `${shape.id} should use accent fill`);
		}
		assert.ok(svg.includes(">AB</text>"), `${shape.id} should include letters`);
		assert.ok(svg.includes("ui-monospace"), `${shape.id} should include chosen font stack`);
		assert.doesNotMatch(svg, /<rect[^>]*width="512"/, `${shape.id} must remain transparent outside shape`);
	}

	const escaped = renderFaviconSvg({ badgeText: "A<B", accentColor: "#2563EB", badgeTextColor: "#FFFFFF", shape: "diamond" });
	assert.ok(escaped.includes("A&lt;B"));
	assert.deepEqual(splitTitleToBrandParts("The Raghav"), { badgeText: "TR", wordmarkText: "Raghav" });
	assert.equal(getLogoGeometry("MR", "", "hexagon").viewBox, "0 0 64 64");
	assert.equal(getLogoGeometry("MR", "KRN", "square").shape, "square");
	const noShapeLogo = getLogoGeometry("MR", "KRN", "none");
	assert.equal(noShapeLogo.shapeElement, null);
	assert.equal(noShapeLogo.badgeAnchor, "start");
});

test("per-field custom fonts validate independently and build deduplicated Google Fonts stylesheet URL", () => {
	const perField = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			logoBadgeFontFamily: "'Playfair Display', Georgia, serif",
			logoWordmarkFontFamily: "Space Grotesk, sans-serif",
			headerFontFamily: "Inter, sans-serif",
			headingFontFamily: "Lora, Georgia, serif",
			bodyFontFamily: "Merriweather, Georgia, serif",
			footerFontFamily: "'JetBrains Mono', monospace",
		},
		"https://mrkrn.com",
	);
	assert.ok(perField);
	assert.equal(perField.logoBadgeFontFamily, "'Playfair Display', Georgia, serif");
	assert.equal(perField.headerFontFamily, "Inter, sans-serif");
	assert.equal(perField.footerFontFamily, "'JetBrains Mono', monospace");

	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, headerFontFamily: "Bad; url(evil)" }, "https://mrkrn.com"), null);

	const defaultLogoStacks = getLogoFontStacks("default");
	assert.equal(defaultLogoStacks.badgeFont, "var(--font-reading), Georgia, serif");
	assert.equal(defaultLogoStacks.wordmarkFont, "var(--font-reading), Georgia, serif");

	const logoStacks = getLogoFontStacks("default", "Poppins, sans-serif", {
		badgeFontFamily: "'Playfair Display', Georgia, serif",
	});
	assert.ok(logoStacks.badgeFont.includes("Playfair Display"));
	assert.ok(logoStacks.wordmarkFont.includes("Poppins"));

	const gfUrl = buildGoogleFontsStylesheetUrl([
		perField.logoBadgeFontFamily,
		perField.headerFontFamily,
		"Georgia, serif",
		"'Plus Jakarta Sans', sans-serif",
		"Inter, sans-serif",
	]);
	assert.ok(gfUrl?.startsWith("https://fonts.googleapis.com/css2?"));
	assert.ok(gfUrl?.includes("family=Playfair+Display:wght@400;500;600;700"));
	assert.ok(gfUrl?.includes("family=Inter:wght@400;500;600;700"));
	assert.doesNotMatch(gfUrl ?? "", /Georgia|Plus\+Jakarta/);
	assert.equal(buildGoogleFontsStylesheetUrl(["Georgia, serif", "system-ui, sans-serif"]), null);
});

test("header menu shape, fill transparency style, and colors validate cleanly and preserve defaults", () => {
	const defaults = normalizeAppearanceSettings({}, "https://mrkrn.com");
	assert.ok(defaults);
	assert.equal(defaults.navItemShape, "pill");
	assert.equal(defaults.navFillStyle, "semi");
	assert.equal(defaults.navTintOpacity, 12);
	assert.equal(defaults.navTextColor, "");
	assert.equal(defaults.navBgColor, "");
	assert.equal(defaults.navActiveTextColor, "");

	const customNav = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			navItemShape: "rounded",
			navFillStyle: "solid",
			navTintOpacity: 24,
			navTextColor: "#334155",
			navBgColor: "#2563EB",
			navActiveTextColor: "#FFFFFF",
		},
		"https://mrkrn.com",
	);
	assert.ok(customNav);
	assert.equal(customNav.navItemShape, "rounded");
	assert.equal(customNav.navFillStyle, "solid");
	assert.equal(customNav.navTintOpacity, 24);
	assert.equal(customNav.navBgColor, "#2563EB");

	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, navItemShape: "star" }, "https://mrkrn.com")?.navItemShape, "pill");
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, navFillStyle: "neon" }, "https://mrkrn.com")?.navFillStyle, "semi");
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, navTintOpacity: 105 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, navTintOpacity: 4 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, navBgColor: "invalid" }, "https://mrkrn.com"), null);
});

test("global button colors and newsletter text + colors validate cleanly and keep legacy defaults", () => {
	const defaults = normalizeAppearanceSettings({}, "https://mrkrn.com");
	assert.ok(defaults);
	assert.equal(defaults.newsletterEyebrow, "MRKRN Newsletter");
	assert.equal(defaults.newsletterTitle, "Stay in the loop");
	assert.equal(defaults.newsletterButtonLabel, "Subscribe");
	assert.equal(defaults.newsletterBgColor, "");
	assert.equal(defaults.globalButtonBgColor, "");

	const customNewsletter = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			globalButtonBgColor: "#111827",
			globalButtonTextColor: "#F9FAFB",
			newsletterBgColor: "#FFF7ED",
			newsletterTextColor: "#1C1917",
			newsletterEyebrowColor: "#EA580C",
			newsletterBorderColor: "#FED7AA",
			newsletterButtonBgColor: "#EA580C",
			newsletterButtonTextColor: "#FFFFFF",
			newsletterEyebrow: "Weekly Dispatch",
			newsletterTitle: "Join 10,000 readers",
			newsletterDescription: "Every Sunday morning, straight to your inbox.",
			newsletterPlaceholder: "name@company.com",
			newsletterButtonLabel: "Join Now",
			newsletterConsentLabel: "Yes, email me once a week.",
			newsletterPrivacyNote: "Zero spam. One-click unsubscribe anytime.",
		},
		"https://mrkrn.com",
	);
	assert.ok(customNewsletter);
	assert.equal(customNewsletter.newsletterEyebrow, "Weekly Dispatch");
	assert.equal(customNewsletter.newsletterButtonLabel, "Join Now");
	assert.equal(customNewsletter.newsletterBgColor, "#FFF7ED");
	assert.equal(customNewsletter.newsletterButtonBgColor, "#EA580C");
	assert.equal(customNewsletter.globalButtonBgColor, "#111827");

	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, newsletterBgColor: "bad-hex" }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, globalButtonBgColor: "bad" }, "https://mrkrn.com"), null);
});

test("footer logo, author avatar letter count/shape/colors, and header/footer page positions validate cleanly", () => {
	assert.equal(getAuthorAvatarInitials("Elena Rostova", 1), "E");
	assert.equal(getAuthorAvatarInitials("Elena Rostova", 2), "ER");
	assert.equal(getAuthorAvatarInitials("Elena Rostova", 3), "ELR");
	assert.equal(getAuthorAvatarInitials("Raghav", 1), "R");
	assert.equal(getAuthorAvatarInitials("Raghav", 2), "RA");
	assert.equal(getAuthorAvatarInitials("Raghav", 3), "RAG");
	assert.equal(getAuthorAvatarInitials("Karan Dev Verma", 3), "KDV");

	const defaults = normalizeAppearanceSettings({}, "https://mrkrn.com");
	assert.ok(defaults);
	assert.equal(defaults.footerLogoVisible, false);
	assert.equal(defaults.footerLogoMaxWidth, 156);
	assert.equal(defaults.pagesPlacement, "footer-only");
	assert.equal(defaults.headerPagesPosition, "end");
	assert.equal(defaults.footerPagesPosition, "auto");
	assert.equal(defaults.authorAvatarLetterCount, 1);
	assert.equal(defaults.authorAvatarShape, "circle");

	const custom = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			footerLogoVisible: true,
			footerLogoMaxWidth: 180,
			pagesPlacement: "header-and-footer",
			headerPagesPosition: "start",
			footerPagesPosition: "left",
			authorAvatarLetterCount: 2,
			authorAvatarShape: "hexagon",
			authorAvatarBgColor: "#1D4ED8",
			authorAvatarTextColor: "#FFFFFF",
		},
		"https://mrkrn.com",
	);
	assert.ok(custom);
	assert.equal(custom.footerLogoVisible, true);
	assert.equal(custom.footerLogoMaxWidth, 180);
	assert.equal(custom.pagesPlacement, "header-and-footer");
	assert.equal(custom.headerPagesPosition, "start");
	assert.equal(custom.footerPagesPosition, "left");
	assert.equal(custom.authorAvatarLetterCount, 2);
	assert.equal(custom.authorAvatarShape, "hexagon");
	assert.equal(custom.authorAvatarBgColor, "#1D4ED8");

	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, authorAvatarLetterCount: 5 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, footerLogoMaxWidth: 30 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, authorAvatarShape: "triangle" }, "https://mrkrn.com")?.authorAvatarShape, "circle");
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, pagesPlacement: "invalid" }, "https://mrkrn.com")?.pagesPlacement, "footer-only");
});

test("uploaded logo & favicon pack URLs and PNG base64 decoder validate safely", () => {
	const minimalPngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
	const decoded = decodePngBase64(minimalPngBase64);
	assert.ok(decoded instanceof Uint8Array);
	assert.equal(decoded[0], 0x89);
	assert.equal(decodePngBase64("not-a-valid-png!!!"), null);
	assert.equal(decodePngBase64(btoa("not-png-header-bytes-at-all-here")), null);

	const withPack = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			faviconPackShape: "circle",
			customLogoUrl: "/_emdash/api/media/file/01LOGO.png",
			customFavicon32Url: "/_emdash/api/media/file/01FAV32.png",
			customAppleTouchUrl: "/_emdash/api/media/file/01APPLE180.png",
			customPwa192Url: "/_emdash/api/media/file/01PWA192.png",
			customPwa512Url: "/_emdash/api/media/file/01PWA512.png",
			customPwaMaskableUrl: "/_emdash/api/media/file/01PWAMASK.png",
		},
		"https://mrkrn.com",
	);
	assert.ok(withPack);
	assert.equal(withPack.faviconPackShape, "circle");
	assert.equal(withPack.customLogoUrl, "/_emdash/api/media/file/01LOGO.png");
	assert.equal(withPack.customPwaMaskableUrl, "/_emdash/api/media/file/01PWAMASK.png");

	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, customLogoUrl: "javascript:alert(1)" }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, faviconPackShape: "triangle" }, "https://mrkrn.com")?.faviconPackShape, "original");
});

test("newsletter email input and subscribe button size, width, transparency, and shape validate cleanly", () => {
	const defaults = normalizeAppearanceSettings({}, "https://mrkrn.com");
	assert.ok(defaults);
	assert.equal(defaults.newsletterInputSize, "normal");
	assert.equal(defaults.newsletterInputWidth, 100);
	assert.equal(defaults.newsletterInputFillStyle, "glass");
	assert.equal(defaults.newsletterInputOpacity, 68);
	assert.equal(defaults.newsletterInputShape, "pill");
	assert.equal(defaults.newsletterButtonSize, "normal");
	assert.equal(defaults.newsletterButtonWidth, "full");
	assert.equal(defaults.newsletterButtonFillStyle, "solid");
	assert.equal(defaults.newsletterButtonOpacity, 16);
	assert.equal(defaults.newsletterButtonShape, "pill");

	const customControls = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			newsletterInputSize: "compact",
			newsletterInputWidth: 75,
			newsletterInputFillStyle: "transparent",
			newsletterInputOpacity: 25,
			newsletterInputShape: "rounded",
			newsletterButtonSize: "large",
			newsletterButtonWidth: "auto",
			newsletterButtonFillStyle: "semi",
			newsletterButtonOpacity: 22,
			newsletterButtonShape: "square",
		},
		"https://mrkrn.com",
	);
	assert.ok(customControls);
	assert.equal(customControls.newsletterInputSize, "compact");
	assert.equal(customControls.newsletterInputWidth, 75);
	assert.equal(customControls.newsletterInputFillStyle, "transparent");
	assert.equal(customControls.newsletterInputShape, "rounded");
	assert.equal(customControls.newsletterButtonSize, "large");
	assert.equal(customControls.newsletterButtonWidth, "auto");
	assert.equal(customControls.newsletterButtonFillStyle, "semi");
	assert.equal(customControls.newsletterButtonOpacity, 22);
	assert.equal(customControls.newsletterButtonShape, "square");

	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, newsletterInputWidth: 20 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, newsletterButtonOpacity: 99 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, newsletterButtonFillStyle: "bad" }, "https://mrkrn.com")?.newsletterButtonFillStyle, "solid");
});

test("text-based auto logo and favicon opacity validate cleanly and apply to SVG favicon", () => {
	const defaults = normalizeAppearanceSettings({}, "https://mrkrn.com");
	assert.ok(defaults);
	assert.equal(defaults.brandLogoOpacity, 100);
	assert.equal(defaults.brandFaviconOpacity, 100);

	const custom = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			brandLogoOpacity: 45,
			brandFaviconOpacity: 60,
		},
		"https://mrkrn.com",
	);
	assert.ok(custom);
	assert.equal(custom.brandLogoOpacity, 45);
	assert.equal(custom.brandFaviconOpacity, 60);

	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, brandLogoOpacity: 5 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, brandLogoOpacity: 105 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, brandFaviconOpacity: 9 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, brandFaviconOpacity: 101 }, "https://mrkrn.com"), null);

	const opaqueFavicon = renderFaviconSvg({ badgeText: "MR", accentColor: "#FF4500", badgeTextColor: "#FFFFFF", shape: "circle", opacity: 100 });
	assert.doesNotMatch(opaqueFavicon, /<g opacity=/);

	const fadedFavicon = renderFaviconSvg({ badgeText: "MR", accentColor: "#FF4500", badgeTextColor: "#FFFFFF", shape: "circle", opacity: 55 });
	assert.ok(fadedFavicon.includes('<g opacity="0.55">'));
	assert.ok(fadedFavicon.includes('fill="#FF4500"'));
	assert.ok(fadedFavicon.includes(">MR</text>"));
});

test("homepage builder modules support popular, custom HTML, dynamic category/menu sync, and editable section config", () => {
	const defaults = normalizeHomepageModules(null);
	assert.ok(defaults.order.includes("popular"));
	assert.ok(defaults.order.includes("custom-html"));
	assert.equal(defaults.enabled.popular, true);
	assert.equal(defaults.enabled["custom-html"], false);
	assert.equal(defaults.autoSyncCategories, true);
	assert.equal(defaults.sections.latest.limit, 6);
	assert.equal(defaults.sections["topic-ai"].limit, 3);

	const customized = normalizeHomepageModules({
		enabled: { popular: true, "custom-html": true, "cat:quantum": true, "bad:slug!": true },
		order: ["popular", "cat:quantum", "custom-html", "javascript:evil"],
		autoSyncCategories: false,
		sections: {
			popular: {
				title: "Trending Right Now",
				subtitle: "Most read & shared this week",
				ctaLabel: "See all popular",
				ctaHref: "/posts?sort=popular",
				limit: 9,
				layout: "grid-2",
				showTags: false,
			},
			"cat:quantum": {
				title: "Quantum Computing",
				limit: 4,
				layout: "list",
			},
			"custom-html": {
				title: "Special Report",
				ctaLabel: "Explore",
				ctaHref: "javascript:alert(1)",
				customHtml: '<p>Read <a href="/posts">more</a><script>alert(1)</script></p>',
			},
		},
	});
	assert.equal(customized.autoSyncCategories, false);
	assert.ok(customized.order.includes("cat:quantum"));
	assert.ok(!customized.order.includes("javascript:evil"));
	assert.equal(customized.sections.popular.title, "Trending Right Now");
	assert.equal(customized.sections.popular.limit, 9);
	assert.equal(customized.sections.popular.layout, "grid-2");
	assert.equal(customized.sections.popular.showTags, false);
	assert.equal(customized.sections["cat:quantum"].layout, "list");
	assert.equal(customized.sections["custom-html"].ctaHref, "");
	assert.doesNotMatch(customized.sections["custom-html"].customHtml, /<script/i);
	assert.ok(customized.sections["custom-html"].customHtml.includes('<a href="/posts">more</a>'));

	assert.equal(resolveCategoryModuleId("ai-machine-learning"), "topic-ai");
	assert.equal(resolveCategoryModuleId("quantum-tech"), "cat:quantum-tech");
	assert.equal(resolveEditorialModuleId("analysis"), "editorial-analysis");
	assert.equal(resolveEditorialModuleId("interviews"), "col:interviews");
	assert.equal(resolveTagModuleId("llm-inference"), "tag:llm-inference");
	assert.deepEqual(extractMenuTaxonomyLink("/category/quantum-tech/"), { kind: "category", slug: "quantum-tech" });
	assert.deepEqual(extractMenuTaxonomyLink("/editorial-collection/interviews"), { kind: "editorial", slug: "interviews" });
	assert.deepEqual(extractMenuTaxonomyLink("/tag/llm-inference/"), { kind: "tag", slug: "llm-inference" });

	const ranked = sortEntriesByPopularity(
		[
			{ data: { id: "a", is_featured: true } },
			{ data: { id: "b", is_featured: false } },
			{ data: { id: "c", is_featured: false } },
		],
		new Map([["b", 12], ["a", 4], ["c", 0]]),
	);
	assert.deepEqual(ranked.map((p) => p.data.id), ["b", "a", "c"]);
});

test("homepage builder supports creating custom sections anywhere, menu sync links, and deleting any section", () => {
	const createdAndDeleted = normalizeHomepageModules({
		enabled: {
			"sec:hero-banner": true,
			"sec:ai-tag-feed": true,
			popular: true,
		},
		order: ["sec:hero-banner", "latest", "sec:ai-tag-feed", "popular"],
		deleted: ["featured", "topic-hardware", "newsletter", "sec:ignored-custom"],
		sections: {
			"sec:hero-banner": {
				kind: "custom",
				title: "Welcome Banner",
				subtitle: "Fresh Picks",
				ctaLabel: "Read Top",
				ctaHref: "",
				customHtml: "<p>Hello world</p>",
				syncToMenu: true,
				menuLabel: "Welcome",
				menuPosition: "start",
			},
			"sec:ai-tag-feed": {
				kind: "tag",
				sourceSlug: "llm-inference",
				title: "LLM Deep Dives",
				limit: 4,
				layout: "grid-2",
				syncToMenu: true,
			},
		},
	});

	assert.deepEqual(createdAndDeleted.deleted, ["featured", "topic-hardware", "newsletter"]);
	assert.ok(!createdAndDeleted.order.includes("featured"));
	assert.ok(!createdAndDeleted.order.includes("topic-hardware"));
	assert.ok(!createdAndDeleted.order.includes("newsletter"));
	assert.equal(createdAndDeleted.order[0], "sec:hero-banner");
	assert.equal(createdAndDeleted.order[2], "sec:ai-tag-feed");
	assert.equal(createdAndDeleted.sections["sec:hero-banner"].syncToMenu, true);
	assert.equal(createdAndDeleted.sections["sec:hero-banner"].menuPosition, "start");
	assert.equal(createdAndDeleted.sections["sec:ai-tag-feed"].kind, "tag");
	assert.equal(createdAndDeleted.sections["sec:ai-tag-feed"].sourceSlug, "llm-inference");

	assert.deepEqual(
		resolveSectionMenuLink("sec:hero-banner", createdAndDeleted.sections["sec:hero-banner"]),
		{ label: "Welcome", href: "/#home-sec-hero-banner" },
	);
	assert.deepEqual(
		resolveSectionMenuLink("sec:ai-tag-feed", createdAndDeleted.sections["sec:ai-tag-feed"]),
		{ label: "LLM Deep Dives", href: "/tag/llm-inference" },
	);
});

test("site settings, date formatting styles, reading speed, and SEO options validate and render cleanly", () => {
	const defaults = normalizeAppearanceSettings({}, "https://mrkrn.com");
	assert.ok(defaults);
	assert.equal(defaults.siteLanguage, "en");
	assert.equal(defaults.dateFormatStyle, "auto");
	assert.equal(defaults.seoDefaultRobots, "index, follow");
	assert.equal(defaults.seoTwitterCardType, "summary_large_image");
	assert.equal(defaults.seoSchemaOrgType, "Organization");
	assert.equal(defaults.readingWordsPerMinute, 200);
	assert.equal(defaults.showReadingTime, true);
	assert.equal(defaults.rssFeedEnabled, true);
	assert.equal(defaults.rssItemLimit, 20);
	assert.equal(defaults.rssIncludeExcerpts, true);

	const custom = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			siteLanguage: "en-IN",
			dateFormatStyle: "iso",
			siteMetaDescription: "Deep tech reporting from MRKRN.",
			seoTitleSeparator: "•",
			seoDefaultRobots: "noindex, follow",
			seoArchiveNoindex: true,
			seoDefaultOgImageUrl: "https://mrkrn.com/og-custom.png",
			seoTwitterCardType: "summary",
			seoSchemaOrgType: "NewsMediaOrganization",
			readingWordsPerMinute: 250,
			showReadingTime: false,
			openExternalLinksNewTab: true,
			rssFeedEnabled: false,
			rssItemLimit: 12,
			rssIncludeExcerpts: false,
		},
		"https://mrkrn.com",
	);
	assert.ok(custom);
	assert.equal(custom.siteLanguage, "en-IN");
	assert.equal(custom.dateFormatStyle, "iso");
	assert.equal(custom.seoTitleSeparator, "•");
	assert.equal(custom.seoDefaultRobots, "noindex, follow");
	assert.equal(custom.seoArchiveNoindex, true);
	assert.equal(custom.seoSchemaOrgType, "NewsMediaOrganization");
	assert.equal(custom.readingWordsPerMinute, 250);
	assert.equal(custom.rssItemLimit, 12);

	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, readingWordsPerMinute: 80 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, rssItemLimit: 90 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, seoDefaultOgImageUrl: "javascript:alert(1)" }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, siteLanguage: "bad_locale!" }, "https://mrkrn.com")?.siteLanguage, "en");

	const sampleDate = new Date("2026-12-09T12:00:00Z");
	assert.equal(formatDate(sampleDate, "long", { formatStyle: "iso", timeZone: "UTC" }), "2026-12-09");
	assert.equal(formatDate(new Date("2026-12-09T20:00:00Z"), "long", { formatStyle: "iso", timeZone: "+05:30" }), "2026-12-10");
	assert.equal(formatDate(sampleDate, "long", { formatStyle: "dmy", timeZone: "UTC" }), "09/12/2026");
	assert.equal(formatDate(sampleDate, "long", { formatStyle: "mdy", timeZone: "UTC" }), "12/09/2026");
	assert.equal(formatDate(new Date(), "short", { formatStyle: "relative" }), "Today");

	const sampleBlocks = [
		{ _type: "block", _key: "b1", children: [{ _type: "span", _key: "s1", text: Array(260).fill("word").join(" ") }] },
	];
	assert.equal(getReadingTime(sampleBlocks, 200), 2);
	assert.equal(getReadingTime(sampleBlocks, 300), 1);

	assert.equal(isRtlLanguage("ar"), true);
	assert.equal(isRtlLanguage("ar-SA"), true);
	assert.equal(isRtlLanguage("he"), true);
	assert.equal(isRtlLanguage("en"), false);
	assert.equal(isRtlLanguage("ja"), false);
});

test("Content SEO Studio templates, keyphrase & cornerstone analyzer, readability, internal links, and settings", () => {
	assert.equal(
		resolveSeoTemplate("%%title%% %%sep%% %%category%% %%sep%% %%sitename%%", {
			title: "Deterministic Inference",
			category: "AI",
			sitename: "MRKRN",
			sep: "|",
		}),
		"Deterministic Inference | AI | MRKRN",
	);
	assert.equal(
		resolveSeoTemplate("%%title%% %%sep%% %%category%% %%sep%% %%sitename%%", {
			title: "About",
			category: "",
			sitename: "MRKRN",
			sep: "|",
		}),
		"About | MRKRN",
	);

	const normalizedMeta = normalizePostSeoOverride({
		focusKeyphrase: "deterministic inference",
		synonyms: "predictable latency, tail latency",
		seoTitle: "Custom SEO Headline",
		metaDescription: "Learn how deterministic inference reduces tail latency in production LLM serving.",
		canonicalUrl: "https://mrkrn.com/posts/deterministic-inference",
		cornerstone: true,
		noindex: false,
	});
	assert.equal(normalizedMeta.cornerstone, true);
	assert.equal(normalizedMeta.canonicalUrl, "https://mrkrn.com/posts/deterministic-inference");
	assert.equal(normalizePostSeoOverride({ canonicalUrl: "javascript:alert(1)" }).canonicalUrl, "");

	const longParagraph =
		"Deterministic inference matters for AI systems. Moreover, predictable latency improves reliability. " +
		"Therefore, teams schedule memory bandwidth carefully. However, tail latency spikes still occur without queues. " +
		"In addition, benchmarking helps isolate bottlenecks.";
	const repeatedBody = Array(14).fill(longParagraph).join("\n\n");
	const goodReport = analyzeContentSeo({
		title: "Deterministic Inference Architecture",
		seoTitle: "Deterministic Inference Guide for Production AI Systems",
		slug: "deterministic-inference-architecture",
		metaDescription:
			"Discover how deterministic inference and predictable latency budgets stabilize large language model serving across distributed GPU clusters today.",
		contentText: repeatedBody,
		headings: ["Deterministic inference fundamentals", "Managing tail latency budgets"],
		internalLinksCount: 2,
		outboundLinksCount: 1,
		imagesCount: 1,
		focusKeyphrase: "deterministic inference",
		synonyms: "predictable latency, tail latency",
		isCornerstone: false,
	});
	assert.equal(goodReport.seoRating, "good");
	assert.equal(goodReport.seoChecks.some((c) => c.id === "kp-title" && c.rating === "good"), true);
	assert.equal(goodReport.readabilityChecks.some((c) => c.id === "transitions" && c.rating === "good"), true);

	const shortCornerstone = analyzeContentSeo({
		title: "Short Guide",
		slug: "short-guide",
		metaDescription: "Too short",
		contentText: "This guide has only twenty words total.",
		focusKeyphrase: "deterministic inference",
		isCornerstone: true,
	});
	assert.equal(shortCornerstone.seoChecks.some((c) => c.id === "word-count" && c.rating === "bad"), true);

	const linking = buildInternalLinkingReport(
		[
			{ slug: "post-a", title: "Post A", tags: ["AI"], categories: ["Systems"], linksOut: ["/post-b"] },
			{ slug: "post-b", title: "Post B (Linked Cornerstone)", tags: ["AI"], categories: ["Systems"], cornerstone: true, keyphrase: "ai inference", linksOut: [] },
			{ slug: "post-c", title: "Post C (Orphan)", tags: ["AI"], categories: ["Cloud"], linksOut: [] },
			{ slug: "post-d", title: "Post D (Unlinked Cornerstone)", tags: ["AI"], categories: ["Systems"], cornerstone: true, linksOut: [] },
		],
		"post-a",
	);
	assert.equal(linking.suggestions[0]?.slug, "post-d");
	assert.equal(linking.orphanedSlugs.includes("post-c"), true);
	assert.equal(linking.orphanedSlugs.includes("post-b"), false);

	const seoTheme = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			seoPostTitleTemplate: "%%title%% | %%category%% | %%sitename%%",
			seoArticleSchemaType: "TechArticle",
			seoBreadcrumbSchemaEnabled: true,
			seoRichSnippetMaxPreview: true,
			seoRssFooterHtml: "Read %%postlink%% on %%sitelink%%",
		},
		"https://mrkrn.com",
	);
	assert.ok(seoTheme);
	assert.equal(seoTheme.seoArticleSchemaType, "TechArticle");
	assert.equal(seoTheme.seoPostTitleTemplate, "%%title%% | %%category%% | %%sitename%%");
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, seoRssFooterHtml: "<script>bad()</script>" }, "https://mrkrn.com")?.seoRssFooterHtml, "");
});

test("mrkrn-studio plugin settingsSchema stays safely below Cloudflare D1 100 bind-parameter limit", async () => {
	const mod = await import("../src/plugins/appearance.mjs");
	const plugin = mod.createPlugin();
	const keys = Object.keys(plugin.admin.settingsSchema);
	assert.equal(plugin.id, "mrkrn-studio");
	assert.ok(keys.length <= 80, `Expected <= 80 settingsSchema keys for D1 IN(...) limit, got ${keys.length}`);
	assert.ok(keys.includes("aiApiKey") && keys.includes("tavilyApiKey"));
});

test("Google Analytics 4, Google Tag Manager (GTM), and Cookie Consent Banner validation stays strict", () => {
	const ok = normalizeAnalyticsAndConsentSettings({
		enabled: true,
		measurementId: "g-abcd123456",
		gtmEnabled: true,
		gtmContainerId: "gtm-k9x2abc",
		consentModeV2Enabled: true,
		consentBannerEnabled: true,
		consentBannerTitle: "Cookie Settings <script>alert(1)</script>",
		consentBannerBody: "We respect your privacy.",
		consentAcceptLabel: "Allow All",
		consentRejectLabel: "Essential Only",
		consentCustomizeLabel: "Options",
		consentPrivacyPolicyPath: "/privacy-policy",
	});
	assert.equal(ok.ok, true);
	if (ok.ok) {
		assert.equal(ok.value.measurementId, "G-ABCD123456");
		assert.equal(ok.value.gtmContainerId, "GTM-K9X2ABC");
		assert.equal(ok.value.consentBannerEnabled, true);
		assert.equal(ok.value.consentBannerTitle.includes("<script"), false);
		assert.equal(ok.value.consentPrivacyPolicyPath, "/privacy-policy");
	}

	assert.deepEqual(normalizeAnalyticsAndConsentSettings({ enabled: true, measurementId: "" }), { ok: false, code: "MEASUREMENT_ID_REQUIRED" });
	assert.deepEqual(normalizeAnalyticsAndConsentSettings({ enabled: false, measurementId: "BAD-ID" }), { ok: false, code: "INVALID_MEASUREMENT_ID" });
	assert.deepEqual(normalizeAnalyticsAndConsentSettings({ gtmEnabled: true, gtmContainerId: "" }), { ok: false, code: "GTM_ID_REQUIRED" });
	assert.deepEqual(normalizeAnalyticsAndConsentSettings({ gtmEnabled: true, gtmContainerId: "G-12345" }), { ok: false, code: "INVALID_GTM_ID" });
	assert.deepEqual(normalizeAnalyticsAndConsentSettings({ consentPrivacyPolicyPath: "javascript:alert(1)" }), { ok: false, code: "INVALID_PRIVACY_URL" });
});

test("Visual Stories normalization, R2 URL safety, 1-CTA-per-slide AMP HTML, Discover readiness, and reserved slug", () => {
	assert.equal(isReservedPageSlug("visual-stories"), true);
	assert.equal(getVisualStoryUrl("ai-chip-race"), "/visual-stories/ai-chip-race");
	assert.equal(sanitizeStorySlug("  AI Chip Race 2026!!  "), "ai-chip-race-2026");

	const story = normalizeVisualStory({
		title: "AI Inference Explained in 4 Slides",
		slug: "ai-inference-explained",
		status: "published",
		category: "AI",
		authorName: "Elena Rostova",
		posterPortraitUrl: "/_emdash/media/poster.png",
		slides: [
			{ headline: "Slide 1", caption: "Intro", imageUrl: "/_emdash/media/s1.png", layout: "bottom-gradient" },
			{ headline: "Slide 2", caption: "Detail", imageUrl: "/_emdash/media/s2.png", ctaUrl: "javascript:alert(1)" },
			{ headline: "Slide 3", caption: "Chart", imageUrl: "/_emdash/media/s3.png" },
			{ headline: "Slide 4 <script>bad()</script>", caption: "Deep dive", imageUrl: "/_emdash/media/s4.png", ctaLabel: "Read Article", ctaUrl: "/ai-inference" },
		],
	});
	assert.ok(story);
	assert.equal(story.slides.length, 4);
	assert.equal(story.slides[1].ctaUrl, "");
	assert.equal(story.slides[3].ctaUrl, "/ai-inference");

	const ready = validateVisualStoryForDiscover(story);
	assert.equal(ready.readyForDiscover, true);
	assert.equal(ready.ctaCount, 1);

	const shortStory = normalizeVisualStory({
		title: "Short",
		slug: "short-story",
		slides: [{ headline: "Only one" }],
	});
	assert.equal(validateVisualStoryForDiscover(shortStory).readyForDiscover, false);

	const ampHtml = renderAmpStoryHtml(story, {
		origin: "https://mrkrn.com",
		siteTitle: "MRKRN",
		lang: "en",
		googleAnalyticsEnabled: true,
		googleAnalyticsMeasurementId: "G-TEST1234",
	});
	assert.equal(ampHtml.includes("<html ⚡ lang=\"en\">"), true);
	assert.equal(ampHtml.includes("<amp-story standalone"), true);
	assert.equal(ampHtml.includes("<amp-story-page-outlink layout=\"nodisplay\"><a href=\"https://mrkrn.com/ai-inference\">Read Article</a></amp-story-page-outlink>"), true);
	assert.equal(ampHtml.includes("https://cdn.ampproject.org/v0/amp-story-1.0.js"), true);
	assert.equal(ampHtml.includes("&lt;script&gt;bad()&lt;/script&gt;"), true);
	assert.equal(ampHtml.includes("<script>bad()"), false);
	assert.equal(ampHtml.includes("<amp-analytics type=\"gtag\""), true);
});

test("getLogoGeometry keeps MR badge and KRN wordmark equal in font size and baseline", () => {
	for (const shape of ["circle", "rounded", "square", "hexagon", "shield", "diamond", "none"] as const) {
		const geo = getLogoGeometry("MR", "KRN", shape);
		assert.equal(geo.wordmarkFontSize, geo.badge.logoFontSize, `font size mismatch for ${shape}`);
		assert.equal(geo.wordmarkY, geo.badge.logoY, `baseline mismatch for ${shape}`);
	}
	const textOnly = getLogoGeometry("MR", "KRN", "none");
	assert.equal(textOnly.badge.logoFontSize, 39);
	assert.equal(textOnly.wordmarkFontSize, 39);
});

test("static brand, OG SVG, and Visual Story publisher fallbacks stay aligned", async () => {
	const { readFileSync, existsSync } = await import("node:fs");
	const { resolve } = await import("node:path");
	const ogSvg = readFileSync(resolve(process.cwd(), "public/og-mrkrn.svg"), "utf8");
	const logoSvg = readFileSync(resolve(process.cwd(), "public/mrkrn-logo.svg"), "utf8");
	const baseAstro = readFileSync(resolve(process.cwd(), "src/layouts/Base.astro"), "utf8");
	const ampHtml = renderAmpStoryHtml(
		normalizeVisualStory({ title: "Publisher Logo Check", slug: "publisher-logo-check", slides: [{ headline: "One" }, { headline: "Two" }] }),
		{ origin: "https://mrkrn.com", siteTitle: "MRKRN" },
	);

	assert.equal(ogSvg.includes("Plus Jakarta Sans"), false);
	assert.equal(logoSvg.includes("Plus Jakarta Sans"), false);
	assert.equal((ogSvg.match(/font-size="137"/g) ?? []).length, 2);
	assert.equal((logoSvg.match(/font-size="58"/g) ?? []).length, 2);
	assert.equal(baseAstro.includes('"@type": "ImageObject", url: schemaLogoUrl'), true);
	assert.equal(ampHtml.includes("https://mrkrn.com/pwa-icon-192.png"), true);
	assert.equal(existsSync(resolve(process.cwd(), "public/pwa-icon-192.png")), true);
});

test("3-box Logo SVG geometry and 3-box Author settings validate and render independently", () => {
	const geo = getLogoGeometry("MR", "KRN", "circle", {
		badgeFontSize: 28,
		badgeOpacity: 95,
		wordmarkShape: "rounded",
		wordmarkFontSize: 26,
		wordmarkOpacity: 85,
		box3Text: "LAB",
		box3Shape: "pill",
		box3FontSize: 22,
		box3Opacity: 75,
	});
	assert.equal(geo.boxes.length, 3);
	assert.equal(geo.boxes[0].fontSize, 28);
	assert.equal(geo.boxes[0].opacity, 0.95);
	assert.equal(geo.boxes[1].shape, "rounded");
	assert.equal(geo.boxes[1].fontSize, 26);
	assert.equal(geo.boxes[2].text, "LAB");
	assert.equal(geo.boxes[2].shape, "pill");
	assert.equal(geo.boxes[2].opacity, 0.75);
	assert.equal(geo.boxes[2].textX > geo.boxes[1].textX, true);

	const fonts = getLogoFontStacks("default", "", {
		badgeFontFamily: "Georgia, serif",
		wordmarkFontFamily: "Inter, sans-serif",
		box3FontFamily: "'JetBrains Mono', monospace",
	});
	const svgInner = renderLogoBoxesSvgInner(geo, fonts, {
		brandAccentColor: "#FF4500",
		brandBadgeTextColor: "#FFFFFF",
		brandWordmarkBgColor: "#111827",
		brandWordmarkColor: "#F8FAFC",
		brandBox3BgColor: "#2563EB",
		brandBox3Color: "#FFFFFF",
	});
	assert.equal(svgInner.includes("#111827"), true);
	assert.equal(svgInner.includes("#2563EB"), true);
	assert.equal(svgInner.includes("JetBrains Mono"), true);
	assert.equal(svgInner.includes('opacity="0.75"'), true);

	const normalized = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			brandBox3Text: "AI",
			brandBox3Shape: "pill",
			brandBox3BgColor: "#0EA5E9",
			brandBox3Color: "#FFFFFF",
			brandBox3FontSize: 24,
			brandBox3Opacity: 80,
			logoBox3FontFamily: "Inter, sans-serif",
			authorAvatarScale: 125,
			authorAvatarOpacity: 90,
			authorAvatarFontFamily: "Georgia, serif",
			authorNameShape: "pill",
			authorNameBgColor: "#F1F5F9",
			authorNameColor: "#0F172A",
			authorNameFontSize: 16,
			authorNameOpacity: 95,
			authorNameFontFamily: "Inter, sans-serif",
			authorBox3Text: "Verified",
			authorBox3Shape: "rounded",
			authorBox3BgColor: "#FF4500",
			authorBox3Color: "#FFFFFF",
			authorBox3FontSize: 12,
			authorBox3Opacity: 88,
			authorBox3FontFamily: "'JetBrains Mono', monospace",
		},
		"https://mrkrn.com",
	);
	assert.notEqual(normalized, null);
	assert.equal(normalized?.brandBox3Text, "AI");
	assert.equal(normalized?.authorAvatarScale, 125);
	assert.equal(normalized?.authorNameShape, "pill");
	assert.equal(normalized?.authorBox3Text, "Verified");

	// Out-of-range size/opacity must fail strict validation
	assert.equal(
		normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, brandBox3FontSize: 99 }, "https://mrkrn.com"),
		null,
	);
	assert.equal(
		normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, authorAvatarScale: 250 }, "https://mrkrn.com"),
		null,
	);
});

test("tab color/opacity, top scroll progress strip, button opacity/shape, and floating scroll button validation", () => {
	assert.equal(formatThemeColorWithOpacity("#FF4500", 100), "#FF4500");
	assert.equal(formatThemeColorWithOpacity("#0EA5E9", 75), "rgba(14, 165, 233, 0.75)");
	assert.equal(formatThemeColorWithOpacity("invalid", 50, "#111827"), "rgba(17, 24, 39, 0.5)");

	const custom = normalizeAppearanceSettings(
		{
			...APPEARANCE_DEFAULTS,
			navTintOpacity: 85,
			browserTabColor: "#0EA5E9",
			browserTabOpacity: 80,
			globalButtonBgColor: "#2563EB",
			globalButtonTextColor: "#F8FAFC",
			globalButtonOpacity: 70,
			globalButtonFillStyle: "glass",
			globalButtonShape: "rounded",
			scrollToTopEnabled: false,
			scrollButtonMode: "smart",
			scrollButtonPosition: "bottom-left",
			scrollButtonShape: "pill",
			scrollButtonSize: "large",
			scrollButtonBgColor: "#10B981",
			scrollButtonTextColor: "#052E16",
			scrollButtonOpacity: 65,
			scrollBehavior: "auto",
			scrollbarWidthStyle: "thin",
			scrollbarColor: "#FF4500",
			scrollbarOpacity: 60,
			readingProgressColor: "#3B82F6",
			readingProgressOpacity: 82,
			readingProgressHeight: 5,
		},
		"https://mrkrn.com",
	);
	assert.notEqual(custom, null);
	assert.equal(custom?.navTintOpacity, 85);
	assert.equal(custom?.browserTabColor, "#0EA5E9");
	assert.equal(custom?.browserTabOpacity, 80);
	assert.equal(custom?.globalButtonOpacity, 70);
	assert.equal(custom?.globalButtonFillStyle, "glass");
	assert.equal(custom?.globalButtonShape, "rounded");
	assert.equal(custom?.scrollToTopEnabled, false);
	assert.equal(custom?.scrollButtonMode, "smart");
	assert.equal(custom?.scrollButtonPosition, "bottom-left");
	assert.equal(
		normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, scrollButtonMode: "invalid" }, "https://mrkrn.com")?.scrollButtonMode,
		"up-down",
	);
	assert.equal(custom?.scrollButtonShape, "pill");
	assert.equal(custom?.scrollButtonSize, "large");
	assert.equal(custom?.scrollButtonOpacity, 65);
	assert.equal(custom?.scrollBehavior, "auto");
	assert.equal(custom?.scrollbarWidthStyle, "thin");
	assert.equal(custom?.scrollbarColor, "#FF4500");
	assert.equal(custom?.scrollbarOpacity, 60);
	assert.equal(custom?.readingProgressColor, "#3B82F6");
	assert.equal(custom?.readingProgressOpacity, 82);
	assert.equal(custom?.readingProgressHeight, 5);

	// Out-of-bounds checks fail cleanly
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, navTintOpacity: 105 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, browserTabColor: "not-hex" }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, readingProgressHeight: 12 }, "https://mrkrn.com"), null);
	assert.equal(normalizeAppearanceSettings({ ...APPEARANCE_DEFAULTS, globalButtonOpacity: 5 }, "https://mrkrn.com"), null);
});

test("visual stories normalize SEO fields and render OG/Twitter cards and noindex robots", () => {
	const story = normalizeVisualStory({
		slug: "edge-ai-story",
		title: "Default Story Title",
		summary: "Default summary text",
		seoTitle: "Custom Edge AI Story Headline",
		metaDescription: "Deep look at deterministic edge inference across Workers.",
		focusKeyphrase: "edge inference",
		noindex: true,
		status: "published",
		posterPortraitUrl: "/uploads/cover.png",
		slides: [
			{ id: "s1", headline: "Slide 1 Headline", imageUrl: "/uploads/s1.png", caption: "First slide caption" },
			{ id: "s2", headline: "Slide 2 Headline", imageUrl: "/uploads/s2.png", caption: "Second slide caption" },
			{ id: "s3", headline: "Slide 3 Headline", imageUrl: "/uploads/s3.png", caption: "Third slide caption" },
			{ id: "s4", headline: "Slide 4 Headline", imageUrl: "/uploads/s4.png", caption: "Fourth slide caption" },
		],
	});
	assert.ok(story);
	assert.equal(story.seoTitle, "Custom Edge AI Story Headline");
	assert.equal(story.metaDescription, "Deep look at deterministic edge inference across Workers.");
	assert.equal(story.focusKeyphrase, "edge inference");
	assert.equal(story.noindex, true);

	const html = renderAmpStoryHtml(story, { origin: "https://mrkrn.example", siteTitle: "MRKRN" });
	assert.ok(html.includes("<title>Custom Edge AI Story Headline — MRKRN</title>"));
	assert.ok(html.includes('name="keywords" content="edge inference"'));
	assert.ok(html.includes('name="robots" content="noindex, nofollow"'));
	assert.ok(html.includes('property="og:title" content="Custom Edge AI Story Headline"'));
	assert.ok(html.includes('property="og:image" content="https://mrkrn.example/uploads/cover.png"'));
	assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
	assert.ok(html.includes('name="twitter:image" content="https://mrkrn.example/uploads/cover.png"'));
});

test("AI SEO heuristic and JSON parser sanitize lengths and fill fallbacks cleanly", () => {
	const heuristic = extractHeuristicSeoSuggestions({
		title: "Deterministic Inference Architecture for Distributed Edge Workers",
		excerpt: "A field guide to tail-latency isolation, bounded queues, and reproducible routing at the edge.",
		headings: ["Bounded Queueing", "Deterministic Routing", "Tail Latency Benchmarks"],
		categories: ["Infrastructure"],
		tags: ["edge inference", "cloudflare workers"],
		contentText: "Distributed edge inference workloads require strict queue bounds and predictable scheduling to minimize tail latency.",
	});
	assert.ok(heuristic.seoTitle.length > 0 && heuristic.seoTitle.length <= 60);
	assert.ok(heuristic.metaDescription.length > 20 && heuristic.metaDescription.length <= 160);
	assert.ok(heuristic.focusKeyphrase.length > 0);
	assert.ok(heuristic.synonyms.length > 0);

	const parsed = parseAiSeoJsonResponse(
		"```json\n{\"seoTitle\": \"Deterministic Edge Inference at Scale — Architecture Guide\", \"metaDescription\": \"Learn how bounded queues eliminate tail-latency spikes across distributed edge workers without sacrificing throughput.\", \"focusKeyphrase\": \"deterministic inference\", \"synonyms\": \"edge routing, tail latency, worker queues\"}\n```",
		{ title: "Fallback Title" },
	);
	assert.ok(parsed);
	assert.equal(parsed.seoTitle, "Deterministic Edge Inference at Scale — Architecture Guide");
	assert.equal(parsed.focusKeyphrase, "deterministic inference");
	assert.ok(parsed.synonyms.includes("tail latency"));

	assert.equal(parseAiSeoJsonResponse("not valid json without braces", { title: "Test" }), null);
});

test("author avatar initials and display name fonts default to logo fonts across Base.astro and theme.css", async () => {
	const { readFileSync } = await import("node:fs");
	const { resolve } = await import("node:path");
	const baseAstro = readFileSync(resolve(process.cwd(), "src/layouts/Base.astro"), "utf8");
	const themeCss = readFileSync(resolve(process.cwd(), "src/styles/theme.css"), "utf8");
	const defaultLogoFonts = getLogoFontStacks("default", "");
	assert.equal(defaultLogoFonts.badgeFont, "var(--font-reading), Georgia, serif");
	assert.equal(defaultLogoFonts.wordmarkFont, "var(--font-reading), Georgia, serif");
	assert.ok(baseAstro.includes("--mrkrn-author-avatar-font:${theme.authorAvatarFontFamily || logoFonts.badgeFont}"));
	assert.ok(baseAstro.includes("--mrkrn-author-name-font:${theme.authorNameFontFamily || logoFonts.wordmarkFont}"));
	assert.ok(themeCss.includes("font-family: var(--mrkrn-author-avatar-font, var(--font-reading), Georgia, serif);"));
	assert.ok(themeCss.includes("font-family: var(--mrkrn-author-name-font, var(--font-reading), Georgia, serif);"));
});

test("admin-theme builds Kumo light/dark tokens, font stacks, glass/outline styles, and injects idempotently into HTML", () => {
	const fonts = resolveAdminFontStacks({
		...APPEARANCE_DEFAULTS,
		bodyFontFamily: "Inter, sans-serif",
		headingFontFamily: "'Playfair Display', Georgia, serif",
	});
	assert.equal(fonts.body, "Inter, sans-serif");
	assert.equal(fonts.heading, "'Playfair Display', Georgia, serif");
	assert.ok(fonts.googleFontsHref?.includes("Inter"));
	assert.ok(fonts.googleFontsHref?.includes("Playfair"));

	const vars = buildAdminThemeVars({
		...APPEARANCE_DEFAULTS,
		brandAccentColor: "#0EA5E9",
		globalButtonShape: "rounded",
		globalButtonOpacity: 75,
	});
	assert.equal(vars["--mrkrn-adm-accent"], "#0EA5E9");
	assert.equal(vars["--mrkrn-adm-btn-radius"], "10px");
	assert.equal(vars["--mrkrn-adm-btn-opacity"], "75%");

	const glassCss = buildAdminThemeCss({
		...APPEARANCE_DEFAULTS,
		brandAccentColor: "#0EA5E9",
		liquidGlassEnabled: true,
		globalButtonFillStyle: "outline",
		scrollbarWidthStyle: "thin",
	});
	assert.ok(glassCss.includes("--color-kumo-brand:#0EA5E9"));
	assert.ok(glassCss.includes("backdrop-filter: blur(16px)"));
	assert.ok(glassCss.includes("scrollbar-width: thin"));
	assert.ok(glassCss.includes("background:transparent"));
	assert.ok(glassCss.includes('button[role="switch"][aria-checked="true"]'));
	assert.ok(glassCss.includes("--color-kumo-badge-blue:#0EA5E9"));
	assert.ok(glassCss.includes(".bg-kumo-badge-blue"));
	assert.ok(glassCss.includes("--mrkrn-author-name-font"));
	assert.ok(glassCss.includes("--mrkrn-author-avatar-bg"));

	const defaultFav = resolveAdminFaviconSpec(APPEARANCE_DEFAULTS);
	assert.equal(defaultFav.type, "image/svg+xml");
	assert.ok(defaultFav.href.startsWith("/api/brand-favicon.svg?v="));
	const customFav = resolveAdminFaviconSpec({ ...APPEARANCE_DEFAULTS, customFavicon32Url: "https://example.com/fav.png" });
	assert.equal(customFav.type, "image/png");
	assert.equal(customFav.href, "https://example.com/fav.png");

	const replacedIconHtml = injectAdminThemeIntoHtml(
		'<!DOCTYPE html><html><head><link rel="icon" href="data:image/svg+xml,old"></head><body><div id="admin-root"></div></body></html>',
		APPEARANCE_DEFAULTS,
	);
	assert.ok(!replacedIconHtml.includes("data:image/svg+xml,old"));
	assert.ok(replacedIconHtml.includes('id="mrkrn-admin-favicon"'));
	assert.ok(replacedIconHtml.includes("/api/brand-favicon.svg?v="));

	const brandHtml = buildAdminBrandMarkHtml({
		...APPEARANCE_DEFAULTS,
		brandBadgeText: "MR",
		brandWordmarkText: "KRN",
		brandAccentColor: "#FF4500",
	});
	assert.ok(brandHtml.includes("data-mrkrn-logo-expanded"));
	assert.ok(brandHtml.includes("data-mrkrn-logo-collapsed"));
	assert.ok(brandHtml.includes("mrkrn-admin-logo-svg"));

	const customBrandHtml = buildAdminBrandMarkHtml({
		...APPEARANCE_DEFAULTS,
		customLogoUrl: "https://example.com/logo.png",
	});
	assert.ok(customBrandHtml.includes('src="https://example.com/logo.png"'));
	assert.ok(glassCss.includes('data-mrkrn-initials'));
	const syncScript = buildAdminBrandSyncScript(customBrandHtml, 1);
	assert.ok(syncScript.includes("window.__MRKRN_ADMIN_LETTER_COUNT__ = 1"));
	assert.ok(syncScript.includes("data-mrkrn-initials"));

	const flatCss = buildAdminThemeCss({
		...APPEARANCE_DEFAULTS,
		liquidGlassEnabled: false,
	});
	assert.ok(!flatCss.includes("backdrop-filter: blur(16px)"));

	const headMarkup = buildAdminHeadInjection({
		...APPEARANCE_DEFAULTS,
		browserTabColor: "#FF4500",
		browserTabOpacity: 80,
	});
	assert.ok(headMarkup.includes('<meta id="mrkrn-admin-theme-color" name="theme-color" content="rgba(255, 69, 0, 0.8)" />'));
	assert.ok(headMarkup.includes('id="mrkrn-emdash-admin-theme"'));

	const sampleHtml = '<!DOCTYPE html><html><head><title>EmDash</title></head><body><div id="admin-root"></div></body></html>';
	const injectedOnce = injectAdminThemeIntoHtml(sampleHtml, APPEARANCE_DEFAULTS);
	assert.ok(injectedOnce.includes('id="mrkrn-emdash-admin-theme"'));
	const injectedTwice = injectAdminThemeIntoHtml(injectedOnce, APPEARANCE_DEFAULTS);
	assert.equal(injectedTwice, injectedOnce);
	assert.equal(injectAdminThemeIntoHtml("{\"json\":true}", APPEARANCE_DEFAULTS), "{\"json\":true}");
});

test("AdminThemeConfig normalization, sanitization & selective overrides", () => {
	const defaults = normalizeAdminThemeConfig(null);
	assert.equal(defaults.enabled, true);
	assert.equal(defaults.syncFrontendColors, true);
	assert.equal(defaults.sidebarLogoMaxWidth, 170);

	const cleanedCss = sanitizeAdminCustomCss(
		'<style>@import url("https://evil.test/x.css"); #admin-root { color: red; background: expression(alert(1)); } /* javascript:alert(1) */</style>',
	);
	assert.ok(!cleanedCss.includes("@import"));
	assert.ok(!cleanedCss.includes("<style"));
	assert.ok(!cleanedCss.toLowerCase().includes("javascript:"));
	assert.ok(!cleanedCss.toLowerCase().includes("expression("));
	assert.ok(cleanedCss.includes("#admin-root { color: red;"));

	const customCfg = normalizeAdminThemeConfig({
		syncFrontendColors: false,
		accentColor: "#16a34a",
		hoverColor: "not-a-color",
		sidebarLogoMaxWidth: 999,
		sidebarLogoOpacity: 10,
		authorAvatarLetterCount: 5,
		glassOpacity: 65,
		liquidGlassMode: "off",
		customCss: "#admin-root main { padding: 8px; }",
	});
	assert.equal(customCfg.accentColor, "#16A34A");
	assert.equal(customCfg.hoverColor, "");
	assert.equal(customCfg.sidebarLogoMaxWidth, 220);
	assert.equal(customCfg.sidebarLogoOpacity, 20);
	assert.equal(customCfg.authorAvatarLetterCount, 3);
	assert.equal(customCfg.glassOpacity, 65);
	assert.equal(customCfg.liquidGlassMode, "off");

	// Disabled master toggle leaves HTML & EmDash favicon untouched
	const sampleHtml = '<!DOCTYPE html><html><head><link rel="icon" href="/favicon.svg" /></head><body><div id="admin-root"></div></body></html>';
	assert.equal(buildAdminThemeCss(APPEARANCE_DEFAULTS, { enabled: false }), "");
	assert.equal(injectAdminThemeIntoHtml(sampleHtml, APPEARANCE_DEFAULTS, { enabled: false }), sampleHtml);

	// Selective switches/badges & favicon toggles
	const selectiveCss = buildAdminThemeCss(APPEARANCE_DEFAULTS, {
		...DEFAULT_ADMIN_THEME_CONFIG,
		syncFrontendColors: false,
		accentColor: "#16A34A",
		recolorSwitchesAndBadges: false,
		syncSidebarLogo: false,
		liquidGlassMode: "on",
		glassOpacity: 68,
		customCss: "/* mrkrn-custom */ #admin-root { outline: none; }",
	});
	assert.ok(selectiveCss.includes("--mrkrn-adm-accent:#16A34A"));
	assert.ok(!selectiveCss.includes("--color-kumo-badge-blue"));
	assert.ok(!selectiveCss.includes(".bg-kumo-badge-blue"));
	assert.ok(!selectiveCss.includes("mrkrn-admin-brand-logo"));
	assert.ok(selectiveCss.includes("68%, transparent"));
	assert.ok(selectiveCss.includes("/* mrkrn-custom */"));

	const noFaviconHtml = injectAdminThemeIntoHtml(sampleHtml, APPEARANCE_DEFAULTS, {
		...DEFAULT_ADMIN_THEME_CONFIG,
		syncFavicon: false,
		authorAvatarLetterCount: 2,
	});
	assert.ok(noFaviconHtml.includes('href="/favicon.svg"'));
	assert.ok(!noFaviconHtml.includes('id="mrkrn-admin-favicon"'));
	assert.ok(noFaviconHtml.includes("window.__MRKRN_ADMIN_LETTER_COUNT__ = 2"));

	// Browser colour meta tag deduplication + admin scroll progress indicator vars & visibility
	const withOldMeta = '<!DOCTYPE html><html><head><meta name="theme-color" content="#000000" /></head><body><div id="admin-root"></div></body></html>';
	const injectedMetaAndProgress = injectAdminThemeIntoHtml(withOldMeta, APPEARANCE_DEFAULTS, {
		...DEFAULT_ADMIN_THEME_CONFIG,
		syncBrowserTabColor: false,
		tabColor: "#0EA5E9",
		tabOpacity: 80,
		scrollProgressMode: "on",
		scrollProgressColor: "#16A34A",
		scrollProgressOpacity: 75,
		scrollProgressHeight: 5,
	});
	const themeColorMatches = injectedMetaAndProgress.match(/name="theme-color"/g) ?? [];
	assert.equal(themeColorMatches.length, 1);
	assert.ok(injectedMetaAndProgress.includes('<meta id="mrkrn-admin-theme-color" name="theme-color" content="rgba(14, 165, 233, 0.8)" />'));
	assert.ok(injectedMetaAndProgress.includes("--mrkrn-adm-progress-color:#16A34A"));
	assert.ok(injectedMetaAndProgress.includes("--mrkrn-adm-progress-opacity:75%"));
	assert.ok(injectedMetaAndProgress.includes("--mrkrn-adm-progress-height:5px"));
	assert.ok(injectedMetaAndProgress.includes(".mrkrn-admin-progress"));
	assert.ok(injectedMetaAndProgress.includes("window.__MRKRN_ADMIN_PROGRESS_VISIBLE__ = true"));

	const hiddenProgressHead = buildAdminHeadInjection(APPEARANCE_DEFAULTS, {
		...DEFAULT_ADMIN_THEME_CONFIG,
		scrollProgressMode: "off",
	});
	assert.ok(hiddenProgressHead.includes("window.__MRKRN_ADMIN_PROGRESS_VISIBLE__ = false"));
});
