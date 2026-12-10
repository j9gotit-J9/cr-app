// Decks: win rate per deck, per-card results, and card-pair/trio synergy.
import { radar, synergyMatrix } from '../charts.js';
import { deckGrid } from '../deckview.js';
import { subnav, DECK_TABS } from '../ui.js';
import { card, esc, pct, range, record, rangeBar, notEnough, cardImg, plural } from '../ui.js';

let ICONS = {};

function deckCard(d) {
  const best = Object.entries(d.vsArchetype).filter(([, t]) => t.n >= 5).sort((a, b) => b[1].wr - a[1].wr);
  const note = best.length >= 2
    ? `<p class="small" style="margin:8px 0 0">Best vs <b>${esc(best[0][0])}</b> (${pct(best[0][1].wr)}, ${best[0][1].n}), worst vs <b>${esc(best[best.length - 1][0])}</b> (${pct(best[best.length - 1][1].wr)}, ${best[best.length - 1][1].n}).</p>`
    : '<p class="muted small" style="margin:8px 0 0">Not enough games per deck type yet to compare.</p>';
  return card('', `<div class="top" style="display:flex;justify-content:space-between;gap:10px"><b>${esc(d.archetype)}</b><span class="small">${record(d)} · ${pct(d.wr)} <span class="muted">(${d.n})</span></span></div>
    ${rangeBar(d)}<p class="muted small" style="margin:2px 0 6px">${d.avgElixir ?? '–'} avg elixir · ${d.cycleCost ?? '–'} cycle · range ${range(d)}${d.n < 8 ? ' · <b class="warn">few games</b>' : ''}</p>
    ${deckGrid(d.slots?.length ? d.slots : d.cards.map((n) => ({ n, l: null, f: '' })), ICONS, { copy: true })}${note}`);
}

function comboRows(rows, empty) {
  return rows.length ? rows.map((r) => `<div class="crow"><div class="top"><b>${esc(r.name)}</b><span class="small">${record(r)} · ${pct(r.wr)} <span class="muted">(${r.n})</span></span></div>${rangeBar(r)}</div>`).join('') : notEnough(empty);
}

export function render({ data }) {
  const d = data.decks;
  ICONS = data.icons || {};
  if (!d || !d.sample) return `<h1>Decks</h1>${card('', notEnough('decks'))}`;
  const up = d.byCard.filter((r) => (r.vsOverall ?? 0) > 0).sort((a, b) => b.vsOverall - a.vsOverall).slice(0, 5);
  const down = d.byCard.filter((r) => (r.vsOverall ?? 0) < 0).sort((a, b) => a.vsOverall - b.vsOverall).slice(0, 5);
  const row = (r) => `<div class="crow"><div class="top"><b class="nm">${cardImg(r.name, data.icons)}${esc(r.name)}</b><span class="small ${r.vsOverall >= 0 ? 'good' : 'bad'}">${r.vsOverall >= 0 ? '+' : ''}${(r.vsOverall * 100).toFixed(0)} pts <span class="muted">(${plural(r.n, 'game')})</span></span></div></div>`;
  const s = d.synergy;
  return `<h1>Decks</h1>${subnav(DECK_TABS, 'decks')}
    <p class="muted small">${d.sample} ${esc(data.scope?.name ?? '')} games. Same 8 cards = same deck.</p>
    ${profile(d.decks[0])}
    ${d.decks.length ? d.decks.slice(0, 6).map(deckCard).join('') : card('', notEnough('decks'))}
    ${card('Cards in your decks vs your average', `<p class="insight">How your win rate changes in games where a card was in your deck. Cards that travel together share credit, so treat small gaps as noise.</p>
      <h2>Higher than average</h2>${up.length ? up.map(row).join('') : notEnough('cards above average')}
      <h2 style="margin-top:12px">Lower than average</h2>${down.length ? down.map(row).join('') : notEnough('cards below average')}`)}
    ${matrix(d.synergyMatrix, d.minGames)}
    ${card('Your best card pairs', comboRows(s.myBestPairs.slice(0, 6), 'pairs (needs ' + d.minGames + '+ games together)'))}
    ${card('Pairs that beat you', `<p class="insight">Card pairs in opponent decks where you win least. A pair needs ${d.minGames}+ games to appear.</p>${comboRows(s.oppPairsBeatingMe.slice(0, 6), 'opponent pairs')}`)}
    ${card('Trios that beat you', comboRows(s.oppTriosBeatingMe.slice(0, 4), 'opponent trios'))}`;
}

function profile(deck) {
  const svg = deck && radar(deck.vsArchetype);
  if (!svg) return '';
  const ax = Object.entries(deck.vsArchetype).filter(([, t]) => t.n >= 3 && t.wr !== null).sort((a, b) => b[1].wr - a[1].wr);
  return card(`Profile: ${deck.archetype} (your most-played deck)`, `<p class="insight">Strongest against <b>${esc(ax[0][0])}</b> (${pct(ax[0][1].wr)}), weakest against <b>${esc(ax[ax.length - 1][0])}</b> (${pct(ax[ax.length - 1][1].wr)}).</p>${svg}<p class="muted small">Each corner is an opponent deck type. The dashed ring is 50%: points outside it are matchups you win. Numbers are win rate and games.</p>`);
}

function matrix(m, minN) {
  const svg = synergyMatrix(m, minN);
  if (!svg) return '';
  const cs = Object.entries(m.cells).filter(([k, t]) => { const [i, j] = k.split('-'); return i !== j && t.n >= minN && t.wr !== null; });
  const sorted = cs.sort((a, b) => b[1].wr - a[1].wr);
  const nm = (k) => k.split('-').map((x) => m.cards[+x]).join(' + ');
  const ins = sorted.length >= 2 ? `Best pair here: <b>${esc(nm(sorted[0][0]))}</b> (${pct(sorted[0][1].wr)}, ${plural(sorted[0][1].n, 'game')}); weakest: <b>${esc(nm(sorted[sorted.length - 1][0]))}</b> (${pct(sorted[sorted.length - 1][1].wr)}, ${sorted[sorted.length - 1][1].n}).` : 'Not enough games with each pair together yet.';
  return card('Card pairs, your top 8', `<p class="insight">${ins}</p>${svg}<p class="muted small">Win % when both cards were in your deck. Pairs from the same deck often share the same games, so small differences are noise. Blank = under ${plural(minN, 'game')}.</p>`);
}
