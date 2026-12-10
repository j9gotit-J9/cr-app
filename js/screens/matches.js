// Matches list (grouped by day) and the per-match report.
import { card, esc, pct, dayKey, prettyDate, notEnough, plural , back } from '../ui.js';
import { deckGrid } from '../deckview.js';
import { drawMatch, shareCanvas } from '../share.js';
import { getNote, keyFor } from '../notes.js';
import { replayCard } from '../replay.js';
import { getNote as getLabNote, hasNote as hasLabNote } from '../lab/notes.js';
import { mmss } from '../lab/moments.js';
import { entry, setEntry, TAGS } from '../local.js';
import { trophyDeltas } from './calendar.js';
import { modeName } from '../ui.js';

let DATA = null;
let DELTA = {};
const F = { res: 'all', arch: '' };   // list filters; kept while the app stays open
export function bind() {
  { const id = decodeURIComponent(location.hash.split('/')[2] || ''); if (id) bindJournal(DATA?.matches?.find((x) => x.id === id)); }
  const redraw = () => { const el = document.getElementById('mlist'); if (el && DATA) el.innerHTML = groupsHtml(DATA); document.querySelectorAll('#mfilt [data-res]').forEach((b) => b.classList.toggle('on', b.dataset.res === F.res)); };
  document.getElementById('mfilt')?.addEventListener('click', (e) => { const b = e.target.closest('[data-res]'); if (b) { F.res = b.dataset.res; redraw(); } });
  document.getElementById('march')?.addEventListener('change', (e) => { F.arch = e.target.value; redraw(); });
  document.getElementById('share-btn')?.addEventListener('click', async (e) => {
    const id = decodeURIComponent(location.hash.split('/')[2] || ''), m = DATA?.matches?.find((x) => x.id === id);
    if (!m) return;
    const b = e.currentTarget; b.disabled = true;
    try { const r = await shareCanvas(drawMatch(m, DATA.tz, prettyDate, time), 'match-report.png'); b.textContent = r === 'saved' ? 'Saved to your downloads' : 'Share as picture'; } catch (err) { b.textContent = err.message; }
    b.disabled = false;
  });
}

const num = (n) => Math.round(n).toLocaleString('en-US');
const WORD = { win: ['Win', 'good'], loss: ['Loss', 'bad'], draw: ['Draw', 'warn'] };
function journalCard(m) {
  const e = entry(m.t);
  return card('My notes', `<div id="jn-tags">${TAGS.map((t) => `<button type="button" class="tag ${e.tags.includes(t) ? 'on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <textarea id="jn-note" maxlength="600" placeholder="What happened? What would you do differently?" style="margin-top:8px">${esc(e.note)}</textarea><p class="muted small" style="margin:6px 0 0">Saved on this phone as you type. See all in Journal.</p>`);
}
export function bindJournal(m) {
  const tags = document.getElementById('jn-tags'), note = document.getElementById('jn-note'); if (!tags || !m) return;
  const save = () => setEntry(m.t, { tags: [...tags.querySelectorAll('.on')].map((b) => b.dataset.t), note: note.value });
  tags.addEventListener('click', (ev) => { const b = ev.target.closest('[data-t]'); if (!b) return; b.classList.toggle('on'); save(); });
  note.addEventListener('input', save);
}
function notesCard(m) {
  const n = getLabNote(m.t); if (!n || (!n.moments?.length && !n.verdict?.why?.length)) return '';
  const vd = n.verdict?.why?.length ? `<div class="group">${n.verdict.result === 'win' ? 'Why you won' : n.verdict.result === 'loss' ? 'Why you lost' : 'What decided it'}</div>${n.verdict.why.map((x, i) => `<div style="margin:0 0 10px"><span class="pill ${x.good ? 'good' : 'bad'}">${i + 1}</span> <b>${esc(x.title)}</b>${x.clock ? ` <span class="muted small">${esc(x.clock)}</span>` : ''}<div class="muted small" style="margin-top:4px">${esc(x.detail)}</div></div>`).join('')}<div class="group" style="margin-top:12px">Key moments</div>` : '';
  const items = vd + n.moments.map((x) => {
    const lesson = x.captions?.length ? x.captions[x.captions.length - 1].text : '';
    return `<div style="margin:0 0 12px"><span class="pill ${x.tone}">${esc(x.clock || mmss(x.hit))}</span> <b>${esc(x.title)}</b><div class="muted small" style="margin-top:4px">${esc(lesson)}</div></div>`;
  }).join('');
  return card('Replay notes', `${items}<p class="muted small" style="margin:0">From the video you analysed in the Replay lab. Saved on this phone only; the video is not kept.</p>`);
}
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

function groupsHtml(data) {
  const tz = data.tz;
  const ms = (data.matches || []).filter((m) => (F.res === 'all' || (F.res === 'replay' ? m.replay : F.res.startsWith('mode:') ? modeName(m.mode) === F.res.slice(5) : m.result === F.res)) && (!F.arch || m.opp.arch === F.arch));
  if (!ms.length) return card('', '<p class="muted">No games match this filter.</p>');
  const groups = [];
  for (const m of ms) {
    const k = dayKey(m.t, tz);
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, t: m.t, items: [] });
    groups[groups.length - 1].items.push(m);
  }
  const w = ms.filter((m) => m.result === 'win').length, l = ms.filter((m) => m.result === 'loss').length;
  return `<p class="muted small" style="margin:0 2px 10px">${plural(ms.length, 'game')} shown · ${w} wins, ${l} losses</p>` +
    groups.map((g) => { const w2 = g.items.filter((m) => m.result === 'win').length, l2 = g.items.filter((m) => m.result === 'loss').length; return card(`${prettyDate(g.t, tz)} · ${w2}–${l2}`, `<div class="list">${g.items.map((m) => row(m, tz)).join('')}</div>`); }).join('');
}

