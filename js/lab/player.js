// Guided replay: jump to just before a moment, play slowing down gradually, pause at each caption with words on
// screen, then speed back up to normal and hand the video back. Always muted (slow audio sounds wrong).
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const SLOW = 0.25, TAIL = 3;   // seconds of video after the end of the moment, spent speeding back up

export function guide(video, overlay, moment, { onDone = () => {} } = {}) {
  const caps = moment.captions.map((c) => ({ ...c, shown: false }));
  let raf = 0, stopped = false, waiting = false;
  const say = (text, hold) => { overlay.innerHTML = `<div class="lab-cap">${esc(text)}${hold ? '<div class="lab-tap">Tap to continue</div>' : ''}</div>`; overlay.hidden = false; };
  // 1x in the lead-in, easing down to SLOW as the hit approaches, slow through it, easing back up to 1x afterwards
  const rate = (t) => {
    if (t >= moment.end) return Math.min(1, SLOW + (1 - SLOW) * ((t - moment.end) / TAIL));
    if (t >= moment.hit - 3) return SLOW;
    const k = Math.max(0, Math.min(1, (t - moment.start) / Math.max(1, moment.hit - 3 - moment.start)));
    return 1 - (1 - SLOW) * k;
  };
  function finish() { if (stopped) return; stop(); onDone(); }
  const resume = () => { if (stopped || !waiting) return; waiting = false; overlay.hidden = true; video.play().catch(() => {}); loop(); };
  function tick() {
    if (stopped) return; const t = video.currentTime;
    for (const c of caps) if (!c.shown && t >= c.at) { c.shown = true; say(c.text, c.hold); if (c.hold) { video.pause(); waiting = true; return; } }
    if (t >= moment.end + TAIL || video.ended) { finish(); return; }
    video.playbackRate = rate(t);
    raf = requestAnimationFrame(tick);
  }
  function loop() { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
  function stop() { stopped = true; cancelAnimationFrame(raf); video.pause(); video.playbackRate = 1; video.muted = true; overlay.removeEventListener('click', resume); video.removeEventListener('ended', finish); }
  overlay.addEventListener('click', resume); video.addEventListener('ended', finish);
  video.muted = true; video.playbackRate = 1; video.currentTime = Math.max(0, moment.start);
  video.addEventListener('seeked', function once() { video.removeEventListener('seeked', once); if (stopped) return; video.play().catch(() => {}); loop(); });
  return { stop, resume };
}
