// Deck swap tester: take a card out, put another in, and see what your own games say.
import { card, esc, pct, range, cardImg, notEnough, plural } from '../ui.js';

let DATA = null;
const sel = { out: null, inn: null };
const MIN_CELL = 5;

const elx = (d, cards) => {
  const v = d.map((n) => cards[n]?.elixir);
  if (v.some((x) => typeof x !== 'number')) return null;
  const s = [...v].sort((a, b) => a - b);
  return { avg: v.reduce((a, b) => a + b, 0) / v.length, cycle: s.slice(0, 4).reduce((a, b) => a + b, 0) };
};

function verdict(o, i, min) {
  if (!i || i.n < min) return `<p class="muted">You have under ${plural(min, 'game')} with this card in your deck, so your history cannot judge it. Try it and check back.</p>`;
  if (!o || o.n < min) return `<p class="muted">Under ${plural(min, 'game')} with the card you are removing, so there is nothing solid to compare with.</p>`;
  if (i.lo > o.hi) return `<p class="insight">Your games back this swap: <b>${pct(i.wr)}</b> with ${esc(sel.inn)} vs <b>${pct(o.wr)}</b> with ${esc(sel.out)}, and the ranges do not overlap.</p>`;
  if (i.hi < o.lo) return `<p class="insight">Your games argue against this swap: <b>${pct(i.wr)}</b> with ${esc(sel.inn)} vs <b>${pct(o.wr)}</b> with ${esc(sel.out)}, and the ranges do not overlap.</p>`;
  return `<p class="insight">Can't tell yet: <b>${pct(i.wr)}</b> with ${esc(sel.inn)} (${plural(i.n, 'game')}) vs <b>${pct(o.wr)}</b> with ${esc(sel.out)} (${o.n}). The ranges overlap, so the gap could be chance.</p>`;
}

function result() {
  const s = DATA.swap;
  if (!sel.out || !sel.inn) return '<p class="muted">Pick a card to take out and a card to put in.</p>';
  const o = s.cards[sel.out], i = s.cards[sel.inn];
  const nd = s.deck.map((n) => (n === sel.out ? sel.inn : n));
  const a = elx(s.deck, s.cards), b = elx(nd, s.cards);
  const dl = (x, y) => (x === null || y === null ? '–' : `${x.toFixed(2)} → ${y.toFixed(2)}`);
  const rows = s.archetypes.map((ar) => {
    const ot = o?.vs?.[ar.name], it = i?.vs?.[ar.name];
    const cell = (t) => (t && t.n >= MIN_CELL ? `${pct(t.wr)} <span class="muted">(${t.n})</span>` : '<span class="muted">too few</span>');
    return `<div class="crow"><div class="top"><b>vs ${esc(ar.name)}</b><span class="small">${cell(ot)} → ${cell(it)}</span></div></div>`;
  }).join('');
  return `${verdict(o?.all, i?.all, s.minGames)}
    <p class="small" style="margin:8px 0">Average elixir <b>${dl(a?.avg ?? null, b?.avg ?? null)}</b> · 4-card cycle <b>${b && a ? `${a.cycle} → ${b.cycle}` : '–'}</b></p>
    <h2>Against the deck types you meet most</h2>
    <p class="muted small" style="margin:0 0 6px">Your win rate with the card out → in, per deck type (needs ${MIN_CELL}+ games each).</p>${rows || notEnough('deck types')}
    <p class="muted small" style="margin-top:10px">A card's record includes the rest of its deck, so a swap is a hint, not proof.</p>`;
}

export function bind() {
  const upd = () => { const el = document.getElementById('swap-out'); if (el) el.innerHTML = result(); };
  document.getElementById('sw-out')?.addEventListener('change', (e) => { sel.out = e.target.value || null; upd(); });
  document.getElementById('sw-in')?.addEventListener('change', (e) => { sel.inn = e.target.value || null; upd(); });
}

export function render({ data }) {
  DATA = data;
  const s = data.swap;
  if (!s) return `<h1>Swap tester</h1>${card('', notEnough('games with a saved deck'))}`;
  if (!s.deck.includes(sel.out)) sel.out = null;
  const cands = Object.entries(s.cards).filter(([n, c]) => !s.deck.includes(n) && c.all.n >= s.minGames).sort((a, b) => b[1].all.n - a[1].all.n).map(([n]) => n);
  if (!cands.includes(sel.inn)) sel.inn = null;
  const opt = (list, cur) => `<option value="">Choose…</option>${list.map((n) => `<option ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('')}`;
  const tiles = s.deck.map((n) => `<div class="sw">${cardImg(n, data.icons, '', 'ci')}<span>${esc(n)}</span></div>`).join('');
  return `<h1>Swap tester</h1>
    <p class="muted small" style="margin:-6px 2px 10px">Based on your ${s.sample} ${esc(data.scope?.name ?? '')} games. Your newest deck is the starting point.</p>
    ${card('Your latest deck', `<div class="swapdeck">${tiles}</div>`)}
    ${card('Try a swap', `<label class="small">Take out</label><select id="sw-out" class="sel">${opt(s.deck, sel.out)}</select>
      <label class="small" style="display:block;margin-top:8px">Put in (cards you have played ${s.minGames}+ games with)</label><select id="sw-in" class="sel">${opt(cands, sel.inn)}</select>
      <div id="swap-out" style="margin-top:12px">${result()}</div>`)}`;
}
