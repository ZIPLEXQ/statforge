/* Service worker: приложение работает офлайн, новая версия ставится по кнопке «Обновить». */
const VERSION = '1.4.4';
const CACHE = 'forge-' + VERSION;
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'version.json',
  'css/app.css', 'css/ui-new.css',
  'js/preview-css.js', 'js/core.js', 'js/io.js', 'js/pdf.js', 'js/themes.js', 'js/tools.js', 'js/items.js', 'js/update.js', 'js/abilities.js', 'js/app.js', 'js/library.js', 'js/tags.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/logo-64.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('forge-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json')) return; // всегда из сети
  e.respondWith(caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req))));
});
