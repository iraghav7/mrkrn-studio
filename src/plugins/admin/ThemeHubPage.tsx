import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import {
	buildAdminBrandMarkHtml,
	buildAdminThemeCss,
	buildAdminThemeVars,
	resolveAdminFaviconSpec,
	resolveAdminFontStacks,
} from "../admin-theme.mjs";
import {
	APPEARANCE_DEFAULTS,
	DEFAULT_ADMIN_THEME_CONFIG,
	formatThemeColorWithOpacity,
	type AdminThemeConfig,
	type ThemeAppearanceSettings,
} from "../../utils/theme-settings.mjs";
import { AdPlacementSettingsPage } from "./AdPlacementSettingsPage";
import { AdminThemePage } from "./AdminThemePage";
import { AdsTxtSettingsPage } from "./AdsTxtSettingsPage";
import { AiEditorialPage } from "./AiEditorialPage";
import { AppearanceSettingsPage } from "./AppearanceSettingsPage";
import { BackupMigrationPage } from "./BackupMigrationPage";
import { GoogleAnalyticsSettingsPage } from "./GoogleAnalyticsSettingsPage";
import { HomepageBuilderPage } from "./HomepageBuilderPage";
import { MonetizationSettingsPage } from "./MonetizationSettingsPage";
import { NewsletterSubscribersPage } from "./NewsletterSubscribersPage";
import { SystemHealthPage } from "./SystemHealthPage";
import { VisualStoriesStudioPage } from "./VisualStoriesStudioPage";

export type ThemeHubTabId =
	| "branding"
	| "design"
	| "header"
	| "footer"
	| "newsletter-design"
	| "admin-theme"
	| "homepage"
	| "visual-stories"
	| "settings"
	| "seo"
	| "newsletter"
	| "analytics"
	| "monetization"
	| "ads-txt"
	| "ad-placements"
	| "ai-editor"
	| "backup-migration"
	| "system-health"
	| "preview";

export type StudioWorkspaceId = "settings-seo" | "design" | "growth" | "monetization-release";

interface WorkspaceDef {
	id: StudioWorkspaceId;
	label: string;
	description: string;
}

interface TabDef {
	id: ThemeHubTabId;
	label: string;
	workspace: StudioWorkspaceId;
	group: string;
	subtitle: string;
	keywords: string;
}

export const STUDIO_WORKSPACES: readonly WorkspaceDef[] = [
	{
		id: "settings-seo",
		label: "1. Settings & SEO",
		description: "Site identity, global localization, reading experience, content SEO optimizer, redirects, and structured data.",
	},
	{
		id: "design",
		label: "2. Design & Layout",
		description: "Brand identity, typography, color system, global buttons, scrolling, navigation/tab bars, footer builder, and homepage modules.",
	},
	{
		id: "growth",
		label: "3. Content, Growth & AI",
		description: "Visual stories, newsletter styling & campaigns, GA4/GTM analytics, cookie consent, and AI editorial assistants.",
	},
	{
		id: "monetization-release",
		label: "4. Monetization, Backup & Release",
		description: "Ad network revenue, slot placements, ads.txt, universal CMS import/export, full backups & restore, and device preview.",
	},
];

