// Playbook: a plan for each deck type you face, built from your own results. Opponent names are never used.
import { card, esc, pct, range, record, rangeBar, notEnough, plural, dots, back, cardLink, subnav, MATCHUP_TABS, groupSame } from '../ui.js';
import { deckGrid } from '../deckview.js';
import { heatmap } from './matchups.js';

const V = { losing: ['bad', 'Losing matchup'], winning: ['good', 'Winning matchup'], even: ['', 'Even'], early: ['warn', 'Too few games'], tough: ['bad', 'Leaning against you'], good: ['good', 'Leaning your way'] };
const pill = (v) => `<span class="pill ${V[v][0]}">${V[v][1]}</span>`;

function list(rows) {
  return card('Your deck types', `<div class="list">${rows.map((r) => `<a href="#/playbook/${encodeURIComponent(r.arch)}"><span><b>${esc(r.arch)}</b><br><span class="muted small">${record(r)} · ${pct(r.wr)} · ${plural(r.n, 'game')}</span></span>${pill(r.verdict)}</a>`).join('')}</div>`);
}

function detail(r, icons) {
  const mine = r.bestDeck ? deckGrid(r.bestDeck.cards.map((n) => ({ n, l: null, f: '' })), icons, { copy: true }) : '';
  return `${back('#/playbook', 'Playbook')}<h1>vs ${esc(r.arch)}</h1>
    <section class="card hero"><div class="row" style="align-items:flex-end"><div><div class="big ${V[r.verdict][0]}">${pct(r.wr)}</div><div class="muted small">${record(r)} · ${plural(r.n, 'game')}</div></div><div style="text-align:right">${pill(r.verdict)}${r.trend !== null ? `<div class="small ${r.trend >= 0 ? 'good' : 'bad'}" style="margin-top:8px">${r.trend >= 0 ? '+' : ''}${r.trend} pts vs earlier</div>` : ''}</div></div>
      ${rangeBar(r)}<p class="muted small" style="margin:0">Plausible range ${range(r)}.</p>${dots(r.recent)}</section>
    ${card('Your plan', `<ul class="why">${r.plan.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`)}
    ${r.hurts.length ? card('Cards that hurt you', groupSame(r.hurts).map((g) => `<div class="kv"><span>${g.items.map((h) => cardLink(h.name, `<b style="color:var(--text)">${esc(h.name)}</b>`)).join(' + ')}${g.items.length > 1 ? '<br><span class="muted small">always together</span>' : ''}</span><span>${record(g.items[0])} · ${pct(g.items[0].wr)} (${g.items[0].n})</span></div>`).join('')) : ''}
    ${r.bestDeck ? card('Your best deck here', `<p class="small muted">${record(r.bestDeck)} · ${pct(r.bestDeck.wr)} over ${plural(r.bestDeck.n, 'game')}</p>${mine}`) : ''}`;
}

export function render({ data, arg }) {
  const p = data.playbook;
  if (!p?.rows?.length) return `<h1>Playbook</h1>${card('', notEnough('a playbook (the next update adds it)'))}`;
  if (arg) { const r = p.rows.find((x) => x.arch === arg); if (r) return detail(r, data.icons || {}); }
  const L = p.rows.filter((r) => r.verdict === 'losing' || r.verdict === 'tough');
  return `<h1>Matchups</h1>${subnav(MATCHUP_TABS, 'playbook')}<p class="muted small">A plan for each opposing deck type, from your own results. Worst matchups first.</p>
    ${L.length ? `<div class="banner"><b>${L.length === 1 ? 'One matchup is' : `${L.length} matchups are`} costing you games:</b> ${L.map((r) => esc(r.arch)).join(', ')}.</div>` : ''}${list(p.rows)}${data.matchups?.archetypeMatrix ? card('Your deck type vs theirs', heatmap(data.matchups.archetypeMatrix, data.matchups.byOppArchetype)) : ''}`;
}
