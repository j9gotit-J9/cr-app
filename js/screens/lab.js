// Replay lab: pick a screen recording of a match. The phone watches it (nothing is uploaded), works out every play
// (card names come from the match's decks and the card cycle), reads the exact tower HP, then explains the pushes
// that decided the game and plays them back with commentary.
import { card, esc, plural, info } from '../ui.js';
import { saveNote, deleteNote, guessMatch, allNotes } from '../lab/notes.js';
import { CAUSE_TEXT } from '../lab/verdict.js';
import { elixirAt } from '../lab/story.js';

let ctx = { matches: [], tz: 'America/New_York', icons: {}, data: null };
let S = { an: null, url: '', fileTime: 0, matchT: null, story: null, moments: [], rows: [], sum: null, busy: false, guide: null };
const when = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: ctx.tz, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
const idOf = (t) => encodeURIComponent((ctx.matches.find((m) => m.t === t) || {}).id ?? '');
const KIND = { down: ['bad', 'Tower down'], hit: ['bad', 'Tower hit'], stopped: ['good', 'Stopped'], leak: ['warn', 'Elixir wasted'] };

function decksFor(m) {
  if (!m) return null;
  const side = (cards) => (cards || []).map((c) => ({ name: c.n, cost: ctx.icons[c.n]?.c }));
  const d = { me: side(m.me?.cards), opp: side(m.opp?.cards) };
  return d.me.length === 8 && d.me.every((c) => typeof c.cost === 'number') ? d : { me: d.me.every((c) => typeof c.cost === 'number') ? d.me : [], opp: d.opp.every((c) => typeof c.cost === 'number') ? d.opp : [] };
}

// Official card pictures for naming cards (made by the data update; public game art, no player data). Fetched from
// your data repo when signed in (always the newest cards), else the copy that ships with the app. Kept for a day.
const ART_KEY = 'cr-cardart-v2';
async function loadArt() {
  let cached = null; try { cached = JSON.parse(localStorage.getItem(ART_KEY)); } catch { /* none */ }
  if (cached?.d && Date.now() - cached.t < 86400000) return cached.d;
  const { loadSettings } = await import('../data.js'), s = loadSettings();
  const tries = [];
  if (s.repo && s.token) tries.push(() => fetch(`https://api.github.com/repos/${s.repo}/contents/data/cardart.json?_=${Date.now()}`, { cache: 'no-store', headers: { Authorization: `Bearer ${s.token}`, Accept: 'application/vnd.github.raw+json' } }));
  tries.push(() => fetch('cardart.json', { cache: 'no-cache' }));
  for (const go of tries) {
    try { const r = await go(); if (!r.ok) continue; const d = await r.json(); if (d && Object.keys(d).length > 50) { try { localStorage.setItem(ART_KEY, JSON.stringify({ t: Date.now(), d })); } catch { /* storage full */ } return d; } } catch { /* next */ }
  }
  return cached?.d || null;
}

async function compute() {
  const { buildStory } = await import('../lab/story.js'), M = await import('../lab/moments.js');
  const m = ctx.matches.find((x) => x.t === S.matchT);
  const decks = decksFor(m);
  S.art = await loadArt();
  S.story = buildStory(S.an, decks, {}, S.art);
  S.moments = M.findMoments(S.story); S.rows = M.playByPlay(S.story); S.sum = M.summary(S.story); S.cards = M.cardReport(S.story);
  const V = await import('../lab/verdict.js'); S.verdict = V.verdict(S.story, m?.result || null);
  if (S.matchT) saveNote(S.matchT, S.moments, S.an.duration, S.sum, S.verdict, opponentPlays(S.story));
}

