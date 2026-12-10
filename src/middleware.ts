import { defineMiddleware } from "astro:middleware";
import { injectAdminThemeIntoHtml } from "./plugins/admin-theme.mjs";
import { getServerThemeContext } from "./utils/theme-settings-ssr";

export const onRequest = defineMiddleware(async (context, next) => {
	const path = context.url.pathname;
	const isAdminHtml =
		context.request.method === "GET" &&
		(path === "/_emdash/admin" || path.startsWith("/_emdash/admin/"));

	if (!isAdminHtml) {
		return next();
	}

	const response = await next();
	const contentType = (response.headers.get("content-type") || "").toLowerCase();
	if (response.status !== 200 || !contentType.includes("text/html")) {
		return response;
	}

	const html = await response.text();
	if (!html.includes("</head>")) {
		return response;
	}

	const { theme, adminTheme } = await getServerThemeContext(context.url.origin);
	const themedHtml = injectAdminThemeIntoHtml(html, theme, adminTheme);
	const headers = new Headers(response.headers);
	headers.delete("content-length");

	return new Response(themedHtml, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
});
