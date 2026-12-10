// Train: learn to count the opponent's elixir and card cycle, the way top players do. Short lessons, drills at six
// levels (paused step-by-step puzzles and real-time rounds that freeze and ask), a daily puzzle, drills built from your
// own analysed replays, and your accuracy per skill. Everything runs on this phone.
import { card, esc, cardImg } from '../ui.js';
import { simulate, question, grade, freezeTimes, clockOf, countSteps, LEVELS, KINDS, rng, regen, START } from '../train/engine.js';
import { deckPool } from '../train/decks.js';
import * as P from '../train/progress.js';
import { allNotes } from '../lab/notes.js';

let D = null, R = null, loop = 0;
const ROOT = 'tr-root';
const N_Q = 5;
const icons = () => D?.icons || {};
const pctTxt = (x) => (x === null || x === undefined ? '–' : `${Math.round(x * 100)}%`);

// ---------- lessons (rules from Supercell's own "Elixir" page; techniques used by top players)
const LESSONS = [
  { k: 'how', title: '1. How elixir works', level: 1, body: `
    <p>Everyone starts a battle with <b>5 elixir</b>, and the bar stops at <b>10</b>.</p>
    <ul><li><b>Normal time (first 2 minutes):</b> +1 every <b>2.8 seconds</b>. From empty to full takes 28 seconds.</li>
    <li><b>Last minute (double elixir):</b> +1 every <b>1.4 seconds</b>. Empty to full in 14 seconds.</li>
    <li><b>Overtime:</b> double for its first minute, then <b>triple</b> (+1 about every 0.93 seconds).</li></ul>
    <p><b>Why it matters:</b> at 10, the bar stops filling. Every second spent full is elixir thrown away ("leaking"). If you know they are full, you know their next push can be big.</p>` },
  { k: 'count', title: '2. Counting their elixir', level: 1, body: `
    <p>You cannot see their bar, so you keep a running number in your head.</p>
    <ol><li><b>Start at 5</b> when the battle starts.</li>
    <li><b>Add time:</b> about <b>+1 every 3 seconds</b> (+2 every 6 s, +3.5 every 10 s). In double elixir, twice that.</li>
    <li><b>Subtract every card</b> they play, by its cost.</li>
    <li><b>Never go past 10.</b> If they wait a long time, they are full and wasting.</li></ol>
    <p><b>The shortcut top players use:</b> count the <b>difference</b>, not their total. You both gain elixir at the same speed, so if neither of you sat at 10, <b>their elixir = your elixir + what you spent − what they spent</b> since you were level (at the start you are both on 5). You can see your own bar, so you only track the trade: "they spent 7, I spent 4, they are 3 behind me".</p>
    <p><b>Checkpoints that fix mistakes:</b> when they drop a big card, they had at least its cost (an 8-elixir Golem means they had 8+, so right after they have 2 or less). If they play nothing for 28 seconds in normal time (14 in double elixir), they are full for certain, even if they started from empty.</p>` },
  { k: 'cycle', title: '3. Counting their cycle', level: 3, body: `
    <p>A deck is 8 cards: <b>4 in hand</b>, 4 waiting in a line. A card that is played goes to the <b>back of the line</b>.</p>
    <p><b>The rule:</b> their hand is every card <b>except the last 4 they played</b>.</p>
    <p>So a card they just played cannot come back until they play <b>4 more</b>. Their Hog Rider just went down? You are safe from Hog for their next 3 plays; after the 4th, it is back.</p>
    <p><b>How to track it in a real game:</b> you do not need all 8. Track two cards: their <b>win condition</b>, and <b>the card that counters yours</b>. When one is played, count their plays: 1, 2, 3, 4, back.</p>
    <p>At the start, nobody knows their hand until they have played 4 different cards. After that, it is always known.</p>` },
  { k: 'use', title: '4. Using it to win', level: 4, body: `
    <ul><li><b>Punish low elixir:</b> if they are at 3 or less and you have 7+, push (often the other lane). They cannot answer fully.</li>
    <li><b>Play around their counter:</b> if the card that stops your win condition was in their last 4 plays, it is not in their hand. That is your window.</li>
    <li><b>Do not push into a full bar:</b> if they have been waiting, expect a full answer and a counterpush.</li>
    <li><b>Double elixir:</b> everything comes back twice as fast. A card played 4 plays ago may be back in seconds.</li></ul>` },
];

