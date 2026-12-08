// Reads the two things the lab needs from one video frame, by colour only (no text recognition):
//  - each side's elixir (the magenta bar), and
//  - each princess tower's health (how far the bright part of its health bar reaches).
// All coordinates are in a 924-wide reference frame and scaled to the canvas. Mirrors tools/video/towerbars.py.
export const REF_W = 924;
export const ELIX_Y = { opp: 147, me: 1912 }, ELIX_X = [90, 890];
export const TX = { left: [160, 295], right: [668, 803] }, TY = { opp: [550, 645], me: [1398, 1458] };
export const TOWERS = ['opp_left', 'opp_right', 'me_left', 'me_right'];
export const FULL_BAR_PX = 105;

// Is this BGR/RGB pixel part of the bright ("lit") or dark half of a health bar?
export function litPx(r, g, b, opp) { return opp ? (r > 170 && g < 65 && b < 130) : (b > 200 && g > 150 && r < 150); }
export function darkPx(r, g, b, opp) { return opp ? (r < 160 && g < 60 && b < 110 && r > 40) : (r < 100 && g < 110 && b < 150 && b > r + 20); }

/** Elixir 0..10 from RGBA pixels of a thin horizontal band (w px wide, h rows) covering the bar. */
export function elixirFromBand(data, w, h, s) {
  let maxX = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 140 && b > 140 && g < 100 && x > maxX) maxX = x;
  }
  if (maxX < 0) return 0;
  const x0 = ELIX_X[0] * s, x1 = ELIX_X[1] * s;
  return Math.max(0, Math.min(10, ((maxX - x0) / (x1 - x0)) * 10));
}

/** Per-row summary of one tower region: [lit count, dark count, max lit x] per row (x relative to the region). */
export function rowSummary(data, w, h, opp) {
  const out = new Int16Array(h * 3);
  for (let y = 0; y < h; y++) {
    let L = 0, D = 0, mx = -1;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
      if (litPx(r, g, b, opp)) { L++; mx = x; } else if (darkPx(r, g, b, opp)) D++;
    }
    out[y * 3] = L; out[y * 3 + 1] = D; out[y * 3 + 2] = mx;
  }
  return out;
}

/** Find the bar from the summaries of many frames: the row with the most lit pixels in the widest (healthiest) frame.
 *  rows: array of Int16Array (one per frame, or null). -> {y, x0, x1} in region pixels, or null. */
export function calibrate(rowsList, h, minLit) {
  let best = null;
  for (const rows of rowsList) {
    if (!rows) continue;
    for (let y = 0; y < h; y++) if (rows[y * 3] >= minLit && (!best || rows[y * 3] > best.L)) best = { y, L: rows[y * 3], x1: rows[y * 3 + 2] };
  }
  if (!best) return null;
  // x0: the left edge = right end minus the lit count (a full bar is one continuous run)
  return { y: best.y, x0: best.x1 - best.L + 1, x1: best.x1 };
}

/** Fill 0..1 of the bar in one frame (null when it can't be read, e.g. covered by an emote). */
export function fillAt(rows, h, cal, band = 4) {
  if (!rows || !cal) return null;
  const reach = []; let darkRows = 0; const width = cal.x1 - cal.x0;
  for (let dy = -band; dy <= band; dy++) {
    const y = cal.y + dy; if (y < 0 || y >= h) continue;
    const L = rows[y * 3], D = rows[y * 3 + 1], mx = rows[y * 3 + 2];
    if (L >= 3) reach.push(mx); else if (D >= 0.5 * width) darkRows++;
  }
  if (reach.length >= 3) { reach.sort((a, b) => a - b); return Math.max(0, Math.min(1, (reach[reach.length >> 1] - cal.x0) / width)); }
  return darkRows >= 4 ? 0 : null;
}
