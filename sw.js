
// ==========================================
// KALENDER GAJAH - SERVICE WORKER OFFLINE
// ==========================================

const CACHE_NAME = "kalendergajah-v6";

const BASE_URL = self.registration.scope;

const HOME_URL = new URL("./", BASE_URL).href;
const INDEX_URL = new URL("index.html", BASE_URL).href;
const OFFLINE_URL = new URL("offline.html", BASE_URL).href;

// FILE PENTING YANG DISIMPAN SEJAK AWAL

const PRECACHE_URLS = [
  HOME_URL,
  INDEX_URL,
  OFFLINE_URL,

  // KALENDER
  new URL("Kal-Nas/kal-sheet.html", BASE_URL).href,
  new URL("my-kal.html", BASE_URL).href,

  // MENU UTAMA
  new URL("pkb/2023/pkb23-24.html", BASE_URL).href,
  new URL("webapp/scan/qr.html", BASE_URL).href,
  new URL("sheet-studio.html", BASE_URL).href,
  new URL("chat.html", BASE_URL).href,

  // MENU ISLAMIC
  new URL("quran/index.html", BASE_URL).href,
  new URL("waslamreel.html", BASE_URL).href,
  new URL("webapp/murothal/murothal.html", BASE_URL).href,
  new URL("webapp/asmaul/index.html", BASE_URL).href,
  new URL("webapp/sholawat/indexarab.html", BASE_URL).href,
  new URL("webapp/msc/religi.html", BASE_URL).href,

  // MENU BOTTOM NAVIGATION
  new URL("webapp/scan/scanner.html", BASE_URL).href,
  new URL("webapp/css/saran.html", BASE_URL).href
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

  // Hanya menangani file dari website Kalender Gajah
  if (
    url.origin !== self.location.origin ||
    !url.pathname.startsWith(scopePath)
  ) return;
  
  // Jangan simpan file pemeriksaan versi ke cache
if (url.pathname.endsWith("/version.json")) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    // HALAMAN HTML
    if (request.mode === "navigate") {
      try {
        const response = await fetch(request);

        if (response && response.ok) {
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        const cachedPage = await cache.match(request);

        if (cachedPage) return cachedPage;

        const offlinePage = await cache.match(OFFLINE_URL);

        if (offlinePage) return offlinePage;

        return new Response("Tidak ada koneksi internet.", {
          status: 503,
          headers: {
            "Content-Type": "text/plain; charset=utf-8"
          }
        });
      }
    }

    // CSS, JAVASCRIPT, GAMBAR, DAN FILE LAINNYA
    const cachedFile = await cache.match(request);

    const updateCache = fetch(request).then(async response => {
      if (response && response.ok) {
        await cache.put(request, response.clone());
      }

      return response;
    });

    if (cachedFile) {
      event.waitUntil(updateCache.catch(() => {}));
      return cachedFile;
    }

    try {
      return await updateCache;
    } catch (error) {
      return new Response("", { status: 504 });
    }
  })());
});



