import type { APIRoute } from "astro";
import { getSiteSettings } from "emdash";
import { resolveBlogSiteIdentity } from "../../utils/site-identity";
import { getServerThemeContext } from "../../utils/theme-settings-ssr";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
	const [settings, { theme }] = await Promise.all([
		getSiteSettings(),
		getServerThemeContext(url.origin),
	]);
	const { siteTitle, siteDescription } = resolveBlogSiteIdentity(settings);
	const icon192 = theme.customPwa192Url || "/pwa-icon-192.png";
	const icon512 = theme.customPwa512Url || "/pwa-icon-512.png";
	const iconMaskable = theme.customPwaMaskableUrl || icon512 || "/pwa-icon-maskable.png";

	const manifest = {
		id: "/",
		name: siteTitle || "MRKRN",
		short_name: (siteTitle || "MRKRN").slice(0, 12),
		description: siteDescription,
		start_url: "/",
		scope: "/",
		icons: [
			{ src: icon192, sizes: "192x192", type: "image/png", purpose: "any" },
			{ src: icon512, sizes: "512x512", type: "image/png", purpose: "any" },
			{ src: iconMaskable, sizes: "512x512", type: "image/png", purpose: "maskable" },
		],
		theme_color: theme.brandAccentColor || "#FF4500",
		background_color: theme.lightSurface || "#FFFFFF",
		display: "standalone",
	};

	return new Response(JSON.stringify(manifest, null, 2), {
		headers: {
			"Content-Type": "application/manifest+json; charset=utf-8",
			"Cache-Control": "public, max-age=300",
		},
	});
};
