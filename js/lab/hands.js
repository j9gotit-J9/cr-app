// Card recognition from the replay's "Next" card (shown for both players, never lifted or greyed out).
// Each card is reduced to a small fingerprint: the brightness ORDER of 12 x 14 points of the card art (frame and cost
// badge left out), which survives colour changes and video compression. The cycle does the rest: a card played now
// goes to the back of a queue of four, so it is the card shown in "Next" exactly three plays later.
export const SLOT_X = [[125, 235], [247, 357], [368, 479], [490, 600]], NEXT_X = [28, 87];
export const SLOT_Y = { opp: [172, 305], me: [1765, 1897] }, NEXT_Y = { opp: [212, 290], me: [1767, 1832] };
export const GW = 12, GH = 14;
/** Inner art box of a card slot (skips the frame and the cost badge), in reference units. */
export const artBox = (x0, x1, y0, y1) => { const w = x1 - x0, h = y1 - y0; return [x0 + 0.1 * w, y0 + 0.08 * h, x1 - 0.1 * w, y0 + 0.62 * h]; };
export const nextBox = (side) => artBox(NEXT_X[0], NEXT_X[1], NEXT_Y[side][0], NEXT_Y[side][1]);

/** Fingerprint from GW x GH pixels (RGBA or BGR triples, `step` bytes per pixel). Uses the ORDER of brightness
 *  (which points are lighter than which), so the greyed-out version of a card matches its coloured self. Mean 0, length 1. */
export function fingerprint(px, step = 4, bgr = false) {
  const n = GW * GH, g = new Float32Array(n), idx = new Array(n);
  for (let i = 0; i < n; i++) { const r = px[i * step + (bgr ? 2 : 0)], gg = px[i * step + 1], b = px[i * step + (bgr ? 0 : 2)]; g[i] = 0.299 * r + 0.587 * gg + 0.114 * b; idx[i] = i; }
  idx.sort((x, y) => g[x] - g[y]);
  const rk = new Float32Array(n); for (let k = 0; k < n; k++) rk[idx[k]] = k - (n - 1) / 2;
  let ss = 0; for (let i = 0; i < n; i++) ss += rk[i] * rk[i]; const kk = 1 / Math.sqrt(ss);
  for (let i = 0; i < n; i++) rk[i] *= kk;
  return rk;
}
export const similar = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };   // -1..1

/** For each play, which slot changed and the fingerprint of the card that left it.
 *  hands: { t: [], opp: [[fp x5]], me: [[fp x5]] } (slot 4 = Next). -> plays with { slot, fp, change } added. */
export function average(list) {
  const n = list[0].length, out = new Float32Array(n);
  for (const f of list) for (let i = 0; i < n; i++) out[i] += f[i];
  let ss = 0; for (let i = 0; i < n; i++) ss += out[i] * out[i]; const k = ss > 1e-9 ? 1 / Math.sqrt(ss) : 0;
  for (let i = 0; i < n; i++) out[i] *= k; return out;
}

/** "Next" card changes: the small Next card never lifts or greys, and changes exactly once per card played
 *  (champion abilities do not change it). -> [{ t, fp }] where fp = the Next card shown AFTER the change. */
export function nextChanges(hands, side, start = 0) {
  const T = hands.t, H = hands[side], out = [];
  let ref = null, since = -1;
  for (let i = 0; i < T.length; i++) {
    if (T[i] < start) continue;
    const f = H[i][4];
    if (!ref) { ref = f; since = i; continue; }
    if (similar(f, ref) >= 0.6) continue;
    const n1 = H[i + 1]?.[4], n2 = H[i + 2]?.[4];
    if (!n1 || !n2 || similar(n1, n2) < 0.75) continue;            // still animating
    out.push({ t: T[i], prev: average(H.slice(since, i).map((r) => r[4])) });
    ref = n1; since = i + 1;
  }
  // fingerprint of what each change revealed: average of the steady stretch after it
  for (let k = 0; k < out.length; k++) {
    const a = T.findIndex((t) => t >= out[k].t) + 1, b = k + 1 < out.length ? T.findIndex((t) => t >= out[k + 1].t) - 1 : T.length - 1;
    out[k].fp = average(H.slice(a, Math.max(a + 1, b)).map((r) => r[4]));
  }
  return out;
}

