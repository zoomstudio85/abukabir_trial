const CACHE_NAME = 'abukabir-pwa-v12';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './driver.html',
  './manifest.json',
  './manifest-driver.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    /* reload يتجاوز كاش HTTP، فالنسخة الجديدة لا تتخزن فوقها نسخة قديمة */
    caches.open(CACHE_NAME).then((cache) => Promise.all(
      ASSETS_TO_CACHE.map((a) => cache.add(new Request(a, { cache: 'reload' })).catch(() => null))
    ))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.all([
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ),
    self.clients.claim()
  ]));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  /* الطلبات للسيرفر والخرائط والخدمات الخارجية بتعدّي زي ما هي (مفيهاش كاش) */
  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  const isPage = request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  event.respondWith(
    /* الصفحات من الشبكة دائماً ومن غير كاش HTTP؛ الكاش للطوارئ أوفلاين فقط */
    fetch(request, isPage ? { cache: 'no-store' } : undefined)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return caches.match(url.pathname.endsWith('driver.html') ? './driver.html' : './index.html');
          }
          return undefined;
        })
      )
  );
});
