// Replay lab: pick a screen recording of a match. The phone watches it (nothing is uploaded), works out every play
// (card names come from the match's decks and the card cycle), reads the exact tower HP, then explains the pushes
// that decided the game and plays them back with commentary.
import { card, esc, plural, info } from '../ui.js';
import { saveNote, deleteNote, guessMatch } from '../lab/notes.js';

let ctx = { matches: [], tz: 'America/New_York', icons: {} };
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

async function compute() {
  const { buildStory } = await import('../lab/story.js'), M = await import('../lab/moments.js');
  const m = ctx.matches.find((x) => x.t === S.matchT);
  S.story = buildStory(S.an, decksFor(m));
  S.moments = M.findMoments(S.story); S.rows = M.playByPlay(S.story); S.sum = M.summary(S.story);
  if (S.matchT) saveNote(S.matchT, S.moments, S.an.duration);
}

const towerLine = (ts) => ts.length ? ts.sort((a, b) => a.k.localeCompare(b.k)).map((t) => `<span class="pill ${t.down ? 'bad' : t.end < t.max ? 'warn' : ''}">${t.k.endsWith('left') ? 'L' : 'R'} ${t.down ? 'down' : t.end.toLocaleString('en-US')}</span>`).join(' ') : '<span class="muted small">not read</span>';

function results() {
  const s = S.sum, st = S.story;
  const opts = ctx.matches.map((m) => `<option value="${esc(m.t)}"${m.t === S.matchT ? ' selected' : ''}>${esc(when(m.t))} · ${esc(m.result)} ${m.score ? m.score[0] + '–' + m.score[1] : ''} vs ${esc(m.opp?.arch || '')}</option>`).join('');
  const mrow = (m, i) => `<button type="button" class="lab-m" data-i="${i}"><span class="pill ${m.tone}">${KIND[m.kind][1]}</span><b>${esc(S.story.clock(m.hit))}</b><span>${esc(m.title)}</span></button>`;
  const prow = (r) => `<button type="button" class="pbp ${r.side} ${r.kind}" data-t="${r.t}"><span class="ck">${esc(r.clock)}</span><span class="who">${r.side === 'me' ? 'You' : 'Them'}</span><span class="tx">${esc(r.text)}${r.kind === 'play' && r.sure && r.sure < 0.75 ? ' <i>?</i>' : ''}</span>${r.cost ? `<span class="co">${r.cost}</span>` : ''}</button>`;
  return `${card('Which match is this?', ctx.matches.length ? `<select id="lab-match">${opts}<option value=""${S.matchT ? '' : ' selected'}>Not in the list</option></select><p class="muted small" style="margin:8px 0 0">${st.named ? 'Card names come from this match\'s decks. Notes are saved to it on this phone.' : 'Pick the match to name the cards (it needs both decks). Without it, plays show as elixir costs.'}</p>` : '<p class="muted small" style="margin:0">Load your games first (Settings) so the lab can name cards.</p>')}
    <section class="card hero"><h2>The match</h2>
      <div class="kv"><span>Your towers</span><span>${towerLine(s.me.towers)}</span></div>
      <div class="kv"><span>Their towers</span><span>${towerLine(s.opp.towers)}</span></div>
      <div class="kv"><span>Tower damage</span><span>you ${s.me.dealt.toLocaleString('en-US')} · them ${s.opp.dealt.toLocaleString('en-US')}</span></div>
      <div class="kv"><span>Plays</span><span>you ${s.me.plays} · them ${s.opp.plays}</span></div>
      <div class="kv"><span>Elixir wasted at 10</span><span class="${s.me.wasted > s.opp.wasted + 1 ? 'bad' : ''}">you ${s.me.wasted} · them ${s.opp.wasted}</span></div>
      ${s.reaction !== null ? `<div class="kv"><span>Time to answer their pushes</span><span>${s.reaction.toFixed(1)}s (typical)</span></div>` : ''}
      <button type="button" id="lab-all">Play the match with commentary</button></section>
    ${card('Key moments', S.moments.length ? S.moments.map(mrow).join('') : '<p class="muted" style="margin:0">Nothing stood out: no big tower damage, stopped pushes or wasted elixir.</p>')}
    <details class="card"><summary><h2 style="margin:0">Play by play (${S.rows.length})</h2></summary><p class="muted small">Every play the video showed, in order. Tap one to watch it. <i>?</i> = the card could be another with the same cost.</p><div id="lab-pbp">${S.rows.map(prow).join('')}</div></details>
    ${info('Elixir is read from both bars about 5 times a second; a play is a drop in the bar, and its exact cost is recovered by allowing for the +1 that elixir gains on a fixed beat. Card names come from the match\'s two decks and the card cycle (the same card cannot come back within 5 plays). Tower HP is read from the numbers above each tower, and HP can only go down, so stray misreads are ignored. A push is the attacker\'s cards before tower damage; a stopped push is a win-condition card that led to no damage. Clock times come from the double-elixir minute.', 'How the lab reads the video')}`;
}