export const THEME_HUB_TABS: readonly TabDef[] = [
	{
		id: "settings",
		label: "General & Reading",
		workspace: "settings-seo",
		group: "Settings & SEO",
		subtitle: "Site Identity, Language, Timezone, Dates, Permalinks, Feeds & Reading Time",
		keywords: "title tagline timezone language date permalink url slug category base tag base rss feed reading time external links",
	},
	{
		id: "seo",
		label: "SEO & Search Studio",
		workspace: "settings-seo",
		group: "Settings & SEO",
		subtitle: "Templates, Keyphrase Optimizer, Internal Links, Redirects & Schema",
		keywords: "seo meta og twitter robots schema keyphrase sitemap cornerstone redirects",
	},
	{
		id: "branding",
		label: "Branding & Icons",
		workspace: "design",
		group: "Design & Layout",
		subtitle: "3-Box Logo Studio, Badge Shapes, Opacity, Favicon & PWA App Icon Pack",
		keywords: "logo badge wordmark box3 favicon svg png pwa manifest icon maskable",
	},
	{
		id: "design",
		label: "Colors, Buttons & Scrolling",
		workspace: "design",
		group: "Design & Layout",
		subtitle: "Per-Element Fonts, Surfaces, Global Buttons Opacity/Shape, Top Progress Bar & Floating Up/Down Scroll Buttons",
		keywords: "font color light dark surface button opacity shape fill scroll scrollbar reading progress bar thickness up down floating",
	},
	{
		id: "header",
		label: "Header, Menus & Tab Bar",
		workspace: "design",
		group: "Design & Layout",
		subtitle: "Menu Shape, Tint Opacity (5–100%), Mobile Browser Address Tab Color/Opacity & Top Bar",
		keywords: "header menu nav pill tint opacity mobile browser address tab color theme-color search download tagline",
	},
	{
		id: "footer",
		label: "Author & Footer",
		workspace: "design",
		group: "Design & Layout",
		subtitle: "3-Box Author Identity, Footer Builder, HTML & Social Profiles",
		keywords: "author avatar badge name footer html align layout social twitter github telegram pages",
	},
	{
		id: "admin-theme",
		label: "Admin Backend UI",
		workspace: "design",
		group: "Design & Layout",
		subtitle: "Control Backend Colors, Sidebar Logo, Favicon, Switches, Content Badges, Dev Admin & Author UI",
		keywords: "admin backend ui theme sidebar logo favicon switch content badge dev admin users bylines glass scrollbar css",
	},
	{
		id: "homepage",
		label: "Homepage Builder",
		workspace: "design",
		group: "Design & Layout",
		subtitle: "Sections, Category/Tag/Popular Sync, Custom HTML & Ordering",
		keywords: "homepage builder sections popular latest category tag menu sync order",
	},
	{
		id: "visual-stories",
		label: "Visual Stories",
		workspace: "growth",
		group: "Content, Growth & AI",
		subtitle: "9:16 AMP Visual Stories Studio (/visual-stories/<slug>)",
		keywords: "visual stories web stories amp slides discover cover portrait",
	},
	{
		id: "newsletter-design",
		label: "Newsletter UI",
		workspace: "growth",
		group: "Content, Growth & AI",
		subtitle: "Input Bar, Subscribe Button Sizes, Opacity, Copy & Colors",
		keywords: "newsletter subscribe input email copy consent privacy button width opacity",
	},
	{
		id: "newsletter",
		label: "Subscribers & Campaigns",
		workspace: "growth",
		group: "Content, Growth & AI",
		subtitle: "Audience Directory, Double Opt-In, Batch Sending & Export",
		keywords: "subscribers campaigns email newsletter csv export send",
	},
	{
		id: "analytics",
		label: "Analytics & Consent",
		workspace: "growth",
		group: "Content, Growth & AI",
		subtitle: "Google Analytics 4, Google Tag Manager (GTM) & Cookie Consent Banner",
		keywords: "analytics ga4 gtm tag manager cookie consent cmp privacy tcf",
	},
	{
		id: "ai-editor",
		label: "AI Editorial",
		workspace: "growth",
		group: "Content, Growth & AI",
		subtitle: "Multi-Provider AI Drafting, Web Research & Auto-Publishing",
		keywords: "ai openai anthropic claude gemini grok deepseek draft research",
	},
	{
		id: "monetization",
		label: "Ad Revenue",
		workspace: "monetization-release",
		group: "Monetization, Backup & Release",
		subtitle: "Google AdSense Integration, Publisher ID & Auto Ads",
		keywords: "adsense monetization publisher id auto ads revenue",
	},
	{
		id: "ad-placements",
		label: "Ad Slots",
		workspace: "monetization-release",
		group: "Monetization, Backup & Release",
		subtitle: "Article & Archive Ad Unit Placements",
		keywords: "ad slots placement header sidebar in-article footer",
	},
	{
		id: "ads-txt",
		label: "Ads.txt",
		workspace: "monetization-release",
		group: "Monetization, Backup & Release",
		subtitle: "Authorized Digital Seller Records",
		keywords: "ads.txt authorized sellers direct reseller",
	},
	{
		id: "backup-migration",
		label: "Backup & Migration",
		workspace: "monetization-release",
		group: "Monetization, Backup & Release",
		subtitle: "Universal CMS Import/Export, Full Backups & Rollback Restore",
		keywords: "backup restore rollback export import migration wordpress blogger ghost medium substack csv zip json xml",
	},
	{
		id: "system-health",
		label: "System Health",
		workspace: "monetization-release",
		group: "Monetization, Backup & Release",
		subtitle: "Live D1 Database, R2 Storage, KV Sessions, Triggers, SEO & Backup Diagnostics",
		keywords: "system health status d1 r2 kv triggers fts search backups seo diagnostics latency",
	},
	{
		id: "preview",
		label: "Preview & Audit",
		workspace: "monetization-release",
		group: "Monetization, Backup & Release",
		subtitle: "Live Desktop/Mobile Preview & Configuration Version History",
		keywords: "preview audit history rollback reset defaults mobile desktop",
	},
];

