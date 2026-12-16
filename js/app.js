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
import * as cardPage from './screens/card.js';
import * as deckcheck from './screens/deckcheck.js';
import * as habits from './screens/habits.js';
import * as upgrades from './screens/upgrades.js';
import * as calendar from './screens/calendar.js';
import * as sessions from './screens/sessions.js';
import * as badges from './screens/badges.js';
import * as trivia from './screens/trivia.js';
import * as train from './screens/train.js';
import * as join from './screens/join.js';
import * as friends from './screens/friends.js';
import * as board from './screens/board.js';
import { requestJoin } from './join.js';
import { hasHelper, friendUpdate } from './helper.js';
import { playerId } from './data.js';
import * as scout from './screens/scout.js';
import * as trends from './screens/trends.js';
import * as collection from './screens/collection.js';
import * as insights from './screens/insights.js';
import * as meta from './screens/meta.js';
import * as season from './screens/season.js';
import { esc } from './ui.js';
import { requestUpdate, markAttempt, due } from './updater.js';
import { loadSettings } from './data.js';

const ROUTES = { home, settings, more, matches, match: matches, matchups, decks, collection, trends, insights, meta, season, swap, war, damage, records, scout, lab, playbook, timing, decklab, projector, goals, journal, recap, card: cardPage, deckcheck, habits, upgrades, calendar, day: calendar, sessions, badges, trivia, train, join, friends, board };
const TAB_OF = { home: 'home', matches: 'matches', match: 'matches', matchups: 'matchups', playbook: 'matchups', decks: 'decks', decklab: 'decks', deckcheck: 'decks' };
const state = { data: null, source: 'sample', note: '', error: '' };
const app = document.getElementById('app');

async function reload() {
  state.error = ''; state.errorCode = '';
  try { Object.assign(state, await loadData()); }
  catch (err) { state.error = err.message || String(err); state.errorCode = err.code || ''; Object.assign(state, await loadSampleFallback()); }
  // a friend still waiting: send his sign-up again (at most every 20 minutes; the relay keeps requests for 12 hours)
  if (state.errorCode === 'waiting') { const s = loadSettings(); if (s.tag) requestJoin(s.tag, s.joinName).catch(() => {}); }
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
  // a friend: through the update helper, only when he asks (or right after he signs up)
  if (st.tag && !st.token) {
    if (updating || !manual || !hasHelper()) return;
    updating = true;
    const r = await friendUpdate(st.tag, { onStatus: say, fileUrl: `data/${await playerId(st.tag)}.enc` });
    updating = false;
    if (r.ok) { say(r.late ? 'Updated. Your newest games show in a minute.' : 'Updated.'); await reload(); setTimeout(() => say(''), 3000); return; }
    say(r.detail, 'err'); setTimeout(() => say(''), 7000); return;
  }
  if (updating || !st.repo || !st.token || state.source === 'sample') return;
  updating = true; markAttempt();
  const r = await requestUpdate({ onStatus: say });
  updating = false;
  if (r.ok) { say('Updated.'); await reload(); setTimeout(() => say(''), 2500); return; }
  reload().catch(() => {});   // another update may have saved new games even if this one did not
  if (r.reason === 'permission') say(manual ? 'Can\'t start an update: your token needs "Actions: Read and write". Steps are in Settings.' : '', 'err');
  else say(manual ? (r.detail || 'Update failed.') : '', 'err');
  if (manual) setTimeout(() => say(''), 7000); else say('');
}

// First screen for anyone who has not signed in yet (shows sample numbers underneath).
const WELCOME = `<section class="card"><h2>Welcome</h2>
  <p>Below is <b>sample data</b>, so you can look around. To see your own stats, join with your Clash Royale player tag: it takes about a minute.</p>
  <a href="#/join" class="btn">Get your own stats</a>
  <p class="muted small" style="margin-top:10px">Already joined on another phone? Just enter your tag again.</p>
  <p class="muted small" style="margin-top:10px"><b>Make it an app on iPhone:</b> in Safari tap the Share button (square with an arrow), scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>. WHY: it then opens full-screen like an app and keeps your login.</p></section>`;

function draw() {
  if (!state.data) { app.innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'; return; }
  const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
  const name = parts[0] || 'home';
  const arg = parts[1] ? decodeURIComponent(parts[1]) : undefined;
  const mod = ROUTES[name] || home;
  // Signed in but the load failed: say so on every screen (the numbers below are only sample data).
  const waiting = state.errorCode === 'waiting' && !['settings', 'join'].includes(name)
    ? hasHelper() ? `<div class="banner"><b>Setting up your stats.</b> Tap <b>Make my stats now</b>: it takes about two minutes. Below is sample data.<br><button type="button" id="friend-upd" style="margin:8px 8px 0 0;width:auto;min-height:44px;padding:0 16px">Make my stats now</button></div>`
    : `<div class="banner"><b>Setting up your stats.</b> They get made on the app's next update, which can take a few hours. Open the app again later; below is sample data.<br><button type="button" id="retry" class="ghost" style="margin:8px 8px 0 0;width:auto;min-height:44px;padding:0 16px">Check now</button><a href="#/join" style="color:inherit">Details</a></div>` : '';
  const failed = state.errorCode !== 'waiting' && state.error && name !== 'settings'
    ? `<div class="banner err"><b>Could not load your data.</b> ${esc(state.error)}<br><span class="small">What you see below is sample data, not yours.</span><br><button type="button" id="retry" class="ghost" style="margin:8px 8px 0 0;width:auto;min-height:44px;padding:0 16px">Try again</button><a href="#/settings" style="color:inherit">Check Settings</a></div>` : '';
  const sampleBanner = state.source === 'sample' && !state.error && !['settings', 'join'].includes(name)
    ? (name === 'home' ? WELCOME : '<div class="banner">Sample data. <a href="#/join" style="color:inherit">Get your own stats</a> or <a href="#/settings" style="color:inherit">sign in</a>.</div>') : '';
  // Showing a saved copy because GitHub could not be reached or refused the token: say why, on every screen.
  const stale = state.source === 'cached' && name !== 'settings'
    ? `<div class="banner err"><b>These numbers are an old saved copy, not your latest.</b> ${esc(state.note || '')}<br><button type="button" id="retry" class="ghost" style="margin:8px 8px 0 0;width:auto;min-height:44px;padding:0 16px">Try again</button><a href="#/settings" style="color:inherit">Check Settings</a></div>` : '';
  const banner = waiting || failed || stale || sampleBanner;
  app.innerHTML = banner + mod.render({ ...state, route: name, arg });
  document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === (TAB_OF[name] || (name === 'home' ? 'home' : 'more'))));
  const key = location.hash;
  window.scrollTo(0, POP && SCROLL[key] ? SCROLL[key] : 0); POP = false;
  if (mod.bind) mod.bind({
    onSave: async (s) => { saveSettings(s); app.innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'; await reload(); if (!state.error) location.hash = '#/home'; },
    onSample: async () => { clearReal(); await reload(); },
    onUpdate: () => update({ manual: true }),
    redraw: () => { const y = window.scrollY; draw(); window.scrollTo(0, y); },
  });
}

