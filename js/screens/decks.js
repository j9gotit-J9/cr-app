// Decks: win rate per deck, per-card results, and card-pair/trio synergy.
import { card, esc, pct, range, record, rangeBar, notEnough } from '../ui.js';

const chip = (n) => `<span class="chip">${esc(n)}</span>`;

function deckCard(d) {
  const best = Object.entries(d.vsArchetype).filter(([, t]) => t.n >= 5).sort((a, b) => b[1].wr - a[1].wr);
  const note = best.length >= 2
    ? `<p class="small" style="margin:8px 0 0">Best vs <b>${esc(best[0][0])}</b> (${pct(best[0][1].wr)}, ${best[0][1].n}), worst vs <b>${esc(best[best.length - 1][0])}</b> (${pct(best[best.length - 1][1].wr)}, ${best[best.length - 1][1].n}).</p>`
    : '<p class="muted small" style="margin:8px 0 0">Not enough games per deck type yet to compare.</p>';
  return card('', `<div class="top" style="display:flex;justify-content:space-between;gap:10px"><b>${esc(d.archetype)}</b><span class="small">${record(d)} · ${pct(d.wr)} <span class="muted">(${d.n})</span></span></div>
    ${rangeBar(d)}<p class="muted small" style="margin:2px 0 6px">${d.avgElixir ?? '–'} avg elixir · ${d.cycleCost ?? '–'} cycle · range ${range(d)}${d.n < 8 ? ' · <b class="warn">few games</b>' : ''}</p>
    <div>${d.cards.map(chip).join('')}</div>${note}`);
}

function comboRows(rows, empty) {
  return rows.length ? rows.map((r) => `<div class="crow"><div class="top"><b>${esc(r.name)}</b><span class="small">${record(r)} · ${pct(r.wr)} <span class="muted">(${r.n})</span></span></div>${rangeBar(r)}</div>`).join('') : notEnough(empty);
}

export function render({ data }) {
  const d = data.decks;
  if (!d || !d.sample) return `<h1>Decks</h1>${card('', notEnough('decks'))}`;
  const up = d.byCard.filter((r) => (r.vsOverall ?? 0) > 0).sort((a, b) => b.vsOverall - a.vsOverall).slice(0, 5);
  const down = d.byCard.filter((r) => (r.vsOverall ?? 0) < 0).sort((a, b) => a.vsOverall - b.vsOverall).slice(0, 5);
  const row = (r) => `<div class="crow"><div class="top"><b>${esc(r.name)}</b><span class="small ${r.vsOverall >= 0 ? 'good' : 'bad'}">${r.vsOverall >= 0 ? '+' : ''}${(r.vsOverall * 100).toFixed(0)} pts <span class="muted">(${r.n} games)</span></span></div></div>`;
  const s = d.synergy;
  return `<h1>Decks</h1>
    <p class="muted small" style="margin:-6px 2px 10px">${d.sample} ${esc(data.scope?.name ?? '')} games. Same 8 cards = same deck.</p>
    ${d.decks.length ? d.decks.slice(0, 6).map(deckCard).join('') : card('', notEnough('decks'))}
    ${card('Cards in your decks vs your average', `<p class="insight">How your win rate changes in games where a card was in your deck. Cards that travel together share credit, so treat small gaps as noise.</p>
      <h2>Higher than average</h2>${up.length ? up.map(row).join('') : notEnough('cards above average')}
      <h2 style="margin-top:12px">Lower than average</h2>${down.length ? down.map(row).join('') : notEnough('cards below average')}`)}
    ${card('Your best card pairs', comboRows(s.myBestPairs.slice(0, 6), 'pairs (needs ' + d.minGames + '+ games together)'))}
    ${card('Pairs that beat you', `<p class="insight">Card pairs in opponent decks where you win least. A pair needs ${d.minGames}+ games to appear.</p>${comboRows(s.oppPairsBeatingMe.slice(0, 6), 'opponent pairs')}`)}
    ${card('Trios that beat you', comboRows(s.oppTriosBeatingMe.slice(0, 4), 'opponent trios'))}`;
}
