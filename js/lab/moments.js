// Turns the per-frame series from analyzer.js into key moments. Pure functions, no DOM, so they are unit-tested.
// Tower damage is shown as "% of a tower" because the video shows health bars; HP is approximate (HP_EST per tower).
export const HP_EST = 4000;          // rough princess-tower health; only used to say "about N HP"
export const DMG_FRACTION = 0.35;    // ~1,400+ HP lost ...
export const DMG_WINDOW = 5;         // ... within this many seconds counts as a big hit
export const START_SKIP = 6;         // ignore the first seconds of a recording
export const GAP = 4, GAP_SECS = 6;  // elixir gap (elixir) held this long (seconds) counts as pressure

const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export { mmss };

/** Clean a tower series: fill unreadable gaps with the last value, then a 3-point median to kill one-frame blips. */
export function cleanTower(a) {
  let last = null; const f = a.map((v) => (v === null || v === undefined ? last : (last = v)));
  const first = f.find((v) => v !== null); const g = f.map((v) => (v === null ? first ?? null : v));
  if (g.every((v) => v === null)) return null;
  const m = g.map((v, i) => { const w = [g[i - 1] ?? v, v, g[i + 1] ?? v].sort((x, y) => x - y); return w[1]; });
  // a bar that never moves and sits low was mis-read; ignore it
  const mx = Math.max(...m), mn = Math.min(...m);
  if (mx < 0.25 && mx - mn < 0.1) return null;
  return m;
}
const smooth = (a, k) => a.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - k); j <= Math.min(a.length - 1, i + k); j++) { s += a[j]; c++; } return s / c; });

/** Big tower hits: a drop of >= DMG_FRACTION inside DMG_WINDOW seconds. One moment per tower per burst. */
export function damageMoments(an) {
  const out = [], dt = an.dt, win = Math.max(1, Math.round(DMG_WINDOW / dt));
  for (const key of Object.keys(an.towers)) {
    const s = cleanTower(an.towers[key]); if (!s) continue;
    const mine = key.startsWith('me');
    let i = 0;
    while (i < s.length - 1) {
      let j = Math.min(s.length - 1, i + win), best = null;
      for (let a = i; a < j; a++) for (let b = a + 1; b <= Math.min(s.length - 1, a + win); b++) { const d = s[a] - s[b]; if (d >= DMG_FRACTION && (!best || d > best.d)) best = { a, b, d }; }
      if (!best) { i++; continue; }
      // extend the burst while it keeps falling
      let b = best.b; while (b + 1 < s.length && s[b] - s[b + 1] > 0.02) b++;
      let a = best.a; while (a > 0 && s[a - 1] - s[a] > 0.02) a--;
      // health never goes back up: if the bar jumps back up soon after, the reading was wrong (emote, destroyed tower art)
      let back = false; for (let q = b + 1; q < Math.min(s.length, b + Math.round(12 / dt)); q++) if (s[q] > s[b] + 0.15) { back = true; break; }
      if (back) { i = b + 1; continue; }
      if (a * dt < START_SKIP) { i = b + 1; continue; }   // loading screen / intro, not play
      out.push({ kind: 'damage', side: mine ? 'me' : 'opp', tower: key, from: a * dt, to: b * dt, lost: s[a] - s[b], hp: Math.round(((s[a] - s[b]) * HP_EST) / 50) * 50, destroyed: s[b] < 0.04 });
      i = b + 1;
    }
  }
  return out;
}

/** Elixir gaps held for a while. gap = (your elixir - opponent's); a run where |gap| >= GAP for GAP_SECS. */
export function gapMoments(an) {
  const dt = an.dt, k = Math.max(1, Math.round(1 / dt));
  const me = smooth(an.me, k), op = smooth(an.opp, k), out = [];
  let i = 0; const need = Math.round(GAP_SECS / dt);
  while (i < me.length) {
    const sign = Math.sign(me[i] - op[i]);
    if (!sign || Math.abs(me[i] - op[i]) < GAP) { i++; continue; }
    let j = i; while (j + 1 < me.length && Math.sign(me[j + 1] - op[j + 1]) === sign && Math.abs(me[j + 1] - op[j + 1]) >= GAP - 1) j++;
    if (j - i >= need && i * dt >= START_SKIP) { let peak = 0; for (let q = i; q <= j; q++) peak = Math.max(peak, Math.abs(me[q] - op[q])); out.push({ kind: 'gap', side: sign > 0 ? 'me' : 'opp', from: i * dt, to: j * dt, peak: Math.round(peak * 10) / 10 }); }
    i = j + 1;
  }
  return out;
}

