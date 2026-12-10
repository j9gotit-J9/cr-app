// Watches a recording on the phone itself (nothing is uploaded). The video plays fast and muted on screen while
// each new frame is sampled: both elixir bars about 5 times a second, the four tower HP numbers twice a second.
// Falls back to stepping through the video when the browser cannot report frames during playback.
import { REF_W, ELIX_Y, elixirFromBand } from './bars.js';
import { NUM_X, NUM_Y, readHp } from './digits.js';
import { nextBox, fingerprint, GW, GH } from './hands.js';

const TOWERS = ['opp_left', 'opp_right', 'me_left', 'me_right'];
const waitFor = (el, ev, ms = 0) => new Promise((res, rej) => {
  let timer = 0;
  const off = () => { clearTimeout(timer); el.removeEventListener(ev, ok); el.removeEventListener('error', bad); };
  const ok = () => { off(); res(); }, bad = () => { off(); rej(new Error('video error')); };
  el.addEventListener(ev, ok); el.addEventListener('error', bad);
  if (ms) timer = setTimeout(() => { off(); rej(new Error('timeout')); }, ms);
});

/** Loads a picked file into the given (visible) video element. */
export async function openVideo(file, v) {
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = 'auto';
  if (v.src) URL.revokeObjectURL(v.src);
  v.src = URL.createObjectURL(file); v.load();
  try { await waitFor(v, 'loadedmetadata', 20000); } catch (e) { throw new Error(e.message === 'timeout' ? 'The phone did not open that video. Try a recording saved in Photos or Files.' : 'This browser cannot open that video.'); }
  if (!v.videoWidth) throw new Error('This browser cannot decode that video. Try Safari on iPhone.');
  if (!(v.duration > 20)) throw new Error('That video is too short to be a match.');
  if (!(v.videoHeight / v.videoWidth > 1.6)) throw new Error('This looks like a landscape video. Record the match with the phone upright.');
  return v;
}

function reader(video) {
  const W = video.videoWidth, s = W / REF_W;
  const strips = [
    ...['opp', 'me'].map((side) => ({ key: side, x: 0, y: Math.round(ELIX_Y[side] * s) - 2, w: W, h: 5 })),
    ...TOWERS.map((k) => { const side = k.split('_')[0]; const x0 = Math.floor(NUM_X[k][0] * s), x1 = Math.floor(NUM_X[k][1] * s), y0 = Math.floor(NUM_Y[side][0] * s), y1 = Math.floor(NUM_Y[side][1] * s); return { key: k, side, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }),
  ];
  let oy = 0; for (const st of strips) { st.oy = oy; oy += st.h; }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = oy;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  // the two "Next" cards, shrunk straight to fingerprint size by the browser
  const nc = document.createElement('canvas'); nc.width = GW * 2; nc.height = GH;
  const nctx = nc.getContext('2d', { willReadFrequently: true }); nctx.imageSmoothingEnabled = true; nctx.imageSmoothingQuality = 'high';
  const boxes = ['opp', 'me'].map((side) => nextBox(side).map((v) => v * s));
  const nexts = () => {
    boxes.forEach(([x0, y0, x1, y1], i) => nctx.drawImage(video, x0, y0, x1 - x0, y1 - y0, i * GW, 0, GW, GH));
    const d = nctx.getImageData(0, 0, GW * 2, GH).data, pick = (i) => { const px = new Uint8ClampedArray(GW * GH * 4); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) for (let c = 0; c < 4; c++) px[(y * GW + x) * 4 + c] = d[(y * GW * 2 + i * GW + x) * 4 + c]; return fingerprint(px, 4, false); };
    return { opp: pick(0), me: pick(1) };
  };
  return function read(withHp) {
    for (const st of strips) if (st.key.length <= 3 || withHp) ctx.drawImage(video, st.x, st.y, st.w, st.h, 0, st.oy, st.w, st.h);
    const out = { hp: {}, next: nexts() };
    for (const st of strips) {
      if (st.key.length <= 3) { out[st.key] = elixirFromBand(ctx.getImageData(0, st.oy, st.w, st.h).data, st.w, st.h, s); continue; }
      if (withHp) out.hp[st.key] = readHp(ctx.getImageData(0, st.oy, st.w, st.h).data, st.w, st.h, s, st.side);
    }
    return out;
  };
}

