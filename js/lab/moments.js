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


// ---- Pushes, defences and counters (from elixir spending + whether a tower then lost health) ----
export const PUSH_SPEND = 6, PUSH_WINDOW = 8, QUIET = 0.08, COUNTER_SPEND = 5;
const spentBetween = (e, a, b) => { let s = 0; for (let i = Math.max(1, a); i <= Math.min(e.length - 1, b); i++) s += Math.max(0, e[i - 1] - e[i]); return s; };
const biggestStep = (e, a, b) => { let m = 0; for (let i = Math.max(1, a); i <= Math.min(e.length - 1, b); i++) m = Math.max(m, e[i - 1] - e[i]); return m; };
const lossBetween = (an, who, a, b) => { // largest health lost by any of that side's princess towers in [a,b] frames
  let worst = 0;
  for (const key of Object.keys(an.towers)) if (key.startsWith(who)) { const s = cleanTower(an.towers[key]); if (!s) continue; const hi = Math.max(...s.slice(a, Math.min(s.length, b + 1))); const lo = Math.min(...s.slice(a, Math.min(s.length, b + 1))); worst = Math.max(worst, hi - lo); }
  return worst;
};
/** Bursts of spending by one side: >= PUSH_SPEND elixir spent inside PUSH_WINDOW seconds. -> [{from,to,spent}] */
export function spendBursts(an, who) {
  const dt = an.dt, e = smooth(an[who], 0), w = Math.round(PUSH_WINDOW / dt), out = [];
  let i = Math.round(START_SKIP / dt);
  while (i < e.length - 1) {
    const sp = spentBetween(e, i, i + w);
    if (sp >= PUSH_SPEND) { let j = i + w; while (j + 1 < e.length && spentBetween(e, j - w + 1, j + 1) >= PUSH_SPEND - 1) j++; out.push({ from: i * dt, to: j * dt, spent: Math.round(spentBetween(e, i, j)) }); i = j + Math.round(4 / dt); } else i++;
  }
  return out;
}
/** Defended pushes and counter-pushes. */
export function exchangeMoments(an, hits) {
  const dt = an.dt, out = [], f = (t) => Math.round(t / dt);
  const near = (a, b) => hits.some((h) => a < h.to + 4 && b > h.from - 12);   // already explained as a tower hit
  for (const [att, def] of [['opp', 'me'], ['me', 'opp']]) {
    for (const b of spendBursts(an, att)) {
      if (near(b.from, b.to)) continue;
      const dmg = lossBetween(an, def, f(b.from), f(b.to + 8)); if (dmg >= QUIET) continue;
      // did the defender hit back soon after, and did it land?
      const cs = spentBetween(smooth(an[def], 0), f(b.to), f(b.to + 10)), cdmg = lossBetween(an, att, f(b.to), f(b.to + 16));
      const countered = cs >= COUNTER_SPEND && cdmg >= 0.12;
      const mine = att === 'me';
      const ds = spentBetween(smooth(an[def], 0), f(b.from), f(b.to + 4));      // what the defender spent meanwhile
      const one = biggestStep(smooth(an[def], 0), f(b.from), f(b.to + 4));       // their single biggest play
      let kind, title, tone, caps;
      const when = Math.max(0, b.from - 1.5);
      if (!mine && countered) {
        kind = 'counter'; tone = 'good'; title = `You defended their ${b.spent}-elixir push, then countered`;
        caps = [{ at: when, text: `They spend about ${b.spent} elixir on a push.`, hold: true }, { at: b.to, text: 'You defend it with no tower damage, which leaves you ahead on elixir.', hold: true }, { at: b.to + 2, text: `You counter-push straight away and take about ${Math.round(cdmg * 100)}% off their tower. Defending first, then punishing, is the pattern to repeat.`, hold: true }];
      } else if (!mine && one >= 2 && ds <= one + 1.5 && b.spent >= one + 4) {
        kind = 'oneplay'; tone = 'good'; title = `One ~${Math.round(one)}-elixir play of yours stopped their ${b.spent}-elixir push`;
        caps = [{ at: when, text: `They commit about ${b.spent} elixir to a push.`, hold: true }, { at: b.to - 1, text: `You answer with a single ~${Math.round(one)}-elixir play and nothing reaches your tower. That is the best trade in the game: one card for a whole push. (Cost-based: I can see the elixir, not which card it was.)`, hold: true }];
      } else if (!mine && ds <= b.spent - 4) {
        kind = 'hardcounter'; tone = 'good'; title = `You stopped their ${b.spent}-elixir push for about ${Math.round(ds)}`;
        caps = [{ at: when, text: `They commit about ${b.spent} elixir to a push.`, hold: true }, { at: b.to, text: `You stop it for about ${Math.round(ds)} elixir, so you gain roughly ${Math.round(b.spent - ds)} elixir on the exchange. Cheap answers to big pushes are how you build a lead.`, hold: true }];
      } else if (!mine) {
        kind = 'defended'; tone = 'good'; title = `You fully defended their ${b.spent}-elixir push`;
        caps = [{ at: when, text: `They spend about ${b.spent} elixir on a push.`, hold: true }, { at: b.to, text: 'No damage reached your towers. They are now low on elixir: this is the moment to counter-push, because they cannot defend at full strength.', hold: true }];
      } else if (countered) {
        kind = 'countered'; tone = 'bad'; title = `Your ${b.spent}-elixir push was defended, then they countered`;
        caps = [{ at: when, text: `You spend about ${b.spent} elixir on a push.`, hold: true }, { at: b.to, text: 'They defend it cleanly. Your elixir is low and their counter is coming.', hold: true }, { at: b.to + 2, text: `Their counter takes about ${Math.round(cdmg * 100)}% off your tower. Next time, hold back one defender or send a smaller push when their key cards are ready.`, hold: true }];
      } else if (mine && one >= 2 && ds <= one + 1.5 && b.spent >= one + 4) {
        kind = 'oneplaylost'; tone = 'bad'; title = `One ~${Math.round(one)}-elixir play stopped your ${b.spent}-elixir push`;
        caps = [{ at: when, text: `You commit about ${b.spent} elixir to a push.`, hold: true }, { at: b.to - 1, text: `They stop all of it with a single ~${Math.round(one)}-elixir play, a swing of about ${Math.round(b.spent - one)} elixir to them. Next time bait that answer out first, or push in the lane where it is not ready. (Cost-based: card not identified.)`, hold: true }];
      } else if (mine && ds <= b.spent - 4) {
        kind = 'outcountered'; tone = 'bad'; title = `Your ${b.spent}-elixir push was stopped for about ${Math.round(ds)}`;
        caps = [{ at: when, text: `You commit about ${b.spent} elixir to a push.`, hold: true }, { at: b.to, text: `They stop it for about ${Math.round(ds)} elixir and gain roughly ${Math.round(b.spent - ds)}. You lost the elixir trade even though no tower fell. Add support only if they are low on elixir, otherwise wait.`, hold: true }];
      } else {
        kind = 'wasted'; tone = 'bad'; title = `Your ${b.spent}-elixir push did no damage`;
        caps = [{ at: when, text: `You spend about ${b.spent} elixir on a push.`, hold: true }, { at: b.to, text: 'It was defended without losing a tower. Pushes into a fully ready defence rarely work. Wait until they spend elixir elsewhere, or add support for a few more seconds.', hold: true }];
      }
      out.push({ kind, side: mine ? 'me' : 'opp', start: when, hit: b.from, end: b.to + (countered ? 6 : 1), score: 1.5 + b.spent * 0.25 + (countered ? 1.5 : 0), title, tone, captions: caps });
    }
  }
  return out;
}

