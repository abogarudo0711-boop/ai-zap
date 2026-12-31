const CACHE_NAME = 'aizap-cache-v11';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/exercises.js',
  './js/diagrams.js',
  './js/nutrition.js',
  './js/storage.js',
  './js/ai.js',
  './js/charts.js',
  './js/timer.js',
  './js/app.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './images/ex_pullup.jpg',
  './images/ex_hanging.jpg',
  './images/ex_plank.jpg',
  './images/ex_squat.jpg',
  './images/ex_scapula.jpg',
  './images/ex_hip_back.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => {
        if (cached) return cached;
        if (url.pathname.includes('/vitalia/')) return caches.match('./vitalia/index.html');
        return caches.match('./index.html');
      }))
  );
});
