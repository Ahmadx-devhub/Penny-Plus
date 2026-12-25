const CACHE = 'penny-static-3.0.0';
const assets = [
  './',
  './index.html',
  './app.js',
  './sync.js',
  './styles.css',
  './assistant.js',
  './finance.js',
  './icons.js',
  './manifest.json',
  './icon.svg',
  './hills.svg',
  './icon-192.png',
  './icon-512.png',
  './fonts/Manrope_700Bold.ttf',
  './fonts/DMSans_400Regular.ttf',
  './fonts/DMSans_700Bold.ttf',
];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(assets))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('penny-static-') && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    fetch(e.request).catch(() =>
      caches.match(e.request, { ignoreSearch: true }).then((r) => r || Response.error()),
    ),
  );
});
