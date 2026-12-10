// Scout: pick the deck type you are facing (or expect) and see your record against it, the cards it usually
// brings, your last games against it and your own note. Built only from data already on the phone.
import { card, esc, pct, plural, range, rangeBar, tone, prettyDate, cardImg, cardLink } from '../ui.js';
import { getNote, keyFor } from '../notes.js';

let DATA = null, PICK = '';
const WORD = { win: ['Win', 'good'], loss: ['Loss', 'bad'], draw: ['Draw', 'warn'] };

function verdict(t) {
  if (!t || !t.n) return 'No saved games against this deck type yet.';
  if (t.n < 8) return `Only ${plural(t.n, 'game')} so far (${t.w}–${t.l}). Too few to call it good or bad.`;
  if (t.hi < 0.5) return 'A <b class="bad">hard matchup</b>: even the optimistic end of your range is under 50%.';
  if (t.lo > 0.5) return 'A <b class="good">comfortable matchup</b>: even the cautious end of your range is above 50%.';
  return 'A <b>roughly even matchup</b> as far as the data can tell: your range spans 50%.';
}

function body(data, arch) {
  const t = data.matchups?.byOppArchetype?.[arch];
  const games = (data.matches || []).filter((m) => m.opp.arch === arch);
  const freq = {};
  for (const m of games) for (const c of m.opp.cards) freq[c.n] = (freq[c.n] || 0) + 1;
  const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const all = data.matchups?.allOppCards || {};
  const note = getNote(keyFor('a', arch));
  return `${card(esc(arch), `<p class="insight">${verdict(t)}</p>${t && t.n ? `<div class="top"><span><b>${t.w}–${t.l}${t.d ? `–${t.d}` : ''}</b> · ${pct(t.wr)}</span><span class="small muted" style="margin-left:10px">${plural(t.n, 'game')}</span></div>${rangeBar(t)}<div class="small muted">plausible range ${range(t)}</div>` : ''}`)}
    ${top.length ? card('Cards they usually bring', `<p class="muted small">From your last ${plural(games.length, 'game')} against this deck type. The percentage is your win rate against any deck with that card.</p>${top.map(([n, c]) => { const a = all[n]; return `<div class="crow"><div class="top">${cardLink(n, `<span style="display:flex;align-items:center;gap:8px">${cardImg(n, data.icons, '', 'ci')}<b>${esc(n)}</b></span>`)}<span class="small ${a ? tone(a.wr, a.n).cls : ''}">${a && a.n >= 8 ? pct(a.wr) + ' win' : 'few games'} · ${c}/${games.length}</span></div></div>`; }).join('')}`) : ''}
    ${games.length ? card('Your last games against it', `<div class="list">${games.slice(0, 5).map((m) => { const [w, cls] = WORD[m.result] || WORD.draw; return `<a href="#/match/${encodeURIComponent(m.id)}"><span><b class="${cls}">${w}</b> <b>${m.score[0]}–${m.score[1]}</b><br><span class="muted small">${esc(prettyDate(m.t, data.tz))}</span></span><span class="chev">›</span></a>`; }).join('')}</div>`) : ''}
    ${card('Your note', note ? `<p style="white-space:pre-wrap;margin:0">${esc(note)}</p><a class="small" href="#/matchups" style="color:var(--accent)">Edit in Matchups</a>` : `<p class="muted small">No note for this deck type yet. Write what works against it in <a href="#/matchups" style="color:var(--accent)">Matchups</a> and it shows here.</p>`)}`;
}

export function render({ data }) {
  DATA = data;
  const m = data.matchups?.byOppArchetype || {};
  const names = Object.keys(m).sort((a, b) => m[b].n - m[a].n);
  if (!names.length) return `<h1>Scout</h1>${card('', '<p class="muted">No games saved yet to scout from.</p>')}`;
  if (!names.includes(PICK)) PICK = names[0];
  return `<h1>Scout</h1><p class="muted small" style="margin:-6px 2px 10px">Pick the deck type you are about to face.</p>
    <select id="scout-pick" class="sel" aria-label="Opponent deck type" style="margin-bottom:12px">${names.map((n) => `<option value="${esc(n)}"${n === PICK ? ' selected' : ''}>${esc(n)} (${plural(m[n].n, 'game')})</option>`).join('')}</select>
    <div id="scout-out">${body(data, PICK)}</div>`;
}

export function bind() {
  document.getElementById('scout-pick')?.addEventListener('change', (e) => { PICK = e.target.value; const el = document.getElementById('scout-out'); if (el && DATA) el.innerHTML = body(DATA, PICK); });
}