// A picture that fails to load (offline, blocked) just disappears; the card name text is always there.
window.addEventListener('error', (e) => {
  const t = e.target;
  if (t?.tagName === 'IMG' && t.classList.contains('ci')) { const span = document.createElement('span'); span.className = t.className + ' ci-ph'; span.setAttribute('role', 'img'); span.setAttribute('aria-label', t.dataset.n || ''); span.textContent = (t.dataset.n || '?').replace(/[^A-Za-z0-9 .]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?'; t.replaceWith(span); }
}, true);
// In-app history: lets "Back" go to the screen you came from (the installed app has no browser back button),
// and remembers how far down each screen you were so going back lands in the same place.
// A brand-new phone (nobody signed in, never chose to browse the sample) opens on the sign-in screen.
{ const s0 = loadSettings(); let browsing = false; try { browsing = !!localStorage.getItem('cr_sample_ok'); } catch { /* private mode */ }
  if (!s0.tag && !(s0.repo && s0.token) && !browsing && ['', '#', '#/', '#/home'].includes(location.hash)) history.replaceState(null, '', '#/join'); }
const STACK = [location.hash || '#/home'], SCROLL = {}; let POP = false;
window.addEventListener('scroll', () => { SCROLL[location.hash || '#/home'] = window.scrollY; }, { passive: true });
window.addEventListener('hashchange', () => {
  const h = location.hash || '#/home';
  if (STACK.length > 1 && STACK[STACK.length - 2] === h) { STACK.pop(); POP = true; } else STACK.push(h);
  if (STACK.length > 50) STACK.splice(0, STACK.length - 50);
  draw();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-back]');
  if (b && STACK.length > 1) { e.preventDefault(); history.back(); }
});
// Tapping the tab you are already on scrolls back to the top.
document.getElementById('tabs')?.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
// Pull down on Home to update (the installed app has no browser refresh).
(() => {
  let y0 = null, pulled = 0; const tip = document.createElement('div'); tip.id = 'ptr'; tip.textContent = 'Pull to update'; document.body.appendChild(tip);
  const can = () => (location.hash === '' || location.hash === '#/home') && window.scrollY <= 0 && loadSettings().repo && loadSettings().token && state.source !== 'sample';
  document.addEventListener('touchstart', (e) => { y0 = can() ? e.touches[0].clientY : null; pulled = 0; }, { passive: true });
  document.addEventListener('touchmove', (e) => { if (y0 === null) return; pulled = e.touches[0].clientY - y0; if (pulled > 10) { tip.classList.add('on'); tip.style.transform = `translate(-50%, ${Math.min(70, pulled / 2)}px)`; tip.textContent = pulled > 110 ? 'Release to update' : 'Pull to update'; } }, { passive: true });
  document.addEventListener('touchend', () => { if (y0 !== null && pulled > 110) update({ manual: true }); y0 = null; tip.classList.remove('on'); tip.style.transform = ''; }, { passive: true });
})();
app.addEventListener('click', async (e) => { if (e.target.closest('#friend-upd')) { update({ manual: true }); return; } if (e.target.closest('#retry')) { app.innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'; await reload(); } });
// App version: bumped with every release (version.json on the site says what is live).
export const APP_VERSION = '2026-12-14a';
let SWREG = null;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then((r) => { SWREG = r; }).catch(() => {});
// When you come back to the app, check whether a newer version is live and offer a one-tap reload.
async function checkVersion() {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) return;
    const { v } = await r.json(); if (!v || v === APP_VERSION || document.getElementById('newver')) return;
    SWREG?.update?.();
    const b = document.createElement('button'); b.id = 'newver'; b.type = 'button'; b.textContent = 'A new version of the app is ready · Tap to reload';
    b.addEventListener('click', () => location.reload()); document.body.appendChild(b);
  } catch { /* offline */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { checkVersion(); if (state.errorCode === 'waiting') reload(); } });
setTimeout(checkVersion, 4000);
// Ask for fresh data when the app opens or returns to the front (at most every 20 minutes).
const auto = () => { if (due()) update({ manual: false }); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') auto(); });
reload().then(auto).catch((e) => { app.innerHTML = `<div class="banner err">${esc(e.message)}</div>`; });
