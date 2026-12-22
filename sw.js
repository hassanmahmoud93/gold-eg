/* خدمة العمل بدون اتصال */
var SHELL_CACHE = 'gold-eg-shell-v3';
var API_CACHE = 'gold-eg-api-v3';

var SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './fonts/cairo-arabic.woff2',
  './fonts/cairo-latin.woff2'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(SHELL_CACHE).then(function (c) {
      return c.addAll(SHELL);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== SHELL_CACHE && k !== API_CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  var isApi = url.hostname === 'api.gramaty.app' || url.hostname === 'getdaleelak.com';

  if (isApi) {
    /* الأسعار: نحاول الشبكة الأول، ولو مفيش نت نرجع آخر رد محفوظ */
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(API_CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || new Response('{}', { headers: { 'Content-Type': 'application/json' } });
        });
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  /* ملفات التطبيق: من الكاش فورًا */
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(SHELL_CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        if (req.mode === 'navigate') return caches.match('./index.html');
      });
    })
  );
});
