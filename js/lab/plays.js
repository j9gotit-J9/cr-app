// Turns an elixir trace into card plays with exact costs.
// The bar only ever shows whole elixir, and it gains +1 on a fixed beat (every ~2.8 s, ~1.4 s in double elixir).
// A play shows as a drop. If a +1 tick lands in the same instant, a naive reading is off by one, so we model the
// beat from the clean +1 steps around each drop and add back any tick that was hidden inside it.

/** Constant whole-number stretches: [{ v, a, b }] (a/b = first/last sample time). Animation frames are skipped. */
export function levels(series, times, { tol = 0.18, minLen = 2 } = {}) {
  const out = [];
  let cur = null;
  const T = typeof times === 'number' ? series.map((_, i) => i * times) : times;
  series.forEach((x, i) => {
    const r = Math.round(x), t = T[i];
    if (Math.abs(x - r) > tol) return;                               // mid-animation
    if (cur && cur.v === r) { cur.b = t; cur.n++; return; }
    cur = { v: r, a: t, b: t, n: 1 }; out.push(cur);
  });
  // drop one-sample blips (a value seen once between two equal neighbours is an animation overshoot)
  const clean = out.filter((s, i) => s.n >= minLen || i === 0 || i === out.length - 1);
  const merged = [];
  for (const s of clean) { const p = merged[merged.length - 1]; if (p && p.v === s.v) { p.b = s.b; p.n += s.n; } else merged.push({ ...s }); }
  return merged;
}

/** Times of clean +1 steps (the regen beat). */
export const ticksOf = (lv) => lv.slice(1).map((s, i) => (s.v - lv[i].v === 1 && lv[i].v < 10 ? (lv[i].b + s.a) / 2 : null)).filter((x) => x !== null);

