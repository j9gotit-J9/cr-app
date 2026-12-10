// Timing: when you win most (time of day, weekday, games into a session) and what a loss does to the next game.
import { card, esc, pct, plural, heat, notEnough } from '../ui.js';

const row = (label, t, max) => `<div class="trow wide"><span class="small">${esc(label)}</span><div class="bar ${t.wr === null ? '' : t.wr >= 0.55 ? 'good' : t.wr <= 0.45 ? 'bad' : ''}"><i style="width:${t.wr === null ? 0 : Math.round(t.wr * 100)}%"></i></div><span class="small">${t.wr === null ? '–' : pct(t.wr)}<span class="muted"> ${t.n}</span></span></div>`;

export function render({ data }) {
  const t = data.timing;
  if (!t?.ready) return `<h1>Timing</h1>${card('', notEnough(`timing (needs 20+ games; you have ${t?.n ?? 0})`))}`;
  const cells = t.dowOrder.map((d, di) => `<div class="c r">${d}</div>` + t.blockOrder.map((b) => { const c = t.cells[`${di}-${b}`]; return `<div class="c" style="${heat(c?.wr ?? null, c?.n ?? 0, 6)}">${c && c.n >= 6 ? Math.round(c.wr * 100) : ''}</div>`; }).join('')).join('');
  return `<h1>Timing</h1><p class="muted small">When you play your best, from ${plural(t.n, 'game')} over ${plural(t.sessions, 'session')}.</p>
    <section class="card hero"><h2>What stands out</h2><ul class="why" style="margin:0">${t.verdicts.map((v) => `<li>${esc(v)}</li>`).join('')}</ul></section>
    ${card('Time of day', t.blockOrder.map((b) => (t.blocks[b] ? row(`${b}`, t.blocks[b]) : '')).join('') + '<p class="muted small" style="margin-top:8px">Overnight 12–5am, morning 6–11, afternoon 12–5pm, evening 6–11pm. The small number is games.</p>')}
    ${card('Week map', `<div class="grid" style="grid-template-columns:44px repeat(4,1fr)"><div class="h"></div>${t.blockOrder.map((b) => `<div class="h">${({ Overnight: 'Night', Morning: 'Morn', Afternoon: 'Aft', Evening: 'Eve' })[b]}</div>`).join('')}${cells}</div><p class="muted small" style="margin-top:8px">Win rate % per slot; grey means fewer than 6 games.</p>`)}
    ${card('Games into a session', [1, 2, 3, 4, 5, 6].map((i) => (t.bySession[i] ? row(i === 6 ? 'Game 6+' : `Game ${i}`, t.bySession[i]) : '')).join('') + '<p class="muted small" style="margin-top:8px">A session ends after a 45-minute break.</p>')}
    ${card('After losses in a row', [[0, 'After a win'], [1, 'After 1 loss'], [2, 'After 2 losses'], [3, 'After 3+ losses']].map(([k, l]) => (t.afterLoss[k] ? row(l, t.afterLoss[k]) : '')).join(''))}`;
}
