// Sessions: every playing session (a 30-minute break starts a new one) and a "stop rule" simulator:
// what your trophies would have been if you had stopped each session after N losses in a row.
import { card, esc, pct, plural, prettyDate, notEnough, info } from '../ui.js';
import { trophyDeltas } from './calendar.js';

export function sessionsOf(curve) {
  const d = trophyDeltas(curve), by = new Map();
  for (const c of curve) { if (!by.has(c.session)) by.set(c.session, []); by.get(c.session).push({ ...c, d: d[c.t] ?? 0 }); }
  return [...by.values()].map((g) => {
    let run = 0, endRun = 0; for (const c of g) { run = c.result === 'loss' ? run + 1 : 0; } endRun = run;
    const w = g.filter((c) => c.result === 'win').length, l = g.filter((c) => c.result === 'loss').length;
    return { from: g[0].t, to: g[g.length - 1].t, games: g, n: g.length, w, l, wr: w + l ? w / (w + l) : null, delta: g.reduce((a, c) => a + c.d, 0), endLossRun: endRun };
  });
}
/** Trophies kept by stopping each session after `n` losses in a row (positive = the rule would have saved trophies). */
export function stopRule(sessions, n) {
  let saved = 0, cut = 0, hit = 0;
  for (const s of sessions) {
    let run = 0, stopAt = -1;
    for (let i = 0; i < s.games.length; i++) { run = s.games[i].result === 'loss' ? run + 1 : 0; if (run >= n) { stopAt = i; break; } }
    if (stopAt < 0 || stopAt === s.games.length - 1) continue;
    const rest = s.games.slice(stopAt + 1); hit++; cut += rest.length; saved -= rest.reduce((a, c) => a + c.d, 0);
  }
  return { n, saved, cut, sessions: hit };
}

export function render({ data }) {
  const curve = data.results?.curve || [];
  if (curve.length < 10) return `<h1>Sessions</h1>${card('', notEnough('sessions'))}`;
  const ss = sessionsOf(curve), tz = data.tz, rules = [2, 3, 4].map((n) => stopRule(ss, n));
  const best = rules.filter((r) => r.sessions >= 3).sort((a, b) => b.saved - a.saved)[0];
  const endedBad = ss.filter((s) => s.endLossRun >= 2).length;
  const fmt = (x) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(x));
  return `<h1>Sessions</h1><p class="muted small">${plural(ss.length, 'session')}, ${(curve.length / ss.length).toFixed(1)} games each on average.</p>
    <section class="card hero"><h2>Stop rule</h2>${best && best.saved > 0
      ? `<p class="insight">If you had stopped each session after <b>${best.n} losses in a row</b>, you would have kept about <b class="good">${best.saved} more trophies</b> and skipped ${plural(best.cut, 'game')} across ${plural(best.sessions, 'session')}.</p>`
      : '<p class="insight">Stopping after a run of losses would not have saved you trophies: you tend to recover. No stop rule needed.</p>'}
      ${rules.map((r) => `<div class="kv"><span>Stop after ${r.n} losses in a row</span><b class="${r.saved > 0 ? 'good' : r.saved < 0 ? 'bad' : ''}">${r.saved > 0 ? '+' : ''}${r.saved} trophies</b></div>`).join('')}
      <p class="muted small" style="margin:8px 0 0">${endedBad} of your sessions ended on 2+ losses in a row.</p></section>
    ${card('Recent sessions', ss.slice().reverse().slice(0, 15).map((s) => `<div class="srow"><div><b>${esc(prettyDate(s.from, tz))}</b> <span class="muted small">${fmt(s.from)}</span><div class="sdots">${s.games.map((c) => `<i class="${c.result === 'win' ? 'w' : c.result === 'loss' ? 'l' : 'd'}"></i>`).join('')}</div></div><div style="text-align:right"><b>${s.w}–${s.l}</b><div class="small ${s.delta > 0 ? 'good' : s.delta < 0 ? 'bad' : 'muted'}">${s.delta > 0 ? '+' : ''}${s.delta}</div></div></div>`).join(''))}
    ${info('A session ends after a 30-minute break. Trophy changes come from your saved trophy readings; jumps over 100 (switching between Trophy Road and Ranked) are ignored. The stop rule replays your real sessions and removes the games after the losing run, so it assumes those games would not have been played at all.')}`;
}
