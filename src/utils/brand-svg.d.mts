export type BrandBadgeShape = "none" | "circle" | "rounded" | "square" | "hexagon" | "diamond" | "shield";
export type LogoBoxShape = BrandBadgeShape | "pill";
export type SiteFontPreset = "default" | "modern-sans" | "editorial-serif" | "humanist" | "mono-tech";

export const BRAND_BADGE_SHAPES: ReadonlyArray<{ id: BrandBadgeShape; label: string }>;
export const VALID_BADGE_SHAPE_IDS: readonly string[];
export const SITE_FONT_PRESETS: ReadonlyArray<{ id: SiteFontPreset; label: string }>;
export const VALID_FONT_PRESET_IDS: readonly string[];
export const CURATED_FONT_OPTIONS: ReadonlyArray<{
	id: string;
	label: string;
	css: string;
	category: string;
}>;

export interface BadgeTypography {
	text: string;
	logoFontSize: number;
	logoY: number;
	logoSpacing: string;
	favFontSize: number;
	favY: number;
	favSpacing: string;
}

export interface BadgeShapeElement {
	tag: "circle" | "rect" | "polygon" | "path";
	attrs: Record<string, string | number>;
}

export interface LogoBoxRenderSpec {
	index: 1 | 2 | 3;
	text: string;
	shape: LogoBoxShape;
	shapeElement: BadgeShapeElement | null;
	textX: number;
	textY: number;
	textAnchor: "start" | "middle";
	fontSize: number;
	letterSpacing: string;
	opacity: number;
}

export interface LogoGeometry {
	shape: BrandBadgeShape;
	shapeElement: BadgeShapeElement | null;
	badge: BadgeTypography;
	badgeX: number;
	badgeAnchor: "start" | "middle";
	wordmark: string;
	wordmarkX: number;
	wordmarkFontSize: number;
	wordmarkY: number;
	wordmarkSpacing: string;
	box3Text: string;
	boxes: LogoBoxRenderSpec[];
	viewBox: string;
	viewBoxWidth: number;
}

export interface LogoGeometryOptions {
	badgeFontSize?: number;
	badgeOpacity?: number;
	wordmarkShape?: LogoBoxShape;
	wordmarkFontSize?: number;
	wordmarkOpacity?: number;
	box3Text?: string;
	box3Shape?: LogoBoxShape;
	box3FontSize?: number;
	box3Opacity?: number;
}

export function normalizeBadgeShape(shape: unknown): BrandBadgeShape;
export function normalizeBoxShape(shape: unknown): LogoBoxShape;
export function normalizeFontPreset(preset: unknown): SiteFontPreset;
export function sanitizeFontFamily(value: unknown): string;
export function extractGoogleFontNames(fontCssValues?: string[]): string[];
export function buildGoogleFontsStylesheetUrl(fontCssValues?: string[]): string | null;
export function getLogoFontStacks(
	siteFontPreset?: SiteFontPreset,
	customFontFamily?: string,
	overrides?: { badgeFontFamily?: string; wordmarkFontFamily?: string; box3FontFamily?: string },
): { badgeFont: string; wordmarkFont: string; box3Font: string; faviconFont: string };
export function escapeSvgText(value: string): string;
export function getBadgeTypography(badgeText: string, shape?: BrandBadgeShape): BadgeTypography;
export function getBadgeShapeElement(shape: BrandBadgeShape, size?: 64 | 512): BadgeShapeElement | null;
export function serializeShapeTag(element: BadgeShapeElement | null, fill: string): string;
export function renderLogoBoxesSvgInner(
	geo: LogoGeometry,
	fonts: { badgeFont: string; wordmarkFont: string; box3Font: string },
	colors: {
		brandAccentColor: string;
		brandBadgeTextColor: string;
		brandWordmarkBgColor?: string;
		brandWordmarkColor?: string;
		brandBox3BgColor?: string;
		brandBox3Color?: string;
	},
): string;
export function resolveNoShapeTextColor(badgeTextColor: string, accentColor: string): string;
export function getLogoGeometry(
	badgeText: string,
	wordmarkText: string,
	shape?: BrandBadgeShape,
	options?: LogoGeometryOptions,
): LogoGeometry;
export function renderFaviconSvg(options: {
	badgeText: string;
	accentColor: string;
	badgeTextColor: string;
	shape?: BrandBadgeShape;
	fontFamily?: string;
	opacity?: number;
}): string;
export function splitTitleToBrandParts(siteName: string): {
	badgeText: string;
	wordmarkText: string;
};
export function getAuthorAvatarInitials(displayName: string, letterCount?: number): string;
