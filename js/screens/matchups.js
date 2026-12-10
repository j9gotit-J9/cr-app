// Matchups: counter ladder, deck-type table, heatmap of my deck type vs theirs, evo/hero, card search.
import { card, esc, pct, range, record, rangeBar, heat, notEnough, cardImg, plural, subnav, MATCHUP_TABS, cardLink, groupSame } from '../ui.js';
import { allNotes, getNote, setNote, keyFor, labelFor } from '../notes.js';

let TARGETS = [];
const savedList = () => { const n = allNotes(); const ks = Object.keys(n); return ks.length ? ks.map((k) => `<div class="crow"><b>${esc(labelFor(k))}</b><p class="small" style="margin:2px 0 0;white-space:pre-wrap">${esc(n[k])}</p></div>`).join('') : '<p class="muted small">No notes yet.</p>'; };

let all = {};
let ICONS = {};

function crowMany(names, t, label) {
  if (names.length === 1) return crow(names[0], t, label);
  const html = crow(names[0], t, label).replace(/<b class="nm">[\s\S]*?<\/b>/, `<b class="nm grp">${names.map((n) => cardLink(n, esc(n))).join('<span class="muted"> + </span>')}</b>`);
  return html.replace('</div>', `</div><p class="muted small" style="margin:2px 0 0">Always seen together, so their records are the same.</p>`);
}
function crow(name, t, label, isCard = true) {
  const cls = label === 'hard counter' ? 'bad' : label === 'early warning' || label === 'leaning against me' ? 'warn' : '';
  return `<div class="crow"><div class="top"><b class="nm">${isCard ? cardLink(name, `${cardImg(name, ICONS)}${esc(name)}`) : esc(name)}</b><span class="small">${record(t)} · ${pct(t.wr)} <span class="muted">(${plural(t.n, 'game')})</span></span></div>${rangeBar(t)}<div class="small ${cls}">${label ? esc(label) + ' · ' : ''}<span class="muted">range ${range(t)}</span></div></div>`;
}

function searchRows(q) {
  const rows = Object.entries(all).filter(([n]) => n.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b[1].n - a[1].n).slice(0, 12);
  return rows.length ? rows.map(([n, t]) => crow(n, t, t.n < 8 ? 'not enough data yet' : '')).join('') : '<p class="muted small">No card matches.</p>';
}

export function heatmap(matrix, byOpp) {
  const cols = Object.entries(byOpp).sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([k]) => k);
  const rowsMap = {};
  for (const [k, t] of Object.entries(matrix)) { const [me, opp] = k.split('|'); (rowsMap[me] ||= { n: 0, cells: {} }); rowsMap[me].n += t.n; rowsMap[me].cells[opp] = t; }
  const rows = Object.entries(rowsMap).sort((a, b) => b[1].n - a[1].n).slice(0, 4);
  if (!rows.length || !cols.length) return notEnough('a deck-type heatmap');
  const tpl = `grid-template-columns: 74px repeat(${cols.length}, 1fr)`;
  return `<div class="grid" style="${tpl}"><div></div>${cols.map((c) => `<div class="h">${esc(c)}</div>`).join('')}
    ${rows.map(([me, r]) => `<div class="c r">${esc(me)}</div>${cols.map((c) => { const t = r.cells[c]; return t ? `<div class="c" style="${heat(t.wr, t.n)}" title="${plural(t.n, 'game')}">${t.n >= 5 ? Math.round(t.wr * 100) : '·'}</div>` : '<div class="c" style="background:#141a22"></div>'; }).join('')}`).join('')}</div>
    <p class="muted small" style="margin-top:8px">Win % by your deck type (rows) against theirs (columns). Grey dots mean under 5 games.</p>`;
}

export function render({ data }) {
  ICONS = data.icons || {};
  const m = data.matchups;
  if (!m || !m.sample) return `<h1>Matchups</h1>${card('', notEnough('matchups'))}`;
  all = m.allOppCards || {};
  const flagged = m.counters.filter((r) => r.label !== 'no clear problem').slice(0, 8);
  const worst = flagged.length ? flagged : m.counters.slice(0, 3);
  const best = Object.entries(all).filter(([, t]) => t.n >= 8).sort((a, b) => b[1].wr - a[1].wr).slice(0, 5);
  const arch = Object.entries(m.byOppArchetype).filter(([, t]) => t.n >= 3).sort((a, b) => b[1].n - a[1].n);
  const evo = Object.entries(m.anyEvo);
  TARGETS = [...arch.map(([n]) => keyFor('a', n)), ...Object.entries(all).filter(([, t]) => t.n >= 5).sort((a, b) => b[1].n - a[1].n).slice(0, 25).map(([n]) => keyFor('c', n))];
  return `<h1>Matchups</h1>${subnav(MATCHUP_TABS, 'matchups')}
    <p class="muted small">Which opponent cards beat you, from ${m.sample} ${esc(data.scope?.name ?? '')} games. Bars show the plausible range; the dot is what you actually got.</p>
    ${card('Worst matchups by card', worst.length
      ? `<p class="insight">${flagged.length ? `Cards are ranked by how clearly bad they are for you, not by raw win rate. Needs ${m.minRankGames}+ games.` : 'Nothing is clearly a problem yet. These are just your three lowest.'}</p>${groupSame(worst).map((g) => crowMany(g.items.map((r) => r.name), g.items[0], g.items[0].label)).join('')}<p class="muted small">${esc(m.note)}</p>`
      : notEnough('a ranked list of cards (each card needs ' + m.minRankGames + '+ games)'))}
    ${card('Cards you beat', best.length ? groupSame(best, ([, t]) => t).map((g) => crowMany(g.items.map(([n]) => n), g.items[0][1], '')).join('') : notEnough('best matchups'))}
    ${card('Evo and Hero opponents', evo.map(([n, t]) => crow(n, t, t.n < 8 ? 'not enough data yet' : '', false)).join('') + (m.evoCounters.length ? `<h2 style="margin-top:12px">Specific forms</h2>${m.evoCounters.slice(0, 5).map((r) => crow(r.name, r, r.label, false)).join('')}` : ''))}
    ${card('My notes', `<p class="insight">Write what works against a deck type or card. Notes stay on this phone only.</p><select id="note-target" class="sel"><option value="">Choose a deck type or card…</option>${TARGETS.map((k) => `<option value="${esc(k)}">${esc(labelFor(k))}</option>`).join('')}</select><textarea id="note-text" class="sel" rows="3" maxlength="600" placeholder="e.g. Save the Log for Goblin Barrel" style="display:none"></textarea><p id="note-state" class="muted small"></p><div id="note-list">${savedList()}</div>`)}
    ${card('Look up a card', `<input id="q" class="search" type="text" placeholder="Type a card name" autocapitalize="off" autocorrect="off"><div id="qres">${searchRows('')}</div>`)}`;
}

export function bind() {
  const sel = document.getElementById('note-target'), ta = document.getElementById('note-text'), st = document.getElementById('note-state');
  sel?.addEventListener('change', () => { ta.style.display = sel.value ? 'block' : 'none'; ta.value = sel.value ? getNote(sel.value) : ''; st.textContent = ''; });
  ta?.addEventListener('input', () => { if (!sel.value) return; st.textContent = setNote(sel.value, ta.value) ? 'Saved on this phone.' : 'Could not save (private browsing?).'; document.getElementById('note-list').innerHTML = savedList(); });
  document.getElementById('q')?.addEventListener('input', (e) => { document.getElementById('qres').innerHTML = searchRows(e.target.value.trim()); });
}