// ---------- the main Train page
function home() {
  const p = P.load(), sk = P.skills(p), st = P.streak(p), todayDone = p.daily[P.dayKey()];
  const replays = replayDecks();
  const lvl = (L) => { const open = L.n <= p.unlocked, r = p.runs[L.n];
    return `<button type="button" class="tr-lvl${open ? '' : ' locked'}" data-go="level" data-n="${L.n}" ${open ? '' : 'disabled'}><span class="tr-ln">${L.n}</span><span class="tr-lt"><b>${esc(L.name)}</b><span class="muted small">${esc(L.about)}</span><span class="small">${L.live ? 'Real time' : 'Step by step'}${r ? ` · best ${pctTxt(r.best)}` : ''}${open ? '' : ' · pass the level before to unlock'}</span></span></button>`; };
  const bar = (k) => { const s = sk[k]; return `<div class="kv"><span>${esc(KINDS[k])}</span><span>${s.n ? `<b class="${s.acc >= 0.8 ? 'good' : s.acc >= 0.5 ? 'warn' : 'bad'}">${pctTxt(s.acc)}</b> <span class="muted small">last ${s.n}</span>` : '<span class="muted small">not tried yet</span>'}</span></div>`; };
  return `<h1>Train</h1><p class="muted small">Learn to count their elixir and their card cycle, the two skills that tell you when to push and when to wait. Practice here, then use it in real games.</p>
    <section class="card hero"><h2>Today's puzzle</h2>
      <p style="margin:0 0 10px">${todayDone !== undefined ? `Done today: <b>${pctTxt(todayDone)}</b>. A new one comes tomorrow.` : `${N_Q} questions at your level, step by step. About 3 minutes.`}</p>
      <div class="kv"><span>Streak</span><b>${st} ${st === 1 ? 'day' : 'days'}</b></div>
      <button type="button" data-go="daily">${todayDone !== undefined ? 'Play it again' : 'Start today\'s puzzle'}</button></section>
    ${card('Levels', `<p class="muted small" style="margin:0 0 10px">Score 80% (4 of 5) to unlock the next level. "Close" (elixir off by 1, or 3 of 4 hand cards) counts as half.</p>${LEVELS.map(lvl).join('')}`)}
    ${card('Lessons', LESSONS.map((l) => `<details class="tr-lesson"><summary><b>${esc(l.title)}</b></summary><div class="tr-lb">${l.body}<button type="button" class="ghost" data-go="level" data-n="${Math.min(l.level, p.unlocked)}">Practice this</button></div></details>`).join(''))}
    ${replays.length ? card('From your replays', `<p class="muted small" style="margin:0 0 10px">Real opponents from matches you ran through the Replay lab: their actual plays, and the elixir their bar really showed.</p><button type="button" data-go="replay">Count a real opponent (${replays.length} ${replays.length === 1 ? 'match' : 'matches'})</button>`) : ''}
    ${card('Your accuracy', `${['elixir', 'hand', 'back', 'afford'].map(bar).join('')}<p class="muted small" style="margin:8px 0 0">Over your last 30 answers of each kind.</p>`)}
    <button type="button" class="ghost" id="tr-reset">Reset training progress</button>`;
}

