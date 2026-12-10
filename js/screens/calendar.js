// Calendar: every day you played, coloured by win rate; tap a day for its games. Also serves #/day/YYYY-MM-DD.
import { card, esc, pct, record, plural, heat, dayKey, back, prettyDate, notEnough } from '../ui.js';

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export function trophyDeltas(curve) {
  const out = {};
  for (let i = 1; i < curve.length; i++) { const a = curve[i - 1].trophies, b = curve[i].trophies; if (typeof a === 'number' && typeof b === 'number' && Math.abs(b - a) < 100) out[curve[i].t] = b - a; }
  return out;
}

function month(y, m, byDay, today) {
  const first = new Date(Date.UTC(y, m - 1, 1)), days = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = (first.getUTCDay() + 6) % 7;
  const cells = [...Array(lead)].map(() => '<span></span>');
  for (let d = 1; d <= days; d++) {
    const k = iso(y, m, d), t = byDay[k];
    cells.push(t ? `<a class="cd" href="#/day/${k}" style="${heat(t.wr, t.n, 3)}" aria-label="${k}: ${record(t)}"><b>${d}</b><i>${t.n}</i></a>` : `<span class="cd empty${k === today ? ' today' : ''}"><b>${d}</b></span>`);
  }
  return `<div class="cal">${DOW.map((x) => `<span class="h">${x}</span>`).join('')}${cells.join('')}</div>`;
}

function day(data, k) {
  const tz = data.tz, t = data.results?.byDay?.[k], ms = (data.matches || []).filter((m) => dayKey(m.t, tz) === k), deltas = trophyDeltas(data.results?.curve || []);
  const games = (data.results?.curve || []).filter((c) => dayKey(c.t, tz) === k);
  const td = games.reduce((a, c) => a + (deltas[c.t] ?? 0), 0);
  const fmt = (x) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(x));
  return `${back('#/calendar', 'Calendar')}<h1>${esc(new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(k + 'T12:00:00Z')))}</h1>
    ${t ? `<div class="stats three"><div class="stat"><div class="k">Record</div><div class="v">${record(t)}</div></div><div class="stat"><div class="k">Win rate</div><div class="v">${pct(t.wr)}</div></div><div class="stat"><div class="k">Trophies</div><div class="v ${td > 0 ? 'good' : td < 0 ? 'bad' : ''}">${td > 0 ? '+' : ''}${td}</div></div></div>` : card('', '<p class="muted">No games saved on this day.</p>')}
    ${ms.length ? card('Games', ms.map((m) => `<a class="mrow" href="#/match/${encodeURIComponent(m.id)}"><b class="${m.result === 'win' ? 'good' : m.result === 'loss' ? 'bad' : 'warn'}">${m.result === 'win' ? 'Win' : m.result === 'loss' ? 'Loss' : 'Draw'} ${m.score?.[0]}–${m.score?.[1]}</b><span class="muted small">vs ${esc(m.opp?.arch || '')}</span><span class="muted small">${fmt(m.t)}${deltas[m.t] !== undefined ? ` · ${deltas[m.t] > 0 ? '+' : ''}${deltas[m.t]}` : ''}</span></a>`).join('')) : t ? card('', '<p class="muted small" style="margin:0">Game details are only kept for your most recent 150 games.</p>') : ''}`;
}

export function render({ data, route, arg }) {
  if (route === 'day' && arg) return day(data, arg);
  const byDay = data.results?.byDay || {}, keys = Object.keys(byDay).sort();
  if (!keys.length) return `<h1>Calendar</h1>${card('', notEnough('a calendar'))}`;
  const today = dayKey(new Date().toISOString(), data.tz);
  const [ly, lm] = keys[keys.length - 1].split('-').map(Number), [fy, fm] = keys[0].split('-').map(Number);
  const months = []; let y = ly, m = lm;
  while ((y > fy || (y === fy && m >= fm)) && months.length < 6) { months.push([y, m]); m--; if (!m) { m = 12; y--; } }
  const played = keys.length, good = keys.filter((k) => byDay[k].wr !== null && byDay[k].wr > 0.5).length;
  return `<h1>Calendar</h1><p class="muted small">${plural(played, 'day')} played · ${good} winning ${good === 1 ? 'day' : 'days'}. Tap a day for its games.</p>
    ${months.map(([yy, mm]) => card(new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(yy, mm - 1, 15))), month(yy, mm, byDay, today))).join('')}
    <p class="muted small" style="margin:0 4px 14px">Green = more wins than losses, red = more losses. The small number is games played. Days with fewer than 3 games stay grey.</p>`;
}
