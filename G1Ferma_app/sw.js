/* Offline support: keeps a copy of the app files on the device.
   Change CACHE when the app files change so phones pick up the new version. */
const CACHE = 'ferma-1.10.12';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/config.js', 'js/store.js', 'js/i18n.js', 'js/ui.js', 'js/calendar.js', 'js/animals.js', 'js/milk.js', 'js/eggs.js', 'js/dairy.js', 'js/sales.js',
  'js/meat.js', 'js/produce.js', 'js/feed.js', 'js/finance.js', 'js/settings.js', 'js/storefront.js', 'js/demo.js', 'js/actions.js', 'js/overview.js', 'js/chat.js', 'js/today.js', 'js/vendor/supabase.js', 'js/sync.js', 'js/login.js', 'js/market.js', 'js/app.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// Answer from the saved copy right away, and refresh that copy in the background when online.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const fresh = fetch(req).then(res => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      return cached || (await fresh) || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
    })
  );
});
