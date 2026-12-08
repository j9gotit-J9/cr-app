// Watches a recording on the phone itself (nothing is uploaded) by stepping through it a few times a second,
// drawing each frame to a small canvas, and reading elixir and tower bars with ./bars.js.
import { REF_W, ELIX_Y, TX, TY, TOWERS, ELIX_X, elixirFromBand, rowSummary, calibrate, fillAt } from './bars.js';

const waitFor = (el, ev) => new Promise((res, rej) => { const ok = () => { el.removeEventListener(ev, ok); el.removeEventListener('error', bad); res(); }; const bad = () => { el.removeEventListener(ev, ok); el.removeEventListener('error', bad); rej(new Error('video error')); }; el.addEventListener(ev, ok); el.addEventListener('error', bad); });

export async function openVideo(file) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(file);
  await waitFor(v, 'loadeddata');
  if (!(v.duration > 5)) throw new Error('That video is too short to be a match.');
  return v;
}

/** -> { dt, t[], opp[], me[], towers:{opp_left:[...]...}, size } ; fills are 0..1 or null. onProgress(0..1). */
export async function analyze(video, { fps = 2, scale = 0.75, onProgress = () => {}, cancel = () => false } = {}) {
  if (!video.videoWidth) throw new Error('This browser cannot decode that video. Try Safari on iPhone.');
  const W = Math.round(REF_W * scale), ratio = video.videoHeight / video.videoWidth, H = Math.round(W * ratio);
  if (!(ratio > 1.6)) throw new Error('This looks like a landscape video. Record the match with the phone upright.');
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const s = W / REF_W, n = Math.floor(video.duration * fps);
  const out = { dt: 1 / fps, t: [], opp: [], me: [], towers: Object.fromEntries(TOWERS.map((k) => [k, []])), duration: video.duration };
  const raw = Object.fromEntries(TOWERS.map((k) => [k, []]));
  const rect = (k) => { const [side, hand] = k.split('_'); const x0 = Math.floor(TX[hand][0] * s), x1 = Math.floor(TX[hand][1] * s), y0 = Math.floor(TY[side][0] * s), y1 = Math.floor(TY[side][1] * s); return [x0, y0, x1 - x0, y1 - y0]; };
  const rects = Object.fromEntries(TOWERS.map((k) => [k, rect(k)]));
  for (let i = 0; i < n; i++) {
    if (cancel()) throw new Error('cancelled');
    const t = i / fps; video.currentTime = t; await waitFor(video, 'seeked');
    ctx.drawImage(video, 0, 0, W, H);
    out.t.push(t);
    for (const side of ['opp', 'me']) {
      const y = Math.round(ELIX_Y[side] * s), d = ctx.getImageData(0, y - 2, W, 5);
      out[side].push(elixirFromBand(d.data, W, 5, s));
    }
    for (const k of TOWERS) { const [x, y, w, h] = rects[k]; raw[k].push(rowSummary(ctx.getImageData(x, y, w, h).data, w, h, k.startsWith('opp'))); }
    if (i % 4 === 0) { onProgress(i / n); await new Promise((r) => setTimeout(r, 0)); }
  }
  for (const k of TOWERS) {
    const h = rects[k][3], cal = calibrate(raw[k], h, 70 * s);
    out.towers[k] = cal && cal.x1 - cal.x0 > 80 * s ? raw[k].map((r) => fillAt(r, h, cal)) : raw[k].map(() => null);
  }
  onProgress(1);
  return out;
}
