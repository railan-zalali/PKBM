const STATIC_CACHE = "pkbm-static-v2";
const PAGES_CACHE = "pkbm-public-pages-v2";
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

// Clear any cached HTML pages on logout so shared devices never leak user state
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "CLEAR_USER_CACHE") {
    event.waitUntil(caches.delete(PAGES_CACHE));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // UU PDP Security: NEVER cache API routes, authenticated portals, private files, or generated PDFs
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/siswa") ||
    url.pathname.startsWith("/tutor") ||
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/kepala")
  ) {
    if (request.mode === "navigate") {
      event.respondWith(
        fetch(request).catch(() => caches.match("/offline")),
      );
    }
    return;
  }

  // Cache-first for immutable Next.js static assets & PWA icons
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/icon-192.png" ||
    url.pathname === "/icon-512.png" ||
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

  // Network-first with read-cache fallback ONLY for public institutional pages
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const isPublicBrochure =
            url.pathname === "/" ||
            url.pathname.startsWith("/profil") ||
            url.pathname.startsWith("/program") ||
            url.pathname.startsWith("/berita") ||
            url.pathname.startsWith("/kontak");
          if (res.ok && isPublicBrochure) {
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