// ---------- drills from your own replays (lab notes keep the opponent's plays and their real elixir)
function replayDecks() {
  return Object.entries(allNotes()).map(([t, n]) => ({ t, ...n.opp })).filter((x) => x.plays?.length >= 8 && x.plays.filter((p) => typeof p.e === 'number').length >= 5);
}
function replayRun(seed) {
  const list = replayDecks(), r = rng(seed), x = r.pick(list);
  const plays = x.plays.map((p) => ({ ...p, card: p.card || `a ${p.cost}-elixir card` }));
  const asks = r.shuffle(plays.map((p, i) => i).filter((i) => i >= 3 && typeof plays[i].e === 'number')).slice(0, N_Q).sort((a, b) => a - b);
  const qs = asks.map((i) => {
    const p = plays[i], before = plays.slice(0, i);
    // the count with the game's rules, next to what their bar actually showed in the video
    let e = START, now = 0; for (const q of before) { e = regen(e, now, q.t - now) - q.cost; now = q.t; } const est = regen(e, now, p.t - 0.05 - now);
    return { kind: 'elixir', T: p.t - 0.05, type: 'number', prompt: `Their next card comes down at ${clockOf(p.t)}. How much elixir do they have just before it?`, answer: p.e,
      explain: [`Their bar in your video showed ${p.e}.`, `Counting with the game's rules from 5 at the start gives ${Math.round(est * 10) / 10}${Math.abs(est - p.e) >= 1.5 ? ' (Hero or Champion abilities, or Elixir Collector, also move it)' : ''}.`, `Then they played ${p.card} (${p.cost}).`] };
  });
  return { mode: 'replay', label: 'A real opponent from your replays', level: { name: 'Your replay', live: false, help: true }, deck: x.deck || [], sim: { plays, deck: x.deck || [], length: plays[plays.length - 1].t + 1 }, qs, i: 0, got: [], phase: 'ask' };
}

// ---------- starting a drill
function newRun(mode, n) {
  const p = P.load(), today = P.dayKey();
  if (mode === 'replay') return replayRun(`${Date.now()}`);
  const daily = mode === 'daily';
  const L = daily ? { ...LEVELS[Math.min(p.unlocked, LEVELS.length) - 1], live: false } : LEVELS[n - 1];
  const kinds = daily ? [...new Set(LEVELS.slice(0, p.unlocked).flatMap((x) => x.kinds))] : L.kinds;
  const seed = daily ? `daily-${today}` : `${Date.now()}-${n}`, r = rng(seed);
  const pick = r.pick(deckPool(D));
  const sim = simulate(pick.deck, { seed: `${seed}-sim`, length: L.length, pace: L.pace });
  const Ts = freezeTimes(sim, N_Q, kinds, r);
  const qs = Ts.map((T, i) => question(sim, T, kinds[(i + r.int(0, kinds.length - 1)) % kinds.length], r));
  return { mode, n, label: daily ? `Today's puzzle · ${today}` : `Level ${L.n}: ${L.name}`, level: L, deck: pick.deck, deckLabel: pick.label, sim, qs, i: 0, got: [], phase: L.live ? 'play' : 'ask', simT: 0 };
}

