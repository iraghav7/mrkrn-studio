import {
	buildGoogleFontsStylesheetUrl,
	getLogoFontStacks,
	getLogoGeometry,
	renderLogoBoxesSvgInner,
	sanitizeFontFamily,
} from "../utils/brand-svg.mjs";
import {
	APPEARANCE_DEFAULTS,
	DEFAULT_ADMIN_THEME_CONFIG,
	formatThemeColorWithOpacity,
	normalizeAdminThemeConfig,
} from "../utils/theme-settings.mjs";

function mergeEffectiveAdminTheme(themeInput, adminConfigInput = null) {
	const theme = { ...APPEARANCE_DEFAULTS, ...(themeInput && typeof themeInput === "object" ? themeInput : {}) };
	const cfg = normalizeAdminThemeConfig(adminConfigInput);
	const effectiveAccent = !cfg.syncFrontendColors && cfg.accentColor ? cfg.accentColor : theme.brandAccentColor;
	const effectiveHover = !cfg.syncFrontendColors && cfg.hoverColor ? cfg.hoverColor : theme.brandHoverColor;
	const effective = {
		...theme,
		brandAccentColor: effectiveAccent,
		brandHoverColor: effectiveHover,
		lightSurface: !cfg.syncFrontendColors && cfg.lightSurface ? cfg.lightSurface : theme.lightSurface,
		lightText: !cfg.syncFrontendColors && cfg.lightText ? cfg.lightText : theme.lightText,
		lightBorder: !cfg.syncFrontendColors && cfg.lightBorder ? cfg.lightBorder : theme.lightBorder,
		darkSurface: !cfg.syncFrontendColors && cfg.darkSurface ? cfg.darkSurface : theme.darkSurface,
		darkText: !cfg.syncFrontendColors && cfg.darkText ? cfg.darkText : theme.darkText,
		darkBorder: !cfg.syncFrontendColors && cfg.darkBorder ? cfg.darkBorder : theme.darkBorder,
		browserTabColor: cfg.syncBrowserTabColor
			? theme.browserTabColor
			: cfg.tabColor || theme.browserTabColor || effectiveAccent,
		browserTabOpacity: cfg.syncBrowserTabColor ? theme.browserTabOpacity : cfg.tabOpacity,
		authorAvatarShape: cfg.authorAvatarShape !== "inherit" ? cfg.authorAvatarShape : theme.authorAvatarShape,
		authorAvatarBgColor:
			cfg.authorAvatarBgColor || (cfg.syncFrontendColors ? theme.authorAvatarBgColor : effectiveAccent),
		authorAvatarTextColor: cfg.authorAvatarTextColor || theme.authorAvatarTextColor,
		authorAvatarOpacity:
			adminConfigInput && typeof adminConfigInput === "object" && "authorAvatarOpacity" in adminConfigInput
				? cfg.authorAvatarOpacity
				: theme.authorAvatarOpacity,
		authorAvatarLetterCount:
			cfg.authorAvatarLetterCount > 0 ? cfg.authorAvatarLetterCount : theme.authorAvatarLetterCount,
		authorAvatarFontFamily: cfg.authorAvatarFontFamily || theme.authorAvatarFontFamily,
		authorNameColor: cfg.authorNameColor || theme.authorNameColor,
		authorNameOpacity:
			adminConfigInput && typeof adminConfigInput === "object" && "authorNameOpacity" in adminConfigInput
				? cfg.authorNameOpacity
				: theme.authorNameOpacity,
		authorNameFontFamily: cfg.authorNameFontFamily || theme.authorNameFontFamily,
		liquidGlassEnabled:
			cfg.liquidGlassMode === "on"
				? true
				: cfg.liquidGlassMode === "off"
					? false
					: theme.liquidGlassEnabled !== false,
		globalButtonFillStyle: cfg.buttonFillMode !== "inherit" ? cfg.buttonFillMode : theme.globalButtonFillStyle,
		globalButtonShape: cfg.buttonShapeMode !== "inherit" ? cfg.buttonShapeMode : theme.globalButtonShape,
		globalButtonBgColor: cfg.buttonBgColor || (cfg.syncFrontendColors ? theme.globalButtonBgColor : effectiveAccent),
		globalButtonTextColor: cfg.buttonTextColor || theme.globalButtonTextColor,
		globalButtonOpacity: cfg.buttonOpacity > 0 ? cfg.buttonOpacity : theme.globalButtonOpacity,
		navItemShape: cfg.navShapeMode !== "inherit" ? cfg.navShapeMode : theme.navItemShape,
		navBgColor: cfg.navBgColor || (cfg.syncFrontendColors ? theme.navBgColor : effectiveHover),
		navActiveTextColor: cfg.navActiveTextColor || (cfg.syncFrontendColors ? theme.navActiveTextColor : effectiveHover),
		navTintOpacity: cfg.navTintOpacity > 0 ? cfg.navTintOpacity : theme.navTintOpacity,
		bodyFontFamily: cfg.bodyFontFamily || theme.bodyFontFamily,
		headingFontFamily: cfg.headingFontFamily || theme.headingFontFamily,
		headerFontFamily: cfg.headerFontFamily || theme.headerFontFamily,
		scrollbarWidthStyle: cfg.scrollbarMode !== "inherit" ? cfg.scrollbarMode : theme.scrollbarWidthStyle,
		scrollbarColor: cfg.scrollbarColor || theme.scrollbarColor,
		scrollbarOpacity: cfg.scrollbarOpacity > 0 ? cfg.scrollbarOpacity : theme.scrollbarOpacity,
		readingProgressBarVisible:
			cfg.scrollProgressMode === "on"
				? true
				: cfg.scrollProgressMode === "off"
					? false
					: theme.readingProgressBarVisible !== false,
		readingProgressColor:
			cfg.scrollProgressColor ||
			(!cfg.syncFrontendColors && cfg.accentColor && !theme.readingProgressColor ? cfg.accentColor : theme.readingProgressColor),
		readingProgressOpacity: cfg.scrollProgressOpacity > 0 ? cfg.scrollProgressOpacity : theme.readingProgressOpacity,
		readingProgressHeight: cfg.scrollProgressHeight > 0 ? cfg.scrollProgressHeight : theme.readingProgressHeight,
	};
	return { theme: effective, cfg };
}

