// Commentary playback: the recording plays at normal speed. Approaching a key moment it eases down to slow motion,
// comes to a stop on the moment with words on screen, and when you tap to continue it eases back up to normal speed
// and carries on to the next moment. One smooth flow; no exit button needed. Always muted.
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const SLOW = 0.25, LEAD = 6, RAMP_UP = 3;
const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

export function commentary(video, overlay, moments, { from = 0, onEnd = () => {} } = {}) {
  const ms = moments.map((m) => ({ m, done: false, said: new Set() }));
  let raf = 0, dead = false, holding = null, rampFrom = -1;
  const approach = (m) => Math.max(0, m.end - LEAD);   // slow-motion builds over the last LEAD seconds before the stop
  const show = (text, hold) => { overlay.classList.toggle('lab-pass', !hold); overlay.innerHTML = `<div class="lab-cap">${esc(text)}${hold ? '<div class="lab-tap">Tap to continue</div>' : ''}</div>`; overlay.hidden = false; };
  const hide = () => { overlay.hidden = true; overlay.innerHTML = ''; };

  function rateAt(t) {
    let r = 1;
    for (const s of ms) {
      const m = s.m; if (s.done) continue;
      if (t >= approach(m) && t <= m.end + 0.2) r = Math.min(r, 1 - (1 - SLOW) * ease((t - approach(m)) / Math.max(1, m.end - approach(m))));
    }
    if (rampFrom >= 0) { const up = SLOW + (1 - SLOW) * ease((t - rampFrom) / RAMP_UP); r = Math.max(r, up); if (t - rampFrom >= RAMP_UP) rampFrom = -1; }
    return Math.max(SLOW, Math.min(1, r));
  }

  function tick() {
    if (dead) return;
    const t = video.currentTime;
    if (!holding) {
      // only the moment that ends first narrates, so two overlapping moments never talk over each other
      const lead = ms.filter((s) => !s.done && t >= approach(s.m) - 6).sort((a, b) => a.m.end - b.m.end)[0];
      if (lead) {
        const pre = lead.m.captions.slice(0, -1); let last = -1;
        pre.forEach((c, i) => { if (t >= c.at && t < lead.m.end) last = i; });
        if (last >= 0 && !lead.said.has(last)) { for (let i = 0; i <= last; i++) lead.said.add(i); show(pre[last].text, false); }
      }
      for (const s of ms) {
        const m = s.m; if (s.done) continue;
        if (t >= m.end) {                                   // arrived: stop on the moment
          s.done = true; holding = s; video.pause(); video.playbackRate = SLOW;
          show(m.captions[m.captions.length - 1].text, true); return;
        }
      }
      if (!video.paused) video.playbackRate = rateAt(t);
      if (video.ended) { finish(); return; }
    }
    raf = requestAnimationFrame(tick);
  }
  function resume() {
    if (!holding) return;
    const t = video.currentTime; holding = null; rampFrom = t; hide();
    video.playbackRate = SLOW; video.play().catch(() => {}); raf = requestAnimationFrame(tick);
  }
  function finish() { stop(); onEnd(); }
  function stop() { dead = true; cancelAnimationFrame(raf); video.playbackRate = 1; video.removeEventListener('ended', finish); overlay.removeEventListener('click', resume); }
  // jump to the lead-in of moment i (or `from`), reset later moments so they play again
  function jump(t0, startIndex = 0) {
    holding = null; rampFrom = -1; hide(); cancelAnimationFrame(raf);
    ms.forEach((s, i) => { s.done = s.m.end < t0; s.said = new Set(); });
    video.muted = true; video.playbackRate = 1; video.currentTime = Math.max(0, t0);
    const go = () => { video.removeEventListener('seeked', go); video.play().catch(() => {}); raf = requestAnimationFrame(tick); };
    video.addEventListener('seeked', go);
  }
  overlay.addEventListener('click', resume); video.addEventListener('ended', finish);
  const first = from;   // first moment's lead-in
  jump(first);
  return { stop, jump };
}
