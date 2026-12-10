import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
	buildShareTarget,
	isReaderAction,
	isSafeEngagementId,
	isSafeEngagementSlug,
	isSameOriginJsonMutation,
	isShareChannel,
	isShareEventId,
	readBoundedJsonBody,
	safeReturnPath,
	shareOutcome,
} from "../src/utils/engagement.ts";

const eventId = "8bd31d1f-2714-4f5a-935e-b77dce628e1f";

test("article and author identifiers reject malformed and oversized values", () => {
	assert.equal(isSafeEngagementId("01JABCD_12"), true);
	assert.equal(isSafeEngagementId("../users"), false);
	assert.equal(isSafeEngagementId("a".repeat(65)), false);
	assert.equal(isSafeEngagementId(null), false);
});

test("author slugs support Unicode without accepting path traversal", () => {
	assert.equal(isSafeEngagementSlug("renée-山田"), true);
	assert.equal(isSafeEngagementSlug("../account"), false);
	assert.equal(isSafeEngagementSlug("a".repeat(161)), false);
});

test("only the four explicit reader actions and approved share channels are accepted", () => {
	for (const action of ["like", "unlike", "save", "unsave"]) assert.equal(isReaderAction(action), true);
	for (const action of ["follow", "delete", "Like", "userId"]) assert.equal(isReaderAction(action), false);
	for (const channel of ["copy", "native", "whatsapp", "facebook", "x", "telegram", "email"]) assert.equal(isShareChannel(channel), true);
	assert.equal(isShareChannel("instagram"), false);
	assert.equal(isShareEventId(eventId), true);
	assert.equal(isShareEventId("not-an-event"), false);
});

test("share completion semantics distinguish copy/native from external initiation", () => {
	assert.equal(shareOutcome("copy"), "completed");
	assert.equal(shareOutcome("native"), "completed");
	for (const channel of ["whatsapp", "facebook", "x", "telegram", "email"] as const) {
		assert.equal(shareOutcome(channel), "initiated");
	}
});

test("share targets keep the canonical URL and encode title and description", () => {
	const url = "https://mrkrn.com/posts/a%20b?ref=canonical";
	const title = "A & B: A story";
	const description = "Reading & sharing";
	const targets = {
		whatsapp: new URL(buildShareTarget("whatsapp", url, title, description)),
		facebook: new URL(buildShareTarget("facebook", url, title, description)),
		x: new URL(buildShareTarget("x", url, title, description)),
		telegram: new URL(buildShareTarget("telegram", url, title, description)),
	};
	assert.equal(targets.whatsapp.hostname, "wa.me");
	assert.match(targets.whatsapp.searchParams.get("text") ?? "", /A & B: A story/);
	assert.match(targets.whatsapp.searchParams.get("text") ?? "", /https:\/\/mrkrn\.com\/posts\/a%20b/);
	assert.equal(targets.facebook.hostname, "www.facebook.com");
	assert.equal(targets.facebook.searchParams.get("u"), url);
	assert.equal(targets.x.hostname, "x.com");
	assert.equal(targets.x.searchParams.get("url"), url);
	assert.match(targets.x.searchParams.get("text") ?? "", /Reading & sharing/);
	assert.equal(targets.telegram.hostname, "t.me");
	assert.equal(targets.telegram.searchParams.get("url"), url);
	const email = buildShareTarget("email", url, title, description);
	assert.match(email, /^mailto:\?subject=/);
	assert.match(decodeURIComponent(email), /https:\/\/mrkrn\.com\/posts\/a%20b/);
});

test("state-changing API requests require same-origin JSON and a custom CSRF header", () => {
	const makeRequest = (headers: Record<string, string>) => new Request("https://mrkrn.com/api/engagement/posts/x", {
		method: "POST",
		headers: { "Content-Type": "application/json", "X-MRKRN-Request": "1", Origin: "https://mrkrn.com", ...headers },
	});
	assert.equal(isSameOriginJsonMutation(makeRequest({})), true);
	assert.equal(isSameOriginJsonMutation(makeRequest({ Origin: "https://attacker.example" })), false);
	assert.equal(isSameOriginJsonMutation(makeRequest({ "X-MRKRN-Request": "" })), false);
	assert.equal(isSameOriginJsonMutation(makeRequest({ "Content-Type": "text/plain" })), false);
	assert.equal(isSameOriginJsonMutation(makeRequest({ "Sec-Fetch-Site": "cross-site" })), false);
	const noOrigin = new Request("https://mrkrn.com/api/engagement/posts/x", { method: "POST", headers: { "Content-Type": "application/json", "X-MRKRN-Request": "1" } });
	assert.equal(isSameOriginJsonMutation(noOrigin), false);
	assert.equal(isSameOriginJsonMutation(new Request("https://mrkrn.com/api/engagement/posts/x")), false);
});

