import { getPluginSettings } from "emdash";
import {
	DEFAULT_PERMALINK_SETTINGS,
	normalizePermalinkSettings,
	type PermalinkSettings,
} from "./permalinks.mjs";
import {
	APPEARANCE_DEFAULTS,
	DEFAULT_ADMIN_THEME_CONFIG,
	normalizeAdminThemeConfig,
	normalizeAppearanceSettings,
	normalizeHomepageModules,
	normalizePostSeoOverride,
	type AdminThemeConfig,
	type HomepageModulesConfig,
	type PostSeoOverride,
	type ThemeAppearanceSettings,
} from "./theme-settings.mjs";

const DEFAULT_THEME: ThemeAppearanceSettings =
	normalizeAppearanceSettings(APPEARANCE_DEFAULTS, "") ?? (APPEARANCE_DEFAULTS as unknown as ThemeAppearanceSettings);

export async function getServerThemeContext(siteUrl?: string): Promise<{
	theme: ThemeAppearanceSettings;
	adminTheme: AdminThemeConfig;
	permalink: PermalinkSettings;
	homepageModules: HomepageModulesConfig;
	postSeoMeta: Record<string, PostSeoOverride>;
}> {
	try {
		const rawStudio = await getPluginSettings("mrkrn-studio");
		const raw = rawStudio && Object.keys(rawStudio).length > 0 ? rawStudio : await getPluginSettings("mrkrn-appearance");
		const theme = normalizeAppearanceSettings(raw ?? {}, siteUrl ?? "") ?? DEFAULT_THEME;
		const adminTheme = normalizeAdminThemeConfig(raw?.adminThemeConfig);
		const permalink = normalizePermalinkSettings(raw?.permalinkConfig);
		const homepageModules = normalizeHomepageModules(raw?.homepageModules);
		const storedMeta = raw?.postSeoMeta ?? raw?.yoastPostMeta;
		const rawMeta = storedMeta && typeof storedMeta === "object" ? (storedMeta as Record<string, unknown>) : {};
		const postSeoMeta: Record<string, PostSeoOverride> = {};
		for (const [slug, val] of Object.entries(rawMeta)) {
			if (/^[a-z0-9-]{1,160}$/i.test(slug)) postSeoMeta[slug] = normalizePostSeoOverride(val);
		}
		return { theme, adminTheme, permalink, homepageModules, postSeoMeta };
	} catch {
		return {
			theme: DEFAULT_THEME,
			adminTheme: { ...DEFAULT_ADMIN_THEME_CONFIG },
			permalink: { ...DEFAULT_PERMALINK_SETTINGS },
			homepageModules: normalizeHomepageModules(null),
			postSeoMeta: {},
		};
	}
}
