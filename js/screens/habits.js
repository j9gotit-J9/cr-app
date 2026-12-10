// Habits: five play habits graded A-F, each with what it costs you and one thing to change.
import { card, esc, notEnough, plural, info } from '../ui.js';

const tone = (g) => (g === 'A' || g === 'B' ? 'good' : g === 'C' ? 'warn' : 'bad');
const badge = (g, big = false) => `<span class="grade ${tone(g)}${big ? ' big' : ''}">${esc(g)}</span>`;

export function render({ data }) {
  const h = data.habits;
  if (!h?.ready) return `<h1>Habits</h1>${card('', notEnough(`habits (needs 30+ games; you have ${h?.n ?? 0})`))}`;
  const focus = h.habits.find((x) => x.key === h.focus);
  return `<h1>Habits</h1><p class="muted small">Five habits graded from ${plural(h.n, 'game')}. You are compared with yourself: a grade drops when the habit costs you wins.</p>
    <section class="card hero"><div style="display:flex;gap:16px;align-items:center">${badge(h.overall, true)}<div><h2 style="margin:0 0 4px">Overall</h2><p class="insight" style="margin:0">${focus ? `Work on <b>${esc(focus.title.toLowerCase())}</b> first: it is your weakest habit.` : 'No habit is clearly costing you games. Keep it up.'}</p></div></div></section>
    ${h.habits.map((x) => `<section class="card${x.key === h.focus ? ' focus' : ''}"><div style="display:flex;gap:14px;align-items:flex-start">${badge(x.grade)}<div style="flex:1;min-width:0"><h3>${esc(x.title)}</h3><p class="small muted" style="margin:0 0 6px">${esc(x.stat)}</p><p class="small" style="margin:0 0 6px">${esc(x.impact)}</p><p class="small" style="margin:0"><b>Try:</b> ${esc(x.fix)}</p></div></div></section>`).join('')}
    ${info('A = the habit costs you nothing; F = it clearly costs you wins. A session ends after a 30-minute break. Leaking elixir can be a result of falling behind as well as a cause, so treat that grade as a warning sign.')}`;
}
