// Replay lab: pick a screen recording from the phone; it is watched here on the phone (nothing is uploaded),
// key moments are listed, and a guided replay slows down before each one and explains it on screen.
import { card, esc } from '../ui.js';
import { mmss } from '../lab/moments.js';
import { saveNote, moveNote, guessMatch } from '../lab/notes.js';

let ctx = { matches: [], tz: 'America/New_York' };
const idOf = (t) => encodeURIComponent((ctx.matches.find((m) => m.t === t) || {}).id ?? '');
const when = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: ctx.tz, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
let state = { moments: null, duration: 0, matchT: null, fileTime: 0, busy: false, url: null, video: null, guide: null };

export function render({ data } = {}) {
  ctx = { matches: (data?.matches || []).slice(0, 25), tz: data?.tz || ctx.tz };
  return `<h1>Replay lab</h1>
    <p class="muted small" style="margin:-6px 2px 10px">Pick a screen recording of a match (phone upright). It is analysed on this phone and never uploaded.</p>
    ${card('', `<input id="lab-file" type="file" accept="video/*" style="width:100%;font-size:16px"><div id="lab-prog" class="muted small" style="margin-top:8px"></div>
      <div id="lab-stage" hidden><div style="position:relative"><video id="lab-video" playsinline muted controls style="width:100%;border-radius:12px;background:#000;max-height:60vh"></video><div id="lab-over" hidden></div></div><button type="button" id="lab-exit" class="ghost" hidden style="margin-top:8px">Exit replay (full speed)</button></div>`)}
    <div id="lab-save"></div><div id="lab-list"></div>`;
}

const row = (m, i) => `<button class="ghost lab-m" data-i="${i}" style="text-align:left;justify-content:flex-start;height:auto;padding:10px 14px"><span class="pill ${m.tone}">${{ damage: 'Tower hit', trade: 'Tower trade', gap: 'Elixir gap', cashed: 'Lead cashed', leadwasted: 'Lead wasted', cashedby: 'Their lead', leadheld: 'Lead held', defended: 'Defended', counter: 'Counter', countered: 'Countered', wasted: 'No damage', oneplay: 'One-play stop', oneplaylost: 'One-play stop', hardcounter: 'Hard counter', outcountered: 'Out-traded' }[m.kind] || m.kind}</span> <b>${esc(mmss(m.hit))}</b> ${esc(m.title)}</button>`;

export function bind() {
  const file = document.getElementById('lab-file'); if (!file) return;
  const saveBox = document.getElementById('lab-save'), prog = document.getElementById('lab-prog'), list = document.getElementById('lab-list'), stage = document.getElementById('lab-stage');
  const video = document.getElementById('lab-video'), over = document.getElementById('lab-over'), exit = document.getElementById('lab-exit');
  const end = (msg) => { state.guide?.stop(); state.guide = null; video.controls = true; video.playbackRate = 1; exit.hidden = true; over.hidden = !msg; over.innerHTML = msg ? `<div class="lab-cap">${msg}</div>` : ''; if (msg) setTimeout(() => { over.hidden = true; }, 3500); };
  exit.addEventListener('click', () => end(''));
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f || state.busy) return;
    state.busy = true; list.innerHTML = ''; prog.textContent = 'Opening video… (this can take a few seconds for long recordings)';
    try {
      const { openVideo, analyze } = await import('../lab/analyzer.js'); const { findMoments } = await import('../lab/moments.js');
      const v = await openVideo(f);
      const an = await analyze(v, { onProgress: (p) => { prog.textContent = `Watching the match… ${Math.round(p * 100)}%`; } });
      state.moments = findMoments(an); state.url = v.src; state.duration = an.duration; state.fileTime = f.lastModified;
      video.src = v.src; stage.hidden = false;
      prog.textContent = state.moments.length ? 'Tap a moment to replay it with commentary.' : 'No big moments found: no large tower hits or long elixir gaps in this recording.';
      list.innerHTML = card('Key moments', state.moments.map(row).join('<div style="height:8px"></div>'));
      showSave();
    } catch (e) { document.querySelectorAll('body > video').forEach((x) => x.remove()); prog.textContent = `Could not read that video: ${e.message}`; } finally { state.busy = false; }
  });
  function showSave() {
    if (!state.moments?.length) { saveBox.innerHTML = ''; return; }
    if (!ctx.matches.length) { saveBox.innerHTML = card('', '<p class="muted small">Load your games first (Settings) to attach these notes to a match.</p>'); return; }
    const g = guessMatch(ctx.matches, state.fileTime, state.duration); state.matchT = g.m.t;
    saveNote(state.matchT, state.moments, state.duration);
    saveBox.innerHTML = card('Notes saved', `<p class="small">Saved to the match below, on this phone only. The video is not kept. ${g.close ? 'Matched by the time of the recording.' : 'I could not match the time, so check this is the right game.'}</p>
      <select id="lab-match" style="width:100%;min-height:44px;font-size:16px">${ctx.matches.map((m) => `<option value="${esc(m.t)}"${m.t === state.matchT ? ' selected' : ''}>${esc(when(m.t))} · ${esc(m.result)} ${m.score ? m.score[0] + '–' + m.score[1] : ''} vs ${esc(m.opp?.arch || '')}</option>`).join('')}</select>
      <a href="#/match/${idOf(state.matchT)}" id="lab-open" class="small" style="display:inline-block;margin-top:8px">Open that match</a>`);
    document.getElementById('lab-match').addEventListener('change', (e) => { moveNote(state.matchT, e.target.value); state.matchT = e.target.value; document.getElementById('lab-open').setAttribute('href', `#/match/${idOf(state.matchT)}`); });
  }
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('.lab-m'); if (!b || !state.moments) return;
    end(''); video.controls = false; exit.hidden = false; stage.scrollIntoView({ block: 'start' });
    const { guide } = await import('../lab/player.js');
    state.guide = guide(video, over, state.moments[+b.dataset.i], { onDone: () => end('Replay finished. Pick another moment below.') });
  });
}