/** Tie each play to the card art the video showed for it. Plays are paired with Next changes by time (within 1 s);
 *  the card of change k is the art revealed at change k+3. Fingerprints are then grouped into cards.
 *  -> plays with { fp (or null), group (or null) } added; groups = [{ c: fingerprint, n }] */
export function identify(plays, changes) {
  const used = new Set();
  const at = plays.map((p) => { let bi = -1, bd = 1.01; changes.forEach((c, i) => { const d = Math.abs(c.t - p.t); if (!used.has(i) && d < bd) { bd = d; bi = i; } }); if (bi >= 0) used.add(bi); return bi; });
  const groups = [];
  const out = plays.map((p, i) => {
    const k = at[i], fp = k >= 0 ? changes[k + 3]?.fp : null;
    if (!fp) return { ...p, fp: null, group: null };
    let g = -1, bs = 0.7; groups.forEach((G, j) => { const v = similar(G.c, fp); if (v > bs) { bs = v; g = j; } });
    if (g < 0) { groups.push({ c: fp, list: [fp] }); g = groups.length - 1; } else { groups[g].list.push(fp); groups[g].c = average(groups[g].list); }
    return { ...p, fp, group: g, look: bs };
  });
  return { plays: out, groups: groups.map((G) => ({ c: G.c, n: G.list.length })) };
}

/** Name the groups: costs must match the deck; within a cost, compare with official art fingerprints when available
 *  (prints: { name: fingerprint }). Groups are merged when they come out as the same card. -> { group: { name, sure, by } } */
export function nameGroups(plays, groups, deck, prints = {}) {
  const res = {};
  groups.forEach((G, g) => {
    const costs = plays.filter((p) => p.group === g).map((p) => p.cost);
    const mode = costs.sort((a, b) => costs.filter((x) => x === b).length - costs.filter((x) => x === a).length)[0];
    const cands = deck.filter((c) => c.cost === mode);
    if (!cands.length) { res[g] = { name: null, sure: 0, by: 'none' }; return; }
    if (cands.length === 1) { res[g] = { name: cands[0].name, sure: 0.9, by: 'cost' }; return; }
    const sim = (n) => { const pr = prints[n]; if (!pr) return null; const list = Array.isArray(pr) ? pr : [pr]; return Math.max(...list.map((f) => similar(f, G.c))); };
    const scored = cands.map((c) => ({ name: c.name, s: sim(c.name) })).filter((x) => x.s !== null).sort((a, b) => b.s - a.s);
    if (scored.length >= 2 && scored[0].s - scored[1].s >= 0.12 && scored[0].s >= 0.45) res[g] = { name: scored[0].name, sure: Math.min(0.99, 0.6 + (scored[0].s - scored[1].s)), by: 'art' };
    else res[g] = { name: null, sure: 0, by: 'tie', alts: cands.map((c) => c.name) };
  });
  return res;
}

/** Fingerprint of an official card image (RGBA, w x h): find the card's outline from the transparent margin, take the
 *  same art box as in the replay, and shrink it to GW x GH by averaging. Same function in the app and the collector. */
