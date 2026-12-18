// PomoTrack service worker: offline app shell + asset caching.
const VERSION = "v2";
const STATIC = `pomotrack-static-${VERSION}`;
const PAGES = `pomotrack-pages-${VERSION}`;
const PRECACHE = ["/offline", "/icon.svg", "/manifest.webmanifest"];
const APP_ROUTES = ["/timer", "/tasks", "/stats", "/settings", "/profile", "/rooms", "/friends", "/leaderboard"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("pomotrack-") && !k.endsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (e) => {
  if (e.data === "clear-pages") caches.delete(PAGES);
  if (e.data === "warm") {
    // prefetch the main app pages so they open offline even if not visited yet
    caches.open(PAGES).then((c) => Promise.all(APP_ROUTES.map((u) =>
      fetch(u, { credentials: "include" }).then((r) => r.ok && !r.redirected && c.put(u, r)).catch(() => {})
    )));
  }
});

const isStatic = (url) =>
  url.pathname.startsWith("/_next/static/") || /\.(?:svg|png|jpg|jpeg|webp|ico|woff2?|webmanifest)$/.test(url.pathname);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/auth/") || url.pathname.startsWith("/_next/webpack-hmr")) return;

  // static assets: cache-first
  if (isStatic(url)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  // pages + RSC payloads: network-first, fall back to cache, then offline page
  const isPage = req.mode === "navigate" || req.headers.get("RSC") === "1";
  if (isPage) {
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(req, copy)); }
        return res;
      }).catch(async () => {
        const hit = await caches.match(req, { ignoreSearch: req.mode === "navigate" });
        if (hit) return hit;
        if (req.mode === "navigate") return (await caches.match("/offline")) || Response.error();
        return Response.error();
      })
    );
  }
});
