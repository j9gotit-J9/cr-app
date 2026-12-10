// Commentary playback: the recording plays at normal speed. Approaching a key moment it eases down to slow motion,
// comes to a stop on the moment, and Continue eases it back up to normal speed and on to the next moment.
// Words and buttons sit UNDER the video (never on top of the cards), and the phone's own video controls are off
// while it runs, so a tap never opens the iPhone scrubber by mistake. Always muted.
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const SLOW = 0.25, LEAD = 6, RAMP_UP = 3;
const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

/** box: the element under the video for captions and buttons. */
export function commentary(video, box, moments, { from = 0, onEnd = () => {} } = {}) {
  const ms = moments.map((m) => ({ m, done: false, said: new Set() }));
  let raf = 0, dead = false, holding = null, rampFrom = -1, userPaused = false, caption = '';
  const approach = (m) => Math.max(0, m.end - LEAD);   // slow-motion builds over the last LEAD seconds before the stop
  const upcoming = () => ms.find((s) => !s.done);
  const draw = () => {
    const nx = upcoming();
    const text = caption || (nx ? `Next moment at ${esc(nx.m.clock || '')}: ${esc(nx.m.title)}` : 'No more key moments. The rest plays at normal speed.');
    box.innerHTML = `<div class="lab-cap${holding ? ' hold' : caption ? '' : ' quiet'}">${caption ? esc(caption) : text}</div>
      <div class="lab-ctl">${holding ? '<button type="button" data-a="go" class="lab-go">Continue</button>' : `<button type="button" data-a="pp">${userPaused ? 'Play' : 'Pause'}</button>`}
      ${nx && !holding ? '<button type="button" data-a="next" class="ghost">Skip to moment</button>' : ''}<button type="button" data-a="end" class="ghost">Stop</button></div>`;
    box.hidden = false;
  };
  const say = (text, hold) => { caption = text; draw(); };

  function rateAt(t) {
    let r = 1;
    for (const s of ms) {
      const m = s.m; if (s.done) continue;
      if (t >= approach(m) && t <= m.end + 0.2) r = Math.min(r, 1 - (1 - SLOW) * ease((t - approach(m)) / Math.max(1, m.end - approach(m))));
    }
    if (rampFrom >= 0) { const up = SLOW + (1 - SLOW) * ease((t - rampFrom) / RAMP_UP); r = Math.min(r, up); if (t - rampFrom >= RAMP_UP) rampFrom = -1; }
    return Math.max(SLOW, Math.min(1, r));
  }

  function tick() {
    if (dead) return;
    const t = video.currentTime;
    if (!holding && !userPaused) {
      // only the moment that ends first narrates, so two overlapping moments never talk over each other
      const lead = ms.filter((s) => !s.done && t >= approach(s.m) - 6).sort((a, b) => a.m.end - b.m.end)[0];
      if (lead) {
        const pre = lead.m.captions.slice(0, -1); let last = -1;
        pre.forEach((c, i) => { if (t >= c.at && t < lead.m.end) last = i; });
        if (last >= 0 && !lead.said.has(last)) { for (let i = 0; i <= last; i++) lead.said.add(i); say(pre[last].text); }
      } else if (caption) { caption = ''; draw(); }
      for (const s of ms) {
        const m = s.m; if (s.done) continue;
        if (t >= m.end) {                                   // arrived: stop on the moment
          s.done = true; holding = s; video.pause(); video.playbackRate = SLOW;
          say(m.captions[m.captions.length - 1].text); return;
        }
      }
      if (!video.paused) video.playbackRate = rateAt(t);
      if (video.ended) { finish(); return; }
    }
    raf = requestAnimationFrame(tick);
  }
  function resume() {
    if (!holding) return;
    const t = video.currentTime; holding = null; rampFrom = t; caption = ''; draw();
    video.playbackRate = SLOW; video.play().catch(() => {}); raf = requestAnimationFrame(tick);
  }
  function togglePause() {
    if (holding) { resume(); return; }
    userPaused = !userPaused;
    if (userPaused) video.pause(); else video.play().catch(() => {});
    draw();
  }
  function finish() { stop(); onEnd(); }
  function stop() {
    dead = true; cancelAnimationFrame(raf); video.playbackRate = 1; video.controls = true;
    video.removeEventListener('ended', finish); video.removeEventListener('click', onTap); box.removeEventListener('click', onBox);
    box.hidden = true; box.innerHTML = '';
  }
  function onTap(e) { e.preventDefault(); togglePause(); }
  function onBox(e) {
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'go') resume();
    else if (a === 'pp') togglePause();
    else if (a === 'end') { video.pause(); finish(); }
    else if (a === 'next') { const nx = upcoming(); if (nx) jump(Math.max(0, approach(nx.m) - 2)); }
  }
  // jump to time t0 (a moment's lead-in, or the match start); moments after it play again
  function jump(t0) {
    holding = null; rampFrom = -1; userPaused = false; caption = ''; cancelAnimationFrame(raf);
    ms.forEach((s) => { s.done = s.m.end < t0; s.said = new Set(); });
    video.controls = false; video.muted = true; video.playbackRate = 1; video.currentTime = Math.max(0, t0);
    draw();
    const go = () => { video.removeEventListener('seeked', go); video.play().catch(() => {}); raf = requestAnimationFrame(tick); };
    video.addEventListener('seeked', go);
  }
  video.addEventListener('click', onTap); box.addEventListener('click', onBox); video.addEventListener('ended', finish);
  jump(from);
  return { stop, jump };
}