const VALID_TAB_IDS = new Set<string>(THEME_HUB_TABS.map((t) => t.id));

function resolveInitialTab(fallback: ThemeHubTabId): ThemeHubTabId {
	if (typeof window === "undefined") return fallback;
	try {
		const param = new URLSearchParams(window.location.search).get("tab");
		if (param === "appearance") return "branding";
		if (param && VALID_TAB_IDS.has(param)) return param as ThemeHubTabId;
	} catch {
		/* Ignore malformed query */
	}
	return fallback;
}

function applyAdminThemeToDocument(theme: ThemeAppearanceSettings, adminConfig: AdminThemeConfig) {
	if (typeof document === "undefined" || !document.head) return;
	const fonts = resolveAdminFontStacks(theme, adminConfig);
	const fontLinkId = "mrkrn-admin-google-fonts";
	let fontLink = document.getElementById(fontLinkId) as HTMLLinkElement | null;
	if (adminConfig.enabled && fonts.googleFontsHref) {
		if (!fontLink) {
			fontLink = document.createElement("link");
			fontLink.id = fontLinkId;
			fontLink.rel = "stylesheet";
			document.head.appendChild(fontLink);
		}
		if (fontLink.href !== fonts.googleFontsHref) fontLink.href = fonts.googleFontsHref;
	} else if (fontLink) {
		fontLink.remove();
	}

	const styleId = "mrkrn-emdash-admin-theme";
	let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
	if (!styleEl) {
		styleEl = document.createElement("style");
		styleEl.id = styleId;
		document.head.appendChild(styleEl);
	}
	styleEl.textContent = buildAdminThemeCss(theme, adminConfig);

	const fallbackAccent =
		!adminConfig.syncFrontendColors && adminConfig.accentColor
			? adminConfig.accentColor
			: theme.brandAccentColor || "#FF4500";
	const tabHex = adminConfig.syncBrowserTabColor
		? theme.browserTabColor || fallbackAccent
		: adminConfig.tabColor || theme.browserTabColor || fallbackAccent;
	const tabOpacity = adminConfig.syncBrowserTabColor ? (theme.browserTabOpacity ?? 100) : adminConfig.tabOpacity;
	const tabColor = formatThemeColorWithOpacity(tabHex, tabOpacity);
	let metaEl = (document.getElementById("mrkrn-admin-theme-color") ||
		document.querySelector('meta[name="theme-color"]')) as HTMLMetaElement | null;
	if (!metaEl) {
		metaEl = document.createElement("meta");
		metaEl.id = "mrkrn-admin-theme-color";
		metaEl.name = "theme-color";
		document.head.appendChild(metaEl);
	}
	metaEl.id = "mrkrn-admin-theme-color";
	metaEl.content = adminConfig.enabled ? tabColor : "";

	const effectiveProgressVisible =
		adminConfig.scrollProgressMode === "on"
			? true
			: adminConfig.scrollProgressMode === "off"
				? false
				: theme.readingProgressBarVisible !== false;

	const win = window as unknown as {
		__MRKRN_APPLY_ADMIN_BRAND__?: (
			html: string,
			letterCount?: number,
			syncAvatars?: boolean,
			showProgress?: boolean,
		) => void;
	};
	if (typeof win.__MRKRN_APPLY_ADMIN_BRAND__ === "function") {
		const effectiveLetters =
			adminConfig.authorAvatarLetterCount > 0 ? adminConfig.authorAvatarLetterCount : theme.authorAvatarLetterCount;
		win.__MRKRN_APPLY_ADMIN_BRAND__(
			buildAdminBrandMarkHtml(theme, adminConfig),
			effectiveLetters,
			adminConfig.enabled && adminConfig.syncAuthorAvatars,
			adminConfig.enabled && effectiveProgressVisible,
		);
	}

	const faviconSpec = resolveAdminFaviconSpec(theme, adminConfig);
	let iconEl = document.getElementById("mrkrn-admin-favicon") as HTMLLinkElement | null;
	if (!iconEl) {
		iconEl = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
	}
	if (!iconEl) {
		iconEl = document.createElement("link");
		iconEl.id = "mrkrn-admin-favicon";
		iconEl.rel = "icon";
		document.head.appendChild(iconEl);
	}
	iconEl.type = faviconSpec.type;
	iconEl.href = faviconSpec.href;
	if (faviconSpec.type === "image/svg+xml") iconEl.setAttribute("sizes", "any");
	else iconEl.setAttribute("sizes", "32x32");
}

