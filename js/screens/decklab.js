// Deck lab: your decks side by side, which one is working now, and how deck shape relates to your results.
import { card, esc, pct, range, record, rangeBar, notEnough, plural } from '../ui.js';
import { deckGrid } from '../deckview.js';
import { subnav, DECK_TABS } from '../ui.js';

const shapeRows = (o) => Object.entries(o).filter(([, t]) => t.n >= 8).map(([k, t]) => `<div class="kv"><span>${esc(k)}</span><span><b class="${t.wr >= 0.55 ? 'good' : t.wr <= 0.45 ? 'bad' : ''}">${pct(t.wr)}</b> <span class="muted">${plural(t.n, 'game')}</span></span></div>`).join('') || '<p class="muted small">Not enough games in each group yet.</p>';

export function render({ data }) {
  const L = data.decklab;
  if (!L?.ready) return `<h1>Deck lab</h1>${card('', notEnough(`the deck lab (needs 20+ games; you have ${L?.n ?? 0})`))}`;
  const icons = data.icons || {};
  return `<h1>Decks</h1>${subnav(DECK_TABS, 'decklab')}<p class="muted small">Deck lab: Your decks side by side, from ${plural(L.n, 'game')}.</p>
    <section class="card hero"><h2>Verdict</h2><ul class="why" style="margin:0">${L.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></section>
    ${L.decks.map((d) => card('', `<div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><b>${esc(d.arch)}</b><span class="small">${record(d)} · ${pct(d.wr)} <span class="muted">(${d.n})</span></span></div>
      ${rangeBar(d)}<p class="muted small" style="margin:0 0 8px">${d.avg ?? '–'} avg elixir · ${d.cycle ?? '–'} cycle · range ${range(d)}${d.recent.n >= 8 ? ` · last ${d.recent.n}: ${pct(d.recent.wr)}` : ''}</p>${deckGrid(d.cards.map((n) => ({ n, l: null, f: '' })), icons, { copy: true })}`)).join('')}
    ${card('Average elixir cost', shapeRows(L.shape.elixir))}${card('Cycle speed (4 cheapest cards)', shapeRows(L.shape.cycle) + '<p class="muted small" style="margin-top:8px">Groups with 8+ games only. Deck shape is one factor among many.</p>')}`;
}