// ---------- the drill screen
const cardTile = (name, cost, cls = '') => `<span class="tr-card ${cls}">${cardImg(name, icons())}<span class="co">${cost}</span></span>`;
function drill() {
  if (!R) return '<p class="muted">No drill running. <a href="#/train">Back to Train</a></p>';
  const L = R.level, q = R.qs[R.i];
  const score = R.got.reduce((s, g) => s + P.pts(g), 0);
  const head = `<div class="tr-top"><b>${esc(R.label)}</b><span class="muted small">Question ${Math.min(R.i + 1, R.qs.length)} of ${R.qs.length} · score ${score}</span></div>`;
  const deck = R.deck.length ? `<div class="tr-deck">${R.deck.map((c) => cardTile(c.name, c.cost)).join('')}</div><p class="muted small" style="margin:4px 0 0">Their deck${R.deckLabel ? ` (${esc(R.deckLabel)})` : ''}. In a real game you learn it as they play.</p>` : '';
  if (R.phase === 'done') return head + doneView();
  const T = R.phase === 'play' ? R.simT : q.T;
  const shown = R.sim.plays.filter((p) => p.t <= T);
  let stage;
  if (L.live) {
    const last = shown[shown.length - 1], fresh = last && T - last.t < 2.5;
    stage = `<div class="tr-arena"><div class="tr-clock">${clockOf(T)}${T >= 120 && T < 180 ? ' <span class="pill warn">x2</span>' : T >= 240 ? ' <span class="pill bad">x3</span>' : T >= 180 ? ' <span class="pill warn">x2</span>' : ''}</div>
      <div class="tr-now">${fresh ? `${cardTile(last.card, last.cost, 'big')}<div><b>${esc(last.card)}</b><div class="muted small">just played · ${last.cost} elixir</div></div>` : '<span class="muted">Watching…</span>'}</div>
      ${L.help && shown.length ? `<div class="tr-feed"><span class="muted small">Last plays, newest first</span><div>${shown.slice(-4).reverse().map((p) => cardTile(p.card, p.cost)).join('')}</div></div>` : ''}</div>`;
  } else {
    stage = `<div class="tr-list">${shown.length ? shown.map((p) => `<div class="tr-row"><span class="ck">${clockOf(p.t)}</span>${cardTile(p.card, p.cost)}<span>${esc(p.card)}</span></div>`).join('') : '<p class="muted small" style="margin:0">No plays yet.</p>'}<div class="tr-row now"><span class="ck">${clockOf(T)}</span><b>Now</b></div></div>`;
  }
  return `${head}${deck}${stage}<div id="tr-q">${R.phase === 'play' ? `<button type="button" class="ghost" data-act="pause">${R.paused ? 'Resume' : 'Pause'}</button>` : askView(q)}</div>`;
}
function askView(q) {
  if (R.phase === 'show') return showView(q);
  let input = '';
  if (q.type === 'number') input = `<div class="tr-pad">${Array.from({ length: 11 }, (_, i) => `<button type="button" data-ans="${i}">${i}</button>`).join('')}</div>`;
  else if (q.type === 'pick4') input = `<div class="tr-pick">${q.choices.map((c) => `<button type="button" class="tr-pc${R.sel?.includes(c) ? ' on' : ''}" data-pick="${esc(c)}">${cardImg(c, icons())}<span>${esc(c)}</span></button>`).join('')}</div><button type="button" data-act="submit" ${R.sel?.length === 4 ? '' : 'disabled'}>Check (${R.sel?.length || 0} of 4 picked)</button>`;
  else input = `<div class="tr-choices">${q.choices.map((c) => `<button type="button" class="ghost" data-ans="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
  return `<section class="card tr-ask"><h2>${esc(q.prompt)}</h2>${input}</section>`;
}
function showView(q) {
  const g = R.got[R.i], word = { right: 'Right', close: 'Close', wrong: 'Not quite' }[g];
  const ans = Array.isArray(q.answer) ? q.answer.join(', ') : String(q.answer);
  const ex = q.explain || [], long = q.kind === 'elixir' && ex.length > 6;
  return `<section class="card tr-ask"><div class="tr-res ${g}"><b>${word}.</b> ${g === 'right' ? '' : `The answer: <b>${esc(ans)}</b>${q.kind === 'elixir' ? ` (you said ${esc(R.lastGiven)})` : ''}.`}</div>
    <div class="tr-ex">${(long ? ex.slice(-5) : ex).map((x) => `<div>${esc(x)}</div>`).join('')}</div>
    ${long ? `<details class="info"><summary>Show the full count from the start</summary><div class="tr-ex">${ex.map((x) => `<div>${esc(x)}</div>`).join('')}</div></details>` : ''}
    <button type="button" data-act="next">${R.i + 1 >= R.qs.length ? 'See your score' : R.level.live ? 'Keep watching' : 'Next question'}</button></section>`;
}
function doneView() {
  const score = R.got.reduce((s, g) => s + P.pts(g), 0), of = R.qs.length;
  const res = R.result || {};
  const msg = R.mode === 'daily' ? `Today's puzzle done. Streak: ${P.streak()} ${P.streak() === 1 ? 'day' : 'days'}.`
    : R.mode === 'replay' ? 'Counting a real opponent is the hardest version. Try another one.'
      : res.unlockedNew ? `Passed. Level ${R.n + 1} is unlocked.` : res.passed ? 'Passed.' : 'Score 4 of 5 to pass. Go again: each run is a new game.';
  return `<section class="card hero"><h2>Your score</h2><div class="big ${score / of >= 0.8 ? 'good' : score / of >= 0.5 ? 'warn' : 'bad'}">${score} of ${of}</div><p>${esc(msg)}</p>
    <div class="tr-sum">${R.qs.map((q, i) => `<div class="kv"><span>${esc(KINDS[q.kind])} · ${clockOf(q.T)}</span><span class="pill ${R.got[i] === 'right' ? 'good' : R.got[i] === 'close' ? 'warn' : 'bad'}">${{ right: 'Right', close: 'Close', wrong: 'Wrong' }[R.got[i]]}</span></div>`).join('')}</div>
    ${R.mode === 'level' && res.unlockedNew ? `<button type="button" data-go="level" data-n="${R.n + 1}">Start level ${R.n + 1}</button>` : ''}
    <button type="button" class="${R.mode === 'level' && res.unlockedNew ? 'ghost' : ''}" data-go="${R.mode}" data-n="${R.n || ''}">Go again</button>
    <a class="btn ghost" href="#/train">Back to Train</a></section>`;
}

