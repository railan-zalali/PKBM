const STATIC_CACHE = "pkbm-static-v1";
const PAGES_CACHE = "pkbm-pages-v1";
const PRECACHE_URLS = ["/offline", "/manifest.json", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== PAGES_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Clear cached HTML pages on logout so shared devices never leak another user's view
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "CLEAR_USER_CACHE") {
    caches.delete(PAGES_CACHE);
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // UU PDP Security: NEVER cache API routes, private files, or generated PDFs
  if (url.pathname.startsWith("/api/")) return;

  // Cache-first for immutable Next.js static assets & PWA icons
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/manifest.json"
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(request, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Network-first with read-cache fallback for public pages & opened learning modules
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const cacheableRoute =
            url.pathname === "/" ||
            url.pathname.startsWith("/profil") ||
            url.pathname.startsWith("/program") ||
            url.pathname.startsWith("/berita") ||
            url.pathname.startsWith("/kontak") ||
            url.pathname.startsWith("/siswa/kelas");
          if (res.ok && cacheableRoute) {
            const copy = res.clone();
            caches.open(PAGES_CACHE).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match("/offline")),
        ),
    );
  }
});