export function ThemeHubPage({ initialTab = "settings" }: { initialTab?: ThemeHubTabId }) {
	const [activeTab, setActiveTab] = React.useState<ThemeHubTabId>(() => resolveInitialTab(initialTab));
	const [moduleQuery, setModuleQuery] = React.useState("");
	const [healthBadge, setHealthBadge] = React.useState<{
		status: "healthy" | "attention" | "critical";
		score: number;
	} | null>(null);
	const [studioTheme, setStudioTheme] = React.useState<ThemeAppearanceSettings>(() => ({
		...APPEARANCE_DEFAULTS,
	}));
	const [adminTheme, setAdminTheme] = React.useState<AdminThemeConfig>(() => ({
		...DEFAULT_ADMIN_THEME_CONFIG,
	}));
	const studioThemeRef = React.useRef(studioTheme);
	const adminThemeRef = React.useRef(adminTheme);
	studioThemeRef.current = studioTheme;
	adminThemeRef.current = adminTheme;

	React.useEffect(() => {
		let active = true;
		fetch("/api/system-health.json", { credentials: "same-origin" })
			.then((r) =>
				r.ok
					? (r.json() as Promise<{ overallStatus?: "healthy" | "attention" | "critical"; score?: number }>)
					: null,
			)
			.then((data) => {
				if (active && data?.overallStatus && typeof data.score === "number") {
					setHealthBadge({ status: data.overallStatus, score: data.score });
				}
			})
			.catch(() => {
				/* ignore health badge failure */
			});
		Promise.all([
			apiFetch("/_emdash/api/plugins/mrkrn-studio/appearanceSettings")
				.then((res) => parseApiResponse<{ settings?: Partial<ThemeAppearanceSettings> }>(res, "Could not load studio theme"))
				.catch(() => null),
			apiFetch("/_emdash/api/plugins/mrkrn-studio/adminThemeSettings")
				.then((res) => parseApiResponse<{ config?: Partial<AdminThemeConfig> }>(res, "Could not load admin theme"))
				.catch(() => null),
		]).then(([frontPayload, adminPayload]) => {
			if (!active) return;
			const nextFront = frontPayload?.settings
				? { ...APPEARANCE_DEFAULTS, ...frontPayload.settings }
				: studioThemeRef.current;
			const nextAdmin = adminPayload?.config
				? { ...DEFAULT_ADMIN_THEME_CONFIG, ...adminPayload.config }
				: adminThemeRef.current;
			studioThemeRef.current = nextFront;
			adminThemeRef.current = nextAdmin;
			setStudioTheme(nextFront);
			setAdminTheme(nextAdmin);
			applyAdminThemeToDocument(nextFront, nextAdmin);
		});
		const handleUpdate = (event: Event) => {
			const detail = (event as CustomEvent<Partial<ThemeAppearanceSettings> | undefined>).detail;
			if (detail && typeof detail === "object") {
				const merged = { ...APPEARANCE_DEFAULTS, ...detail };
				studioThemeRef.current = merged;
				setStudioTheme(merged);
				applyAdminThemeToDocument(merged, adminThemeRef.current);
			}
		};
		const handleAdminUpdate = (event: Event) => {
			const detail = (event as CustomEvent<Partial<AdminThemeConfig> | undefined>).detail;
			if (detail && typeof detail === "object") {
				const merged = { ...DEFAULT_ADMIN_THEME_CONFIG, ...detail };
				adminThemeRef.current = merged;
				setAdminTheme(merged);
				applyAdminThemeToDocument(studioThemeRef.current, merged);
			}
		};
		window.addEventListener("mrkrn:studio-theme-updated", handleUpdate);
		window.addEventListener("mrkrn:studio-admin-theme-updated", handleAdminUpdate);
		return () => {
			active = false;
			window.removeEventListener("mrkrn:studio-theme-updated", handleUpdate);
			window.removeEventListener("mrkrn:studio-admin-theme-updated", handleAdminUpdate);
		};
	}, []);

	const fonts = React.useMemo(() => resolveAdminFontStacks(studioTheme, adminTheme), [studioTheme, adminTheme]);
	const studioGoogleFontsHref = fonts.googleFontsHref;
	const studioVars = React.useMemo(
		() =>
			({
				...buildAdminThemeVars(studioTheme, adminTheme),
				fontFamily: fonts.body,
				color: "var(--mrkrn-adm-text)",
				accentColor: "var(--mrkrn-adm-accent)",
			}) as React.CSSProperties,
		[studioTheme, adminTheme, fonts],
	);

	const selectTab = (tabId: ThemeHubTabId) => {
		setActiveTab(tabId);
		setModuleQuery("");
		if (typeof window !== "undefined") {
			try {
				const url = new URL(window.location.href);
				url.searchParams.set("tab", tabId);
				window.history.replaceState(null, "", url.toString());
			} catch {
				/* Ignore URL state failure */
			}
		}
	};

	const activeMeta = THEME_HUB_TABS.find((t) => t.id === activeTab) ?? THEME_HUB_TABS[0];
	const activeWorkspace = STUDIO_WORKSPACES.find((w) => w.id === activeMeta.workspace) ?? STUDIO_WORKSPACES[0];
	const workspaceTabs = THEME_HUB_TABS.filter((t) => t.workspace === activeWorkspace.id);
	const normalizedQuery = moduleQuery.trim().toLowerCase();
	const filteredModules = normalizedQuery
		? THEME_HUB_TABS.filter((t) =>
				`${t.label} ${t.group} ${t.subtitle} ${t.keywords}`.toLowerCase().includes(normalizedQuery),
			)
		: [];

	const selectWorkspace = (workspaceId: StudioWorkspaceId) => {
		const firstTab = THEME_HUB_TABS.find((t) => t.workspace === workspaceId);
		if (firstTab) selectTab(firstTab.id);
	};

	const isGlass = studioTheme.liquidGlassEnabled !== false;

	return (
		<div
			className="mrkrn-studio-shell space-y-5 rounded-2xl p-4 sm:p-6"
			data-studio-glass={isGlass ? "true" : "false"}
			data-button-fill={studioTheme.globalButtonFillStyle}
			style={{
				...studioVars,
				background: isGlass
					? `radial-gradient(900px 420px at 8% -10%, color-mix(in srgb, ${studioTheme.brandAccentColor} 9%, transparent), transparent 60%), radial-gradient(760px 380px at 96% 0%, color-mix(in srgb, ${studioTheme.brandHoverColor} 7%, transparent), transparent 62%), var(--mrkrn-adm-surface)`
					: "var(--mrkrn-adm-surface)",
				border: "1px solid var(--mrkrn-adm-border)",
				scrollBehavior: studioTheme.scrollBehavior,
			}}
		>
			{studioGoogleFontsHref && <link rel="stylesheet" href={studioGoogleFontsHref} />}
			<style>{`
				.mrkrn-studio-shell {
					color: var(--mrkrn-adm-text);
					font-family: var(--mrkrn-adm-body-font);
					scrollbar-color: color-mix(in srgb, var(--mrkrn-adm-scrollbar-color) var(--mrkrn-adm-scrollbar-opacity), transparent) transparent;
				}
				.mrkrn-studio-shell h1, .mrkrn-studio-shell h2, .mrkrn-studio-shell h3 {
					font-family: var(--mrkrn-adm-heading-font);
					color: var(--mrkrn-adm-heading);
				}
				.mrkrn-studio-shell .text-kumo-muted {
					color: var(--mrkrn-adm-muted);
				}
				.mrkrn-studio-shell[data-studio-glass="true"] :where(.rounded-xl.border, .rounded-lg.border, section.border) {
					background: color-mix(in srgb, var(--mrkrn-adm-surface) 78%, transparent);
					border-color: color-mix(in srgb, var(--mrkrn-adm-border) 82%, transparent);
					backdrop-filter: blur(18px) saturate(145%);
					-webkit-backdrop-filter: blur(18px) saturate(145%);
					box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.32), 0 8px 24px rgb(15 23 42 / 0.06);
				}
				.mrkrn-studio-shell[data-studio-glass="false"] :where(.rounded-xl.border, .rounded-lg.border, section.border) {
					background: var(--mrkrn-adm-surface);
					border-color: var(--mrkrn-adm-border);
				}
				.mrkrn-studio-shell [role="tab"] {
					font-family: var(--mrkrn-adm-header-font);
					border-radius: var(--mrkrn-adm-nav-radius);
					transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, transform 0.16s ease;
				}
				.mrkrn-studio-shell [role="tab"][aria-selected="false"] {
					color: var(--mrkrn-adm-nav-text);
				}
				.mrkrn-studio-shell [role="tab"][aria-selected="false"]:hover {
					background: color-mix(in srgb, var(--mrkrn-adm-nav-accent) var(--mrkrn-adm-nav-tint), transparent);
					color: var(--mrkrn-adm-nav-accent);
				}
				.mrkrn-studio-shell [role="tab"][aria-selected="true"].bg-kumo-brand {
					background: color-mix(in srgb, var(--mrkrn-adm-btn-bg) var(--mrkrn-adm-btn-opacity), transparent);
					color: var(--mrkrn-adm-btn-text);
					box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.34), 0 6px 16px color-mix(in srgb, var(--mrkrn-adm-btn-bg) 26%, transparent);
				}
				.mrkrn-studio-shell [role="tab"][aria-selected="true"]:not(.bg-kumo-brand) {
					background: color-mix(in srgb, var(--mrkrn-adm-nav-accent) var(--mrkrn-adm-nav-tint), transparent);
					border-color: color-mix(in srgb, var(--mrkrn-adm-nav-accent) 45%, transparent);
					color: var(--mrkrn-adm-nav-accent);
				}
				.mrkrn-studio-shell button.bg-kumo-brand {
					font-family: var(--mrkrn-adm-header-font);
					border-radius: var(--mrkrn-adm-btn-radius);
					background: color-mix(in srgb, var(--mrkrn-adm-btn-bg) var(--mrkrn-adm-btn-opacity), transparent);
					color: var(--mrkrn-adm-btn-text);
					backdrop-filter: blur(10px);
					-webkit-backdrop-filter: blur(10px);
					box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.32), 0 6px 16px color-mix(in srgb, var(--mrkrn-adm-btn-bg) 24%, transparent);
					transition: transform 0.14s ease, filter 0.14s ease;
				}
				.mrkrn-studio-shell[data-button-fill="semi"] button.bg-kumo-brand {
					background: color-mix(in srgb, var(--mrkrn-adm-btn-bg) var(--mrkrn-adm-btn-opacity), transparent);
					color: var(--mrkrn-adm-btn-text);
					box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--mrkrn-adm-btn-bg) 42%, transparent);
				}
				.mrkrn-studio-shell[data-button-fill="outline"] button.bg-kumo-brand {
					background: transparent;
					color: var(--mrkrn-adm-btn-bg);
					box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--mrkrn-adm-btn-bg) var(--mrkrn-adm-btn-opacity), transparent);
				}
				.mrkrn-studio-shell[data-button-fill="glass"] button.bg-kumo-brand {
					background: linear-gradient(180deg, color-mix(in srgb, var(--mrkrn-adm-btn-bg) var(--mrkrn-adm-btn-opacity), rgb(255 255 255 / 0.14)), color-mix(in srgb, var(--mrkrn-adm-btn-bg) calc(var(--mrkrn-adm-btn-opacity) * 0.72), transparent));
					color: var(--mrkrn-adm-btn-text);
					box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.4), inset 0 0 0 1px color-mix(in srgb, var(--mrkrn-adm-btn-bg) 42%, rgb(255 255 255 / 0.25));
				}
				.mrkrn-studio-shell button.bg-kumo-brand:hover:not(:disabled) {
					filter: brightness(0.95);
					transform: translateY(-1px);
				}
				:where(.mrkrn-studio-shell) :where(input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([type="range"]), select, textarea) {
					font-family: var(--mrkrn-adm-body-font);
					background: color-mix(in srgb, var(--mrkrn-adm-surface) 88%, transparent);
					color: var(--mrkrn-adm-text);
					border-color: var(--mrkrn-adm-border);
				}
				:where(.mrkrn-studio-shell) :where(input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([type="range"]), select, textarea):focus-visible {
					outline: 2px solid color-mix(in srgb, var(--mrkrn-adm-accent) 45%, transparent);
					outline-offset: 1px;
					border-color: var(--mrkrn-adm-accent);
				}
				:where(.mrkrn-studio-shell a:hover) {
					color: var(--mrkrn-adm-hover);
				}
				:root.dark :where(.mrkrn-studio-shell), [data-theme="dark"] :where(.mrkrn-studio-shell), .dark :where(.mrkrn-studio-shell) {
					--mrkrn-adm-surface: var(--mrkrn-adm-dark-surface);
					--mrkrn-adm-text: var(--mrkrn-adm-dark-text);
					--mrkrn-adm-muted: var(--mrkrn-adm-dark-muted);
					--mrkrn-adm-border: var(--mrkrn-adm-dark-border);
				}
				:root.light :where(.mrkrn-studio-shell), [data-theme="light"] :where(.mrkrn-studio-shell), .light :where(.mrkrn-studio-shell) {
					--mrkrn-adm-surface: var(--mrkrn-adm-light-surface);
					--mrkrn-adm-text: var(--mrkrn-adm-light-text);
					--mrkrn-adm-muted: var(--mrkrn-adm-light-muted);
					--mrkrn-adm-border: var(--mrkrn-adm-light-border);
				}
			`}</style>
			<header className="space-y-2">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex flex-wrap items-baseline gap-2">
						<h1 className="text-2xl font-semibold tracking-tight">MRKRN Studio</h1>
						<span className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium text-kumo-muted">
							All-in-One Publishing, Design, SEO, AI, Monetization &amp; Backup Center
						</span>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						{healthBadge && (
							<button
								type="button"
								onClick={() => selectTab("system-health")}
								className="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
								style={
									healthBadge.status === "healthy"
										? { backgroundColor: "rgba(16, 185, 129, 0.14)", borderColor: "rgba(16, 185, 129, 0.45)", color: "#047857" }
										: healthBadge.status === "attention"
											? { backgroundColor: "rgba(245, 158, 11, 0.14)", borderColor: "rgba(245, 158, 11, 0.45)", color: "#b45309" }
											: { backgroundColor: "rgba(239, 68, 68, 0.14)", borderColor: "rgba(239, 68, 68, 0.45)", color: "#dc2626" }
								}
								title="Click to inspect live System Health & Diagnostics"
							>
								{healthBadge.status === "healthy" ? `● Healthy (${healthBadge.score}%)` : `▲ ${healthBadge.status} (${healthBadge.score}%)`}
							</button>
						)}
						<input
							type="search"
							value={moduleQuery}
							onChange={(event) => setModuleQuery(event.currentTarget.value)}
							placeholder="Quick find module (e.g. scroll, health, backup)…"
							className="w-full rounded-lg border px-3 py-1.5 text-xs sm:w-72"
							aria-label="Quick find module inside MRKRN Studio"
						/>
					</div>
				</div>
				<p className="text-sm text-kumo-muted">
					Every plugin and site control organized into 4 industry-standard workspaces: Settings &amp; SEO, Design &amp; Layout, Content, Growth &amp; AI, and Monetization, Backup &amp; Release.
				</p>
			</header>

			{normalizedQuery && (
				<div className="space-y-2 rounded-xl border p-3">
					<div className="flex items-center justify-between text-xs">
						<span className="font-semibold">Matching modules ({filteredModules.length})</span>
						<button type="button" className="text-kumo-muted hover:underline" onClick={() => setModuleQuery("")}>
							Clear search
						</button>
					</div>
					{filteredModules.length === 0 ? (
						<p className="text-xs text-kumo-muted">No matching module found. Try &quot;scroll&quot;, &quot;tab&quot;, &quot;button&quot;, &quot;backup&quot;, &quot;seo&quot;, or &quot;ads&quot;.</p>
					) : (
						<div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
							{filteredModules.map((mod) => (
								<button
									key={mod.id}
									type="button"
									onClick={() => selectTab(mod.id)}
									className="rounded-lg border px-3 py-2 text-left text-xs hover:border-kumo-brand"
								>
									<div className="font-semibold">{mod.label}</div>
									<div className="text-[11px] text-kumo-muted">{mod.group} · {mod.subtitle}</div>
								</button>
							))}
						</div>
					)}
				</div>
			)}

			<div className="space-y-2.5 rounded-xl border p-3">
				<nav
					className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4"
					role="tablist"
					aria-label="MRKRN Studio Workspaces"
				>
					{STUDIO_WORKSPACES.map((ws) => {
						const isCurrent = ws.id === activeWorkspace.id;
						const count = THEME_HUB_TABS.filter((t) => t.workspace === ws.id).length;
						return (
							<button
								key={ws.id}
								type="button"
								role="tab"
								aria-selected={isCurrent}
								onClick={() => selectWorkspace(ws.id)}
								className={
									isCurrent
										? "flex items-center justify-between rounded-lg bg-kumo-brand px-3 py-2 text-left text-xs font-semibold text-white shadow-xs"
										: "flex items-center justify-between rounded-lg border border-transparent px-3 py-2 text-left text-xs font-medium text-kumo-muted hover:border-current/15"
								}
								title={ws.description}
							>
								<span>{ws.label}</span>
								<span className={isCurrent ? "rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]" : "rounded-full border px-1.5 py-0.5 text-[10px]"}>
									{count}
								</span>
							</button>
						);
					})}
				</nav>

				<nav
					className="flex flex-wrap gap-1.5 border-t pt-2.5"
					role="tablist"
					aria-label={`${activeWorkspace.label} Sections`}
				>
					{workspaceTabs.map((tab) => {
						const isSelected = activeTab === tab.id;
						return (
							<button
								key={tab.id}
								type="button"
								role="tab"
								aria-selected={isSelected}
								onClick={() => selectTab(tab.id)}
								className={
									isSelected
										? "rounded-lg border border-kumo-brand/40 bg-kumo-brand/10 px-3 py-1.5 text-xs font-semibold"
										: "rounded-lg border border-transparent px-3 py-1.5 text-xs font-medium text-kumo-muted hover:border-current/15"
								}
								title={tab.subtitle}
							>
								{tab.label}
							</button>
						);
					})}
				</nav>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-2 text-xs text-kumo-muted">
				<span>
					<strong className="font-semibold">{activeMeta.group}</strong> / <strong className="font-semibold">{activeMeta.label}</strong> — {activeMeta.subtitle}
				</span>
			</div>

			<div>
				{(activeTab === "branding" ||
					activeTab === "design" ||
					activeTab === "header" ||
					activeTab === "footer" ||
					activeTab === "newsletter-design" ||
					activeTab === "settings" ||
					activeTab === "seo" ||
					activeTab === "preview") && <AppearanceSettingsPage activeSection={activeTab} />}
				{activeTab === "admin-theme" && <AdminThemePage />}
				{activeTab === "homepage" && <HomepageBuilderPage />}
				{activeTab === "visual-stories" && <VisualStoriesStudioPage />}
				{activeTab === "newsletter" && <NewsletterSubscribersPage />}
				{activeTab === "analytics" && <GoogleAnalyticsSettingsPage />}
				{activeTab === "monetization" && <MonetizationSettingsPage />}
				{activeTab === "ads-txt" && <AdsTxtSettingsPage />}
				{activeTab === "ad-placements" && <AdPlacementSettingsPage />}
				{activeTab === "ai-editor" && <AiEditorialPage />}
				{activeTab === "backup-migration" && <BackupMigrationPage />}
				{activeTab === "system-health" && <SystemHealthPage />}
			</div>
		</div>
	);
}
