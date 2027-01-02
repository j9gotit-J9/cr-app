// Offline shell, notifications, and card pictures kept on the phone.
// tools/build.mjs fills in the version and the file list. A new version is downloaded whole before it takes over, so
// the app opens instantly from the phone and never mixes files of two versions.
const CACHE = 'cr-2027-01-02g-c0999e73', ART = 'cr-art-1', FILES = ["./","app.js","c-2AGPQNWD.js","c-2FPCCFMO.js","c-2IZ7NCVJ.js","c-636D7S65.js","c-AWXBZKPZ.js","c-BXM3YJFV.js","c-CIQBVLMU.js","c-D5E7ZPOL.js","c-GTS43ZVU.js","c-GUMYURFK.js","c-HNLB7LHY.js","c-IM5HVSCW.js","c-KFI36SVY.js","c-KIGUGJCD.js","c-KNIWKKAY.js","c-M22ZHLBW.js","c-OU3SPHIY.js","c-PMN3NK6G.js","c-Q2VIBUFU.js","c-QWMDEFOL.js","c-SBFHNB2O.js","c-TJ4RVNOW.js","c-VHNSBD2M.js","c-WHEBIBM3.js","c-WR2ADLEE.js","fonts/barlow-i.woff2","fonts/barlow.woff2","fonts/lilita.woff2","fonts/nunito.woff2","icons/badge.png","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","index.html","manifest.webmanifest","styles.css","worker.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== ART).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.hostname === 'api-assets.clashroyale.com') { e.respondWith(caches.open(ART).then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }))); return; }
  if (u.origin !== location.origin || u.pathname.endsWith('/version.json') || u.pathname.includes('/data/')) return;
  e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('index.html'))) || fetch(e.request)));
});
self.addEventListener('push', (e) => { let d = {}; try { d = e.data.json(); } catch { /* ignore */ } e.waitUntil(self.registration.showNotification(d.title || 'CR Stats', { body: d.body || '', tag: d.tag || undefined, icon: 'icons/icon-192.png', badge: 'icons/badge.png', data: { hash: d.hash || '#/home' } })); });
self.addEventListener('notificationclick', (e) => { e.notification.close(); const h = e.notification.data?.hash || '#/home'; e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => { const w = l[0]; if (w) { w.postMessage({ go: h }); return w.focus(); } return self.clients.openWindow(`./${h}`); })); });
