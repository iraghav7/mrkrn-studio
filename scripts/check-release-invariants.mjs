import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};
const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

const manifest = JSON.parse(read("public/site.webmanifest"));
check(manifest.name === "MRKRN" && manifest.short_name === "MRKRN", "PWA manifest identity must be MRKRN.");
check(manifest.start_url === "/" && manifest.scope === "/", "PWA start_url and scope must remain at the site root.");
check(manifest.display === "standalone", "PWA display mode must remain standalone.");
check(manifest.theme_color === "#FF4500", "PWA theme color must match the approved brand orange.");
for (const icon of manifest.icons ?? []) {
  const iconPath = resolve(process.cwd(), "public", icon.src.replace(/^\//, ""));
  check(existsSync(iconPath), `Manifest icon is missing: ${icon.src}`);
}
check((manifest.icons ?? []).some((icon) => icon.purpose === "maskable"), "A separate maskable PWA icon must be declared.");

const identity = read("src/utils/site-identity.ts");
check(identity.includes('siteTitle: settings?.title?.trim() || ""'), "Public site title must come from EmDash Site Identity settings.");
check(identity.includes('siteTagline: settings?.tagline?.trim() || ""'), "Public site tagline must come from EmDash Site Identity settings.");
check(identity.includes('DEFAULT_SITE_DESCRIPTION'), "A neutral site-description fallback must exist.");
check(!identity.includes("Technology. Beyond the Surface."), "Removed tagline remains in the site identity utility.");

const base = read("src/layouts/Base.astro");
const seed = JSON.parse(read("seed/seed.json"));
const footerSlugs = ["about", "contact", "privacy", "terms", "disclaimer", "editorial-policy"];
const seededPageSlugs = new Set((seed.content?.pages ?? []).map((page) => page.slug));
check(base.includes('getEmDashCollection("pages", { status: "published"'), "Footer must query published Pages from EmDash.");
for (const slug of footerSlugs) {
  check(seededPageSlugs.has(slug), `Footer CMS page missing from seed: ${slug}`);
  check(existsSync(resolve(process.cwd(), `src/pages/${slug}.astro`)), `Footer CMS route is missing: ${slug}`);
}
check(base.includes("new Date().getFullYear()") && base.includes("Copyright © {year}"), "Footer copyright year must be generated dynamically.");
check(base.includes('href="/rss.xml"') && base.includes('type="application/rss+xml"'), "RSS must be discoverable from the global shell.");
check(base.includes('href="/favicon.svg"'), "The SVG favicon must be linked from the global shell.");
check(!base.includes('href="/favicon.ico"') || existsSync(resolve(process.cwd(), "public/favicon.ico")), "A favicon.ico reference must point to an existing asset.");
check(base.includes("beforeinstallprompt") && base.includes("appinstalled"), "PWA install and installed lifecycle handlers must exist.");
check(base.includes("installPrompt = event") && base.includes("showButton()"), "A fresh browser installability event must restore the install control after uninstall.");
check(base.includes("removeButton()"), "The install control must be removed after installation or in standalone mode.");
check(base.includes("display-mode: standalone"), "PWA standalone-mode detection must exist.");

check(existsSync(resolve(process.cwd(), "public/offline.html")), "The PWA offline fallback page must exist.");

const worker = read("public/service-worker.js");
for (const route of ["/_emdash/", "/api/", "/admin", "/login", "/search", "/preview"]) {
  check(worker.includes(route), `Service worker must bypass private or non-cacheable route: ${route}`);
}
check(worker.includes("network-first") || worker.includes("fetch(request)"), "Navigation requests must attempt the network before offline fallback.");

const rss = read("src/pages/rss.xml.ts");
check(rss.includes('status: "published"'), "RSS query must include published posts only.");
check(rss.includes("siteDescription"), "RSS channel must use the site description, not a removed tagline.");
check(rss.includes("application/rss+xml"), "RSS endpoint must return the RSS XML content type.");
check(rss.includes("escapeXml"), "RSS dynamic text must be XML escaped.");

const plugin = read("src/plugins/appearance.mjs");
const routeStart = plugin.indexOf("\n\t\troutes: {");
check(routeStart >= 0, "Appearance plugin routes object must exist.");
if (routeStart >= 0) {
  const routes = plugin.slice(routeStart);
  for (const name of ["adsPublicSettings", "adsSettings", "saveAdsSettings"]) {
    const count = [...routes.matchAll(new RegExp("^\\t{3}" + name + "\\s*:", "gm"))].length;
    check(count === 1, `Appearance route ${name} must be defined exactly once (found ${count}).`);
  }
}

for (const path of [
  "src/pages/about.astro", "src/pages/contact.astro", "src/pages/privacy.astro",
  "src/pages/terms.astro", "src/pages/disclaimer.astro", "src/pages/editorial-policy.astro",
]) {
  check(existsSync(resolve(process.cwd(), path)), `Required public page route is missing: ${path}`);
}

const engagementMigration = read("migrations/001_reader_engagement.sql");
check(engagementMigration.includes("PRIMARY KEY (post_id, user_id)"), "Likes and saved articles must be unique per user and Post.");
check(engagementMigration.includes("PRIMARY KEY (author_key, user_id)"), "Author follows must be unique per user and author.");
check(engagementMigration.includes("mrkrn_share_events"), "Share events must be persisted in D1.");
check(engagementMigration.includes("'initiated'"), "External share events must remain distinguishable from completed events.");
for (const path of [
  "src/pages/api/engagement/posts/[id].ts",
  "src/pages/api/engagement/authors/[slug].ts",
  "src/pages/api/engagement/me.ts",
  "src/pages/account/engagement.astro",
]) {
  check(existsSync(resolve(process.cwd(), path)), `Reader engagement route is missing: ${path}`);
}
const engagementRoutes = read("src/pages/api/engagement/posts/[id].ts");
check(engagementRoutes.includes("locals.user?.id"), "Reader mutations must derive identity from the EmDash session.");
check(engagementRoutes.includes("isSameOriginJsonMutation(request)"), "Reader mutations must verify same-origin JSON requests.");
check(engagementRoutes.includes("CF-Connecting-IP") && engagementRoutes.includes("HMAC"), "Share endpoint must rate-limit without storing raw IP addresses.");
const postPage = read("src/components/PostDetail.astro");
check(postPage.includes("data-share-dialog") && postPage.includes("data-canonical-url"), "Posts must render the canonical URL share dialog.");
check(postPage.includes("data-share-event=\"whatsapp\"") && postPage.includes("data-share-event=\"telegram\""), "Share dialog must include the requested social targets.");
check(!postPage.includes("localStorage.getItem(engagementKey)"), "Article likes and saves must not remain device-local only.");

for (const path of ["README.md", "public/og-mrkrn.svg"]) {
  check(!read(path).includes("Technology. Beyond the Surface."), `Removed tagline remains in ${path}.`);
}

if (failures.length) {
  console.error("MRKRN release invariant checks failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("MRKRN release invariant checks passed: identity, footer, RSS, PWA assets/lifecycle, cache exclusions, public routes and plugin route uniqueness.");
}
