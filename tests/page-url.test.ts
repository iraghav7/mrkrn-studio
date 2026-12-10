import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { getPageUrl, getPostUrl, isReservedPageSlug } from "../src/utils/page-url.ts";
import {
	DEFAULT_PERMALINK_SETTINGS,
	formatCategoryPermalink,
	formatPostPermalink,
	formatTagPermalink,
	matchIncomingPermalink,
	normalizePermalinkSettings,
	sanitizePermalinkStructure,
} from "../src/utils/permalinks.mjs";

test("Pages and Posts resolve to root paths with URL-safe slugs", () => {
	assert.equal(getPageUrl("hello-world"), "/hello-world");
	assert.equal(getPageUrl("café & tea"), "/caf%C3%A9%20%26%20tea");
	assert.equal(getPostUrl("hello-world"), "/hello-world");
	assert.equal(getPostUrl("café & tea"), "/caf%C3%A9%20%26%20tea");
	assert.equal(getPostUrl("about"), "/posts/about");
});

test("Pages cannot claim application and static route slugs", () => {
	for (const slug of ["admin", "api", "about", "posts", "pages", "sitemap.xml"]) {
		assert.equal(isReservedPageSlug(slug), true, `${slug} should be reserved`);
	}
	assert.equal(isReservedPageSlug("company-history"), false);
});

test("Posts and Pages seed and sitemap use root permalinks", async () => {
	const seed = JSON.parse(await readFile(new URL("../seed/seed.json", import.meta.url), "utf8"));
	assert.equal(seed.collections.find((collection: { slug: string }) => collection.slug === "pages").urlPattern, "/{slug}");
	assert.equal(seed.collections.find((collection: { slug: string }) => collection.slug === "posts").urlPattern, "/{slug}");

	const sitemap = await readFile(new URL("../src/pages/sitemap.xml.ts", import.meta.url), "utf8");
	assert.match(sitemap, /getPageUrl\(entry\.data\.slug\)/);
	assert.match(sitemap, /getPostUrl\(entry\.id\)/);
	assert.doesNotMatch(sitemap, /"\/pages\/"\s*\+/);
	assert.doesNotMatch(sitemap, /"\/posts\/"\s*\+/);
});

test("Permalink presets, custom structures, taxonomy bases, and incoming path matching stay consistent", () => {
	const samplePost = {
		id: "deterministic-inference",
		slug: "deterministic-inference",
		publishedAt: "2026-12-10T08:15:30.000Z",
		categorySlug: "ai",
		authorSlug: "mrkrn-staff",
	};

	const def = normalizePermalinkSettings(null);
	assert.equal(def.preset, "post-name");
	assert.equal(formatPostPermalink(samplePost, def), "/deterministic-inference");
	assert.equal(formatCategoryPermalink("ai", def), "/category/ai");
	assert.equal(formatTagPermalink("llm", def), "/tag/llm");

	// Day and name
	const dayCfg = normalizePermalinkSettings({ preset: "day-and-name" });
	assert.equal(formatPostPermalink(samplePost, dayCfg), "/2026/12/10/deterministic-inference/");
	assert.deepEqual(matchIncomingPermalink("/2026/12/10/deterministic-inference/", dayCfg)?.slug, "deterministic-inference");

	// Month and name
	const monthCfg = normalizePermalinkSettings({ preset: "month-and-name", trailingSlash: "never" });
	assert.equal(formatPostPermalink(samplePost, monthCfg), "/2026/12/deterministic-inference");
	assert.equal(matchIncomingPermalink("/2026/12/deterministic-inference", monthCfg)?.slug, "deterministic-inference");

	// Numeric archive & Plain query
	const archiveCfg = normalizePermalinkSettings({ preset: "archives" });
	assert.equal(formatPostPermalink(samplePost, archiveCfg), "/archives/deterministic-inference");
	assert.equal(matchIncomingPermalink("/archives/deterministic-inference", archiveCfg)?.slug, "deterministic-inference");

	const plainCfg = normalizePermalinkSettings({ preset: "plain" });
	assert.equal(formatPostPermalink(samplePost, plainCfg), "/?p=deterministic-inference");

	// Custom category/post structure & custom taxonomy bases with reserved-route safety
	assert.equal(sanitizePermalinkStructure("/%year%/%bogus%/"), "/%year%/%postname%/");
	const customCfg = normalizePermalinkSettings({
		preset: "custom",
		customStructure: "/%category%/%author%/%postname%/",
		categoryBase: "Topics!",
		tagBase: "admin", // reserved -> ignored!
		trailingSlash: "always",
	});
	assert.equal(customCfg.categoryBase, "topics");
	assert.equal(customCfg.tagBase, "");
	assert.equal(formatPostPermalink(samplePost, customCfg), "/ai/mrkrn-staff/deterministic-inference/");
	assert.deepEqual(matchIncomingPermalink("/topics/ai/", customCfg), { kind: "category", slug: "ai" });
	assert.equal(matchIncomingPermalink("/ai/mrkrn-staff/deterministic-inference/", customCfg)?.slug, "deterministic-inference");

	// Colliding categoryBase & tagBase normalized cleanly
	const colliding = normalizePermalinkSettings({ categoryBase: "topics", tagBase: "topics" });
	assert.equal(colliding.categoryBase, "topics");
	assert.equal(colliding.tagBase, "");
	assert.deepEqual(DEFAULT_PERMALINK_SETTINGS.preset, "post-name");
});
