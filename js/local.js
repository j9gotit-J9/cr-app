// Things that live only on this phone: journal tags/notes and goals. One small wrapper, one backup format.
const J = 'cr-journal-v1', G = 'cr-goals-v1';
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const TAGS = ['Misplay', 'Unlucky', 'Great play', 'Bad matchup', 'Lag', 'Learn from this'];
export const journal = () => rd(J, {});
export const entry = (t) => journal()[t] || { tags: [], note: '' };
export function setEntry(t, e) { const j = journal(); if (!e.tags.length && !e.note.trim()) delete j[t]; else j[t] = { tags: e.tags, note: e.note.slice(0, 600), at: new Date().toISOString() }; return wr(J, j); }
export const goals = () => rd(G, []);
export const setGoals = (g) => wr(G, g.slice(0, 12));
export function backup() { return JSON.stringify({ v: 1, saved: new Date().toISOString(), journal: journal(), goals: goals(), labNotes: rd('cr-lab-notes-v1', {}) }); }
export function restore(text) {
  const o = JSON.parse(text); if (!o || o.v !== 1) throw new Error('This is not a backup from this app.');
  if (o.journal && typeof o.journal === 'object') wr(J, { ...journal(), ...o.journal });
  if (Array.isArray(o.goals)) setGoals([...goals(), ...o.goals.filter((g) => !goals().some((x) => x.id === g.id))]);
  if (o.labNotes && typeof o.labNotes === 'object') wr('cr-lab-notes-v1', { ...rd('cr-lab-notes-v1', {}), ...o.labNotes });
  return { journal: Object.keys(o.journal || {}).length, goals: (o.goals || []).length, labNotes: Object.keys(o.labNotes || {}).length };
}
