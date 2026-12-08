// Loads analytics: sample data by default, real data once Settings are filled in.
// Real data = encrypted file fetched from the private GitHub repo with a read-only
// token, then decrypted on the phone with the password. The last encrypted copy is
// cached for offline use.
import { decryptAnalytics } from './decrypt.js';

const KEY = 'cr_settings', CACHE = 'cr_cipher';

export const loadSettings = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
// A saved copy belongs to whoever signed in, so changing the login drops it (never show someone else's data).
export const saveSettings = (s) => { localStorage.removeItem(CACHE); localStorage.setItem(KEY, JSON.stringify(s)); };
export const clearReal = () => { localStorage.removeItem(KEY); localStorage.removeItem(CACHE); };

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// Friends sign in with their player tag + password: the file name is a hash of the tag, the password opens it.
export const normTag = (t) => '#' + String(t || '').trim().toUpperCase().replace(/^#/, '');
export async function playerId(tag) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normTag(tag)));
  return [...new Uint8Array(h)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function fetchPublic(s) {
  const res = await fetch(`data/${await playerId(s.tag)}.enc`, { cache: 'no-store' }).catch(() => { throw new Error('No connection. Check your signal and try again.'); });
  if (res.status === 404) throw new Error('No stats for that player tag yet. It has to be added first; if it was just added, wait for the next update.');
  if (!res.ok) throw new Error('Could not load your stats (error ' + res.status + ').');
  return new Uint8Array(await res.arrayBuffer());
}

async function fetchCipher(s) {
  if (s.tag) return fetchPublic(s);
  const url = `https://api.github.com/repos/${s.repo}/contents/data/analytics.enc?_=${Date.now()}`;   // cache-buster: GitHub lets browsers reuse an answer for 60 s
  const res = await fetch(url, { cache: 'no-store', headers: { Authorization: `Bearer ${s.token}`, Accept: 'application/vnd.github.raw+json' } }).catch(() => { throw new Error('No connection to GitHub. Check your signal and try again.'); });
  if (res.status === 401 || res.status === 403) throw new Error('GitHub rejected the token (expired or wrong repo access).');
  if (res.status === 404) throw new Error('Data file not found. Check the repo name, or wait for the first collection run.');
  if (!res.ok) throw new Error('GitHub error ' + res.status);
  return new Uint8Array(await res.arrayBuffer());
}

// Returns { data, source: 'sample'|'live'|'cached', note }
export async function loadData() {
  const s = loadSettings();
  if (!s.password || !(s.tag || (s.repo && s.token))) return { data: await (await fetch('sample.json')).json(), source: 'sample' };
  let cipher, source = 'live', note = '';
  try {
    cipher = await fetchCipher(s);
  } catch (err) {
    const cached = localStorage.getItem(CACHE);
    if (!cached) throw err;
    cipher = unb64(cached); source = 'cached'; note = err.message;
  }
  const data = await decryptAnalytics(cipher, s.password);
  if (source === 'live') { try { localStorage.setItem(CACHE, b64(cipher)); } catch { /* storage full: skip cache */ } }   // cached only once it opened
  return { data, source, note };
}