// The opponent's plays (time, cost, card if known), kept with the match notes so the Train section can turn your own
// games into counting drills. Cards only: no names, no video.
const opponentPlays = (st) => ({ deck: (st.sides.opp.deck || []).map((c) => ({ name: c.name, cost: c.cost })), start: st.tl.start, double: st.tl.double, end: st.tl.end,
  plays: st.sides.opp.plays.filter((p) => !p.other).map((p) => ({ t: +(p.t - st.tl.start).toFixed(1), cost: p.cost, card: p.card || null, e: elixirAt(st.lv.opp, p.t - 0.3) })) });

function verdictCard() {
  const v = S.verdict; if (!v || !S.story) return '';
  const head = v.result === 'win' ? 'Why you won' : v.result === 'loss' ? 'Why you lost' : 'What decided it';
  const row = (x, i) => `<button type="button" class="vd-row" data-t="${Math.max(0, x.t - 6)}"><span class="vd-n ${x.good ? 'good' : 'bad'}">${i + 1}</span><span class="vd-tx"><b>${esc(x.title)}</b><span class="muted small">${esc(x.detail)}</span></span><span class="vd-ck">${esc(x.clock || '')} ▸</span></button>`;
  const body = v.why.length ? v.why.map(row).join('') : '<p class="muted" style="margin:0">Nothing big stood out: no push took serious damage and no big elixir swings. A close game decided by small things the video cannot see, like placement.</p>';
  const also = v.also ? `<div class="group" style="margin-top:12px">${v.result === 'win' ? 'Watch out for' : 'What went right'}</div>${row(v.also, -1).replace('>0<', '>•<')}` : '';
  return `<section class="card verdict"><h2>${head}</h2>${body}${also}<p class="muted small" style="margin:10px 0 0">Ranked by the tower damage or elixir each was worth. Tap one to watch it. The video shows elixir, cards and tower HP; it cannot show where cards were placed.</p></section>`;
}

const towerLine = (ts) => ts.length ? ts.sort((a, b) => a.k.localeCompare(b.k)).map((t) => `<span class="pill ${t.down ? 'bad' : t.end < t.max ? 'warn' : ''}">${t.k.endsWith('left') ? 'L' : 'R'} ${t.down ? 'down' : t.end.toLocaleString('en-US')}</span>`).join(' ') : '<span class="muted small">not read</span>';

const BY = { art: 'the card art in the video', cost: 'only card at that cost', cycle: 'card cycle', tie: 'same cost as another card' };
function cardsCard() {
  if (!S.cards) return '';
  const st = S.story, allPlays = [...st.sides.me.plays, ...st.sides.opp.plays].filter((p) => !p.other);
  const named = allPlays.filter((p) => p.card).length, art = allPlays.filter((p) => p.by === 'art').length;
  const deckNames = [...(st.sides.me.deck || []), ...(st.sides.opp.deck || [])].map((c) => c.name);
  const noArt = S.art ? deckNames.filter((n) => !S.art[n]).length : deckNames.length;
  const row = (r) => `<div class="crd"><div class="crd-h"><b>${esc(r.name)}</b><span class="co">${r.cost}</span><span class="muted small">${r.plays}×</span>${r.unsure ? '<span class="idm bad">not sure</span>' : `<span class="idm ${r.sure >= 0.85 ? 'good' : r.sure >= 0.6 ? 'warn' : 'bad'}" title="How sure the name is">${Math.round(r.sure * 100)}%</span>`}</div>
    <div class="muted small">${[r.pushes ? `in ${`${r.pushes} ${r.pushes === 1 ? 'push' : 'pushes'}`} that did ~${r.dmg.toLocaleString('en-US')} tower damage${r.downs ? ` (${r.downs} took a tower)` : ''}` : '', r.answered ? `helped answer ${`${r.answered} ${r.answered === 1 ? 'push' : 'pushes'}`}${r.stoppedClean ? ` (${r.stoppedClean} fully stopped)` : ''}` : ''].filter(Boolean).join(' · ') || 'no tower damage or answers linked to it'} ${r.unsure ? '' : ` · named by ${esc(BY[r.by] || r.by)}`}</div></div>`;
  return `<details class="card" open><summary><h2 style="margin:0">Cards in this match</h2></summary>
    <p class="muted small">${named} of ${allPlays.length} plays named for certain${art ? ` (${art} from the card art in the video)` : ''}. The % is how sure the name is.${!S.art ? ' The card pictures could not be loaded (no connection?), so cards that cost the same can only show as "A or B". Analyse again when online.' : noArt ? ` ${noArt} of these cards have no picture yet (new cards arrive with the next data update).` : ''} Names come from the card shown in "Next", so the last few plays of a match (which never come round again) can stay unsure.</p>
    <div class="group" style="margin-top:10px">You</div>${S.cards.me.map(row).join('')}
    <div class="group" style="margin-top:14px">Them</div>${S.cards.opp.map(row).join('')}
    <p class="muted small" style="margin-top:10px">Tower damage is shared equally between the cards of a push: the video shows tower HP, not which troop hit.</p></details>`;
}