/** Local beat near time t: period from nearby tick spacings, phase from the nearest tick. */
function beat(ticks, t) {
  const near = ticks.filter((x) => Math.abs(x - t) < 25).sort((a, b) => Math.abs(a - t) - Math.abs(b - t));
  if (near.length < 2) return null;
  const gaps = []; const s = [...near.slice(0, 8)].sort((a, b) => a - b);
  for (let i = 1; i < s.length; i++) gaps.push(s[i] - s[i - 1]);
  // a gap can span several beats (elixir capped or a tick hidden in a play): divide by the smallest plausible count
  const P0 = Math.min(...gaps.filter((g) => g > 1.1));
  const P = median(gaps.map((g) => g / Math.max(1, Math.round(g / P0))));
  return { P, ref: near[0] };
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
/** Number of beat ticks strictly inside (a, b). */
function ticksIn(bt, a, b) {
  if (!bt) return 0;
  const k0 = Math.ceil((a - bt.ref) / bt.P - 1e-6), k1 = Math.floor((b - bt.ref) / bt.P + 1e-6);
  let n = 0; for (let k = k0; k <= k1; k++) { const x = bt.ref + k * bt.P; if (x > a + 0.02 && x < b - 0.02) n++; }
  return n;
}

/** Plays from one side's elixir series: [{ t, cost, raw, hidden, merged }] (cost = elixir spent in that instant). */
export function detectPlays(series, times, { start = 0, end = Infinity } = {}) {
  const lv = levels(series, times), ticks = ticksOf(lv), out = [];
  for (let i = 1; i < lv.length; i++) {
    const p = lv[i - 1], s = lv[i], d = s.v - p.v;
    if (d === 1 && p.v < 10) continue;                 // a regen tick
    if (s.a < start || p.b > end) continue;
    if (d >= 1 && !(p.v === 10)) continue;              // a jump up by 2+ is a reading glitch, not a play
    const t = (p.b + s.a) / 2;
    const hidden = Math.min(ticksIn(beat(ticks, t), p.b, s.a), Math.max(0, 10 - p.v));   // a tick at the cap is wasted
    const cost = p.v + hidden - s.v;
    if (cost <= 0) continue;
    out.push({ t: Math.round(t * 100) / 100, cost, raw: p.v - s.v, hidden, from: p.v, to: s.v, gap: Math.round((s.a - p.b) * 100) / 100 });
  }
  return out;
}

/** Split an over-large drop into two plays when the deck allows it (two cards placed within one frame). */
export function splitCombined(plays, costs) {
  const max = Math.max(...costs), set = new Set(costs), out = [];
  for (const p of plays) {
    if (set.has(p.cost) || p.cost <= max) { out.push(p); continue; }
    const pair = costs.flatMap((a, i) => costs.slice(i + 1).map((b) => [a, b])).find(([a, b]) => a + b === p.cost);
    if (pair) { out.push({ ...p, cost: pair[0], merged: true }, { ...p, t: p.t + 0.05, cost: pair[1], merged: true }); } else out.push(p);
  }
  return out;
}

/** Match start, end and the game clock, from both elixir traces.
 *  start: both bars steady and non-zero; end: a bar jumps up by 2+ (end-of-match animation) or both empty.
 *  The double-elixir minute begins when the beat halves; that pins the clock exactly (60 s left at that moment). */
export function timeline(me, opp, times) {
  const lm = levels(me, times), lo = levels(opp, times);
  const firstSteady = (lv) => lv.find((s) => s.v > 0 && s.b - s.a >= 1)?.a ?? times[0];
  const start = Math.max(firstSteady(lm), firstSteady(lo));
  // end of match: the first bar to empty for good (the result screen) - and never later than any 2+ jump up
  const finalZero = (lv) => { const last = lv[lv.length - 1]; return last && last.v === 0 && last.a > start + 30 ? last.a : Infinity; };
  const jumpUp = (lv) => { let r = Infinity; for (let i = 1; i < lv.length; i++) if (lv[i].a > start + 30 && lv[i].v - lv[i - 1].v >= 2 && lv[i - 1].v < 10) r = lv[i - 1].b; return r; };   // the last one
  const fz = Math.min(finalZero(lm), finalZero(lo), times[times.length - 1]);
  const ju = [jumpUp(lm), jumpUp(lo)].filter((t) => t < fz && fz - t < 3);   // the fill-up animation just before the bars empty
  let end = Math.min(fz, ...ju);
  const tk = [...ticksOf(lm), ...ticksOf(lo)].filter((t) => t > start && t < end).sort((a, b) => a - b);
  let double = null;
  const mine = ticksOf(lm).filter((t) => t > start && t < end);
  for (let i = 0; i + 5 < mine.length; i++) { const g = mine.slice(i + 1, i + 6).map((x, j) => x - mine[i + j]); if (g.filter((x) => x < 1.8).length >= 4) { double = mine[i]; break; } }
  // the result screen appears a moment after the buzzer: snap to 0:00 when the bars stop within 4 s of it
  if (double !== null && end - (double + 60) > 0 && end - (double + 60) < 4) end = double + 60;
  // Overtime counts DOWN like the game's own clock. Its last minute is triple elixir (the beat drops to a third),
  // which pins how long overtime is (2:00 in the recordings so far); without that, assume 2:00.
  let ot = 120, triple = null;
  if (double !== null && end > double + 62) {
    const after = [...ticksOf(lm), ...ticksOf(lo)].filter((t) => t > double + 61 && t < end).sort((a, b) => a - b);
    for (let i = 0; i + 4 < after.length; i++) { const g = after.slice(i + 1, i + 5).map((x, j) => x - after[i + j]).filter((x) => x > 0.3); if (g.length >= 3 && g.every((x) => x < 1.15)) { triple = after[i]; break; } }
    if (triple !== null) { const len = Math.round((triple - (double + 60) + 60) / 60) * 60; if (len >= 60 && len <= 180) ot = len; }
    // overtime ran out (no crown in it): snap the end to the buzzer like regular time
    const otEnd = double + 60 + ot;
    if (end - otEnd > 0 && end - otEnd < 4) end = otEnd;
  }
  // without a double-elixir switch (early knockout), assume the recording starts about 5.6 s into the game
  const clockAt = (t) => (double !== null ? 60 - (t - double) : 180 - 5.6 - (t - start));
  const overtimeEnded = double !== null && Math.abs(end - (double + 60 + ot)) < 1.5;   // overtime ran out: the tiebreaker decided it
  return { start, end, double, triple, ot, overtimeEnded, clockAt, ticks: tk.length };
}
export const clockText = (s0, ot = 120) => { const secsLeft = Math.round(s0); const left = Math.max(0, ot + secsLeft); return (secsLeft < 0 ? `OT ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : `${Math.floor(secsLeft / 60)}:${String(Math.floor(secsLeft % 60)).padStart(2, '0')}`); };