/** When was the push put together? Look back from the hit: the attacker's elixir is high while they save up,
 *  then falls as they deploy. Return the last time their elixir peaked before the hit. */
export function pushStart(an, hitFrom, attacker) {
  const dt = an.dt, e = smooth(an[attacker], 1), end = Math.floor(hitFrom / dt), from = Math.max(0, end - Math.round(30 / dt));
  let bi = from; for (let i = from; i <= end; i++) if (e[i] >= e[bi] - 0.01) bi = i;
  const t = Math.min(bi * dt, Math.max(0, hitFrom - 6));
  return { t: Math.max(0, t), elixir: e[bi] };
}

/** Everything the screen needs: moments sorted by importance, each with a lead-in time and captions. */
export function findMoments(an) {
  const list = [];
  for (const m of damageMoments(an)) {
    const attacker = m.side === 'me' ? 'opp' : 'me', ps = pushStart(an, m.from, attacker), who = m.side === 'me' ? 'Your' : 'Their';
    const sideName = m.tower.endsWith('left') ? 'left' : 'right', pct = Math.round(m.lost * 100), secs = Math.max(1, Math.round(m.to - m.from));
    const spent = Math.max(0, Math.round(ps.elixir - an[attacker][Math.min(an[attacker].length - 1, Math.round(m.from / an.dt))]));
    list.push({
      kind: 'damage', side: m.side, start: ps.t, hit: m.from, end: m.to, score: m.lost * 10 + (m.destroyed ? 2 : 0),
      title: `${who} ${sideName} tower took about ${pct}% in ${secs}s`,
      tone: m.side === 'me' ? 'bad' : 'good',
      captions: [
        { at: ps.t, text: m.side === 'me' ? `They are saving elixir (${ps.elixir.toFixed(0)} here). Watch what they build.` : `You are saving elixir (${ps.elixir.toFixed(0)} here). This is where your push comes together.`, hold: true },
        { at: Math.max(ps.t, m.from - 1.5), text: `The push reaches the ${sideName} tower. About ${spent} elixir has gone into it.`, hold: true },
        { at: m.from, text: `${who} ${sideName} tower starts losing health.` },
        { at: m.to, text: `That cost ${who.toLowerCase()} tower ~${pct}% (about ${m.hp.toLocaleString('en-US')} HP) in ${secs}s${m.destroyed ? ' — it fell' : ''}.`, hold: true },
      ],
    });
  }
  for (const m of gapMoments(an)) {
    const up = m.side === 'me' ? 'You were' : 'They were';
    list.push({
      kind: 'gap', side: m.side, start: Math.max(0, m.from - 2), hit: m.from, end: m.to, score: m.peak - GAP + 1,
      title: `${up} up to ${m.peak} elixir ahead for ${Math.round(m.to - m.from)}s`,
      tone: m.side === 'me' ? 'good' : 'bad',
      captions: [
        { at: Math.max(0, m.from - 2), text: m.side === 'me' ? 'Your elixir is climbing past theirs.' : 'Their elixir is climbing past yours.', hold: true },
        { at: m.from, text: `${up} ${GAP}+ elixir ahead from here. ${m.side === 'me' ? 'Spend it before it is wasted.' : 'Expect a push when they spend it.'}`, hold: true },
        { at: m.to, text: `The gap closes after ${Math.round(m.to - m.from)}s (peak ${m.peak}).`, hold: true },
      ],
    });
  }
  return list.sort((a, b) => b.score - a.score).slice(0, 8).sort((a, b) => a.hit - b.hit);
}
