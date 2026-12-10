import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { composeDocumentTitle, resolveBlogSiteIdentity } from "../src/utils/site-identity.ts";

test("identity uses EmDash Site Title and Tagline settings without hardcoded brand values", () => {
	const identity = resolveBlogSiteIdentity({
		title: "  MRKRN  ",
		tagline: "  Beyond The Horizon  ",
		description: "Independent technology publication.",
	});
	assert.equal(identity.siteTitle, "MRKRN");
	assert.equal(identity.siteTagline, "Beyond The Horizon");
	assert.equal(identity.siteDescription, "Independent technology publication.");
	assert.equal(resolveBlogSiteIdentity({}).siteTitle, "");
	assert.equal(resolveBlogSiteIdentity({}).siteTagline, "");
});

test("home title matches the requested site identity dynamically", () => {
	const identity = resolveBlogSiteIdentity({ title: "MRKRN", tagline: "Technology. Beyond The Horizon" });
	assert.equal(
		composeDocumentTitle(identity.siteTitle, identity.siteTitle, identity.siteTagline),
		"MRKRN | Technology. Beyond The Horizon",
	);
});

test("page-specific titles use the live site title without repeating the homepage tagline", () => {
	assert.equal(
		composeDocumentTitle("Deep Dive | MRKRN", "MRKRN", "Beyond The Horizon"),
		"Deep Dive | MRKRN",
	);
	assert.equal(
		composeDocumentTitle("MRKRN | Technology", "MRKRN", "Beyond The Horizon"),
		"MRKRN | Technology",
	);
	assert.equal(
		composeDocumentTitle("About MRKRN", "MRKRN", "Beyond The Horizon"),
		"About MRKRN",
	);
	assert.equal(
		composeDocumentTitle("All Posts", "MRKRN", "Beyond The Horizon"),
		"All Posts — MRKRN",
	);
	assert.equal(
		composeDocumentTitle(identityTitle("MRKRN"), "MRKRN", "Exploring the Future", "•"),
		"MRKRN • Exploring the Future",
	);
	assert.equal(
		composeDocumentTitle("All Posts", "MRKRN", "Exploring the Future", "::" === "::" ? "|" : "|"),
		"All Posts | MRKRN",
	);
});

function identityTitle(s: string) {
	return s;
}

test("missing identity values do not add undefined text or separators", () => {
	assert.equal(composeDocumentTitle("Contact", "", ""), "Contact");
	assert.equal(composeDocumentTitle("", "", ""), "");
	assert.equal(composeDocumentTitle("MRKRN | Beyond The Horizon", "MRKRN", "Beyond The Horizon"), "MRKRN | Beyond The Horizon");
});

test("Base uses the composed value only for document title and keeps SEO descriptions separate", async () => {
	const base = await readFile(new URL("../src/layouts/Base.astro", import.meta.url), "utf8");
	assert.match(base, /<title>\{fullTitle\}<\/title>/);
	assert.match(base, /pageTitle:\s*pageTitle\s*\?\?\s*title/);
	assert.match(base, /pageTitle:\s*pageTitle\s*\?\?\s*title,\s*description,/);
	assert.match(base, /<EmDashHead page=\{pageCtx\} \/>/);
});
