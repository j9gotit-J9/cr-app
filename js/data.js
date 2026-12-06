// Loads analytics: sample data by default, real data once Settings are filled in.
// Real data = encrypted file fetched from the private GitHub repo with a read-only
// token, then decrypted on the phone with the password. The last encrypted copy is
// cached for offline use.
import { decryptAnalytics } from './decrypt.js';

const KEY = 'cr_settings', CACHE = 'cr_cipher';

export const loadSettings = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const saveSettings = (s) => localStorage.setItem(KEY, JSON.stringify(s));
export const clearReal = () => { localStorage.removeItem(KEY); localStorage.removeItem(CACHE); };

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function fetchCipher(s) {
  const url = `https://api.github.com/repos/${s.repo}/contents/data/analytics.enc`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${s.token}`, Accept: 'application/vnd.github.raw+json' } });
  if (res.status === 401 || res.status === 403) throw new Error('GitHub rejected the token (expired or wrong repo access).');
  if (res.status === 404) throw new Error('Data file not found. Check the repo name, or wait for the first collection run.');
  if (!res.ok) throw new Error('GitHub error ' + res.status);
  return new Uint8Array(await res.arrayBuffer());
}

// Returns { data, source: 'sample'|'live'|'cached', note }
export async function loadData() {
  const s = loadSettings();
  if (!s.repo || !s.token || !s.password) return { data: await (await fetch('sample.json')).json(), source: 'sample' };
  let cipher, source = 'live', note = '';
  try {
    cipher = await fetchCipher(s);
    try { localStorage.setItem(CACHE, b64(cipher)); } catch { /* storage full: skip cache */ }
  } catch (err) {
    const cached = localStorage.getItem(CACHE);
    if (!cached) throw err;
    cipher = unb64(cached); source = 'cached'; note = err.message;
  }
  return { data: await decryptAnalytics(cipher, s.password), source, note };
}
