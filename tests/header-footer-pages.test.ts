import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path: string) => readFile(new URL(path, import.meta.url), "utf8");

test("reader font controls live once in the global header and only resize post content", async () => {
	const base = await read("../src/layouts/Base.astro");
	const post = await read("../src/components/PostDetail.astro");
	assert.equal((base.match(/<button[^>]*data-font-decrease/g) ?? []).length, 1);
	assert.equal((base.match(/<button[^>]*data-font-increase/g) ?? []).length, 1);
	assert.match(base, /type === "article" && \(\s*<div class="reader-font-controls"/);
	assert.match(base, /<div class="site-header__actions">[\s\S]*class="reader-font-controls"[\s\S]*data-theme-toggle/);
	assert.match(post, /type="article"/);
	assert.match(base, /position:\s*sticky/);
	assert.doesNotMatch(base, /position:\s*relative;\s*\}/s);
	assert.match(base, /mrkrn:article-font-size:v1/);
	assert.match(base, /Math\.max\(16, size - 1\)/);
	assert.match(base, /Math\.min\(28, size \+ 1\)/);
	assert.match(base, /article\.style\.fontSize/);
	assert.doesNotMatch(post, /data-font-reset|data-font-value|Text size/);
});

test("footer routes and links are backed by published EmDash Pages entries", async () => {
	const base = await read("../src/layouts/Base.astro");
	const seed = JSON.parse(await read("../seed/seed.json")) as {
		collections: Array<{ slug: string; fields: Array<{ slug: string }> }>;
		content: { pages: Array<{ slug: string; status: string; data: { title: string; content: string } }> };
	};
	const pageCollection = seed.collections.find((collection) => collection.slug === "pages");
	assert.ok(pageCollection?.fields.some((field) => field.slug === "excerpt"));
	assert.match(base, /getEmDashCollection\("pages", \{ status: "published"/);
	assert.match(base, /page\.data\.title/);
	assert.deepEqual(seed.content.pages.map((page) => page.slug), ["about", "contact", "editorial-policy", "privacy", "terms", "disclaimer"]);
	assert.ok(seed.content.pages.every((page) => page.status === "published" && page.data.content.length > 80));
	assert.equal(new Set(seed.content.pages.map((page) => page.slug)).size, seed.content.pages.length);
	for (const page of seed.content.pages) {
		const route = await read(`../src/pages/${page.slug}.astro`);
		assert.match(route, new RegExp(`<CmsPage slug="${page.slug}" \\/>`));
	}
});
