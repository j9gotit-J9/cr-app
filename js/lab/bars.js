// Elixir bars: each side's bar is a magenta strip at a fixed height; its right edge is the elixir (0..10).
// Coordinates are in the 924-wide reference frame and scaled to the video.
export const REF_W = 924;
export const ELIX_Y = { opp: 147, me: 1912 }, ELIX_X = [90, 890];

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