/** Fast tower trades: you lose health on a tower and take some back within TRADE_SECS. Merged into one moment. */
export const TRADE_SECS = 10;
export function mergeTrades(list) {
  const dmg = list.filter((m) => m.kind === 'damage').sort((a, b) => a.hit - b.hit), used = new Set();
  for (let i = 0; i < dmg.length; i++) for (let j = i + 1; j < dmg.length; j++) {
    const a = dmg[i], b = dmg[j];
    if (used.has(a) || used.has(b) || a.side === b.side || b.hit - a.end > TRADE_SECS) continue;
    const mine = a.side === 'me' ? a : b, theirs = a.side === 'me' ? b : a, lost = Math.round(mine.lost * 100), took = Math.round(theirs.lost * 100);
    const ahead = took > lost + 5 ? 'you came out ahead' : lost > took + 5 ? 'they came out ahead' : 'it was an even trade';
    used.add(a); used.add(b);
    const first = a, second = b, pctOf = (m) => Math.round(m.lost * 100);
    list.push({
      kind: 'trade', side: 'both', start: Math.min(a.start, b.start), hit: first.hit, end: Math.max(a.end, b.end), score: a.score + b.score + 1,
      title: `Tower trade: you lost ~${lost}%, they lost ~${took}% within ${Math.max(1, Math.round(Math.max(a.end, b.end) - first.hit))}s`,
      tone: took >= lost ? 'good' : 'bad',
      captions: [
        { at: Math.min(a.start, b.start), text: 'Both sides are building a push at once. Whoever defends less loses more tower.', hold: true },
        { at: first.hit, text: `${first.side === 'me' ? 'Your' : 'Their'} tower is hit first (~${pctOf(first)}%).`, hold: true },
        { at: second.hit, text: `${second.side === 'me' ? 'Your' : 'Their'} tower answers with ~${pctOf(second)}%.` },
        { at: Math.max(a.end, b.end), text: `Net: you lost ~${lost}% and they lost ~${took}%, so ${ahead}. ${took >= lost ? 'Trading towers while ahead on damage is fine.' : 'If you are behind in a trade, defend first instead of racing.'}`, hold: true },
      ],
    });
  }
  for (const m of used) list.splice(list.indexOf(m), 1);
  return list;
}

