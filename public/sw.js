const CACHE = 'portfolio-v3';
const SHELL = [
  '/',
  '/login',
  '/compte',
  '/admin',
  '/css/style.css',
  '/js/defaults.js',
  '/js/site.js',
  '/js/login.js',
  '/js/compte.js',
  '/js/admin.js',
  '/js/sw-register.js',
  '/manifest.webmanifest',
  '/assets/paul.jpg',
  '/assets/paul-portrait.png',
  '/assets/pwa-icon-192.png',
  '/assets/pwa-icon-512.png',
  '/assets/pwa-icon-192-maskable.png',
  '/assets/pwa-icon-512-maskable.png',
  '/assets/favicon-64.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(event.request, { ignoreSearch: url.pathname === '/' });
      const network = fetch(event.request)
        .then((response) => {
          if (response.ok) cache.put(event.request, response.clone());
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })()
  );
});
