/* خطابي — offline cache (v3) */
const CACHE = 'khatabi-v2';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'data-templates.js',
  'data-templates2.js',
  'data-templates3.js',
  'data-guides.js',
  'fonts/fonts.css',
  'fonts/plex-arabic-arabic-400.woff2',
  'fonts/plex-arabic-arabic-500.woff2',
  'fonts/plex-arabic-arabic-600.woff2',
  'fonts/plex-arabic-arabic-700.woff2',
  'fonts/plex-arabic-latin-400.woff2',
  'fonts/plex-arabic-latin-500.woff2',
  'fonts/plex-arabic-latin-600.woff2',
  'fonts/plex-arabic-latin-700.woff2',
  'vendor/html2canvas.min.js',
  'vendor/jspdf.umd.min.js',
  'manifest.json',
  'privacy.html',
  'privacy-en.html',
  'icon.svg',
  'icon-192.png',
  'icon-512.png'
];

/* Each asset is cached on its own, so one missing file never breaks the install. */
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      Promise.all(ASSETS.map((a) =>
        c.add(a).catch(() => fetch(a).then((r) => { if (r.ok) return c.put(a, r); }).catch(() => null))
      ))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== location.origin) return;
  /* downloads (the APK) are never cached or intercepted: let the browser fetch the file itself */
  if (url.pathname.indexOf('/download/') === 0 || url.pathname.indexOf('/play') === 0 || url.pathname.indexOf('/play-assets') === 0 ||
      /\.apk$/i.test(url.pathname) || /\.aab$/i.test(url.pathname)) return;

  /* pages we ship as files, so an offline visit still finds them */
  const pageKeys = (u) => {
    const clean = u.pathname.replace(/^\//, '');
    return [u.pathname, clean, clean + '.html', 'index.html', './'];
  };

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        const key = (url.pathname === '/' || url.pathname === '/index.html') ? 'index.html' : req;
        caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {});
        return res;
      }).catch(() => {
        const keys = pageKeys(url);
        return keys.reduce((p, k) => p.then((hit) => hit || caches.match(k)), Promise.resolve(null));
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('index.html'));
    })
  );
});