function results() {
  const s = S.sum, st = S.story;
  const opts = ctx.matches.map((m) => `<option value="${esc(m.t)}"${m.t === S.matchT ? ' selected' : ''}>${esc(when(m.t))} · ${esc(m.result)} ${m.score ? m.score[0] + '–' + m.score[1] : ''} vs ${esc(m.opp?.arch || '')}</option>`).join('');
  const mrow = (m, i) => `<button type="button" class="lab-m" data-i="${i}"><span class="pill ${m.tone}">${KIND[m.kind][1]}</span><b>${esc(S.story.clock(m.hit))}</b><span>${esc(m.title)}</span></button>`;
  const prow = (r) => `<button type="button" class="pbp ${r.side} ${r.kind}" data-t="${r.t}"><span class="ck">${esc(r.clock)}</span><span class="who">${r.side === 'me' ? 'You' : 'Them'}</span><span class="tx">${esc(r.text)}${r.kind === 'play' && r.sure && r.sure < 0.75 ? ' <i>?</i>' : ''}</span>${r.cost ? `<span class="co">${r.cost}</span>` : ''}</button>`;
  return `${card('Which match is this?', ctx.matches.length ? `<select id="lab-match">${opts}<option value=""${S.matchT ? '' : ' selected'}>Not in the list</option></select><p class="muted small" style="margin:8px 0 0">${st.named ? 'Card names come from this match\'s decks. Notes are saved to it on this phone.' : 'Pick the match to name the cards (it needs both decks). Without it, plays show as elixir costs.'}</p>` : '<p class="muted small" style="margin:0">Load your games first (Settings) so the lab can name cards.</p>')}
    ${verdictCard()}
    <section class="card hero"><h2>The match</h2>
      <div class="kv"><span>Your towers</span><span>${towerLine(s.me.towers)}</span></div>
      <div class="kv"><span>Their towers</span><span>${towerLine(s.opp.towers)}</span></div>
      <div class="kv"><span>Tower damage</span><span>you ${s.me.dealt.toLocaleString('en-US')} · them ${s.opp.dealt.toLocaleString('en-US')}</span></div>
      <div class="kv"><span>Plays</span><span>you ${s.me.plays} · them ${s.opp.plays}</span></div>
      <div class="kv"><span>Elixir wasted at 10</span><span class="${s.me.wasted > s.opp.wasted + 1 ? 'bad' : ''}">you ${s.me.wasted} · them ${s.opp.wasted}</span></div>
      ${s.reaction !== null ? `<div class="kv"><span>Time to answer their pushes</span><span>${s.reaction.toFixed(1)}s (typical)</span></div>` : ''}
      <button type="button" id="lab-all">Play the match with commentary</button></section>
    ${cardsCard()}
    ${card('Key moments', S.moments.length ? S.moments.map(mrow).join('') : '<p class="muted" style="margin:0">Nothing stood out: no big tower damage, stopped pushes or wasted elixir.</p>')}
    <details class="card"><summary><h2 style="margin:0">Play by play (${S.rows.length})</h2></summary><p class="muted small">Every play the video showed, in order. Tap one to watch it. <i>?</i> = the card could be another with the same cost.</p><div id="lab-pbp">${S.rows.map(prow).join('')}</div></details>
    ${info('Elixir is read from both bars about 5 times a second; a play is a drop in the bar, and its exact cost is recovered by allowing for the +1 that elixir gains on a fixed beat. Card names come from the match\'s two decks and the card cycle (the same card cannot come back within 5 plays). Tower HP is read from the numbers above each tower, and HP can only go down, so stray misreads are ignored. A push is the attacker\'s cards before tower damage; a stopped push is a win-condition card that led to no damage. Clock times come from the double-elixir minute.', 'How the lab reads the video')}`;
}