test("bounded JSON parser rejects malformed, array, and oversized request bodies", async () => {
	const good = await readBoundedJsonBody(new Request("https://mrkrn.com/api/engagement", {
		method: "POST", body: JSON.stringify({ action: "like" }),
		headers: { "Content-Type": "application/json" },
	}));
	assert.deepEqual(good, { ok: true, value: { action: "like" } });
	const array = await readBoundedJsonBody(new Request("https://mrkrn.com/api/engagement", { method: "POST", body: "[]" }));
	assert.deepEqual(array, { ok: false, status: 400 });
	const invalid = await readBoundedJsonBody(new Request("https://mrkrn.com/api/engagement", { method: "POST", body: "{" }));
	assert.deepEqual(invalid, { ok: false, status: 400 });
	const oversized = await readBoundedJsonBody(new Request("https://mrkrn.com/api/engagement", { method: "POST", body: "x".repeat(2049) }));
	assert.deepEqual(oversized, { ok: false, status: 413 });
});

test("login return paths remain local and reject protocol-relative redirects", () => {
	assert.equal(safeReturnPath("/posts/abc", "?q=1", "#comments"), "/posts/abc?q=1#comments");
	assert.equal(safeReturnPath("//attacker.example/path"), "/");
	assert.equal(safeReturnPath("https://attacker.example"), "/");
});

test("D1 schema enforces unique reader relationships and event semantics", async () => {
	const schema = await readFile(new URL("../migrations/001_reader_engagement.sql", import.meta.url), "utf8");
	assert.match(schema, /PRIMARY KEY \(post_id, user_id\)/g);
	assert.match(schema, /PRIMARY KEY \(author_key, user_id\)/);
	assert.match(schema, /channel IN \('copy', 'native', 'whatsapp', 'facebook', 'x', 'telegram', 'email'\)/);
	assert.match(schema, /'completed'\).*'initiated'/s);
	assert.match(schema, /REFERENCES ec_posts\(id\) ON DELETE CASCADE/);
	assert.match(schema, /REFERENCES users\(id\) ON DELETE CASCADE/);
});

test("API derives account identity from EmDash and uses idempotent D1 writes", async () => {
	const postRoute = await readFile(new URL("../src/pages/api/engagement/posts/[id].ts", import.meta.url), "utf8");
	const followRoute = await readFile(new URL("../src/pages/api/engagement/authors/[slug].ts", import.meta.url), "utf8");
	assert.match(postRoute, /const userId = locals\.user\?\.id/);
	assert.match(postRoute, /ON CONFLICT \(post_id, user_id\) DO NOTHING/);
	assert.match(postRoute, /ON CONFLICT \(id\) DO NOTHING/);
	assert.match(postRoute, /status = 'published' AND deleted_at IS NULL/);
	assert.match(postRoute, /CF-Connecting-IP/);
	assert.match(postRoute, /HMAC/);
	assert.match(followRoute, /locals\.user\.id/);
	assert.match(followRoute, /ON CONFLICT \(author_key, user_id\) DO NOTHING/);
	assert.doesNotMatch(postRoute, /body\.userId|body\.user_id/);
	assert.doesNotMatch(followRoute, /body\.userId|body\.user_id/);
});

test("Post share interface has canonical copy, native and platform options, with no local-only social state", async () => {
	const post = await readFile(new URL("../src/components/PostDetail.astro", import.meta.url), "utf8");
	for (const marker of ["data-canonical-url", "data-share-dialog", "data-share-copy", "data-share-native", "data-like-count", "data-save-count", "data-share-count", "data-selection-share"]) {
		assert.ok(post.includes(marker), `Missing article engagement UI marker: ${marker}`);
	}
	for (const channel of ["whatsapp", "facebook", "x", "telegram", "email"]) assert.ok(post.includes(`data-share-event=\"${channel}\"`));
	assert.match(post, /nativeShare\.call\(navigator, sharePayload\)/);
	assert.match(post, /navigator\.clipboard\?\.writeText/);
	assert.match(post, /shareDialog\.showModal\(\)/);
	assert.match(post, /button\.disabled = true/);
	assert.match(post, /engagement = previous/);
	assert.match(post, /@media\(max-width:560px\)/);
	assert.doesNotMatch(post, /localStorage\.getItem\(engagementKey/);
});

test("author follow profile and signed-in library are wired to persistent data", async () => {
	const author = await readFile(new URL("../src/pages/author/[slug].astro", import.meta.url), "utf8");
	const account = await readFile(new URL("../src/pages/account/engagement.astro", import.meta.url), "utf8");
	const me = await readFile(new URL("../src/pages/api/engagement/me.ts", import.meta.url), "utf8");
	assert.match(author, /data-follow-author/);
	assert.match(author, /followerCount/);
	assert.match(author, /location\.href = "\/_emdash\/admin\/login\?redirect="/);
	for (const title of ["My Likes", "Saved Articles", "Authors I Follow"]) assert.ok(account.includes(title));
	assert.match(account, /Astro\.locals\.user/);
	assert.match(me, /WHERE l\.user_id = \?/);
	assert.match(me, /WHERE s\.user_id = \?/);
	assert.match(me, /WHERE f\.user_id = \?/);
});
