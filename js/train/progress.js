// Training progress, kept on this phone: unlocked level, every answer (right / close / wrong), daily puzzle scores.
const KEY = 'cr-train-v1', MAXA = 600;
const blank = () => ({ unlocked: 1, runs: {}, answers: [], daily: {} });
export function load() { try { return { ...blank(), ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; } catch { return blank(); } }
const save = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage full: progress just isn't kept */ } };
export const pts = (g) => (g === 'right' ? 1 : g === 'close' ? 0.5 : 0);
export function record(kind, g, mode) { const p = load(); p.answers.push({ d: Date.now(), k: kind, g, m: mode }); if (p.answers.length > MAXA) p.answers = p.answers.slice(-MAXA); save(p); }
/** A level run of `of` questions scored `points`; passing (80%) unlocks the next level. */
export function finishRun(level, points, of, maxLevel) {
  const p = load(), r = p.runs[level] || { n: 0, best: 0 };
  r.n++; r.best = Math.max(r.best, points / of); r.last = points / of; p.runs[level] = r;
  const passed = points / of >= 0.8, unlockedNew = passed && level === p.unlocked && level < maxLevel;
  if (unlockedNew) p.unlocked = level + 1;
  save(p); return { passed, unlockedNew };
}
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function finishDaily(points, of, key = dayKey()) { const p = load(); if (p.daily[key] === undefined || points / of > p.daily[key]) p.daily[key] = points / of; save(p); }
/** Days in a row with the daily puzzle done (today counts if done; a streak survives until today ends). */
export function streak(p = load(), now = new Date()) {
  let n = 0; const d = new Date(now);
  if (p.daily[dayKey(d)] === undefined) d.setDate(d.getDate() - 1);
  while (p.daily[dayKey(d)] !== undefined) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
/** Accuracy per skill over the last `n` answers of that kind: { kind: { n, acc } }. */
export function skills(p = load(), n = 30) {
  const out = {};
  for (const k of ['elixir', 'hand', 'back', 'afford']) { const a = p.answers.filter((x) => x.k === k).slice(-n); out[k] = { n: a.length, acc: a.length ? a.reduce((s, x) => s + pts(x.g), 0) / a.length : null }; }
  return out;
}
export const reset = () => save(blank());
