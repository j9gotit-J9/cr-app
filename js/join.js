// Join codes. A friend's phone turns his tag, a name and his password into a code he sends to the app's owner.
// The phone does the slow part itself (PBKDF2, 600,000 rounds, the same as the update job uses), so the code holds
// the KEY that opens his stats file, never the password. The owner's app starts the update job with the code.
export const TAG_CHARS = '0289PYLQGRJCUV';                 // Clash Royale tags only ever use these characters
export const normTag = (t) => '#' + String(t || '').trim().toUpperCase().replace(/^#/, '').replace(/O/g, '0').replace(/\s+/g, '');
export const tagProblem = (t) => {
  const x = normTag(t).slice(1);
  if (x.length < 3) return 'Paste your whole player tag (it starts with #).';
  const bad = [...new Set([...x].filter((c) => !TAG_CHARS.includes(c)))];
  if (bad.length) return `Tags never contain ${bad.join(', ')}. Copy it straight from the game (tap the tag under your name) so nothing is mistyped.`;
  if (x.length > 14) return 'That is longer than a player tag.';
  return null;
};
const ITER = 600000;
const b64u = (u8) => { let s = ''; for (const x of u8) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64u = (s) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const std64 = (u8) => { let s = ''; for (const x of u8) s += String.fromCharCode(x); return btoa(s); };

/** -> 'CRJOIN1.<code>' for this tag, name and password (about a second on a phone). */
export async function makeJoinCode({ tag, name = '', password }) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const key = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, 256));
  const json = JSON.stringify({ t: normTag(tag), n: String(name).trim().slice(0, 24), s: std64(salt), k: std64(key) });
  return 'CRJOIN1.' + b64u(new TextEncoder().encode(json));
}
/** Reads a join code out of any pasted text (the whole message is fine). -> { tag, name } or null. */
export function readJoinCode(text) {
  const m = String(text || '').match(/CRJOIN1\.([A-Za-z0-9_-]{20,600})/); if (!m) return null;
  try { const j = JSON.parse(new TextDecoder().decode(fromB64u(m[1]))); if (!j.t || !j.s || !j.k) return null; return { code: m[0], tag: normTag(j.t), name: String(j.n || '').slice(0, 24) }; } catch { return null; }
}
export const joinMessage = (code, name) => `${name ? `It's ${name}. ` : ''}Add me to your Clash Royale stats app, please. Copy this whole message and paste it in the app under More → Friends:\n\n${code}`;
