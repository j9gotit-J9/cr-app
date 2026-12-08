// Records: your best and worst moments in the saved games, with dates. Pure display of data already computed.
import { card, esc, pct, plural, prettyDate, notEnough } from '../ui.js';

export function render({ data }) {
  const r = data.records, tz = data.tz;
  if (!r) return `<h1>Records</h1>${card('', notEnough('records (the next update adds them)'))}`;
  if (r.winStreak === undefined) return `<h1>Records</h1>${card('', `<p class="muted">Needs at least 10 finished games; you have ${r.n}.</p>`)}`;
  const date = (t) => esc(prettyDate(t, tz));
  const span = (s) => (s.from && s.to && prettyDate(s.from, tz) !== prettyDate(s.to, tz) ? `${date(s.from)} to ${date(s.to)}` : date(s.from));
  const tile = (label, big, sub, cls = '') => `<div class="card"><h2>${esc(label)}</h2><div class="mid ${cls}">${big}</div><div class="muted small">${sub}</div></div>`;
  const cur = data.results?.streaks?.current;
  return `<h1>Records</h1>
    <p class="muted small" style="margin:-6px 2px 10px">From ${plural(r.n, 'saved game')} over ${plural(r.days, 'day')}. The game only keeps recent battles, so these cover what this app has seen.</p>
    <div class="row">${tile('Win streak', r.winStreak.n, span(r.winStreak), 'good')}${tile('Loss streak', r.lossStreak.n, span(r.lossStreak), 'bad')}</div>
    ${typeof cur === 'number' && cur !== 0 ? card('Right now', `<p class="insight">You are on a <b class="${cur > 0 ? 'good' : 'bad'}">${Math.abs(cur)}-game ${cur > 0 ? 'win' : 'loss'} streak</b>${cur > 0 && cur === r.winStreak.n ? ' — your longest ever' : cur < 0 && -cur === r.lossStreak.n ? ' — your longest ever' : ''}.</p>`) : ''}
    ${r.bestDay ? card('Best and worst days', `<p><b class="good">Best:</b> ${date(r.bestDay.t)}, ${r.bestDay.w}–${r.bestDay.l} (${pct(r.bestDay.wr)}).</p>${r.worstDay && r.worstDay.day !== r.bestDay.day ? `<p><b class="bad">Worst:</b> ${date(r.worstDay.t)}, ${r.worstDay.w}–${r.worstDay.l} (${pct(r.worstDay.wr)}).</p>` : ''}<p class="muted small">Only days with ${r.minDayGames}+ games count, so one lucky game does not set a record.</p>`) : ''}
    ${card('Volume', `<p>Most games in a day: <b>${r.busiestDay.n}</b> (${date(r.busiestDay.t)}).</p><p>Most wins in a day: <b>${r.mostWinsDay.w}</b> (${date(r.mostWinsDay.t)}).</p>${r.longestSession ? `<p>Longest session: <b>${plural(r.longestSession.n, 'game')}</b> in a row (${r.longestSession.w} wins), on ${date(r.longestSession.from)}.</p>` : ''}`)}
    ${r.peak ? card('Peak trophies', `<div class="mid">${r.peak.trophies.toLocaleString('en-US')}</div><div class="muted small">${date(r.peak.t)}</div>`) : ''}`;
}