// Patterns across every recording you have analysed (from the notes saved on this phone).
export function labTrends(notes) {
  const list = Object.values(notes || {}).filter((n) => n.v === 2);
  if (list.length < 2) return null;
  const ms = list.flatMap((n) => n.moments || []), c = (k) => ms.filter((m) => m.lesson === k).length;
  const react = list.map((n) => n.sum?.reaction).filter((x) => typeof x === 'number').sort((a, b) => a - b);
  const wasted = list.map((n) => n.sum?.wasted).filter((x) => typeof x === 'number');
  const items = [
    ['late', 'You answered their push late (3.5s+)'], ['low', 'You were low on elixir when they committed'], ['light', 'Your answer was too small for their push'],
    ['none', 'Nothing was played against their push'], ['intofull', 'You pushed into a full elixir bar'], ['leak', 'You sat at full elixir'],
    ['punish', 'You punished them while they were low'], ['defended', 'You stopped their push cleanly'],
  ].map(([k, label]) => ({ k, label, n: c(k) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  // what decided your losses, from each match's verdict (one count per match per reason)
  const losses = list.filter((n) => n.verdict?.result === 'loss'), seen = {};
  for (const n of losses) for (const k of new Set(n.verdict.keys || [])) seen[k] = (seen[k] || 0) + 1;
  const decides = Object.entries(seen).map(([k, c]) => ({ k, n: c })).sort((a, b) => b.n - a.n);
  return { matches: list.length, losses: losses.length, decides, items, reaction: react.length ? react[react.length >> 1] : null, wasted: wasted.length ? wasted.reduce((a, b) => a + b, 0) / wasted.length : null };
}
function trends() {
  const t = labTrends(allNotes()); if (!t) return '';
  const dec = t.decides.length ? `<div class="group">What usually costs you games</div>${t.decides.slice(0, 4).map((x) => `<div class="kv"><span>${esc(CAUSE_TEXT[x.k] || x.k)}</span><b class="bad">${x.n} of ${t.losses} losses</b></div>`).join('')}<div class="group" style="margin-top:12px">Moments</div>` : '';
  return card(`Across your ${t.matches} analysed matches`, `${dec}${t.items.slice(0, 6).map((x) => `<div class="kv"><span>${esc(x.label)}</span><b class="${['punish', 'defended'].includes(x.k) ? 'good' : 'bad'}">${x.n}×</b></div>`).join('')}
    ${t.reaction !== null ? `<div class="kv"><span>Typical time to answer their pushes</span><b>${t.reaction.toFixed(1)}s</b></div>` : ''}${t.wasted !== null ? `<div class="kv"><span>Elixir you waste per match</span><b>${t.wasted.toFixed(1)}</b></div>` : ''}
    <p class="muted small" style="margin:8px 0 0">The most common problem across matches is the one worth fixing first.</p>`);
}

export function render({ data } = {}) {
  ctx = { matches: (data?.matches || []).slice(0, 40), tz: data?.tz || ctx.tz, icons: data?.icons || {}, data };
  return `<h1>Replay lab</h1><p class="muted small">Pick a screen recording of one of your matches (phone upright, in-game replay). It is analysed on this phone and never uploaded.</p>
    ${card('', `<input id="lab-file" type="file" accept="video/*"><div id="lab-prog" class="muted small" style="margin-top:8px"></div>
      <div id="lab-quiz" hidden style="margin-top:14px"></div>
      <div id="lab-stage" ${S.an ? '' : 'hidden'} style="margin-top:12px"><video id="lab-video" playsinline muted controls ${S.url ? `src="${S.url}"` : ''}></video><div id="lab-cc" hidden></div></div>`)}
    <div id="lab-out">${S.an && S.story ? results() : ''}</div>${trends()}`;
}

export function bind() {
  const file = document.getElementById('lab-file'); if (!file) return;
  const prog = document.getElementById('lab-prog'), stage = document.getElementById('lab-stage'), outBox = document.getElementById('lab-out');
  const video = document.getElementById('lab-video'), over = document.getElementById('lab-cc');
  const redraw = () => { outBox.innerHTML = results(); };
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f || S.busy) return;
    S.guide?.stop(); S.guide = null; S.busy = true; outBox.innerHTML = ''; stage.hidden = false; video.controls = false;
    const quiz = document.getElementById('lab-quiz'); quiz.hidden = false; quiz.innerHTML = ''; import('../trivia.js').then((T) => { if (S.busy) { quiz.innerHTML = '<p class="muted small" style="margin:0 0 8px">Trivia while you wait</p><div id="lab-quiz-in"></div>'; T.mountTrivia(document.getElementById('lab-quiz-in'), ctx.data); } });
    prog.textContent = 'Opening video…';
    try {
      const A = await import('../lab/analyzer.js');
      await A.openVideo(f, video);
      prog.textContent = 'Watching the match… 0%';
      const t0 = Date.now();
      S.an = await A.analyze(video, { onProgress: (p, r) => { prog.textContent = `Watching the match… ${Math.round(p * 100)}%${r ? ` · ${r >= 10 ? Math.round(r) : r.toFixed(1)}× speed` : ''}`; } });
      S.url = video.src; S.fileTime = f.lastModified;
      const g = guessMatch(ctx.matches, S.fileTime, S.an.duration);
      S.matchT = g.m && g.close ? g.m.t : (g.m ? g.m.t : null);
      await compute();
      prog.textContent = `Done in ${Math.round((Date.now() - t0) / 1000)}s. ${g.close ? 'Matched to your game by the recording time.' : 'Check the match below is the right one.'}`;
      redraw();
    } catch (e) { prog.textContent = `Could not read that video: ${e.message}`; }
    finally { S.busy = false; video.controls = true; video.currentTime = 0; const qz = document.getElementById('lab-quiz'); if (qz) { qz.hidden = true; qz.innerHTML = ''; } }
  });
  outBox.addEventListener('change', async (e) => {
    if (e.target.id !== 'lab-match') return;
    if (S.matchT) deleteNote(S.matchT);
    S.matchT = e.target.value || null; await compute(); redraw();
  });
  const start = async (from, moments = S.moments) => {
    stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const { commentary } = await import('../lab/player.js');
    if (S.guide) { S.guide.jump(from); return; }
    S.guide = commentary(video, over, moments, { from, onEnd: () => { S.guide = null; } });
  };
  outBox.addEventListener('click', async (e) => {
    if (!S.story) return;
    if (e.target.closest('#lab-all')) { await start(Math.max(0, S.story.tl.start - 1)); return; }
    const vr = e.target.closest('.vd-row'); if (vr) { await start(+vr.dataset.t); return; }
    const b = e.target.closest('.lab-m'); if (b) { const m = S.moments[+b.dataset.i]; await start(m.start); return; }
    const p = e.target.closest('.pbp'); if (p) { S.guide?.stop(); S.guide = null; video.controls = true; stage.scrollIntoView({ block: 'start', behavior: 'smooth' }); video.currentTime = Math.max(0, +p.dataset.t - 2); video.playbackRate = 1; video.play().catch(() => {}); }
  });
}
