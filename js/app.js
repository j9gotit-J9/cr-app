// App shell: hash router, tab bar state, data loading, service worker.
import { loadData, saveSettings, clearReal } from './data.js';
import * as home from './screens/home.js';
import * as settings from './screens/settings.js';
import * as more from './screens/more.js';
import * as matches from './screens/matches.js';
import * as matchups from './screens/matchups.js';
import * as decks from './screens/decks.js';
import * as swap from './screens/swap.js';
import * as war from './screens/war.js';
import * as damage from './screens/damage.js';
import * as records from './screens/records.js';
import * as lab from './screens/lab.js';
import * as playbook from './screens/playbook.js';
import * as timing from './screens/timing.js';
import * as decklab from './screens/decklab.js';
import * as projector from './screens/projector.js';
import * as goals from './screens/goals.js';
import * as journal from './screens/journal.js';
import * as recap from './screens/recap.js';
import * as scout from './screens/scout.js';
import * as trends from './screens/trends.js';
import * as collection from './screens/collection.js';
import * as insights from './screens/insights.js';
import * as meta from './screens/meta.js';
import * as season from './screens/season.js';
import { esc } from './ui.js';
import { requestUpdate, markAttempt, due } from './updater.js';
import { loadSettings } from './data.js';

const ROUTES = { home, settings, more, matches, match: matches, matchups, decks, collection, trends, insights, meta, season, swap, war, damage, records, scout, lab, playbook, timing, decklab, projector, goals, journal, recap };
const TAB_OF = { home: 'home', matches: 'matches', match: 'matches', matchups: 'matchups', playbook: 'matchups', decks: 'decks', decklab: 'decks' };
const state = { data: null, source: 'sample', note: '', error: '' };
const app = document.getElementById('app');

async function reload() {
  state.error = '';
  try { Object.assign(state, await loadData()); }
  catch (err) { state.error = err.message || String(err); Object.assign(state, await loadSampleFallback()); }
  draw();
}
async function loadSampleFallback() { return { data: await (await fetch('sample.json')).json(), source: 'sample', note: '' }; }

// Small message bar at the top for update progress and problems.
const toast = document.createElement('div');
toast.id = 'toast'; toast.hidden = true; document.body.appendChild(toast);
const say = (msg, kind = '') => { toast.hidden = !msg; toast.textContent = msg || ''; toast.className = kind; };
let updating = false;
async function update({ manual }) {
  const st = loadSettings();
  if (updating || !st.repo || !st.token || state.source === 'sample') return;
  updating = true; markAttempt();
  const r = await requestUpdate({ onStatus: say });
  updating = false;
  if (r.ok) { say('Updated.'); await reload(); setTimeout(() => say(''), 2500); return; }
  if (r.reason === 'permission') say(manual ? 'Can\'t start an update: your token needs "Actions: Read and write". Steps are in Settings.' : '', 'err');
  else say(manual ? (r.detail || 'Update failed.') : '', 'err');
  if (manual) setTimeout(() => say(''), 7000); else say('');
}

// First screen for anyone who has not signed in yet (shows sample numbers underneath).
const WELCOME = `<section class="card"><h2>Welcome</h2>
  <p>Below is <b>sample data</b>, so you can look around. To see your own stats, sign in with your Clash Royale player tag and the password you were given.</p>
  <a href="#/settings" class="btnlink" style="display:block;text-align:center;padding:12px;border-radius:12px;background:var(--accent);color:#06121c;font-weight:700;text-decoration:none">Sign in</a>
  <p class="muted small" style="margin-top:10px"><b>Make it an app on iPhone:</b> in Safari tap the Share button (square with an arrow), scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>. WHY: it then opens full-screen like an app and keeps your login.</p></section>`;

function draw() {
  if (!state.data) { app.innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'; return; }
  const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
  const name = parts[0] || 'home';
  const arg = parts[1] ? decodeURIComponent(parts[1]) : undefined;
  const mod = ROUTES[name] || home;
  // Signed in but the load failed: say so on every screen (the numbers below are only sample data).
  const failed = state.error && name !== 'settings'
    ? `<div class="banner err"><b>Could not load your data.</b> ${esc(state.error)}<br><span class="small">What you see below is sample data, not yours.</span><br><button type="button" id="retry" class="ghost" style="margin:8px 8px 0 0;width:auto;min-height:44px;padding:0 16px">Try again</button><a href="#/settings" style="color:inherit">Check Settings</a></div>` : '';
  const sampleBanner = state.source === 'sample' && !state.error && name !== 'settings'
    ? (name === 'home' ? WELCOME : '<div class="banner">Sample data. Sign in or connect your data in <a href="#/settings" style="color:inherit">Settings</a>.</div>') : '';
  // Showing a saved copy because GitHub could not be reached or refused the token: say why, on every screen.
  const stale = state.source === 'cached' && name !== 'settings'
    ? `<div class="banner err"><b>These numbers are an old saved copy, not your latest.</b> ${esc(state.note || '')}<br><button type="button" id="retry" class="ghost" style="margin:8px 8px 0 0;width:auto;min-height:44px;padding:0 16px">Try again</button><a href="#/settings" style="color:inherit">Check Settings</a></div>` : '';
  const banner = failed || stale || sampleBanner;
  app.innerHTML = banner + mod.render({ ...state, route: name, arg });
  document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === (TAB_OF[name] || (name === 'home' ? 'home' : 'more'))));
  window.scrollTo(0, 0);
  if (mod.bind) mod.bind({
    onSave: async (s) => { saveSettings(s); app.innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'; await reload(); if (!state.error) location.hash = '#/home'; },
    onSample: async () => { clearReal(); await reload(); },
    onUpdate: () => update({ manual: true }),
  });
}

// A picture that fails to load (offline, blocked) just disappears; the card name text is always there.
window.addEventListener('error', (e) => {
  const t = e.target;
  if (t?.tagName === 'IMG' && t.classList.contains('ci')) { const span = document.createElement('span'); span.className = t.className + ' ci-ph'; span.setAttribute('role', 'img'); span.setAttribute('aria-label', t.dataset.n || ''); span.textContent = (t.dataset.n || '?').replace(/[^A-Za-z0-9 .]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?'; t.replaceWith(span); }
}, true);
window.addEventListener('hashchange', draw);
app.addEventListener('click', async (e) => { if (e.target.closest('#retry')) { app.innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'; await reload(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
// Ask for fresh data when the app opens or returns to the front (at most every 20 minutes).
const auto = () => { if (due()) update({ manual: false }); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') auto(); });
reload().then(auto).catch((e) => { app.innerHTML = `<div class="banner err">${esc(e.message)}</div>`; });
