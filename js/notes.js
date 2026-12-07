// Personal matchup notes, kept only on this phone (localStorage). Never sent anywhere.
const KEY = 'cr_notes';
export function allNotes() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } }
export function getNote(k) { return allNotes()[k] || ''; }
export function setNote(k, text) {
  const n = allNotes(); const t = String(text || '').slice(0, 600);
  if (t.trim()) n[k] = t; else delete n[k];
  try { localStorage.setItem(KEY, JSON.stringify(n)); return true; } catch { return false; }
}
export const keyFor = (kind, name) => `${kind}:${name}`;
export const labelFor = (k) => (k.startsWith('a:') ? `${k.slice(2)} decks` : k.slice(2));
