export const BRAND_BADGE_SHAPES = [
	{ id: "none", label: "No Shape (Text Only)" },
	{ id: "circle", label: "Circle" },
	{ id: "rounded", label: "Rounded Square" },
	{ id: "square", label: "Square" },
	{ id: "hexagon", label: "Hexagon" },
	{ id: "diamond", label: "Diamond" },
	{ id: "shield", label: "Shield Crest" },
];

export const VALID_BADGE_SHAPE_IDS = BRAND_BADGE_SHAPES.map((s) => s.id);

export const SITE_FONT_PRESETS = [
	{ id: "default", label: "MRKRN Editorial (Sans UI + Serif Reading)" },
	{ id: "modern-sans", label: "Modern Sans (Clean Sans Everywhere)" },
	{ id: "editorial-serif", label: "Classic Editorial (Serif Everywhere)" },
	{ id: "humanist", label: "System Humanist (Native OS UI + Serif Reading)" },
	{ id: "mono-tech", label: "Developer Mono (Monospace Everywhere)" },
];

export const VALID_FONT_PRESET_IDS = SITE_FONT_PRESETS.map((f) => f.id);

export const CURATED_FONT_OPTIONS = [
	{ id: "", label: "Default / Follow Global Preset", css: "", category: "Preset" },
	{ id: "inter", label: "Inter (Clean Modern Sans)", css: "Inter, sans-serif", category: "Google Webfont" },
	{ id: "poppins", label: "Poppins (Geometric Modern)", css: "Poppins, sans-serif", category: "Google Webfont" },
	{ id: "dm-sans", label: "DM Sans (Minimal Tech)", css: "'DM Sans', sans-serif", category: "Google Webfont" },
	{ id: "space-grotesk", label: "Space Grotesk (Bold Display)", css: "'Space Grotesk', sans-serif", category: "Google Webfont" },
	{ id: "outfit", label: "Outfit (Clean Brand / Logo)", css: "Outfit, sans-serif", category: "Google Webfont" },
	{ id: "roboto", label: "Roboto (Classic Android/Web)", css: "Roboto, sans-serif", category: "Google Webfont" },
	{ id: "playfair", label: "Playfair Display (Magazine Masthead Serif)", css: "'Playfair Display', Georgia, serif", category: "Google Webfont" },
	{ id: "lora", label: "Lora (Smooth Editorial Serif)", css: "Lora, Georgia, serif", category: "Google Webfont" },
	{ id: "merriweather", label: "Merriweather (Book Reading Serif)", css: "Merriweather, Georgia, serif", category: "Google Webfont" },
	{ id: "noto-sans", label: "Noto Sans (Global Multi-Script)", css: "'Noto Sans', sans-serif", category: "Google Webfont" },
	{ id: "noto-devanagari", label: "Noto Sans Devanagari (Multi-Script / South Asia)", css: "'Noto Sans Devanagari', sans-serif", category: "Google Webfont" },
	{ id: "jetbrains-mono", label: "JetBrains Mono (Code / Developer)", css: "'JetBrains Mono', monospace", category: "Google Webfont" },
	{ id: "fira-code", label: "Fira Code (Tech Mono)", css: "'Fira Code', monospace", category: "Google Webfont" },
	{ id: "plus-jakarta", label: "Plus Jakarta Sans (MRKRN Built-in UI)", css: "'Plus Jakarta Sans', sans-serif", category: "Built-in" },
	{ id: "source-serif", label: "Source Serif 4 (MRKRN Built-in Reading)", css: "'Source Serif 4', Georgia, serif", category: "Built-in" },
	{ id: "georgia", label: "Georgia (Classic Offline Serif)", css: "Georgia, serif", category: "System" },
	{ id: "system-sans", label: "System UI Sans (Instant OS Font)", css: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", category: "System" },
	{ id: "system-mono", label: "System Monospace (Offline Mono)", css: "ui-monospace, Consolas, monospace", category: "System" },
];

const NON_GOOGLE_FONT_FAMILIES = new Set([
	"serif",
	"sans-serif",
	"monospace",
	"cursive",
	"fantasy",
	"system-ui",
	"-apple-system",
	"blinkmacsystemfont",
	"segoe ui",
	"arial",
	"helvetica",
	"helvetica neue",
	"times new roman",
	"times",
	"georgia",
	"courier",
	"courier new",
	"menlo",
	"consolas",
	"ui-monospace",
	"ui-sans-serif",
	"ui-serif",
	"inherit",
	"initial",
	"unset",
	"plus jakarta sans",
	"source serif 4",
]);

export function normalizeBadgeShape(shape) {
	return VALID_BADGE_SHAPE_IDS.includes(shape) ? shape : "circle";
}

export function normalizeFontPreset(preset) {
	return VALID_FONT_PRESET_IDS.includes(preset) ? preset : "default";
}

export function sanitizeFontFamily(value) {
	if (typeof value !== "string") return "";
	const trimmed = value.trim().slice(0, 80);
	if (!trimmed) return "";
	return /^[a-zA-Z0-9 ,\-'"_]+$/.test(trimmed) ? trimmed : "";
}

export function extractGoogleFontNames(fontCssValues = []) {
	const seen = new Set();
	const names = [];
	for (const raw of fontCssValues) {
		const clean = sanitizeFontFamily(raw);
		if (!clean) continue;
		const primary = clean.split(",")[0]?.trim().replace(/^['"]+|['"]+$/g, "").trim();
		if (!primary) continue;
		const lower = primary.toLowerCase();
		if (NON_GOOGLE_FONT_FAMILIES.has(lower) || lower.startsWith("var(")) continue;
		if (!/^[a-zA-Z0-9][a-zA-Z0-9 \-]{0,48}$/.test(primary)) continue;
		if (!seen.has(lower)) {
			seen.add(lower);
			names.push(primary);
			if (names.length >= 8) break;
		}
	}
	return names;
}

export function buildGoogleFontsStylesheetUrl(fontCssValues = []) {
	const names = extractGoogleFontNames(fontCssValues);
	if (!names.length) return null;
	const params = names.map((name) => `family=${encodeURIComponent(name).replace(/%20/g, "+")}:wght@400;500;600;700`);
	return `https://fonts.googleapis.com/css2?${params.join("&")}&display=swap`;
}

export function getLogoFontStacks(siteFontPreset = "default", customFontFamily = "", overrides = {}) {
	const custom = sanitizeFontFamily(customFontFamily);
	const customBadge = sanitizeFontFamily(overrides?.badgeFontFamily);
	const customWordmark = sanitizeFontFamily(overrides?.wordmarkFontFamily);
	const customBox3 = sanitizeFontFamily(overrides?.box3FontFamily);
	let presetStacks;
	switch (normalizeFontPreset(siteFontPreset)) {
		case "modern-sans":
			presetStacks = {
				badgeFont: "var(--font-body), system-ui, sans-serif",
				wordmarkFont: "var(--font-body), system-ui, sans-serif",
				box3Font: "var(--font-body), system-ui, sans-serif",
				faviconFont: "Plus Jakarta Sans, system-ui, sans-serif",
			};
			break;
		case "editorial-serif":
			presetStacks = {
				badgeFont: "var(--font-reading), Georgia, serif",
				wordmarkFont: "var(--font-reading), Georgia, serif",
				box3Font: "var(--font-reading), Georgia, serif",
				faviconFont: "Source Serif 4, Georgia, serif",
			};
			break;
		case "humanist":
			presetStacks = {
				badgeFont: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
				wordmarkFont: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
				box3Font: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
				faviconFont: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
			};
			break;
		case "mono-tech":
			presetStacks = {
				badgeFont: 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace',
				wordmarkFont: 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace',
				box3Font: 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace',
				faviconFont: "ui-monospace, Menlo, Consolas, monospace",
			};
			break;
		default:
			presetStacks = {
				badgeFont: "var(--font-reading), Georgia, serif",
				wordmarkFont: "var(--font-reading), Georgia, serif",
				box3Font: "var(--font-reading), Georgia, serif",
				faviconFont: "Source Serif 4, Georgia, serif",
			};
			break;
	}
	const effectiveBadge = customBadge || custom;
	const effectiveWordmark = customWordmark || custom;
	const effectiveBox3 = customBox3 || custom;
	return {
		badgeFont: effectiveBadge ? `${effectiveBadge}, Georgia, serif` : presetStacks.badgeFont,
		wordmarkFont: effectiveWordmark ? `${effectiveWordmark}, Georgia, serif` : presetStacks.wordmarkFont,
		box3Font: effectiveBox3 ? `${effectiveBox3}, Georgia, serif` : presetStacks.box3Font,
		faviconFont: effectiveBadge || presetStacks.faviconFont,
	};
}

export function escapeSvgText(value) {
	return String(value)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

export function getBadgeTypography(badgeText, shape = "circle") {
	const clean = String(badgeText || "MR").trim().slice(0, 4) || "MR";
	const len = clean.length;
	const normalizedShape = normalizeBadgeShape(shape);
	const scale =
		normalizedShape === "diamond" ? 0.78
			: normalizedShape === "hexagon" || normalizedShape === "shield" ? 0.9
				: 1;

	let logoFontSize = normalizedShape === "none" ? 39 : 29;
	let logoY = normalizedShape === "none" ? 45.5 : 43.5;
	let logoSpacing = normalizedShape === "none" ? "-2" : "-2.5";
	let favFontSize = 218;
	let favY = 335;
	let favSpacing = "-18";

	if (len === 1) {
		logoFontSize = normalizedShape === "none" ? 39 : 34;
		logoY = normalizedShape === "none" ? 45.5 : 44;
		logoSpacing = "0";
		favFontSize = 260;
		favY = 348;
		favSpacing = "0";
	} else if (len === 3) {
		logoFontSize = normalizedShape === "none" ? 32 : 21;
		logoY = normalizedShape === "none" ? 43.5 : 40;
		logoSpacing = "-1.2";
		favFontSize = 158;
		favY = 312;
		favSpacing = "-10";
	} else if (len >= 4) {
		logoFontSize = normalizedShape === "none" ? 26 : 16;
		logoY = normalizedShape === "none" ? 41.5 : 38;
		logoSpacing = "-0.8";
		favFontSize = 122;
		favY = 298;
		favSpacing = "-6";
	}

	const scaledLogoFont = Math.round(logoFontSize * scale * 10) / 10;
	const scaledFavFont = Math.round(favFontSize * scale);
	const logoYOffset = normalizedShape === "shield" ? -1.5 : 0;
	const favYOffset = normalizedShape === "shield" ? -12 : 0;

	return {
		text: clean,
		logoFontSize: scaledLogoFont,
		logoY: Math.round((32 + (logoY - 32) * scale + logoYOffset) * 10) / 10,
		logoSpacing,
		favFontSize: scaledFavFont,
		favY: Math.round(256 + (favY - 256) * scale + favYOffset),
		favSpacing,
	};
}

/**
 * Return SVG geometry element descriptor (`circle`, `rect`, `polygon`, or `path`)
 * in `64` or `512` coordinate space, or `null` when shape is `"none"`.
 */
export function getBadgeShapeElement(shape, size = 64) {
	const s = normalizeBadgeShape(shape);
	if (s === "none") return null;
	if (size === 512) {
		switch (s) {
			case "rounded":
				return { tag: "rect", attrs: { x: 16, y: 16, width: 480, height: 480, rx: 112 } };
			case "square":
				return { tag: "rect", attrs: { x: 16, y: 16, width: 480, height: 480, rx: 36 } };
			case "hexagon":
				return { tag: "polygon", attrs: { points: "256,12 467,134 467,378 256,500 45,378 45,134" } };
			case "diamond":
				return { tag: "polygon", attrs: { points: "256,14 498,256 256,498 14,256" } };
			case "shield":
				return { tag: "path", attrs: { d: "M256 16 L464 78 V252 C464 380 374 458 256 496 C138 458 48 380 48 252 V78 Z" } };
			default:
				return { tag: "circle", attrs: { cx: 256, cy: 256, r: 244 } };
		}
	}
	switch (s) {
		case "rounded":
			return { tag: "rect", attrs: { x: 2, y: 2, width: 60, height: 60, rx: 15 } };
		case "square":
			return { tag: "rect", attrs: { x: 2, y: 2, width: 60, height: 60, rx: 5 } };
		case "hexagon":
			return { tag: "polygon", attrs: { points: "32,2 58,17 58,47 32,62 6,47 6,17" } };
		case "diamond":
			return { tag: "polygon", attrs: { points: "32,2 62,32 32,62 2,32" } };
		case "shield":
			return { tag: "path", attrs: { d: "M32 2 L58 10 V31.5 C58 47.5 46.8 57.2 32 62 C17.2 57.2 6 47.5 6 31.5 V10 Z" } };
		default:
			return { tag: "circle", attrs: { cx: 32, cy: 32, r: 30 } };
	}
}

export function serializeShapeTag(element, fill) {
	if (!element) return "";
	const attrs = Object.entries(element.attrs)
		.map(([k, v]) => `${k}="${v}"`)
		.join(" ");
	return `<${element.tag} ${attrs} fill="${fill}"/>`;
}

export function renderLogoBoxesSvgInner(geo, fonts, colors) {
	const boxList = Array.isArray(geo?.boxes) ? geo.boxes : [];
	return boxList
		.map((box) => {
			const isBox1 = box.index === 1;
			const isBox2 = box.index === 2;
			const rawBg = isBox1
				? colors.brandAccentColor || "#FF4500"
				: isBox2
					? colors.brandWordmarkBgColor || colors.brandAccentColor || "#FF4500"
					: colors.brandBox3BgColor || colors.brandAccentColor || "#FF4500";
			const rawText = isBox1
				? colors.brandBadgeTextColor || "#FFFFFF"
				: isBox2
					? colors.brandWordmarkColor || (box.shape !== "none" ? "#FFFFFF" : "currentColor")
					: colors.brandBox3Color || (box.shape !== "none" ? "#FFFFFF" : "currentColor");
			const textFill = box.shape === "none" && isBox1 ? resolveNoShapeTextColor(rawText, rawBg) : rawText;
			const fontFam = isBox1 ? fonts.badgeFont : isBox2 ? fonts.wordmarkFont : fonts.box3Font;
			const shapeMarkup = box.shapeElement ? serializeShapeTag(box.shapeElement, escapeSvgText(rawBg)) : "";
			const textMarkup = `<text x="${box.textX}" y="${box.textY}" text-anchor="${box.textAnchor}" font-family="${escapeSvgText(fontFam)}" font-size="${box.fontSize}" font-weight="700" fill="${escapeSvgText(textFill)}" letter-spacing="${box.letterSpacing}">${escapeSvgText(box.text)}</text>`;
			const opacityAttr = box.opacity < 1 ? ` opacity="${box.opacity}"` : "";
			return `<g${opacityAttr}>${shapeMarkup}${textMarkup}</g>`;
		})
		.join("");
}

export function resolveNoShapeTextColor(badgeTextColor, accentColor) {
	const fg = /^#[0-9a-fA-F]{6}$/.test(badgeTextColor || "") ? badgeTextColor : "#FFFFFF";
	const accent = /^#[0-9a-fA-F]{6}$/.test(accentColor || "") ? accentColor : "#FF4500";
	// White text with no backing shape would disappear on light headers, so fall back to accent color.
	return fg.toUpperCase() === "#FFFFFF" ? accent : fg;
}

export function normalizeBoxShape(shape) {
	if (shape === "pill") return "pill";
	return VALID_BADGE_SHAPE_IDS.includes(shape) ? shape : "none";
}

function buildInlineShapeElement(shape, offsetX = 0, boxWidth = 64) {
	const s = shape === "pill" ? "pill" : normalizeBadgeShape(shape);
	if (s === "none") return null;
	if (s === "pill") {
		return { tag: "rect", attrs: { x: offsetX + 2, y: 2, width: Math.max(60, boxWidth - 4), height: 60, rx: 30 } };
	}
	if (s === "rounded") {
		return { tag: "rect", attrs: { x: offsetX + 2, y: 2, width: Math.max(60, boxWidth - 4), height: 60, rx: 15 } };
	}
	if (s === "square") {
		return { tag: "rect", attrs: { x: offsetX + 2, y: 2, width: Math.max(60, boxWidth - 4), height: 60, rx: 5 } };
	}
	if (s === "hexagon") {
		return {
			tag: "polygon",
			attrs: {
				points: `${offsetX + 32},2 ${offsetX + 58},17 ${offsetX + 58},47 ${offsetX + 32},62 ${offsetX + 6},47 ${offsetX + 6},17`,
			},
		};
	}
	if (s === "diamond") {
		return {
			tag: "polygon",
			attrs: {
				points: `${offsetX + 32},2 ${offsetX + 62},32 ${offsetX + 32},62 ${offsetX + 2},32`,
			},
		};
	}
	if (s === "shield") {
		return {
			tag: "path",
			attrs: {
				d: `M${offsetX + 32} 2 L${offsetX + 58} 10 V31.5 C${offsetX + 58} 47.5 ${offsetX + 46.8} 57.2 ${offsetX + 32} 62 C${offsetX + 17.2} 57.2 ${offsetX + 6} 47.5 ${offsetX + 6} 31.5 V10 Z`,
			},
		};
	}
	return { tag: "circle", attrs: { cx: offsetX + 32, cy: 32, r: 30 } };
}

function clampBoxFontSize(value, fallback) {
	const num = Number(value);
	return Number.isFinite(num) && num >= 12 && num <= 48 ? Math.round(num * 10) / 10 : fallback;
}

function clampBoxOpacity(value) {
	const num = Number(value);
	if (!Number.isFinite(num) || num < 10 || num > 100) return 1;
	return Number((Math.round(num) / 100).toFixed(2));
}

function computeBaselineY(fontSize, defaultY, defaultFontSize) {
	if (Math.abs(fontSize - defaultFontSize) < 0.05) return defaultY;
	return Math.round((32 + fontSize * 0.39) * 10) / 10;
}

export function getLogoGeometry(badgeText, wordmarkText, shape = "circle", options = {}) {
	const normalizedShape = normalizeBadgeShape(shape);
	const baseBadge = getBadgeTypography(badgeText, normalizedShape);
	const box1FontSize = clampBoxFontSize(options?.badgeFontSize, baseBadge.logoFontSize);
	const box1Y = computeBaselineY(box1FontSize, baseBadge.logoY, baseBadge.logoFontSize);
	const badge = {
		...baseBadge,
		logoFontSize: box1FontSize,
		logoY: box1Y,
	};

	const wordmark = typeof wordmarkText === "string" ? wordmarkText.trim().slice(0, 18) : "";
	const wordmarkShape = normalizeBoxShape(options?.wordmarkShape ?? "none");
	const wordmarkFontSize = clampBoxFontSize(
		options?.wordmarkFontSize,
		badge.text.length <= 2 ? badge.logoFontSize : Math.max(26, badge.logoFontSize),
	);
	const wordmarkDefaultY = badge.text.length <= 2 || wordmarkFontSize === badge.logoFontSize ? badge.logoY : 42.5;
	const wordmarkY = computeBaselineY(wordmarkFontSize, wordmarkDefaultY, badge.logoFontSize);
	const wordmarkSpacing = wordmarkShape === "none" && normalizedShape === "none" ? badge.logoSpacing : "-1.6";

	const box3Text = typeof options?.box3Text === "string" ? options.box3Text.trim().slice(0, 18) : "";
	const box3Shape = normalizeBoxShape(options?.box3Shape ?? "none");
	const box3FontSize = clampBoxFontSize(options?.box3FontSize, wordmarkFontSize);
	const box3Y = computeBaselineY(box3FontSize, wordmarkY, wordmarkFontSize);
	const box3Spacing = "-1.2";

	// Lay out Box 1, Box 2, and Box 3 horizontally in sequence without overlap
	let cursorX = 0;
	const badgeX = normalizedShape === "none" ? 2 : 32;
	const badgeAnchor = normalizedShape === "none" ? "start" : "middle";
	const badgeEnd = normalizedShape === "none" ? Math.round(6 + badge.text.length * badge.logoFontSize * 0.78) : 64;
	cursorX = badgeEnd + (normalizedShape === "none" ? 4 : 8);

	const boxes = [
		{
			index: 1,
			text: badge.text,
			shape: normalizedShape,
			shapeElement: getBadgeShapeElement(normalizedShape, 64),
			textX: badgeX,
			textY: badge.logoY,
			textAnchor: badgeAnchor,
			fontSize: badge.logoFontSize,
			letterSpacing: badge.logoSpacing,
			opacity: clampBoxOpacity(options?.badgeOpacity),
		},
	];

	const wordmarkX = cursorX;
	if (wordmark) {
		if (wordmarkShape !== "none") {
			const shapeWidth =
				wordmarkShape === "pill" || wordmarkShape === "rounded" || wordmarkShape === "square"
					? Math.max(64, Math.ceil(wordmark.length * wordmarkFontSize * 0.72) + 22)
					: 64;
			const shapeEl = buildInlineShapeElement(wordmarkShape, wordmarkX, shapeWidth);
			boxes.push({
				index: 2,
				text: wordmark,
				shape: wordmarkShape,
				shapeElement: shapeEl,
				textX: Math.round(wordmarkX + shapeWidth / 2),
				textY: wordmarkY,
				textAnchor: "middle",
				fontSize: wordmarkFontSize,
				letterSpacing: wordmarkSpacing,
				opacity: clampBoxOpacity(options?.wordmarkOpacity),
			});
			cursorX = wordmarkX + shapeWidth + 8;
		} else {
			boxes.push({
				index: 2,
				text: wordmark,
				shape: "none",
				shapeElement: null,
				textX: wordmarkX,
				textY: wordmarkY,
				textAnchor: "start",
				fontSize: wordmarkFontSize,
				letterSpacing: wordmarkSpacing,
				opacity: clampBoxOpacity(options?.wordmarkOpacity),
			});
			cursorX = wordmarkX + Math.ceil(wordmark.length * (wordmarkFontSize * 0.82)) + 10;
		}
	}

	const box3X = cursorX;
	if (box3Text) {
		if (box3Shape !== "none") {
			const shapeWidth =
				box3Shape === "pill" || box3Shape === "rounded" || box3Shape === "square"
					? Math.max(64, Math.ceil(box3Text.length * box3FontSize * 0.72) + 22)
					: 64;
			const shapeEl = buildInlineShapeElement(box3Shape, box3X, shapeWidth);
			boxes.push({
				index: 3,
				text: box3Text,
				shape: box3Shape,
				shapeElement: shapeEl,
				textX: Math.round(box3X + shapeWidth / 2),
				textY: box3Y,
				textAnchor: "middle",
				fontSize: box3FontSize,
				letterSpacing: box3Spacing,
				opacity: clampBoxOpacity(options?.box3Opacity),
			});
			cursorX = box3X + shapeWidth + 6;
		} else {
			boxes.push({
				index: 3,
				text: box3Text,
				shape: "none",
				shapeElement: null,
				textX: box3X,
				textY: box3Y,
				textAnchor: "start",
				fontSize: box3FontSize,
				letterSpacing: box3Spacing,
				opacity: clampBoxOpacity(options?.box3Opacity),
			});
			cursorX = box3X + Math.ceil(box3Text.length * (box3FontSize * 0.82)) + 10;
		}
	}

	const hasTrailingText = Boolean(wordmark || box3Text);
	const viewBoxWidth = hasTrailingText
		? Math.max(badgeEnd + 40, cursorX + 4)
		: Math.max(48, badgeEnd + (normalizedShape === "none" ? 4 : 0));

	return {
		shape: normalizedShape,
		shapeElement: getBadgeShapeElement(normalizedShape, 64),
		badge,
		badgeX,
		badgeAnchor,
		wordmark,
		wordmarkX,
		wordmarkFontSize,
		wordmarkY,
		wordmarkSpacing,
		box3Text,
		boxes,
		viewBox: `0 0 ${viewBoxWidth} 64`,
		viewBoxWidth,
	};
}

export function renderFaviconSvg({
	badgeText,
	accentColor,
	badgeTextColor,
	shape = "circle",
	fontFamily = "Source Serif 4, Georgia, serif",
	opacity = 100,
}) {
	const normalizedShape = normalizeBadgeShape(shape);
	const t = getBadgeTypography(badgeText, normalizedShape);
	const bg = /^#[0-9a-fA-F]{6}$/.test(accentColor || "") ? accentColor : "#FF4500";
	const rawFg = /^#[0-9a-fA-F]{6}$/.test(badgeTextColor || "") ? badgeTextColor : "#FFFFFF";
	const fg = normalizedShape === "none" ? resolveNoShapeTextColor(rawFg, bg) : rawFg;
	const escapedText = escapeSvgText(t.text);
	const escapedFont = escapeSvgText(sanitizeFontFamily(fontFamily) || "Source Serif 4, Georgia, serif");
	const shapeTag = serializeShapeTag(getBadgeShapeElement(normalizedShape, 512), bg);
	const rawOpacity = Number(opacity);
	const clampedOpacity = Number.isFinite(rawOpacity) ? Math.min(100, Math.max(10, Math.round(rawOpacity))) : 100;
	const shapeLine = shapeTag ? `  ${shapeTag}\n` : "";
	const textLine = `  <text x="256" y="${t.favY}" text-anchor="middle" font-family="${escapedFont}" font-size="${t.favFontSize}" font-weight="700" fill="${fg}" letter-spacing="${t.favSpacing}">${escapedText}</text>`;
	if (clampedOpacity < 100) {
		const opacityValue = Number((clampedOpacity / 100).toFixed(2));
		const inner = `${shapeLine}${textLine}`.replace(/^  /gm, "    ");
		return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="${escapedText}">
  <g opacity="${opacityValue}">
${inner}
  </g>
</svg>
`;
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="${escapedText}">
${shapeLine}${textLine}
</svg>
`;
}

export function splitTitleToBrandParts(siteName) {
	const cleaned = String(siteName || "").trim();
	if (!cleaned) return { badgeText: "MR", wordmarkText: "KRN" };
	const words = cleaned.split(/\s+/).filter(Boolean);
	if (words.length >= 2) {
		const initials = words.slice(0, 2).map((w) => w[0]).join("").toUpperCase();
		const rest = words.slice(1).join(" ").slice(0, 16);
		return { badgeText: initials || "MR", wordmarkText: rest };
	}
	const word = words[0];
	if (word.length <= 2) return { badgeText: word.toUpperCase(), wordmarkText: "" };
	return {
		badgeText: word.slice(0, 2).toUpperCase(),
		wordmarkText: word.slice(2, 18),
	};
}

export function getAuthorAvatarInitials(displayName, letterCount = 1) {
	const count = Number(letterCount);
	const clamped = Number.isInteger(count) && count >= 1 && count <= 3 ? count : 1;
	const words = String(displayName || "M")
		.trim()
		.split(/\s+/)
		.filter(Boolean);
	if (!words.length) return "M";

	const letters = [];
	if (clamped === 1) {
		return ([...words[0]][0] ?? "M").toUpperCase();
	}
	if (clamped === 2) {
		if (words.length >= 2) {
			letters.push([...words[0]][0] ?? "", [...words[1]][0] ?? "");
		} else {
			letters.push(...[...words[0]].slice(0, 2));
		}
		return letters.join("").toUpperCase() || "M";
	}
	// clamped === 3
	if (words.length >= 3) {
		letters.push([...words[0]][0] ?? "", [...words[1]][0] ?? "", [...words[2]][0] ?? "");
	} else if (words.length === 2) {
		letters.push(...[...words[0]].slice(0, 2), [...words[1]][0] ?? "");
	} else {
		letters.push(...[...words[0]].slice(0, 3));
	}
	return letters.join("").toUpperCase() || "M";
}