export function render({ data } = {}) {
  ctx = { matches: (data?.matches || []).slice(0, 40), tz: data?.tz || ctx.tz, icons: data?.icons || {} };
  return `<h1>Replay lab</h1><p class="muted small">Pick a screen recording of one of your matches (phone upright, in-game replay). It is analysed on this phone and never uploaded.</p>
    ${card('', `<input id="lab-file" type="file" accept="video/*"><div id="lab-prog" class="muted small" style="margin-top:8px"></div>
      <div id="lab-stage" ${S.an ? '' : 'hidden'} style="margin-top:12px"><div style="position:relative"><video id="lab-video" playsinline muted controls ${S.url ? `src="${S.url}"` : ''}></video><div id="lab-over" hidden></div></div></div>`)}
    <div id="lab-out">${S.an && S.story ? results() : ''}</div>`;
}

export function bind() {
  const file = document.getElementById('lab-file'); if (!file) return;
  const prog = document.getElementById('lab-prog'), stage = document.getElementById('lab-stage'), outBox = document.getElementById('lab-out');
  const video = document.getElementById('lab-video'), over = document.getElementById('lab-over');
  const redraw = () => { outBox.innerHTML = results(); };
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f || S.busy) return;
    S.guide?.stop(); S.guide = null; S.busy = true; outBox.innerHTML = ''; stage.hidden = false; video.controls = false;
    prog.textContent = 'Opening video…';
    try {
      const A = await import('../lab/analyzer.js');
      await A.openVideo(f, video);
      prog.textContent = 'Watching the match… 0%';
      const t0 = Date.now();
      S.an = await A.analyze(video, { onProgress: (p) => { prog.textContent = `Watching the match… ${Math.round(p * 100)}%`; } });
      S.url = video.src; S.fileTime = f.lastModified;
      const g = guessMatch(ctx.matches, S.fileTime, S.an.duration);
      S.matchT = g.m && g.close ? g.m.t : (g.m ? g.m.t : null);
      await compute();
      prog.textContent = `Done in ${Math.round((Date.now() - t0) / 1000)}s. ${g.close ? 'Matched to your game by the recording time.' : 'Check the match below is the right one.'}`;
      redraw();
    } catch (e) { prog.textContent = `Could not read that video: ${e.message}`; }
    finally { S.busy = false; video.controls = true; video.currentTime = 0; }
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
    const b = e.target.closest('.lab-m'); if (b) { const m = S.moments[+b.dataset.i]; await start(m.start); return; }
    const p = e.target.closest('.pbp'); if (p) { S.guide?.stop(); S.guide = null; stage.scrollIntoView({ block: 'start', behavior: 'smooth' }); video.currentTime = Math.max(0, +p.dataset.t - 2); video.playbackRate = 1; video.play().catch(() => {}); }
  });
}