export function printFromImage(rgba, w, h) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) return null;
  const [ax0, ay0, ax1, ay1] = artBox(x0, x1 + 1, y0, y1 + 1), px = new Uint8ClampedArray(GW * GH * 4);
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const sx0 = ax0 + (gx * (ax1 - ax0)) / GW, sx1 = ax0 + ((gx + 1) * (ax1 - ax0)) / GW, sy0 = ay0 + (gy * (ay1 - ay0)) / GH, sy1 = ay0 + ((gy + 1) * (ay1 - ay0)) / GH;
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = Math.floor(sy0); y < Math.ceil(sy1); y++) for (let x = Math.floor(sx0); x < Math.ceil(sx1); x++) { const i = (y * w + x) * 4; r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; n++; }
    const o = (gy * GW + gx) * 4; px[o] = r / n; px[o + 1] = g / n; px[o + 2] = b / n; px[o + 3] = 255;
  }
  return fingerprint(px, 4, false);
}
/** Compact storage: fingerprint <-> base64 of signed bytes. */
export const packPrint = (fp) => { const b = new Int8Array(fp.length); for (let i = 0; i < fp.length; i++) b[i] = Math.max(-127, Math.min(127, Math.round(fp[i] * 1270))); let s = ''; for (const x of new Uint8Array(b.buffer)) s += String.fromCharCode(x); return (typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64')); };
export const unpackPrint = (str) => { const bin = typeof atob === 'function' ? atob(str) : Buffer.from(str, 'base64').toString('binary'); const b = new Int8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = (bin.charCodeAt(i) << 24) >> 24; let ss = 0; const f = new Float32Array(b.length); for (let i = 0; i < b.length; i++) { f[i] = b[i]; ss += f[i] * f[i]; } const k = ss ? 1 / Math.sqrt(ss) : 0; for (let i = 0; i < f.length; i++) f[i] *= k; return f; };

// ---- Card art templates (v2): the official picture, shrunk to CARD_W px wide, brightness only, art area only.
// Matched by sliding over the video's Next card (normalised correlation), so small offsets, glow and greying do not
// matter. The same function makes the template in the collector and could make it in the app.
export const CARD_W = 40;
const lumaOf = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
/** Area-average resize of a grey image (Float32Array, w x h) to tw x th. */
export function shrink(src, w, h, tw, th, x0 = 0, y0 = 0, cw = w, ch = h) {
  const out = new Float32Array(tw * th), fx = cw / tw, fy = ch / th;
  for (let ty = 0; ty < th; ty++) {
    const sy0 = y0 + ty * fy, sy1 = sy0 + fy;
    for (let tx = 0; tx < tw; tx++) {
      const sx0 = x0 + tx * fx, sx1 = sx0 + fx; let s = 0, a = 0;
      for (let y = Math.floor(sy0); y < Math.ceil(sy1); y++) {
        if (y < 0 || y >= h) continue; const wy = Math.min(sy1, y + 1) - Math.max(sy0, y); if (wy <= 0) continue;
        for (let x = Math.floor(sx0); x < Math.ceil(sx1); x++) {
          if (x < 0 || x >= w) continue; const wx = Math.min(sx1, x + 1) - Math.max(sx0, x); if (wx <= 0) continue;
          s += src[y * w + x] * wx * wy; a += wx * wy;
        }
      }
      out[ty * tw + tx] = a ? s / a : 0;
    }
  }
  return out;
}
/** Official card image (RGBA) -> { w, h, g } template of its art (inner 10-90% width, 8-62% height) at CARD_W. */
export function artTemplate(rgba, w, h) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) return null;
  const grey = new Float32Array(w * h); for (let i = 0; i < w * h; i++) grey[i] = lumaOf(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, H = Math.round((CARD_W * ch) / cw);
  const card = shrink(grey, w, h, CARD_W, H, x0, y0, cw, ch);
  const ax0 = Math.round(0.1 * CARD_W), ax1 = Math.round(0.9 * CARD_W), ay0 = Math.round(0.08 * H), ay1 = Math.round(0.62 * H);
  const tw = ax1 - ax0, th = ay1 - ay0, g = new Uint8Array(tw * th);
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) g[y * tw + x] = Math.round(card[(y + ay0) * CARD_W + x + ax0]);
  return { w: tw, h: th, g };
}
const toB64 = (u8) => { let s = ''; for (const x of u8) s += String.fromCharCode(x); return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); };
const fromB64 = (str) => { const bin = typeof atob === 'function' ? atob(str) : Buffer.from(str, 'base64').toString('binary'); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
export const packArt = (t) => `${t.w}x${t.h}:${toB64(t.g)}`;
export const unpackArt = (s) => { const [d, b] = s.split(':'); const [w, h] = d.split('x').map(Number); return { w, h, g: fromB64(b) }; };
