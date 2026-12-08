// Guided replay: jump to just before a moment, play slowing down gradually, pause at each caption, show words on screen.
export function guide(video, overlay, moment, { onDone = () => {} } = {}) {
  const caps = moment.captions.map((c) => ({ ...c, shown: false }));
  let raf = 0, stopped = false, waiting = false;
  const say = (text, hold) => { overlay.innerHTML = `<div class="lab-cap">${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}${hold ? '<div class="lab-tap">Tap to continue</div>' : ''}</div>`; overlay.hidden = false; };
  const rate = (t) => { // 1x in the lead-in, easing down to 0.25x as the hit approaches, staying slow through it
    if (t >= moment.hit - 3) return 0.25;
    const k = Math.max(0, Math.min(1, (t - moment.start) / Math.max(1, moment.hit - 3 - moment.start)));
    return 1 - 0.75 * k;
  };
  const resume = () => { if (stopped) return; waiting = false; overlay.hidden = true; video.play().catch(() => {}); loop(); };
  const tick = () => {
    if (stopped) return; const t = video.currentTime;
    for (const c of caps) if (!c.shown && t >= c.at) {
      c.shown = true; say(c.text, c.hold);
      if (c.hold) { video.pause(); waiting = true; return; }
    }
    if (t >= moment.end + 1.5) { stop(); onDone(); return; }
    video.playbackRate = Math.max(0.25, rate(t));
    raf = requestAnimationFrame(tick);
  };
  const loop = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
  const stop = () => { stopped = true; cancelAnimationFrame(raf); video.pause(); video.playbackRate = 1; overlay.removeEventListener('click', onTap); };
  const onTap = () => { if (waiting) resume(); };
  overlay.addEventListener('click', onTap);
  video.currentTime = Math.max(0, moment.start); video.playbackRate = 1;
  video.addEventListener('seeked', function once() { video.removeEventListener('seeked', once); if (stopped) return; video.play().catch(() => {}); loop(); });
  return { stop };
}
