// Matches list (grouped by day) and the per-match report.
import { card, esc, pct, dayKey, prettyDate, notEnough } from '../ui.js';
import { deckGrid } from '../deckview.js';
import { drawMatch, shareCanvas } from '../share.js';
import { getNote, keyFor } from '../notes.js';
import { replayCard } from '../replay.js';

let DATA = null;
export function bind() {
  document.getElementById('share-btn')?.addEventListener('click', async (e) => {
    const id = decodeURIComponent(location.hash.split('/')[2] || ''), m = DATA?.matches?.find((x) => x.id === id);
    if (!m) return;
    const b = e.currentTarget; b.disabled = true;
    try { const r = await shareCanvas(drawMatch(m, DATA.tz, prettyDate, time), 'match-report.png'); b.textContent = r === 'saved' ? 'Saved to your downloads' : 'Share as picture'; } catch (err) { b.textContent = err.message; }
    b.disabled = false;
  });
}

const WORD = { win: ['Win', 'good'], loss: ['Loss', 'bad'], draw: ['Draw', 'warn'] };
const time = (iso, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

export function render({ data, route, arg }) {
  DATA = data;
  const matches = data.matches || [];
  if (route === 'match') {
    const m = matches.find((x) => x.id === arg);
    return m ? report(m, data) : `<h1>Match</h1>${card('', '<p>That match is no longer in the recent list.</p><a class="btn" href="#/matches">Back to matches</a>')}`;
  }
  return list(matches, data);
}

function list(matches, data) {
  if (!matches.length) return `<h1>Matches</h1>${card('', notEnough('matches'))}`;
  const tz = data.tz;
  const groups = [];
  for (const m of matches) {
    const k = dayKey(m.t, tz);
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, t: m.t, items: [] });
    groups[groups.length - 1].items.push(m);
  }
  return `<h1>Matches</h1>
    <p class="muted small" style="margin:-6px 2px 10px">${data.scope?.name ?? ''} games, newest first. Tap one for its report.</p>
    ${groups.map((g) => card(prettyDate(g.t, tz), `<div class="list">${g.items.map((m) => row(m, tz)).join('')}</div>`)).join('')}`;
}

function row(m, tz) {
  const [word, cls] = WORD[m.result] || WORD.draw;
  return `<a href="#/match/${encodeURIComponent(m.id)}">
    <span><b class="${cls}">${word}</b> <b>${m.score[0]}–${m.score[1]}</b><br><span class="muted small">vs ${esc(m.opp.arch)} · ${esc(time(m.t, tz))}</span></span>
    <span class="chev">›</span></a>`;
}

const avg = (cards) => { const x = cards.map((c) => c.l).filter((v) => typeof v === 'number'); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };

function deck(title, d, icons) {
  const stats = [d.avg !== null ? `${d.avg} avg elixir` : null, d.cycle !== null ? `${d.cycle} cycle` : null].filter(Boolean).join(' · ');
  return `<p style="margin:0 0 4px"><b>${esc(title)}</b> · ${esc(d.arch)}</p><p class="muted small" style="margin:0 0 6px">${esc(stats)}</p>${deckGrid(d.cards, icons)}`;
}

// Bars show the towers still standing. The game lists only surviving princess towers.
function towers(label, t, max, crowns) {
  const bar = (name, v) => `<div class="trow"><span class="small">${esc(name)}</span><div class="bar"><i style="width:${v && max ? Math.max(4, Math.round((v / max) * 100)) : 0}%"></i></div><span class="small muted">${v ?? '–'}</span></div>`;
  const standing = t.princess.filter((x) => typeof x === 'number' && x > 0).sort((a, b) => b - a);
  const pname = (i) => (standing.length === 1 ? 'Princess' : i === 0 ? 'Princess (higher)' : 'Princess (lower)'); // the game does not say left or right
  return `<p style="margin:10px 0 4px"><b>${esc(label)}</b> <span class="muted small">· ${crowns} of 3 towers destroyed</span></p>
    ${bar('King', t.king)}${standing.map((v, i) => bar(pname(i), v)).join('')}${standing.length === 0 ? '<p class="muted small" style="margin:2px 0">No princess towers left.</p>' : ''}`;
}

function report(m, data) {
  const tz = data.tz;
  const [word, cls] = WORD[m.result] || WORD.draw;
  const mineGap = avg(m.me.cards), theirGap = avg(m.opp.cards);
  const gapTxt = mineGap !== null && theirGap !== null
    ? `Cards average ${mineGap.toFixed(1)} levels below max for you, ${theirGap.toFixed(1)} for them.` : 'Card levels not available.';
  const leakTxt = m.leak.me !== null || m.leak.opp !== null ? `Elixir leaked: you ${m.leak.me ?? '–'}, them ${m.leak.opp ?? '–'}.` : 'Elixir leaked not reported.';
  return `
    <p class="small" style="margin:0 2px 4px"><a href="#/matches" style="color:var(--accent)">‹ Matches</a></p>
    <h1><span class="${cls}">${word}</span> ${m.score[0]}–${m.score[1]}</h1>
    <p class="muted small" style="margin:-6px 2px 12px">${esc(prettyDate(m.t, tz))}, ${esc(time(m.t, tz))} · ${esc(m.mode || '')} · game ${m.game} of session</p>
    ${card('What the data shows', `<ul class="why">${m.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
      <p class="muted small">The game gives no in-match timeline, so these are factors that stand out, not proof of what decided it.</p>`)}
    ${card('Decks', `${deck('You', m.me.cards.length ? m.me : { ...m.me, cards: [] }, data.icons)}<hr class="sep">${deck('Opponent', m.opp, data.icons)}`)}
    ${card('Towers at the end', `${towers('Your towers', m.towers.me, data.towerMax, m.score[1])}${towers('Their towers', m.towers.opp, data.towerMax, m.score[0])}
      <p class="muted small" style="margin-top:10px">Closest view of the tower fight the data allows: the final state only.</p>`)}
    ${replayCard(m.replay)}
    ${(() => { const n = getNote(keyFor('a', m.opp.arch)); return n ? card(`Your note: ${m.opp.arch} decks`, `<p style="white-space:pre-wrap;margin:0">${esc(n)}</p><a class="small" href="#/matchups" style="color:var(--accent)">Edit in Matchups</a>`) : ''; })()}
    ${card('Strength and elixir', `<p>${esc(gapTxt)}</p><p>${esc(leakTxt)}</p>`)}
    <button class="btn" id="share-btn" style="width:100%;margin:6px 0 14px">Share as picture</button>
  `;
}