/** -> { t[], me[], opp[], hp: { opp_left: [{ t, v }] ... }, duration } */
export async function analyze(video, { onProgress = () => {}, cancel = () => false, rate = 8, maxRate = 16, adapt = true, forceSeek = false } = {}) {
  const read = reader(video), dur = video.duration;
  const out = { t: [], me: [], opp: [], hp: Object.fromEntries(TOWERS.map((k) => [k, []])), hands: { t: [], me: [], opp: [] }, duration: dur };
  let lastE = -1, lastH = -1;
  const sample = (t) => {
    if (t - lastE < 0.18) return;
    const withHp = t - lastH >= 0.45; const r = read(withHp);
    out.t.push(t); out.me.push(r.me); out.opp.push(r.opp); lastE = t;
    out.hands.t.push(t); out.hands.me.push([null, null, null, null, r.next.me]); out.hands.opp.push([null, null, null, null, r.next.opp]);
    if (withHp) { lastH = t; for (const k of TOWERS) out.hp[k].push({ t, v: r.hp[k] ?? null }); }
  };
  const seekMode = async (from) => {
    for (let t = from; t < dur; t += 0.2) {
      if (cancel()) throw new Error('cancelled');
      video.currentTime = t;
      try { await waitFor(video, 'seeked', 6000); } catch { continue; }
      sample(t); if (out.t.length % 10 === 0) { onProgress(t / dur); await new Promise((r) => setTimeout(r, 0)); }
    }
  };
  if (forceSeek || !('requestVideoFrameCallback' in HTMLVideoElement.prototype)) { await seekMode(0); onProgress(1); return out; }
  // fast path: play the video quickly and sample every frame the browser shows. The speed adapts: it rises while
  // there are plenty of frames per second of video, and falls if the phone cannot keep up (elixir needs ~3.5 reads
  // per second of video to stay accurate; 5+ is comfortable).
  video.currentTime = 0; try { await waitFor(video, 'seeked', 4000); } catch { /* already at 0 */ }
  video.muted = true;
  let cur = Math.min(rate, maxRate);
  const setRate = (r) => { try { video.playbackRate = r; cur = r; } catch { /* rate not supported here */ } };
  setRate(cur);
  let lastProgress = 0, stalled = false;
  await new Promise((resolve, reject) => {
    let watchdog = 0, winStart = performance.now(), winVideo = 0, winSamples = 0;
    const done = () => { clearInterval(watchdog); video.pause(); video.playbackRate = 1; resolve(); };
    const onFrame = (_, meta) => {
      if (cancel()) { clearInterval(watchdog); video.pause(); reject(new Error('cancelled')); return; }
      const before = out.t.length; sample(meta.mediaTime); if (out.t.length > before) winSamples++;
      lastProgress = Date.now(); onProgress(meta.mediaTime / dur, cur);
      if (adapt && performance.now() - winStart > 1500) {
        const vs = meta.mediaTime - winVideo, density = vs > 0 ? winSamples / vs : 99;
        if (density < 3.6 && cur > 1.5) setRate(Math.max(1.5, cur * 0.7));
        else if (density > 5 && cur < maxRate) setRate(Math.min(maxRate, cur * 1.35));
        winStart = performance.now(); winVideo = meta.mediaTime; winSamples = 0;
      }
      if (meta.mediaTime >= dur - 0.15 || video.ended) done(); else video.requestVideoFrameCallback(onFrame);
    };
    video.addEventListener('ended', done, { once: true });
    video.requestVideoFrameCallback(onFrame);
    lastProgress = Date.now();
    watchdog = setInterval(() => { if (Date.now() - lastProgress > 5000) { stalled = true; done(); } }, 1000);
    video.play().catch(() => { stalled = true; done(); });
  });
  out.peakRate = cur;
  // the phone stopped delivering frames (or refused to play): finish the rest by stepping
  const reached = out.t.length ? out.t[out.t.length - 1] : 0;
  if (stalled || reached < dur - 1) await seekMode(reached + 0.2);
  onProgress(1);
  return out;
}
