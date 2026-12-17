// Offline shell: cache the app files; never touch GitHub API calls (data is cached by data.js).
const CACHE = 'cr-shell-v71';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'sample.json',
  'js/app.js', 'js/data.js', 'js/decrypt.js', 'js/ui.js', 'js/screens/home.js', 'js/screens/settings.js', 'js/screens/more.js', 'js/screens/matches.js', 'js/screens/matchups.js', 'js/screens/decks.js', 'js/charts.js', 'js/screens/trends.js', 'js/screens/collection.js', 'js/screens/insights.js', 'js/updater.js', 'js/deckview.js', 'js/screens/meta.js', 'js/screens/season.js', 'js/screens/weekly.js', 'js/screens/swap.js', 'js/share.js', 'js/notes.js', 'js/replay.js', 'js/export.js', 'js/screens/war.js', 'js/screens/damage.js', 'js/screens/records.js', 'js/screens/scout.js', 'js/screens/lab.js', 'js/nav.js', 'js/local.js', 'js/screens/playbook.js', 'js/screens/timing.js', 'js/screens/decklab.js', 'js/screens/projector.js', 'js/screens/goals.js', 'js/screens/journal.js', 'js/screens/recap.js', 'js/screens/card.js', 'js/screens/deckcheck.js', 'js/screens/habits.js', 'js/screens/upgrades.js', 'js/screens/calendar.js', 'js/screens/sessions.js', 'js/screens/badges.js', 'js/archetype.js', 'js/lab/bars.js', 'js/lab/analyzer.js', 'js/lab/moments.js', 'js/lab/player.js', 'js/lab/notes.js', 'js/lab/plays.js', 'js/lab/decode.js', 'js/lab/story.js', 'js/lab/digits.js', 'js/lab/hands.js', 'js/lab/prints.js', 'js/trivia.js', 'js/screens/trivia.js', 'js/config.js', 'js/helper.js', 'js/screens/board.js', 'js/join.js', 'js/lab/cardart.js', 'js/lab/verdict.js', 'js/screens/friends.js', 'js/screens/join.js', 'js/screens/train.js', 'js/train/decks.js', 'js/train/engine.js', 'js/train/progress.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// Network first so updates show up; fall back to cache when offline.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/data/')) return;
  // cache: 'no-cache' revalidates with the server every time (GitHub Pages otherwise lets browsers reuse files for 10 min)
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
