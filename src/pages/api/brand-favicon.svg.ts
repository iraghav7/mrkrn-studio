import type { APIRoute } from "astro";
import { getLogoFontStacks, renderFaviconSvg } from "../../utils/brand-svg.mjs";
import { getServerThemeContext } from "../../utils/theme-settings-ssr";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
	const { theme } = await getServerThemeContext(url.origin);
	const fonts = getLogoFontStacks(theme.siteFontPreset, theme.customFontFamily, {
		badgeFontFamily: theme.logoBadgeFontFamily,
	});
	const svg = renderFaviconSvg({
		badgeText: theme.brandBadgeText,
		accentColor: theme.brandAccentColor,
		badgeTextColor: theme.brandBadgeTextColor,
		shape: theme.brandBadgeShape,
		fontFamily: fonts.faviconFont,
		opacity: theme.brandFaviconOpacity,
	});
	return new Response(svg, {
		headers: {
			"Content-Type": "image/svg+xml; charset=utf-8",
			"Cache-Control": "public, max-age=300",
		},
	});
};
