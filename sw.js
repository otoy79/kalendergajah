
// ==========================================
// KALENDER GAJAH - SERVICE WORKER OFFLINE
// ==========================================

const CACHE_NAME = "kalendergajah-v4";

const BASE_URL = self.registration.scope;

const HOME_URL = new URL("./", BASE_URL).href;
const INDEX_URL = new URL("index.html", BASE_URL).href;
const OFFLINE_URL = new URL("offline.html", BASE_URL).href;

// FILE PENTING YANG DISIMPAN SEJAK AWAL
const PRECACHE_URLS = [
  HOME_URL,
  INDEX_URL,
  OFFLINE_URL
];

// ==========================================
// INSTALL
// ==========================================
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    await Promise.all(
      PRECACHE_URLS.map(async url => {
        try {
          await cache.add(url);
        } catch (err) {
          console.warn("Gagal menyimpan:", url, err);
        }
      })
    );

    await self.skipWaiting();
  })());
});

// ==========================================
// ACTIVATE
// ==========================================
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith("kalendergajah-") &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

// ==========================================
// FETCH - CACHE FIRST + UPDATE BACKGROUND
// ==========================================
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const scopePath = new URL(BASE_URL).pathname;

  // Hanya mengelola file dari website Kalender Gajah
  if (
    url.origin !== self.location.origin ||
    !url.pathname.startsWith(scopePath)
  ) {
    return;
  }

  const networkPromise = fetch(request).then(response => {
    if (response && response.ok) {
      caches.open(CACHE_NAME).then(cache => {
        cache.put(request, response.clone());
      }).catch(err => {
        console.warn("Gagal memperbarui cache:", err);
      });
    }

    return response;
  });

  event.waitUntil(
    networkPromise.then(() => {}).catch(() => {})
  );

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    // Jika sudah tersimpan, tampilkan langsung
    if (cached) {
      return cached;
    }

    // Jika belum tersimpan, ambil dari internet
    try {
      return await networkPromise;
    } catch (err) {

      // Jika halaman gagal dibuka saat offline
      if (request.mode === "navigate") {
        const offlinePage = await cache.match(OFFLINE_URL);

        if (offlinePage) {
          return offlinePage;
        }

        return new Response(
          "Tidak ada koneksi internet.",
          {
            status: 503,
            headers: {
              "Content-Type": "text/plain; charset=utf-8"
            }
          }
        );
      }

      return new Response("", { status: 504 });
    }
  })());
});