function escapeHtml(value) {
	return String(value ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function safeCssColor(value, fallback) {
	if (typeof value !== "string") return fallback;
	const clean = value.trim();
	if (/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(clean)) return clean;
	return fallback;
}

function safeFontValue(value, fallback) {
	const clean = sanitizeFontFamily(value);
	return clean || fallback;
}

/** Resolve body, heading, and header/nav font stacks plus Google Fonts stylesheet URL from appearance & admin config. */
export function resolveAdminFontStacks(themeInput, adminConfigInput = null) {
	const { theme } = mergeEffectiveAdminTheme(themeInput, adminConfigInput);
	const fallbackSans = "'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
	const fallbackHumanist = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
	const fallbackSerif = "'Source Serif 4', Georgia, serif";
	const fallbackMono = "ui-monospace, 'JetBrains Mono', Consolas, monospace";
	const globalCustom = sanitizeFontFamily(theme.customFontFamily);
	const presetBase = globalCustom
		? globalCustom
		: theme.siteFontPreset === "editorial-serif"
			? fallbackSerif
			: theme.siteFontPreset === "mono-tech"
				? fallbackMono
				: theme.siteFontPreset === "humanist"
					? fallbackHumanist
					: fallbackSans;
	const body = safeFontValue(theme.bodyFontFamily, presetBase);
	const heading = safeFontValue(
		theme.headingFontFamily,
		theme.siteFontPreset === "editorial-serif" || theme.siteFontPreset === "humanist" ? fallbackSerif : presetBase,
	);
	const header = safeFontValue(theme.headerFontFamily, presetBase);
	const googleFontsHref = buildGoogleFontsStylesheetUrl([
		"'Source Serif 4', Georgia, serif",
		"'Plus Jakarta Sans', sans-serif",
		globalCustom,
		theme.bodyFontFamily,
		theme.headingFontFamily,
		theme.headerFontFamily,
		theme.logoBadgeFontFamily,
		theme.logoWordmarkFontFamily,
		theme.logoBox3FontFamily,
		theme.footerFontFamily,
		theme.authorAvatarFontFamily,
		theme.authorNameFontFamily,
		theme.authorBox3FontFamily,
	]);
	return { body, heading, header, googleFontsHref };
}

/** Compute reusable `--mrkrn-adm-*` custom properties shared across MRKRN Studio and full EmDash Admin. */
export function buildAdminThemeVars(themeInput, adminConfigInput = null) {
	const { theme, cfg } = mergeEffectiveAdminTheme(themeInput, adminConfigInput);
	const fonts = resolveAdminFontStacks(theme, cfg);
	const logoFonts = getLogoFontStacks(theme.siteFontPreset, theme.customFontFamily, {
		badgeFontFamily: theme.logoBadgeFontFamily,
		wordmarkFontFamily: theme.logoWordmarkFontFamily,
		box3FontFamily: theme.logoBox3FontFamily,
	});
	const lightSurface = safeCssColor(theme.lightSurface, APPEARANCE_DEFAULTS.lightSurface);
	const lightText = safeCssColor(theme.lightText, APPEARANCE_DEFAULTS.lightText);
	const lightMuted = safeCssColor(theme.lightMutedText, APPEARANCE_DEFAULTS.lightMutedText);
	const lightBorder = safeCssColor(theme.lightBorder, APPEARANCE_DEFAULTS.lightBorder);
	const darkSurface = safeCssColor(theme.darkSurface, APPEARANCE_DEFAULTS.darkSurface);
	const darkText = safeCssColor(theme.darkText, APPEARANCE_DEFAULTS.darkText);
	const darkMuted = safeCssColor(theme.darkMutedText, APPEARANCE_DEFAULTS.darkMutedText);
	const darkBorder = safeCssColor(theme.darkBorder, APPEARANCE_DEFAULTS.darkBorder);
	const accent = safeCssColor(theme.brandAccentColor, APPEARANCE_DEFAULTS.brandAccentColor);
	const hover = safeCssColor(theme.brandHoverColor, APPEARANCE_DEFAULTS.brandHoverColor);
	const headingColor = safeCssColor(theme.headingColor, "");
	const btnBg = safeCssColor(theme.globalButtonBgColor, accent);
	const btnText = safeCssColor(theme.globalButtonTextColor, "#FFFFFF");
	const btnOpacity = Math.max(10, Math.min(100, Number(theme.globalButtonOpacity) || 100));
	const buttonRadius =
		theme.globalButtonShape === "square"
			? "4px"
			: theme.globalButtonShape === "rounded"
				? "10px"
				: "999px";
	const navRadius =
		theme.navItemShape === "square"
			? "4px"
			: theme.navItemShape === "rounded"
				? "10px"
				: theme.navItemShape === "pill"
					? "999px"
					: "6px";
	const navAccent = safeCssColor(theme.navBgColor, hover);
	const navText = safeCssColor(theme.navTextColor, "");
	const navActiveText = safeCssColor(theme.navActiveTextColor, navAccent);
	const navTint = Math.max(5, Math.min(100, Number(theme.navTintOpacity) || 12));
	const scrollbarColor = safeCssColor(theme.scrollbarColor, "");
	const scrollbarOpacity = Math.max(15, Math.min(100, Number(theme.scrollbarOpacity) || 45));
	const progressColor = safeCssColor(theme.readingProgressColor, accent);
	const progressOpacity = Math.max(10, Math.min(100, Number(theme.readingProgressOpacity) || 100));
	const progressHeight = Math.max(2, Math.min(8, Number(theme.readingProgressHeight) || 3));

	const authorAvatarBg = safeCssColor(theme.authorAvatarBgColor, accent);
	const authorAvatarText = safeCssColor(
		theme.authorAvatarTextColor,
		theme.authorAvatarShape === "none" ? authorAvatarBg : "#FFFFFF",
	);
	const authorAvatarOpacity = Number((Math.max(10, Math.min(100, Number(theme.authorAvatarOpacity) || 100)) / 100).toFixed(2));
	const authorAvatarFont = safeFontValue(theme.authorAvatarFontFamily, logoFonts.badgeFont);

	const authorNameColor = safeCssColor(theme.authorNameColor, "");
	const authorNameOpacity = Number((Math.max(10, Math.min(100, Number(theme.authorNameOpacity) || 100)) / 100).toFixed(2));
	const authorNameFont = safeFontValue(theme.authorNameFontFamily, logoFonts.wordmarkFont);
	const baseLogoOpacity =
		adminConfigInput && typeof adminConfigInput === "object" && "sidebarLogoOpacity" in adminConfigInput
			? cfg.sidebarLogoOpacity
			: Number(theme.brandLogoOpacity) || DEFAULT_ADMIN_THEME_CONFIG.sidebarLogoOpacity;
	const logoOpacity = Number((Math.max(20, Math.min(100, baseLogoOpacity)) / 100).toFixed(2));
	const sidebarLogoMaxWidth = `${Math.max(90, Math.min(220, Number(cfg.sidebarLogoMaxWidth) || 170))}px`;

	return {
		"--font-reading": "'Source Serif 4', Georgia, serif",
		"--mrkrn-adm-light-surface": lightSurface,
		"--mrkrn-adm-light-text": lightText,
		"--mrkrn-adm-light-muted": lightMuted,
		"--mrkrn-adm-light-border": lightBorder,
		"--mrkrn-adm-dark-surface": darkSurface,
		"--mrkrn-adm-dark-text": darkText,
		"--mrkrn-adm-dark-muted": darkMuted,
		"--mrkrn-adm-dark-border": darkBorder,
		"--mrkrn-adm-surface": `light-dark(${lightSurface}, ${darkSurface})`,
		"--mrkrn-adm-text": `light-dark(${lightText}, ${darkText})`,
		"--mrkrn-adm-muted": `light-dark(${lightMuted}, ${darkMuted})`,
		"--mrkrn-adm-border": `light-dark(${lightBorder}, ${darkBorder})`,
		"--mrkrn-adm-heading": headingColor || `light-dark(${lightText}, ${darkText})`,
		"--mrkrn-adm-accent": accent,
		"--mrkrn-adm-hover": hover,
		"--mrkrn-adm-btn-bg": btnBg,
		"--mrkrn-adm-btn-text": btnText,
		"--mrkrn-adm-btn-opacity": `${btnOpacity}%`,
		"--mrkrn-adm-btn-radius": buttonRadius,
		"--mrkrn-adm-nav-accent": navAccent,
		"--mrkrn-adm-nav-active-text": navActiveText,
		"--mrkrn-adm-nav-text": navText || `light-dark(${lightMuted}, ${darkMuted})`,
		"--mrkrn-adm-nav-tint": `${navTint}%`,
		"--mrkrn-adm-nav-radius": navRadius,
		"--mrkrn-adm-body-font": fonts.body,
		"--mrkrn-adm-heading-font": fonts.heading,
		"--mrkrn-adm-header-font": fonts.header,
		"--mrkrn-adm-scrollbar-color": scrollbarColor || `light-dark(${lightMuted}, ${darkMuted})`,
		"--mrkrn-adm-scrollbar-opacity": `${scrollbarOpacity}%`,
		"--mrkrn-adm-progress-color": progressColor,
		"--mrkrn-adm-progress-opacity": `${progressOpacity}%`,
		"--mrkrn-adm-progress-height": `${progressHeight}px`,
		"--mrkrn-brand-logo-opacity": String(logoOpacity),
		"--mrkrn-admin-logo-max-width": sidebarLogoMaxWidth,
		"--mrkrn-author-avatar-bg": authorAvatarBg,
		"--mrkrn-author-avatar-text": authorAvatarText,
		"--mrkrn-author-avatar-opacity": String(authorAvatarOpacity),
		"--mrkrn-author-avatar-font": authorAvatarFont,
		...(authorNameColor ? { "--mrkrn-author-name-color": authorNameColor } : {}),
		"--mrkrn-author-name-opacity": String(authorNameOpacity),
		"--mrkrn-author-name-font": authorNameFont,
	};
}

/** Resolve backend browser tab favicon & apple-touch-icon hrefs identically to frontend Base.astro. */
export function resolveAdminFaviconSpec(themeInput, adminConfigInput = null) {
	const { theme, cfg } = mergeEffectiveAdminTheme(themeInput, adminConfigInput);
	if (!cfg.enabled || !cfg.syncFavicon) {
		return {
			type: "image/svg+xml",
			href: "/favicon.svg",
			fallback32: "/favicon-32.png",
			appleHref: "/apple-touch-icon.png",
		};
	}
	const appleHref = (typeof theme.customAppleTouchUrl === "string" && theme.customAppleTouchUrl.trim()) || "/apple-touch-icon.png";
	const customFav = typeof theme.customFavicon32Url === "string" ? theme.customFavicon32Url.trim() : "";
	if (customFav) {
		return {
			type: "image/png",
			href: customFav,
			fallback32: "",
			appleHref,
		};
	}
	if (theme.autoFaviconEnabled !== false) {
		const brandSignature = encodeURIComponent(
			`${theme.brandBadgeShape}|${theme.brandBadgeText}|${theme.brandAccentColor}|${theme.brandBadgeTextColor}|${theme.brandFaviconOpacity}|${theme.siteFontPreset}|${theme.customFontFamily}|${theme.logoBadgeFontFamily}`,
		);
		const matchesDefaultStaticBrand =
			theme.brandBadgeText === "MR" &&
			theme.brandBadgeShape === "circle" &&
			String(theme.brandAccentColor || "").toUpperCase() === "#FF4500" &&
			String(theme.brandBadgeTextColor || "").toUpperCase() === "#FFFFFF" &&
			Number(theme.brandFaviconOpacity ?? 100) === 100;
		return {
			type: "image/svg+xml",
			href: `/api/brand-favicon.svg?v=${brandSignature}`,
			fallback32: matchesDefaultStaticBrand ? "/favicon-32.png" : "",
			appleHref,
		};
	}
	return {
		type: "image/svg+xml",
		href: "/favicon.svg",
		fallback32: "/favicon-32.png",
		appleHref,
	};
}

/** Build the expanded (full wordmark) and collapsed (badge icon) frontend-synced brand HTML for EmDash sidebar header. */
export function buildAdminBrandMarkHtml(themeInput, adminConfigInput = null) {
	const { theme, cfg } = mergeEffectiveAdminTheme(themeInput, adminConfigInput);
	if (!cfg.enabled || !cfg.syncSidebarLogo) return "";
	const logoFonts = getLogoFontStacks(theme.siteFontPreset, theme.customFontFamily, {
		badgeFontFamily: theme.logoBadgeFontFamily,
		wordmarkFontFamily: theme.logoWordmarkFontFamily,
		box3FontFamily: theme.logoBox3FontFamily,
	});
	const colorOpts = {
		brandAccentColor: theme.brandAccentColor,
		brandBadgeTextColor: theme.brandBadgeTextColor,
		brandWordmarkBgColor: theme.brandWordmarkBgColor,
		brandWordmarkColor: theme.brandWordmarkColor,
		brandBox3BgColor: theme.brandBox3BgColor,
		brandBox3Color: theme.brandBox3Color,
	};

	const expandedGeo = getLogoGeometry(theme.brandBadgeText, theme.brandWordmarkText, theme.brandBadgeShape, {
		badgeFontSize: theme.brandBadgeFontSize,
		badgeOpacity: theme.brandBadgeOpacity,
		wordmarkShape: theme.brandWordmarkShape,
		wordmarkFontSize: theme.brandWordmarkFontSize,
		wordmarkOpacity: theme.brandWordmarkOpacity,
		box3Text: theme.brandBox3Text,
		box3Shape: theme.brandBox3Shape,
		box3FontSize: theme.brandBox3FontSize,
		box3Opacity: theme.brandBox3Opacity,
	});
	const collapsedGeo = getLogoGeometry(theme.brandBadgeText, "", theme.brandBadgeShape, {
		badgeFontSize: theme.brandBadgeFontSize,
		badgeOpacity: theme.brandBadgeOpacity,
	});

	const expandedSvg = `<svg class="mrkrn-admin-logo-svg" viewBox="${escapeHtml(expandedGeo.viewBox)}" fill="none" aria-hidden="true">${renderLogoBoxesSvgInner(expandedGeo, logoFonts, colorOpts)}</svg>`;
	const collapsedSvg = `<svg class="mrkrn-admin-logo-svg mrkrn-admin-logo-svg--icon" viewBox="${escapeHtml(collapsedGeo.viewBox)}" fill="none" aria-hidden="true">${renderLogoBoxesSvgInner(collapsedGeo, logoFonts, colorOpts)}</svg>`;

	const customLogo = typeof theme.customLogoUrl === "string" ? theme.customLogoUrl.trim() : "";
	const expandedHtml = customLogo
		? `<img class="mrkrn-admin-logo-img" src="${escapeHtml(customLogo)}" alt="MRKRN" />`
		: expandedSvg;
	const customFav = typeof theme.customFavicon32Url === "string" ? theme.customFavicon32Url.trim() : "";
	const collapsedHtml = customFav
		? `<img class="mrkrn-admin-logo-icon-img" src="${escapeHtml(customFav)}" alt="MRKRN" />`
		: collapsedSvg;

	return `<span data-mrkrn-logo-expanded>${expandedHtml}</span><span data-mrkrn-logo-collapsed>${collapsedHtml}</span>`;
}

/** Build full EmDash Admin CSS matching frontend theme colors, Kumo tokens, Switch colors, Logo, Author/Admin identity, glass & scrollbars. */
export function buildAdminThemeCss(themeInput, adminConfigInput = null) {
	const { theme, cfg } = mergeEffectiveAdminTheme(themeInput, adminConfigInput);
	if (!cfg.enabled) return "";
	const vars = buildAdminThemeVars(theme, cfg);
	const isGlass = theme.liquidGlassEnabled !== false;
	const glassOpacity = Math.max(50, Math.min(100, Number(cfg.glassOpacity) || 82));
	const scrollBehavior = theme.scrollBehavior === "auto" ? "auto" : "smooth";
	const scrollbarWidth =
		theme.scrollbarWidthStyle === "thin"
			? "thin"
			: theme.scrollbarWidthStyle === "none"
				? "none"
				: "auto";
	const btnFill = theme.globalButtonFillStyle || "solid";

	const rootVarCss = Object.entries(vars)
		.map(([k, v]) => `${k}:${v}`)
		.join(";");

	const kumoTokenBlock = (surface, text, muted, border, isDark) => {
		const accent = vars["--mrkrn-adm-accent"];
		const hover = vars["--mrkrn-adm-hover"];
		const navAccent = vars["--mrkrn-adm-nav-accent"];
		const navTint = vars["--mrkrn-adm-nav-tint"];
		const recessedMix = isDark ? `color-mix(in srgb, ${surface} 93%, #FFFFFF)` : `color-mix(in srgb, ${surface} 95%, ${text})`;
		const elevatedMix = isDark ? `color-mix(in srgb, ${surface} 96%, #FFFFFF)` : `color-mix(in srgb, ${surface} 98%, ${accent})`;
		const fillMix = isDark ? `color-mix(in srgb, ${text} 11%, ${surface})` : `color-mix(in srgb, ${text} 7%, ${surface})`;
		return [
			`--color-kumo-canvas:${recessedMix}`,
			`--color-kumo-base:${surface}`,
			`--color-kumo-elevated:${elevatedMix}`,
			`--color-kumo-recessed:${recessedMix}`,
			`--color-kumo-overlay:${surface}`,
			`--color-kumo-control:${surface}`,
			`--color-kumo-tint:color-mix(in srgb, ${navAccent} ${navTint}, ${surface})`,
			`--color-kumo-fill:${fillMix}`,
			`--color-kumo-fill-hover:color-mix(in srgb, ${hover} 14%, ${surface})`,
			`--color-kumo-line:${border}`,
			`--color-kumo-hairline:${border}`,
			`--color-kumo-brand:${accent}`,
			`--color-kumo-brand-hover:${hover}`,
			`--color-kumo-focus:${accent}`,
			...(cfg.recolorSwitchesAndBadges ? [`--color-kumo-badge-blue:${accent}`] : []),
			`--color-kumo-info:${accent}`,
			`--text-color-kumo-info:${accent}`,
			`--text-color-kumo-default:${text}`,
			`--text-color-kumo-strong:${text}`,
			`--text-color-kumo-subtle:${muted}`,
			`--text-color-kumo-brand:${accent}`,
			`--text-color-kumo-link:${accent}`,
			`--color-emdash-hover:color-mix(in srgb, ${navAccent} ${navTint}, transparent)`,
		].join(";");
	};

	const lightBlock = kumoTokenBlock(
		vars["--mrkrn-adm-light-surface"],
		vars["--mrkrn-adm-light-text"],
		vars["--mrkrn-adm-light-muted"],
		vars["--mrkrn-adm-light-border"],
		false,
	);
	const darkBlock = kumoTokenBlock(
		vars["--mrkrn-adm-dark-surface"],
		vars["--mrkrn-adm-dark-text"],
		vars["--mrkrn-adm-dark-muted"],
		vars["--mrkrn-adm-dark-border"],
		true,
	);

	const avatarShapeCss = (() => {
		switch (theme.authorAvatarShape) {
			case "rounded":
				return "border-radius: 26% !important; clip-path: none;";
			case "square":
				return "border-radius: 14% !important; clip-path: none;";
			case "hexagon":
				return "border-radius: 0 !important; clip-path: polygon(50% 2%, 93% 26%, 93% 74%, 50% 98%, 7% 74%, 7% 26%);";
			case "diamond":
				return "border-radius: 0 !important; clip-path: polygon(50% 2%, 98% 50%, 50% 98%, 2% 50%);";
			case "shield":
				return "border-radius: 0 !important; clip-path: polygon(10% 8%, 90% 8%, 90% 52%, 50% 96%, 10% 52%);";
			case "none":
				return "border-radius: 0 !important; clip-path: none; background: transparent !important;";
			default:
				return "border-radius: 999px !important; clip-path: none;";
		}
	})();

	const btnCss =
		btnFill === "outline"
			? `background:transparent;color:var(--mrkrn-adm-btn-bg);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--mrkrn-adm-btn-bg) var(--mrkrn-adm-btn-opacity),transparent);`
			: btnFill === "semi"
				? `background:color-mix(in srgb,var(--mrkrn-adm-btn-bg) calc(var(--mrkrn-adm-btn-opacity) * 0.68),transparent);color:var(--mrkrn-adm-btn-text);box-shadow:inset 0 1px 0 rgb(255 255 255 / 0.24);`
				: btnFill === "glass"
					? `background:linear-gradient(180deg,color-mix(in srgb,var(--mrkrn-adm-btn-bg) var(--mrkrn-adm-btn-opacity),rgb(255 255 255 / 0.14)),color-mix(in srgb,var(--mrkrn-adm-btn-bg) calc(var(--mrkrn-adm-btn-opacity) * 0.72),transparent));color:var(--mrkrn-adm-btn-text);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:inset 0 1px 0 rgb(255 255 255 / 0.34),0 6px 16px color-mix(in srgb,var(--mrkrn-adm-btn-bg) 22%,transparent);`
					: `background:color-mix(in srgb,var(--mrkrn-adm-btn-bg) var(--mrkrn-adm-btn-opacity),transparent);color:var(--mrkrn-adm-btn-text);box-shadow:inset 0 1px 0 rgb(255 255 255 / 0.28),0 6px 14px color-mix(in srgb,var(--mrkrn-adm-btn-bg) 22%,transparent);`;

	const glassCss = isGlass
		? `
#admin-root {
  background: radial-gradient(960px 460px at 6% -8%, color-mix(in srgb, var(--mrkrn-adm-accent) 9%, transparent), transparent 62%),
              radial-gradient(820px 420px at 96% 2%, color-mix(in srgb, var(--mrkrn-adm-hover) 7%, transparent), transparent 64%),
              var(--color-kumo-canvas);
}
#admin-root :where(aside, header, [class*="bg-kumo-elevated"], [class*="bg-kumo-overlay"], [role="dialog"]):not(.mrkrn-studio-shell):not(.mrkrn-studio-shell *) {
  background-color: color-mix(in srgb, var(--color-kumo-base) ${glassOpacity}%, transparent);
  backdrop-filter: blur(16px) saturate(150%);
  -webkit-backdrop-filter: blur(16px) saturate(150%);
}`
		: `
#admin-root {
  background: var(--color-kumo-canvas);
}`;

	const switchBadgeCss = cfg.recolorSwitchesAndBadges
		? `
/* Override Kumo blue Switch track & thumb to match Frontend brand accent */
#admin-root :where(button[role="switch"][data-kumo-component="Switch"]) {
  border-radius: 6px;
}
#admin-root :where(button[role="switch"][aria-checked="true"], button[role="switch"][data-checked]) {
  background-color: var(--mrkrn-adm-accent) !important;
  --tw-ring-color: var(--mrkrn-adm-accent) !important;
  box-shadow: 0 0 0 1px var(--mrkrn-adm-accent) !important;
}
#admin-root :where(button[role="switch"][aria-checked="true"], button[role="switch"][data-checked]) > div {
  background-color: var(--mrkrn-adm-btn-text, #FFFFFF) !important;
}
#admin-root :where(input[type="checkbox"]:checked, input[type="radio"]:checked) {
  accent-color: var(--mrkrn-adm-accent);
}
#admin-root :where(.bg-kumo-badge-blue) {
  background-color: var(--mrkrn-adm-accent) !important;
  color: var(--mrkrn-adm-btn-text, #FFFFFF) !important;
}`
		: "";

	const sidebarLogoCss = cfg.syncSidebarLogo
		? `
/* Frontend-matched Sidebar Top-Left MRKRN Brand Logo */
#admin-root [data-sidebar="header"] a[data-mrkrn-branded="true"] > svg:not(.mrkrn-admin-logo-svg),
#admin-root [data-sidebar="header"] a[data-mrkrn-branded="true"] > span:not([data-mrkrn-admin-logo]) {
  display: none !important;
}
.mrkrn-admin-brand-logo {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  opacity: var(--mrkrn-brand-logo-opacity, 1);
}
.mrkrn-admin-logo-svg {
  height: 26px;
  width: auto;
  max-width: var(--mrkrn-admin-logo-max-width, 170px);
  display: block;
}
.mrkrn-admin-logo-svg--icon {
  height: 24px;
  width: 24px;
}
.mrkrn-admin-logo-img {
  height: 26px;
  width: auto;
  max-width: var(--mrkrn-admin-logo-max-width, 170px);
  object-fit: contain;
  display: block;
}
.mrkrn-admin-logo-icon-img {
  height: 24px;
  width: 24px;
  object-fit: contain;
  display: block;
}
.mrkrn-admin-brand-logo [data-mrkrn-logo-collapsed] { display: none; }
.mrkrn-admin-brand-logo [data-mrkrn-logo-expanded] { display: inline-flex; align-items: center; }
[data-state="collapsed"] .mrkrn-admin-brand-logo [data-mrkrn-logo-collapsed] { display: inline-flex; align-items: center; }
[data-state="collapsed"] .mrkrn-admin-brand-logo [data-mrkrn-logo-expanded] { display: none; }`
		: "";

	const authorAvatarCss = cfg.syncAuthorAvatars
		? `
/* Backend Admin & Author Avatars aligned to Frontend Author 3-Box design */
#admin-root :where(header button span[aria-hidden="true"], main td span[aria-hidden="true"]:has(> svg[viewBox="0 0 100 100"]), main td span[aria-hidden="true"].bg-kumo-tint) {
  opacity: var(--mrkrn-author-avatar-opacity, 1);
  overflow: hidden;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  vertical-align: middle;
  ${avatarShapeCss}
}
#admin-root :where(main td span[aria-hidden="true"].bg-kumo-tint, span[aria-hidden="true"][data-mrkrn-initials]:has(> svg[viewBox="0 0 100 100"])) {
  background: ${theme.authorAvatarShape === "none" ? "transparent" : "var(--mrkrn-author-avatar-bg, var(--mrkrn-adm-accent))"} !important;
  color: var(--mrkrn-author-avatar-text, ${theme.authorAvatarShape === "none" ? "var(--mrkrn-author-avatar-bg, var(--mrkrn-adm-accent))" : "#FFFFFF"}) !important;
  font-family: var(--mrkrn-author-avatar-font, var(--font-reading), Georgia, serif) !important;
  --tw-ring-color: transparent !important;
}
#admin-root :where(span[aria-hidden="true"][data-mrkrn-initials] > svg[viewBox="0 0 100 100"]) {
  display: none !important;
}
#admin-root :where(main td span[aria-hidden="true"].bg-kumo-tint[data-mrkrn-initials], span[aria-hidden="true"][data-mrkrn-initials]:has(> svg[viewBox="0 0 100 100"])) {
  font-size: 0 !important;
}
#admin-root :where(main td span[aria-hidden="true"].bg-kumo-tint[data-mrkrn-initials], span[aria-hidden="true"][data-mrkrn-initials]:has(> svg[viewBox="0 0 100 100"]))::after {
  content: attr(data-mrkrn-initials);
  font-size: 0.92rem;
  line-height: 1;
  font-weight: 700;
  font-family: var(--mrkrn-author-avatar-font, var(--font-reading), Georgia, serif);
  color: var(--mrkrn-author-avatar-text, ${theme.authorAvatarShape === "none" ? "var(--mrkrn-author-avatar-bg, var(--mrkrn-adm-accent))" : "#FFFFFF"});
}
#admin-root :where(header button span[aria-hidden="true"][data-mrkrn-initials])::after {
  font-size: 0.68rem;
}`
		: "";

	const authorNameCss = cfg.syncAuthorNames
		? `
#admin-root :where(header button span.truncate, main table button[dir="auto"].font-medium) {
  font-family: var(--mrkrn-author-name-font, var(--font-reading), Georgia, serif) !important;
  color: var(--mrkrn-author-name-color, var(--text-color-kumo-default));
  opacity: var(--mrkrn-author-name-opacity, 1);
}`
		: "";

	const customCssBlock = cfg.customCss ? `\n/* Custom Admin CSS */\n${cfg.customCss}` : "";

	return `
:root, html[data-theme] {
  ${rootVarCss};
  --font-emdash: var(--mrkrn-adm-body-font);
  --font-sans: var(--mrkrn-adm-body-font);
  --default-font-family: var(--mrkrn-adm-body-font);
  scroll-behavior: ${scrollBehavior};
  scrollbar-width: ${scrollbarWidth};
  scrollbar-color: color-mix(in srgb, var(--mrkrn-adm-scrollbar-color) var(--mrkrn-adm-scrollbar-opacity), transparent) transparent;
}
html[data-theme]:not([data-mode="dark"]),
html:not([data-mode="dark"]) {
  ${lightBlock};
}
html[data-theme][data-mode="dark"],
html[data-mode="dark"] {
  ${darkBlock};
}
body, #admin-root {
  font-family: var(--mrkrn-adm-body-font);
  color: var(--text-color-kumo-default);
  accent-color: var(--mrkrn-adm-accent);
  scrollbar-width: ${scrollbarWidth};
  scrollbar-color: color-mix(in srgb, var(--mrkrn-adm-scrollbar-color) var(--mrkrn-adm-scrollbar-opacity), transparent) transparent;
}
#admin-root :where(h1, h2, h3, h4) {
  font-family: var(--mrkrn-adm-heading-font);
  color: var(--mrkrn-adm-heading);
}
#admin-root :where(aside, nav, header):not(.mrkrn-studio-shell *) {
  font-family: var(--mrkrn-adm-header-font);
}
#admin-root :where(aside a, aside button, nav a):not([role="toolbar"] *):not([role="switch"]):not(.mrkrn-studio-shell *) {
  border-radius: var(--mrkrn-adm-nav-radius);
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}
#admin-root :where(aside a:hover, aside button:hover, nav a:hover):not([role="toolbar"] *):not([role="switch"]):not(.mrkrn-studio-shell *) {
  background: color-mix(in srgb, var(--mrkrn-adm-nav-accent) var(--mrkrn-adm-nav-tint), transparent);
  color: var(--mrkrn-adm-nav-active-text);
}
#admin-root :where(aside a[aria-current="page"], nav a[aria-current="page"]):not(.mrkrn-studio-shell *) {
  background: color-mix(in srgb, var(--mrkrn-adm-nav-accent) var(--mrkrn-adm-nav-tint), transparent);
  color: var(--mrkrn-adm-nav-active-text);
}
#admin-root :where(.bg-kumo-brand, button[data-variant="primary"]):not([role="switch"]):not(.mrkrn-studio-shell *) {
  border-radius: var(--mrkrn-adm-btn-radius);
  ${btnCss}
}
#admin-root :where(button):not([role="toolbar"] *):not([role="switch"]):not(aside button):not([class*="border-dashed"]):not(.mrkrn-studio-shell *) {
  border-radius: var(--mrkrn-adm-btn-radius);
}
${switchBadgeCss}
${sidebarLogoCss}
${authorAvatarCss}
${authorNameCss}
/* Fixed top scroll progress indicator */
.mrkrn-admin-progress {
  position: fixed;
  inset: 0 auto auto 0;
  z-index: 9999;
  width: 100%;
  height: var(--mrkrn-adm-progress-height, 3px);
  background: color-mix(in srgb, var(--mrkrn-adm-progress-color, var(--mrkrn-adm-accent)) var(--mrkrn-adm-progress-opacity, 100%), transparent);
  transform: scaleX(0);
  transform-origin: left center;
  pointer-events: none;
  transition: transform 0.06s linear;
}
html[dir="rtl"] .mrkrn-admin-progress { transform-origin: right center; }
.mrkrn-admin-progress[hidden] { display: none !important; }
#admin-root :where([contenteditable="true"], .ProseMirror, input:not([type="checkbox"]):not([type="radio"]), textarea, select) {
  background-color: var(--color-kumo-base);
  color: var(--text-color-kumo-default);
}
${glassCss}${customCssBlock}
`.trim();
}

/** Build inline browser helper script to sync MRKRN sidebar logo, Bylines author initials & Admin scroll progress bar. */
export function buildAdminBrandSyncScript(brandMarkup, letterCount = 1, syncAuthorAvatars = true, showScrollProgress = true) {
	const encoded = JSON.stringify(String(brandMarkup || "")).replace(/</g, "\\u003c");
	const clampedCount = Number.isInteger(Number(letterCount)) && Number(letterCount) >= 1 && Number(letterCount) <= 3 ? Number(letterCount) : 1;
	const avatarsEnabled = syncAuthorAvatars !== false;
	const progressEnabled = showScrollProgress !== false;
	return `(() => {
  var initialHtml = ${encoded};
  window.__MRKRN_ADMIN_BRAND_HTML__ = initialHtml;
  window.__MRKRN_ADMIN_LETTER_COUNT__ = ${clampedCount};
  window.__MRKRN_ADMIN_SYNC_AVATARS__ = ${avatarsEnabled ? "true" : "false"};
  window.__MRKRN_ADMIN_PROGRESS_VISIBLE__ = ${progressEnabled ? "true" : "false"};
  function updateScrollProgress(sourceTarget) {
    if (!document.body) return;
    var bar = document.querySelector("[data-mrkrn-admin-progress]");
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "mrkrn-admin-progress";
      bar.setAttribute("data-mrkrn-admin-progress", "true");
      bar.setAttribute("aria-hidden", "true");
      document.body.appendChild(bar);
    }
    var visible = window.__MRKRN_ADMIN_PROGRESS_VISIBLE__ !== false;
    bar.hidden = !visible;
    if (!visible) return;
    var el = sourceTarget && sourceTarget.nodeType === 1 && sourceTarget.scrollHeight > sourceTarget.clientHeight + 2 ? sourceTarget : null;
    if (!el) {
      var docEl = document.documentElement;
      var docRange = docEl ? docEl.scrollHeight - docEl.clientHeight : 0;
      if (docRange > 4 && (window.scrollY || (docEl && docEl.scrollTop) || 0) > 0) {
        el = docEl;
      } else {
        var candidates = document.querySelectorAll('#admin-root main, #admin-root [data-sidebar="inset"], #admin-root .overflow-y-auto, #admin-root .overflow-auto');
        var bestRange = docRange;
        el = docEl;
        for (var i = 0; i < candidates.length; i++) {
          var c = candidates[i];
          var r = c.scrollHeight - c.clientHeight;
          if (c.scrollTop > 0 && r > 4) { el = c; bestRange = r; break; }
          if (r > bestRange) { bestRange = r; el = c; }
        }
      }
    }
    var scrollTop = el === document.documentElement ? (window.scrollY || (el && el.scrollTop) || 0) : (el ? el.scrollTop : 0);
    var maxScroll = el ? Math.max(0, el.scrollHeight - el.clientHeight) : 0;
    var ratio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;
    bar.style.transform = "scaleX(" + ratio + ")";
  }
  function computeInitials(name, count) {
    var words = String(name || "M").trim().split(/\\s+/).filter(Boolean);
    if (!words.length) return "M";
    if (count === 1) return (Array.from(words[0])[0] || "M").toUpperCase();
    if (count === 2) {
      return (words.length >= 2
        ? ((Array.from(words[0])[0] || "") + (Array.from(words[1])[0] || ""))
        : Array.from(words[0]).slice(0, 2).join("")).toUpperCase() || "M";
    }
    if (words.length >= 3) return ((Array.from(words[0])[0] || "") + (Array.from(words[1])[0] || "") + (Array.from(words[2])[0] || "")).toUpperCase() || "M";
    if (words.length === 2) return (Array.from(words[0]).slice(0, 2).join("") + (Array.from(words[1])[0] || "")).toUpperCase() || "M";
    return Array.from(words[0]).slice(0, 3).join("").toUpperCase() || "M";
  }
  function applyBrandLogo(markup, nextLetterCount, nextSyncAvatars, nextShowProgress) {
    if (typeof markup === "string") window.__MRKRN_ADMIN_BRAND_HTML__ = markup;
    if (typeof nextLetterCount === "number" && nextLetterCount >= 1 && nextLetterCount <= 3) {
      window.__MRKRN_ADMIN_LETTER_COUNT__ = nextLetterCount;
    }
    if (typeof nextSyncAvatars === "boolean") {
      window.__MRKRN_ADMIN_SYNC_AVATARS__ = nextSyncAvatars;
    }
    if (typeof nextShowProgress === "boolean") {
      window.__MRKRN_ADMIN_PROGRESS_VISIBLE__ = nextShowProgress;
    }
    updateScrollProgress(null);
    var html = window.__MRKRN_ADMIN_BRAND_HTML__ || "";
    var links = document.querySelectorAll('[data-sidebar="header"] a[href="/_emdash/admin/"], [data-sidebar="header"] a[href="/_emdash/admin"]');
    links.forEach(function (link) {
      if (!html) {
        link.removeAttribute("data-mrkrn-branded");
        var existing = link.querySelector("[data-mrkrn-admin-logo]");
        if (existing) existing.remove();
        return;
      }
      link.setAttribute("data-mrkrn-branded", "true");
      var slot = link.querySelector("[data-mrkrn-admin-logo]");
      if (!slot) {
        slot = document.createElement("span");
        slot.className = "mrkrn-admin-brand-logo";
        slot.setAttribute("data-mrkrn-admin-logo", "true");
        slot.setAttribute("aria-hidden", "true");
        link.appendChild(slot);
      }
      if (slot.getAttribute("data-rendered-hash") !== html) {
        slot.innerHTML = html;
        slot.setAttribute("data-rendered-hash", html);
      }
    });
    var syncAvatars = window.__MRKRN_ADMIN_SYNC_AVATARS__ !== false;
    var badges = document.querySelectorAll('#admin-root main td span[aria-hidden="true"].bg-kumo-tint');
    badges.forEach(function (badge) {
      if (!syncAvatars) {
        badge.removeAttribute("data-mrkrn-initials");
        return;
      }
      var cell = badge.closest("td") || badge.closest("tr");
      var btn = cell ? cell.querySelector('button[dir="auto"].font-medium') : null;
      var displayName = btn && btn.textContent ? btn.textContent.trim() : (badge.textContent || "").trim();
      var formatted = computeInitials(displayName, window.__MRKRN_ADMIN_LETTER_COUNT__ || 1);
      if (badge.getAttribute("data-mrkrn-initials") !== formatted) {
        badge.setAttribute("data-mrkrn-initials", formatted);
      }
    });
    var userSvgs = document.querySelectorAll('#admin-root header button svg[viewBox="0 0 100 100"], #admin-root main td svg[viewBox="0 0 100 100"]');
    userSvgs.forEach(function (svg) {
      var wrap = svg.closest('span[aria-hidden="true"]');
      if (!wrap) return;
      if (!syncAvatars) {
        wrap.removeAttribute("data-mrkrn-initials");
        return;
      }
      var headerBtn = wrap.closest("header button");
      var displayName = "";
      if (headerBtn) {
        var nameSpan = headerBtn.querySelector("span.truncate");
        displayName = nameSpan && nameSpan.textContent ? nameSpan.textContent.trim() : "";
      } else {
        var cell = wrap.closest("td") || wrap.closest("tr");
        var nameBtn = cell ? cell.querySelector('button[dir="auto"].font-medium') : null;
        displayName = nameBtn && nameBtn.textContent ? nameBtn.textContent.trim() : "";
      }
      if (!displayName) {
        var textNode = svg.querySelector("text");
        displayName = textNode && textNode.textContent ? textNode.textContent.trim() : "M";
      }
      var formatted = computeInitials(displayName, window.__MRKRN_ADMIN_LETTER_COUNT__ || 1);
      if (wrap.getAttribute("data-mrkrn-initials") !== formatted) {
        wrap.setAttribute("data-mrkrn-initials", formatted);
      }
    });
  }
  window.__MRKRN_APPLY_ADMIN_BRAND__ = applyBrandLogo;
  var scrollRaf = false;
  function scheduleProgress(target) {
    if (scrollRaf) return;
    scrollRaf = true;
    requestAnimationFrame(function () {
      scrollRaf = false;
      updateScrollProgress(target);
    });
  }
  window.addEventListener("scroll", function () { scheduleProgress(null); }, { passive: true });
  document.addEventListener("scroll", function (e) { scheduleProgress(e && e.target ? e.target : null); }, { passive: true, capture: true });
  window.addEventListener("resize", function () { scheduleProgress(null); }, { passive: true });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { applyBrandLogo(); });
  } else {
    applyBrandLogo();
  }
  var root = document.getElementById("admin-root") || document.documentElement;
  if (root && typeof MutationObserver !== "undefined") {
    var scheduled = false;
    var observer = new MutationObserver(function () {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(function () {
        scheduled = false;
        applyBrandLogo();
      });
    });
    observer.observe(root, { childList: true, subtree: true });
  }
})();`;
}

/** Build full `<head>` injection markup (Google Fonts, tab theme-color, stylesheet, and brand/initials sync) for EmDash Admin pages. */
export function buildAdminHeadInjection(themeInput, adminConfigInput = null) {
	const { theme, cfg } = mergeEffectiveAdminTheme(themeInput, adminConfigInput);
	if (!cfg.enabled) return "";
	const fonts = resolveAdminFontStacks(theme, cfg);
	const css = buildAdminThemeCss(theme, cfg);
	const brandHtml = buildAdminBrandMarkHtml(theme, cfg);
	const brandScript = buildAdminBrandSyncScript(
		brandHtml,
		theme.authorAvatarLetterCount,
		cfg.syncAuthorAvatars,
		theme.readingProgressBarVisible !== false,
	);
	const rawTabHex = theme.browserTabColor || theme.brandAccentColor || "#FF4500";
	const tabColor = formatThemeColorWithOpacity(rawTabHex, theme.browserTabOpacity ?? 100);
	const favicon = resolveAdminFaviconSpec(theme, cfg);
	const parts = [];
	if (fonts.googleFontsHref) {
		parts.push(`<link id="mrkrn-admin-google-fonts" rel="stylesheet" href="${escapeHtml(fonts.googleFontsHref)}" />`);
	}
	if (cfg.syncFavicon) {
		parts.push(`<link id="mrkrn-admin-favicon" rel="icon" type="${escapeHtml(favicon.type)}" href="${escapeHtml(favicon.href)}"${favicon.type === "image/svg+xml" ? ' sizes="any"' : ' sizes="32x32"'} />`);
		if (favicon.fallback32) {
			parts.push(`<link rel="icon" type="image/png" href="${escapeHtml(favicon.fallback32)}" sizes="32x32" />`);
		}
		parts.push(`<link id="mrkrn-admin-apple-icon" rel="apple-touch-icon" href="${escapeHtml(favicon.appleHref)}" sizes="180x180" />`);
	}
	parts.push(`<meta id="mrkrn-admin-theme-color" name="theme-color" content="${escapeHtml(tabColor)}" />`);
	parts.push(`<style id="mrkrn-emdash-admin-theme">${css}</style>`);
	parts.push(`<script id="mrkrn-admin-brand-sync">${brandScript}</script>`);
	return parts.join("\n");
}

/** Safely inject frontend-synced theme markup (and replace EmDash default favicon & browser theme-color) before `</head>` in `/_emdash/admin*` HTML. */
export function injectAdminThemeIntoHtml(html, themeInput, adminConfigInput = null) {
	if (typeof html !== "string" || !html.includes("</head>")) return html;
	if (html.includes('id="mrkrn-emdash-admin-theme"')) return html;
	const { cfg } = mergeEffectiveAdminTheme(themeInput, adminConfigInput);
	if (!cfg.enabled) return html;
	const injection = buildAdminHeadInjection(themeInput, cfg);
	if (!injection) return html;
	let cleanedHtml = cfg.syncFavicon
		? html.replace(/<link\b[^>]*\brel=(?:"(?:icon|shortcut icon)"|'(?:icon|shortcut icon)')[^>]*>/gi, "")
		: html;
	cleanedHtml = cleanedHtml.replace(/<meta\b[^>]*\bname=(?:"theme-color"|'theme-color')[^>]*>/gi, "");
	return cleanedHtml.replace("</head>", `${injection}\n</head>`);
}
