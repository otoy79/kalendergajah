const CACHE_NAME = 'kalendergajah-v4';
const ASSETS = [
  "/kalendergajah/",
  "/kalendergajah/index.html",
  "/kalendergajah/img/iconbulat.png"
];

// Install & simpan aset satu per satu agar aman jika ada 1 URL yang gagal
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of ASSETS_TO_CACHE) {
        try {
          const response = await fetch(url, { mode: 'cors' });
          if (response.ok) {
            await cache.put(url, response);
          } else {
            // Fallback mode no-cors untuk aset gambar eksternal jika server blokir CORS
            const opaqueRes = await fetch(url, { mode: 'no-cors' });
            await cache.put(url, opaqueRes);
          }
        } catch (err) {
          console.warn('Gagal cache aset:', url, err);
        }
      }
    })
  );
});

// Hapus cache versi lama otomatis
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Network-First dengan fallback ke Cache saat offline
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (
          networkResponse &&
          (networkResponse.status === 200 || networkResponse.type === 'opaque')
        ) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;

        // Fallback ke index.html jika navigasi halaman gagal saat offline
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html');
        }
      })
  );
});