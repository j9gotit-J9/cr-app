// Deck check: paste a deck link from the game (or pick 8 cards) and see what your own history says about it.
import { card, esc, pct, record, plural, cardImg, info, subnav, DECK_TABS } from '../ui.js';
import { classifyDeck } from '../archetype.js';
import { deckGrid, copyLink } from '../deckview.js';

let D = null, PICK = [];
// Spells by name (stable list; a new spell the list does not know is simply not counted).
const SPELLS = new Set(['Zap', 'The Log', 'Arrows', 'Fireball', 'Poison', 'Lightning', 'Rocket', 'Earthquake', 'Freeze', 'Rage', 'Tornado', 'Giant Snowball', 'Barbarian Barrel', 'Royal Delivery', 'Mirror', 'Clone', 'Graveyard', 'Goblin Barrel', 'Void', 'Goblin Curse', 'Vines']);
const SMALL = new Set(['Zap', 'The Log', 'Arrows', 'Giant Snowball', 'Barbarian Barrel', 'Royal Delivery', 'Tornado', 'Goblin Curse', 'Vines']);
const BIG = new Set(['Fireball', 'Poison', 'Lightning', 'Rocket', 'Earthquake', 'Void']);

export function parseDeckLink(text, icons) {
  const m = /deck=([0-9;%3Bb]+)/i.exec(String(text || '')); if (!m) return null;
  const ids = decodeURIComponent(m[1]).split(';').map(Number).filter(Boolean);
  const byId = Object.fromEntries(Object.entries(icons || {}).filter(([, v]) => Number.isInteger(v.i)).map(([n, v]) => [v.i, n]));
  const names = ids.map((i) => byId[i] || null);
  return { names: names.filter(Boolean), unknown: names.filter((n) => !n).length };
}

export function analyse(names, data) {
  const icons = data.icons || {};
  const cards = names.map((n) => ({ name: n, elixir: icons[n]?.c ?? (data.collection?.cards || []).find((c) => c.name === n)?.elixir ?? null }));
  const cls = classifyDeck(cards);
  const set = new Set(names), decks = data.decks?.decks || [];
  const exact = decks.find((d) => d.cards.length === 8 && d.cards.every((c) => set.has(c)));
  const close = decks.map((d) => ({ d, k: d.cards.filter((c) => set.has(c)).length })).filter((x) => x.k >= 5 && x.d !== exact).sort((a, b) => b.k - a.k || b.d.n - a.d.n).slice(0, 3);
  const byCard = Object.fromEntries((data.decks?.byCard || []).map((c) => [c.name, c]));
  const vsArch = exact ? Object.entries(exact.vsArchetype || {}).filter(([, t]) => t.n >= 5).sort((a, b) => a[1].wr - b[1].wr) : [];
  const notes = [];
  const sp = names.filter((n) => SPELLS.has(n) && n !== 'Graveyard' && n !== 'Goblin Barrel');
  if (!names.some((n) => SMALL.has(n))) notes.push('No small spell (like Zap or The Log): swarms and Goblin Barrel will be harder to answer.');
  if (!names.some((n) => BIG.has(n))) notes.push('No big spell (like Fireball or Poison): it is harder to finish towers or clear grouped support.');
  if (!cls.winCons.length) notes.push('No clear win condition found. If one of your cards is meant to take towers, this list may not know it yet.');
  if (cls.avgElixir !== null && cls.avgElixir >= 4.3) notes.push(`Heavy deck (${cls.avgElixir} average): you will often have to defend first.`);
  if (cls.avgElixir !== null && cls.avgElixir <= 2.8) notes.push(`Very light deck (${cls.avgElixir} average): wins come from cycling faster than they can answer.`);
  return { cls, exact, close, byCard, vsArch, notes, spells: sp.length, unknownCost: cards.filter((c) => c.elixir === null).length };
}

