const CACHE_NAME = "mexty-public-assets-v2";
const PREVIOUS_MEXTY_CACHES = new Set(["mexty-pwa-v1"]);
const PUBLIC_FILES = new Set(["/manifest.json", "/icon.svg"]);
const PUBLIC_ASSET = /^\/assets\/[A-Za-z0-9_.-]+-[A-Za-z0-9_-]{8,}\.(?:js|css|woff2?|png|svg|jpe?g|webp|avif)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => PREVIOUS_MEXTY_CACHES.has(name)).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Never intercept pages, auth callbacks, runtime configuration, API traffic or private records.
  if (request.method !== "GET" || request.mode === "navigate" || request.destination === "document" ||
      request.headers.has("authorization") || url.origin !== self.location.origin || url.search ||
      (!PUBLIC_FILES.has(url.pathname) && !PUBLIC_ASSET.test(url.pathname))) return;

  event.respondWith((async () => {
    let cache;
    let cached;
    try {
      cache = await caches.open(CACHE_NAME);
      cached = await cache.match(request);
    } catch { /* unavailable storage must not block the network */ }
    if (cached) return cached;
    const response = await fetch(request);
    const policy = response.headers.get("cache-control") ?? "";
    const type = response.headers.get("content-type") ?? "";
    if (cache && response.ok && !response.redirected && !/\b(?:no-store|private)\b/i.test(policy) &&
        !/^text\/html\b/i.test(type)) {
      try { await cache.put(request, response.clone()); } catch { /* quota or disabled cache must not block the asset */ }
    }
    return response;
  })());
});