/** Everything the screen needs: moments sorted by importance, each with a lead-in time and captions. */
export function findMoments(an) {
  const list = [];
  for (const m of damageMoments(an)) {
    const attacker = m.side === 'me' ? 'opp' : 'me', ps = pushStart(an, m.from, attacker), who = m.side === 'me' ? 'Your' : 'Their';
    const sideName = m.tower.endsWith('left') ? 'left' : 'right', pct = Math.round(m.lost * 100), secs = Math.max(1, Math.round(m.to - m.from));
    const spent = Math.max(0, Math.round(ps.elixir - an[attacker][Math.min(an[attacker].length - 1, Math.round(m.from / an.dt))]));
    list.push({
      kind: 'damage', side: m.side, lost: m.lost, start: ps.t, hit: m.from, end: m.to, score: m.lost * 10 + (m.destroyed ? 2 : 0),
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
    const foe = m.side === 'me' ? 'opp' : 'me', f0 = Math.round(m.from / an.dt), f1 = Math.round((m.to + 10) / an.dt);
    const cashed = lossBetween(an, foe, f0, f1), took = Math.round(cashed * 100);
    const kind = cashed >= 0.15 ? (m.side === 'me' ? 'cashed' : 'cashedby') : (m.side === 'me' ? 'leadwasted' : 'leadheld');
    const verdict = { cashed: `You turned the lead into about ${took}% off their tower. That is how an elixir lead should be used.`, leadwasted: 'No tower took real damage while you were ahead. A lead only matters if you spend it: add to a push or open a second lane.', cashedby: `They turned that lead into about ${took}% off your tower. When they are well ahead, defend and wait for the lead to shrink.`, leadheld: 'They had the lead but no tower took real damage. You defended well while behind.' }[kind];
    list.push({
      kind, side: m.side, start: Math.max(0, m.from - 2), hit: m.from, end: m.to, score: m.peak - GAP + 1,
      title: `${up} up to ${m.peak} elixir ahead for ${Math.round(m.to - m.from)}s${{ cashed: ' and cashed it in', leadwasted: ' and did not use it', cashedby: ' and used it', leadheld: ' but you held' }[kind]}`,
      tone: kind === 'cashed' || kind === 'leadheld' ? 'good' : 'bad',
      captions: [
        { at: Math.max(0, m.from - 2), text: m.side === 'me' ? 'Your elixir is climbing past theirs.' : 'Their elixir is climbing past yours.', hold: true },
        { at: m.from, text: `${up} ${GAP}+ elixir ahead from here. ${m.side === 'me' ? 'Spend it before it is wasted.' : 'Expect a push when they spend it.'}`, hold: true },
        { at: m.to, text: `The gap closes after ${Math.round(m.to - m.from)}s (peak ${m.peak}). ${verdict}`, hold: true },
      ],
    });
  }
  mergeTrades(list);
  const hits = list.filter((m) => m.kind === 'damage' || m.kind === 'trade');
  for (const m of exchangeMoments(an, hits)) if (!list.some((o) => Math.abs(o.hit - m.hit) < 6)) list.push(m);
  return list.sort((a, b) => b.score - a.score).slice(0, 10).sort((a, b) => a.hit - b.hit);
}
