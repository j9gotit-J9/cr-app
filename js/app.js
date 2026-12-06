// App shell: hash router, tab bar state, data loading, service worker.
import { loadData, saveSettings, clearReal } from './data.js';
import * as home from './screens/home.js';
import * as settings from './screens/settings.js';
import * as more from './screens/more.js';
import { esc } from './ui.js';

const ROUTES = { home, settings, more, matches: more, matchups: more, decks: more, collection: more, trends: more, insights: more };
const TAB_OF = { home: 'home', matches: 'matches', matchups: 'matchups', decks: 'decks' };
const state = { data: null, source: 'sample', note: '', error: '' };
const app = document.getElementById('app');

async function reload() {
  state.error = '';
  try { Object.assign(state, await loadData()); }
  catch (err) { state.error = err.message || String(err); Object.assign(state, await loadSampleFallback()); }
  draw();
}
async function loadSampleFallback() { return { data: await (await fetch('sample.json')).json(), source: 'sample', note: '' }; }

function draw() {
  if (!state.data) { app.innerHTML = '<p class="muted">Loading…</p>'; return; }
  const name = (location.hash.replace(/^#\/?/, '').split('?')[0]) || 'home';
  const mod = ROUTES[name] || home;
  const banner = state.source === 'sample' && name !== 'settings'
    ? '<div class="banner">Sample data. Connect your real data in <a href="#/settings" style="color:inherit">Settings</a>.</div>' : '';
  app.innerHTML = banner + mod.render({ ...state, route: name });
  document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === (TAB_OF[name] || (name === 'home' ? 'home' : 'more'))));
  window.scrollTo(0, 0);
  if (mod.bind) mod.bind({
    onSave: async (s) => { saveSettings(s); app.innerHTML = '<p class="muted">Loading your data…</p>'; await reload(); if (!state.error) location.hash = '#/home'; },
    onSample: async () => { clearReal(); await reload(); },
  });
}

window.addEventListener('hashchange', draw);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
reload().catch((e) => { app.innerHTML = `<div class="banner err">${esc(e.message)}</div>`; });