// ---------- running it
function paint() { const el = document.getElementById(ROOT); if (!el) { stopLoop(); return false; } el.innerHTML = drill(); return true; }
function stopLoop() { if (loop && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(loop); loop = 0; }
function runLive() {
  stopLoop();
  let wall = performance.now(), base = R.simT, lastKey = '';
  const step = (now) => {
    if (!R || R.phase !== 'play' || !document.getElementById(ROOT)) { loop = 0; return; }
    if (R.paused) { wall = now; base = R.simT; loop = requestAnimationFrame(step); return; }
    const q = R.qs[R.i];
    R.simT = Math.min(q.T, base + (now - wall) / 1000);
    if (R.simT >= q.T) { R.phase = 'ask'; R.sel = []; paint(); loop = 0; return; }
    // repaint only when what you see changes (the clock's second, a new play, the latest play fading)
    const shown = R.sim.plays.filter((p) => p.t <= R.simT), last = shown[shown.length - 1];
    const key = `${clockOf(R.simT)}|${shown.length}|${last && R.simT - last.t < 2.5}`;
    if (key !== lastKey) { lastKey = key; const n = document.getElementById(ROOT); if (n) n.innerHTML = drill(); }
    loop = requestAnimationFrame(step);
  };
  loop = requestAnimationFrame(step);
}
function answer(given) {
  const q = R.qs[R.i], g = grade(q, given);
  R.got[R.i] = g; R.lastGiven = Array.isArray(given) ? given.join(', ') : given; R.phase = 'show';
  P.record(q.kind, g, R.mode); paint();
}
function next() {
  R.i++; R.sel = [];
  if (R.i >= R.qs.length) {
    const score = R.got.reduce((s, g) => s + P.pts(g), 0);
    if (R.mode === 'level') R.result = P.finishRun(R.n, score, R.qs.length, LEVELS.length);
    if (R.mode === 'daily') P.finishDaily(score, R.qs.length);
    R.phase = 'done'; paint(); return;
  }
  if (R.level.live) { R.simT = R.qs[R.i - 1].T; R.phase = 'play'; paint(); runLive(); } else { R.phase = 'ask'; paint(); }
  document.getElementById(ROOT)?.scrollIntoView({ block: 'start' });
}

export function render({ data, arg }) {
  D = data;
  if (arg === 'drill') return `<div id="${ROOT}">${drill()}</div>`;
  stopLoop();
  return `<div id="${ROOT}">${home()}</div>`;
}
export function bind() {
  const root = document.getElementById(ROOT); if (!root) return;
  if (location.hash.startsWith('#/train/drill') && R?.phase === 'play') runLive();
  root.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    if (go && !go.disabled) {
      const mode = go.dataset.go, n = +go.dataset.n || 1;
      R = newRun(mode, n);
      if (location.hash.startsWith('#/train/drill')) { paint(); if (R.phase === 'play') runLive(); window.scrollTo(0, 0); } else location.hash = '#/train/drill';
      return;
    }
    if (!R) return;
    const a = e.target.closest('[data-ans]'); if (a && R.phase === 'ask') { const q = R.qs[R.i]; answer(q.type === 'number' ? +a.dataset.ans : a.dataset.ans); return; }
    const pk = e.target.closest('[data-pick]');
    if (pk && R.phase === 'ask') { const c = pk.dataset.pick; R.sel = R.sel || []; R.sel = R.sel.includes(c) ? R.sel.filter((x) => x !== c) : R.sel.length < 4 ? [...R.sel, c] : R.sel; paint(); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'submit' && R.sel?.length === 4) answer([...R.sel]);
    else if (act === 'next') next();
    else if (act === 'pause') { R.paused = !R.paused; paint(); }
  });
  document.getElementById('tr-reset')?.addEventListener('click', () => { if (confirm('Reset your levels, streak and accuracy?')) { P.reset(); root.innerHTML = home(); } });
}
