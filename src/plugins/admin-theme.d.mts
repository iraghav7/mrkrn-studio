import type { AdminThemeConfig, ThemeAppearanceSettings } from "../utils/theme-settings.mjs";

export function resolveAdminFontStacks(
	themeInput?: Partial<ThemeAppearanceSettings> | null,
	adminConfigInput?: Partial<AdminThemeConfig> | null,
): {
	body: string;
	heading: string;
	header: string;
	googleFontsHref: string | null;
};

export function buildAdminThemeVars(
	themeInput?: Partial<ThemeAppearanceSettings> | null,
	adminConfigInput?: Partial<AdminThemeConfig> | null,
): Record<string, string>;
export function resolveAdminFaviconSpec(
	themeInput?: Partial<ThemeAppearanceSettings> | null,
	adminConfigInput?: Partial<AdminThemeConfig> | null,
): {
	type: string;
	href: string;
	fallback32: string;
	appleHref: string;
};
export function buildAdminBrandMarkHtml(
	themeInput?: Partial<ThemeAppearanceSettings> | null,
	adminConfigInput?: Partial<AdminThemeConfig> | null,
): string;
export function buildAdminThemeCss(
	themeInput?: Partial<ThemeAppearanceSettings> | null,
	adminConfigInput?: Partial<AdminThemeConfig> | null,
): string;
export function buildAdminBrandSyncScript(
	brandMarkup: string,
	letterCount?: number,
	syncAuthorAvatars?: boolean,
	showScrollProgress?: boolean,
): string;
export function buildAdminHeadInjection(
	themeInput?: Partial<ThemeAppearanceSettings> | null,
	adminConfigInput?: Partial<AdminThemeConfig> | null,
): string;
export function injectAdminThemeIntoHtml(
	html: string,
	themeInput?: Partial<ThemeAppearanceSettings> | null,
	adminConfigInput?: Partial<AdminThemeConfig> | null,
): string;
