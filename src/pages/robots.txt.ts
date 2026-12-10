import type { APIRoute } from "astro";
import { getSiteSettings } from "emdash";

const AI_CRAWLER_AGENTS = ["GPTBot", "CCBot", "ClaudeBot", "Google-Extended", "anthropic-ai"];

export const GET: APIRoute = async ({ url }) => {
	const settings = await getSiteSettings().catch(() => null);
	const seo = (settings as { seo?: { robotsTxt?: string; disallowAiTraining?: boolean } } | null)?.seo;
	const staging = (settings as { staging?: boolean } | null)?.staging === true;
	const sitemap = new URL("/sitemap.xml", url).href;

	const customRobots = typeof seo?.robotsTxt === "string" ? seo.robotsTxt.trim() : "";
	let lines: string[];
	if (customRobots) {
		lines = [customRobots];
		if (!/^Sitemap:/im.test(customRobots)) {
			lines.push("", `Sitemap: ${sitemap}`);
		}
	} else {
		lines = staging
			? ["User-agent: *", "Disallow: /"]
			: ["User-agent: *", "Allow: /", "Disallow: /_emdash/"];
		if (seo?.disallowAiTraining) {
			lines.push("");
			for (const agent of AI_CRAWLER_AGENTS) {
				lines.push(`User-agent: ${agent}`, "Disallow: /", "");
			}
		} else {
			lines.push("");
		}
		lines.push(`Sitemap: ${sitemap}`);
	}

	return new Response([...lines, ""].join("\n"), {
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Cache-Control": "public, max-age=300, s-maxage=3600",
		},
	});
};
