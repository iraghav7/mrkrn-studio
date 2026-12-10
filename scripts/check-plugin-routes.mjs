import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/plugins/appearance.mjs", import.meta.url), "utf8");
const routeStart = source.indexOf("\n\t\troutes: {");
if (routeStart < 0) throw new Error("Plugin routes object was not found.");

const routeSource = source.slice(routeStart);
const requiredUniqueRoutes = ["adsPublicSettings", "adsSettings", "saveAdsSettings"];
const failures = [];

for (const routeName of requiredUniqueRoutes) {
  const matcher = new RegExp("^\\t{3}" + routeName + "\\s*:", "gm");
  const count = [...routeSource.matchAll(matcher)].length;
  if (count !== 1) failures.push(`${routeName}: expected exactly one route definition, found ${count}`);
}

if (failures.length) {
  console.error("Plugin route regression check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("Plugin route regression check passed: all AdSense routes are defined exactly once.");
}
