/* App shell is network-first: an installed PWA must not pin an old UI. */
const CACHE = 'bjm-workshop-2026.3';
const ASSETS = [
  './', './index.html',
  './css/styles.css?v=2026.3',
  './js/store.js?v=2026.3', './js/photos.js?v=2026.3', './js/ui.js?v=2026.3', './js/controls.js?v=2026.3', './js/views.js?v=2026.3', './js/diagram.js?v=2026.3', './js/estimates.js?v=2026.3', './js/estimates-ui.js?v=2026.3', './js/qr.js?v=2026.3', './js/payments.js?v=2026.3', './js/app.js?v=2026.3',
  './manifest.webmanifest?v=2026.3', './icons/icon.svg', './icons/bjm-logo.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const isShell = request.mode === 'navigate' || /\.(?:html|css|js)$/.test(url.pathname);
  if (!isShell) return;

  event.respondWith(fetch(request).then((response) => {
    if (response && response.ok && response.type === 'basic') {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
    }
    return response;
  }).catch(async () => {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === 'navigate') return caches.match('./index.html');
    return new Response('Offline: asset is not available.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }));
});