function result(names) {
  const a = analyse(names, D), icons = D.icons || {};
  const rows = names.map((n) => { const c = a.byCard[n]; return `<div class="kv"><span>${esc(n)}</span><span>${c ? `${record(c)} · ${pct(c.wr)} <span class="muted">(${c.n})</span>` : '<span class="muted">never played</span>'}</span></div>`; }).join('');
  return `<section class="card hero"><h2>${esc(a.cls.archetype)}</h2><div class="stats" style="margin:0"><div class="stat"><div class="k">Avg elixir</div><div class="v">${a.cls.avgElixir ?? '–'}</div></div><div class="stat"><div class="k">Cycle</div><div class="v">${a.cls.cycleCost ?? '–'}</div><div class="s">4 cheapest</div></div></div>
      ${deckGrid(names.map((n) => ({ n, l: null, f: '' })), icons, { copy: true })}</section>
    ${card('Your history with it', a.exact ? `<p class="insight">You have played this exact deck <b>${plural(a.exact.n, 'time')}</b>: ${record(a.exact)}, <b>${pct(a.exact.wr)}</b>.</p>${a.vsArch.length ? `<p class="small">Worst vs <b>${esc(a.vsArch[0][0])}</b> (${pct(a.vsArch[0][1].wr)}), best vs <b>${esc(a.vsArch[a.vsArch.length - 1][0])}</b> (${pct(a.vsArch[a.vsArch.length - 1][1].wr)}).</p>` : ''}` : `<p class="insight">You have not played this exact deck.</p>${a.close.length ? `<p class="small">Closest decks you have played:</p>${a.close.map((x) => `<div class="kv"><span>${esc(x.d.archetype)} · ${x.k}/8 same</span><span>${record(x.d)} · ${pct(x.d.wr)} <span class="muted">(${x.d.n})</span></span></div>`).join('')}` : '<p class="muted small">No deck you played shares 5+ cards with it.</p>'}`)}
    ${card('Things to check', a.notes.length ? `<ul class="why" style="margin:0">${a.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '<p class="muted" style="margin:0">Nothing obvious missing: it has a win condition and both kinds of spell.</p>')}
    ${card('Each card in your games', rows)}
    ${info('Deck type and the checks above are simple rules, not a rating. Your results come only from games this app has saved.')}`;
}

function picker() {
  const all = [...new Set([...Object.keys(D.icons || {}), ...(D.collection?.cards || []).map((c) => c.name), ...(D.decks?.byCard || []).map((c) => c.name)])].sort();
  return `<input class="search" id="dc-q" type="text" placeholder="Search cards" autocomplete="off"><div id="dc-pick">${PICK.map((n) => `<button type="button" class="tag on" data-rm="${esc(n)}">${esc(n)} ×</button>`).join('')}</div>
    <div id="dc-list" class="pickgrid">${all.map((n) => `<button type="button" class="pk" data-n="${esc(n)}" ${PICK.includes(n) ? 'disabled' : ''}>${cardImg(n, D.icons || {}, '', 'ci')}<span>${esc(n)}</span></button>`).join('')}</div>`;
}

export function bind() {
  const go = () => { const out = document.getElementById('dc-out'); if (out) out.innerHTML = PICK.length === 8 ? result(PICK) : `<p class="muted small">${8 - PICK.length} more card${PICK.length === 7 ? '' : 's'} to pick.</p>`; };
  const redraw = () => { document.getElementById('dc-picker').innerHTML = picker(); bindPicker(); go(); };
  function bindPicker() {
    document.getElementById('dc-q')?.addEventListener('input', (e) => { const q = e.target.value.toLowerCase(); document.querySelectorAll('#dc-list .pk').forEach((b) => { b.hidden = !b.dataset.n.toLowerCase().includes(q); }); });
    document.getElementById('dc-list')?.addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (!b || PICK.length >= 8) return; PICK.push(b.dataset.n); redraw(); });
    document.getElementById('dc-pick')?.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (!b) return; PICK = PICK.filter((n) => n !== b.dataset.rm); redraw(); });
  }
  bindPicker(); go();
  document.getElementById('dc-paste')?.addEventListener('click', async () => {
    const msg = document.getElementById('dc-msg'), box = document.getElementById('dc-link');
    let text = box.value; if (!text && navigator.clipboard?.readText) { try { text = await navigator.clipboard.readText(); box.value = text; } catch { /* permission refused */ } }
    const r = parseDeckLink(text, D.icons);
    if (!r) { msg.textContent = 'That is not a Clash Royale deck link. In the game: open the deck, tap the share button, then Copy link.'; return; }
    if (r.unknown) { msg.textContent = `${r.unknown} card${r.unknown === 1 ? ' is' : 's are'} not in the card list yet. Tap Update now on Home, then try again.`; }
    else msg.textContent = '';
    PICK = r.names.slice(0, 8); redraw();
  });
  document.getElementById('dc-mine')?.addEventListener('click', () => { const d = D.decks?.decks?.[0]; if (d) { PICK = [...d.cards]; redraw(); } });
  document.getElementById('dc-clear')?.addEventListener('click', () => { PICK = []; redraw(); });
}

export function render({ data }) {
  D = data;
  const ids = Object.values(data.icons || {}).some((v) => Number.isInteger(v.i));
  return `<h1>Decks</h1>${subnav(DECK_TABS, 'deckcheck')}<p class="muted small">Deck check: paste a deck link from the game, or pick 8 cards. See what your own games say about it.</p>
    ${card('Paste a deck link', ids ? `<input id="dc-link" type="text" placeholder="https://link.clashroyale.com/deck/…" autocomplete="off"><button type="button" id="dc-paste">Check this deck</button><p class="small" id="dc-msg" style="margin:8px 0 0"></p>` : '<p class="muted small" style="margin:0">Pasting links works after the next update (the app needs the card list with ids). Picking cards below works now.</p>')}
    ${card('Or pick cards', `<div class="row" style="margin-bottom:10px"><button type="button" class="ghost sm" id="dc-mine">Start from my deck</button><button type="button" class="ghost sm" id="dc-clear">Clear</button></div><div id="dc-picker">${picker()}</div>`)}
    <div id="dc-out"></div>`;
}
