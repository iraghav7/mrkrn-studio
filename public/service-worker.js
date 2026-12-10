const CACHE_VERSION = "mrkrn-pwa-v3";
const PAGE_CACHE = `${CACHE_VERSION}-pages`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(PAGE_CACHE);
    await cache.addAll([OFFLINE_URL, "/favicon.svg", "/favicon-32.png", "/favicon.ico", "/apple-touch-icon.png", "/pwa-icon-192.png", "/pwa-icon-512.png", "/pwa-icon-maskable.png", "/pwa-icon-192.svg", "/pwa-icon-512.svg", "/pwa-icon-maskable.svg"]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("mrkrn-pwa-") && ![PAGE_CACHE, ASSET_CACHE].includes(key)).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Never cache CMS/admin, authentication, API, search, or preview responses.
  if (url.pathname.startsWith("/_emdash/") || url.pathname.startsWith("/api/") ||
      url.pathname.startsWith("/admin") || url.pathname.startsWith("/login") ||
      url.pathname.startsWith("/search") || url.pathname.startsWith("/preview")) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          const cache = await caches.open(PAGE_CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return (await caches.match(request)) || (await caches.match(OFFLINE_URL));
      }
    })());
    return;
  }

  // Cache only versioned build assets and the PWA icons; leave user uploads uncached.
  if (url.pathname.startsWith("/_astro/") || url.pathname === "/favicon.svg" ||
      url.pathname.startsWith("/pwa-icon-") || url.pathname === "/apple-touch-icon.png" ||
      url.pathname === "/favicon-32.png" || url.pathname === "/favicon.ico") {
    event.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const cached = await cache.match(request);
      const network = fetch(request).then((response) => {
        if (response.ok && response.type === "basic") cache.put(request, response.clone());
        return response;
      }).catch(() => cached);
      return cached || network;
    })());
  }
});
