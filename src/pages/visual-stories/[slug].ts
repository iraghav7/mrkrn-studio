import type { APIRoute } from "astro";
import { getPluginSettings, getSiteSettings } from "emdash";
import { env } from "virtual:emdash/env";
import { resolveBlogSiteIdentity } from "../../utils/site-identity";
import { getServerThemeContext } from "../../utils/theme-settings-ssr";
import { renderAmpStoryHtml } from "../../utils/visual-stories.mjs";
import { getPublishedVisualStoryBySlug } from "../../utils/visual-stories-ssr";

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
	const slug = typeof params.slug === "string" ? params.slug.trim() : "";
	const db = (env as { DB?: Parameters<typeof getPublishedVisualStoryBySlug>[0] } | undefined)?.DB;
	const story = await getPublishedVisualStoryBySlug(db, slug);
	if (!story) {
		return new Response("Visual story not found", {
			status: 404,
			headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
		});
	}

	const [siteSettingsRaw, { theme }, pluginRaw] = await Promise.all([
		getSiteSettings(),
		getServerThemeContext(url.origin),
		getPluginSettings("mrkrn-studio").catch(() => ({})),
	]);
	const { siteTitle, siteLogo } = resolveBlogSiteIdentity(siteSettingsRaw, {
		description: theme.siteMetaDescription,
	});
	const publisherLogoUrl =
		theme.customPwa192Url ||
		theme.customPwa512Url ||
		siteLogo?.url ||
		theme.customLogoUrl ||
		"/pwa-icon-192.png";

	const gaRaw = (pluginRaw as { analyticsConsentConfig?: { enabled?: boolean; measurementId?: string }; googleAnalyticsEnabled?: boolean; googleAnalyticsMeasurementId?: string } | undefined);
	const gaEnabled = gaRaw?.analyticsConsentConfig?.enabled ?? gaRaw?.googleAnalyticsEnabled === true;
	const gaId = gaRaw?.analyticsConsentConfig?.measurementId ?? gaRaw?.googleAnalyticsMeasurementId ?? "";

	const html = renderAmpStoryHtml(story, {
		origin: url.origin,
		lang: theme.siteLanguage || "en",
		siteTitle: siteTitle || "MRKRN",
		publisherLogoUrl,
		googleAnalyticsEnabled: Boolean(gaEnabled),
		googleAnalyticsMeasurementId: typeof gaId === "string" ? gaId : "",
	});

	return new Response(html, {
		status: 200,
		headers: {
			"Content-Type": "text/html; charset=utf-8",
			"Cache-Control": "public, max-age=300, stale-while-revalidate=600",
			"X-Content-Type-Options": "nosniff",
		},
	});
};
