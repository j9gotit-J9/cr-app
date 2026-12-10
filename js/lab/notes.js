// Key notes from analysed recordings, saved on this device only (the video itself is never kept or uploaded).
// Keyed by the match's start time, so they show up inside that match in Matches.
const KEY = 'cr-lab-notes-v1', MAX = 200;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch { return false; } };

export const getNote = (matchT) => read()[matchT] || null;
export const hasNote = (matchT) => !!read()[matchT];
export const deleteNote = (matchT) => { const o = read(); delete o[matchT]; return write(o); };
export const allNotes = () => read();
export function saveNote(matchT, moments, duration, sum = null, verdict = null, opp = null) {
  const o = read();
  o[matchT] = { v: 2, saved: new Date().toISOString(), duration: Math.round(duration || 0), sum: sum ? { reaction: sum.reaction, wasted: sum.me.wasted, theirWasted: sum.opp.wasted, dealt: sum.me.dealt, taken: sum.opp.dealt } : null, verdict: verdict ? { result: verdict.result, keys: verdict.keys, why: verdict.why.map((x) => ({ good: x.good, title: x.title, detail: x.detail, clock: x.clock || null })), also: verdict.also ? { good: verdict.also.good, title: verdict.also.title, clock: verdict.also.clock || null } : null } : null, opp: opp || null, moments: moments.map((m) => ({ kind: m.kind, side: m.side, tone: m.tone, lesson: m.lesson || null, clock: m.clock || null, start: +m.start.toFixed(1), hit: +m.hit.toFixed(1), end: +m.end.toFixed(1), title: m.title, captions: m.captions.map((c) => ({ at: +c.at.toFixed(1), text: c.text })) })) };
  const keys = Object.keys(o).sort((a, b) => (o[a].saved < o[b].saved ? 1 : -1));
  for (const k of keys.slice(MAX)) delete o[k];
  return write(o);
}
export function moveNote(fromT, toT) { const o = read(); if (!o[fromT] || fromT === toT) return false; o[toT] = o[fromT]; delete o[fromT]; return write(o); }
/** Closest saved-game start to when the recording began (file time minus length). */
export function guessMatch(matches, fileTime, duration) {
  if (!matches?.length) return { m: null, close: false };
  const startMs = (fileTime || Date.now()) - (duration || 180) * 1000;
  let best = null, bd = Infinity;
  for (const m of matches) { const d = Math.abs(new Date(m.t).getTime() - startMs); if (d < bd) { bd = d; best = m; } }
  return { m: best, close: bd <= 8 * 60 * 1000 };
}