function list(matches, data) {
  if (!matches.length) return `<h1>Matches</h1>${card('', notEnough('matches'))}`;
  const archs = [...new Set(matches.map((m) => m.opp.arch))].sort();
  const chip = (r, label) => `<button type="button" class="${F.res === r ? 'on' : ''}" data-res="${r}">${label}</button>`;
  DELTA = trophyDeltas(data.results?.curve || []);
  return `<h1>Matches</h1>
    <p class="muted small">${esc(data.scope?.name ?? '')} games, newest first. Tap one for its report.</p>
    <div id="mfilt" class="seg">${chip('all', 'All')}${chip('win', 'Wins')}${chip('loss', 'Losses')}${Object.keys(data.scope?.modes || {}).length > 1 ? Object.keys(data.scope.modes).map((k) => chip('mode:' + k, k)).join('') : ''}${matches.some((m) => m.replay) ? chip('replay', 'With replay') : ''}</div>
    <select id="march" class="sel" aria-label="Opponent deck type" style="margin:0 0 12px"><option value="">Any opponent deck type</option>${archs.map((a) => `<option value="${esc(a)}"${F.arch === a ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select>
    <div id="mlist">${groupsHtml(data)}</div>`;
}

function row(m, tz) {
  const [word, cls] = WORD[m.result] || WORD.draw, d = DELTA[m.t], j = entry(m.t);
  const tags = [DATA && Object.keys(DATA.scope?.modes || {}).length > 1 ? modeName(m.mode) : '', m.replay ? 'replay' : '', hasLabNote(m.t) ? 'replay notes' : '', j.tags.length || j.note ? 'noted' : ''].filter(Boolean);
  return `<a href="#/match/${encodeURIComponent(m.id)}" class="mr ${cls}">
    <span><b class="${cls}">${word}</b> <b>${m.score[0]}–${m.score[1]}</b><br><span class="muted small">vs ${esc(m.opp.arch)} · ${esc(time(m.t, tz))}${tags.length ? ' · ' + tags.join(' · ') : ''}</span></span>
    <span class="mrr">${d !== undefined ? `<b class="small ${d > 0 ? 'good' : d < 0 ? 'bad' : 'muted'}">${d > 0 ? '+' : ''}${d}</b>` : ''}<span class="chev">›</span></span></a>`;
}

const avg = (cards) => { const x = cards.map((c) => c.l).filter((v) => typeof v === 'number'); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };

function deck(title, d, icons) {
  const stats = [d.avg !== null ? `${d.avg} avg elixir` : null, d.cycle !== null ? `${d.cycle} cycle` : null].filter(Boolean).join(' · ');
  return `<p style="margin:0 0 4px"><b>${esc(title)}</b> · ${esc(d.arch)}</p><p class="muted small" style="margin:0 0 6px">${esc(stats)}</p>${deckGrid(d.cards, icons, { copy: true })}`;
}

// Bars show the towers still standing. The game lists only surviving princess towers.
function towers(label, t, max, crowns) {
  const bar = (name, v) => `<div class="trow"><span class="small">${esc(name)}</span><div class="bar"><i style="width:${v && max ? Math.max(4, Math.round((v / max) * 100)) : 0}%"></i></div><span class="small muted">${v ?? '–'}</span></div>`;
  const standing = t.princess.filter((x) => typeof x === 'number' && x > 0).sort((a, b) => b - a);
  const pname = (i) => (standing.length === 1 ? 'Princess' : i === 0 ? 'Princess 1' : 'Princess 2'); // the game does not say left or right
  return `<p style="margin:10px 0 4px"><b>${esc(label)}</b> <span class="muted small">· ${crowns === 0 ? 'no crowns lost' : `${crowns} crown${crowns === 1 ? '' : 's'} lost`}${t.king === 0 && crowns === 3 ? ' (king tower fell, which gives all 3)' : ''}</span></p>
    ${t.king === 0 ? '<div class="trow"><span class="small">King</span><div class="bar bad"><i style="width:0"></i></div><span class="small bad">down</span></div>' : bar('King', t.king)}${standing.map((v, i) => bar(pname(i), v)).join('')}${standing.length === 0 ? '<p class="muted small" style="margin:2px 0">No princess towers left.</p>' : ''}`;
}

function report(m, data) {
  const tz = data.tz;
  const [word, cls] = WORD[m.result] || WORD.draw;
  const mineGap = avg(m.me.cards), theirGap = avg(m.opp.cards);
  const gapTxt = mineGap !== null && theirGap !== null
    ? `Cards average ${mineGap.toFixed(1)} levels below max for you, ${theirGap.toFixed(1)} for them.` : 'Card levels not available.';
  const leakTxt = m.leak.me !== null || m.leak.opp !== null ? `Elixir leaked: you ${m.leak.me ?? '–'}, them ${m.leak.opp ?? '–'}.` : 'Elixir leaked not reported.';
  return `
    ${back('#/matches', 'Matches')}
    <h1><span class="${cls}">${word}</span> ${m.score[0]}–${m.score[1]}</h1>
    <p class="muted small" style="margin:-6px 2px 12px">${esc(prettyDate(m.t, tz))}, ${esc(time(m.t, tz))} · ${esc(modeName(m.mode))} · game ${m.game} of session</p>
    ${card('What the data shows', `<ul class="why">${m.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
      <p class="muted small">The game gives no in-match timeline, so these are factors that stand out, not proof of what decided it.</p>`)}
    ${card('Decks', `${deck('You', m.me.cards.length ? m.me : { ...m.me, cards: [] }, data.icons)}<hr class="sep">${deck('Opponent', m.opp, data.icons)}`)}
    ${card('Towers at the end', `${towers('Your towers', m.towers.me, data.towerMax, m.score[1])}${towers('Their towers', m.towers.opp, data.towerMax, m.score[0])}
      ${m.dmg ? `<hr class="sep"><p class="small" style="margin:0"><b>Estimated tower damage:</b> you dealt about <b class="good">${num(m.dmg.dealt)}</b> (${num(m.dmg.dealtKing)} to the king, ${num(m.dmg.dealtPrincess)} to princess towers) and took about <b class="bad">${num(m.dmg.taken)}</b>. You did ${pct(m.dmg.share)} of all tower damage.</p>` : ''}
      <p class="muted small" style="margin-top:10px">Closest view of the tower fight the data allows: the final state only. Damage numbers are estimates.</p>`)}
    ${replayCard(m.replay, m)}
    ${notesCard(m)}
    ${journalCard(m)}
    ${(() => { const n = getNote(keyFor('a', m.opp.arch)); return n ? card(`Your note: ${m.opp.arch} decks`, `<p style="white-space:pre-wrap;margin:0">${esc(n)}</p><a class="small" href="#/matchups" style="color:var(--accent)">Edit in Matchups</a>`) : ''; })()}
    ${card('Strength and elixir', `<p>${esc(gapTxt)}</p><p>${esc(leakTxt)}</p>`)}
    <button class="btn" id="share-btn" style="width:100%;margin:6px 0 14px">Share as picture</button>
  `;
}
