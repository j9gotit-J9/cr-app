// Names cards from the replay's "Next" card by matching the official card pictures (v2, replaces rank fingerprints).
// While the video plays, a small grey picture of each side's Next area is kept every time it settles on something new
// (one per card shown, not one per frame). Afterwards each kept picture is compared with the match's 8 cards (normal,
// Evolution and Hero pictures) by sliding the template over it (normalised correlation), so glow, greying and small
// offsets do not matter. A card played now is the card that shows up in Next three plays later.
import { CARD_W, shrink, unpackArt } from './hands.js';

const K = CARD_W / 59;                                   // target pixels per reference unit (card is ~59 units wide)
/** Where the Next card's art sits, with room around it: reference units of a 924-wide frame. */
export const WIN = { opp: [10, 110, 195, 300], me: [10, 110, 1730, 1835] };
export const winSize = (side) => { const [x0, x1, y0, y1] = WIN[side]; return [Math.round((x1 - x0) * K), Math.round((y1 - y0) * K)]; };
// the middle of the card art, used to notice when Next changes (the edges see troops walking past)
const CORE = { opp: [35, 80, 232, 262], me: [35, 80, 1767, 1797] };
const coreBox = (side) => { const [x0, x1, y0, y1] = CORE[side], w = WIN[side]; return [Math.round((x0 - w[0]) * K), Math.round((x1 - w[0]) * K), Math.round((y0 - w[2]) * K), Math.round((y1 - w[2]) * K)]; };

/** RGBA pixels drawn at twice the window size -> grey window (Uint8Array) at window size. */
export function toGrey(rgba, W2, H2) {
  const W = W2 >> 1, H = H2 >> 1, out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const i = ((2 * y + dy) * W2 + 2 * x + dx) * 4; s += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]; }
    out[y * W + x] = Math.round(s / 4);
  }
  return out;
}

/** Keeps one picture per settled Next card. push(t, grey) for every sample; states() when done. */
export function tracker(side) {
  const [W] = winSize(side), [cx0, cx1, cy0, cy1] = coreBox(side), out = [];
  let run = null;
  const diff = (a, b) => { let s = 0, n = 0; for (let y = cy0; y < cy1; y++) for (let x = cx0; x < cx1; x++) { s += Math.abs(a[y * W + x] - b[y * W + x]); n++; } return s / n; };
  const close = () => { if (run && (run.n >= 2 || run.t1 - run.t0 >= 0.2)) out.push({ t0: run.t0, t1: run.t1, g: run.g }); };
  return {
    push(t, g) {
      if (run && diff(g, run.g) < 9) { run.t1 = t; run.n++; if (run.n === 2 || run.n % 4 === 0) run.g = g; return; }
      close(); run = { t0: t, t1: t, n: 1, g };
    },
    states() { close(); run = null; return out; },
  };
}

// ---- matching
function prepTemplate(t, sc) {
  const w = Math.max(4, Math.round(t.w * sc)), h = Math.max(4, Math.round(t.h * sc));
  const src = Float32Array.from(t.g), g = sc === 1 ? src : shrink(src, t.w, t.h, w, h);
  let m = 0; for (const v of g) m += v; m /= g.length;
  let ss = 0; for (let i = 0; i < g.length; i++) { g[i] -= m; ss += g[i] * g[i]; }
  const k = ss > 1e-6 ? 1 / Math.sqrt(ss) : 0; for (let i = 0; i < g.length; i++) g[i] *= k;
  return { w, h, g, flat: ss < 1e-6 };
}
export const SCALES = [0.9, 1, 1.1, 1.2];
/** Templates for a deck: [{ name, form, sc, w, h, g }] from packed art { name: { m, e, h } }. */
export function deckTemplates(deck, art) {
  const out = [];
  for (const c of deck) for (const [form, packed] of Object.entries(art?.[c.name] || {})) {
    const t = unpackArt(packed);
    for (const sc of SCALES) { const p = prepTemplate(t, sc); if (!p.flat) out.push({ name: c.name, form, sc, ...p }); }
  }
  return out;
}
function integrals(g, W, H) {
  const S = new Float64Array((W + 1) * (H + 1)), Q = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let rs = 0, rq = 0; for (let x = 0; x < W; x++) { const v = g[y * W + x]; rs += v; rq += v * v; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + rs; Q[(y + 1) * (W + 1) + x + 1] = Q[y * (W + 1) + x + 1] + rq; } }
  return { S, Q };
}
const boxSum = (I, W, x, y, w, h) => I[(y + h) * (W + 1) + x + w] - I[y * (W + 1) + x + w] - I[(y + h) * (W + 1) + x] + I[y * (W + 1) + x];
/** Best normalised correlation of template T inside grey window g (W x H), positions limited to [x0..x1] x [y0..y1].
 *  Coarse to fine: every 2nd position first, then the neighbours of the best one. */
function bestAt(g, W, H, I, T, x0 = 0, x1 = W - T.w, y0 = 0, y1 = H - T.h) {
  const n = T.w * T.h;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W - T.w, x1); y1 = Math.min(H - T.h, y1);
  const at = (x, y) => {
    const s = boxSum(I.S, W, x, y, T.w, T.h), q = boxSum(I.Q, W, x, y, T.w, T.h), varr = q - (s * s) / n;
    if (varr < 1) return -1;
    let dot = 0; for (let ty = 0; ty < T.h; ty++) { const r = (y + ty) * W + x, tr = ty * T.w; for (let tx = 0; tx < T.w; tx++) dot += g[r + tx] * T.g[tr + tx]; }
    return dot / Math.sqrt(varr);
  };
  let best = -1, bx = x0, by = y0;
  for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) { const v = at(x, y); if (v > best) { best = v; bx = x; by = y; } }
  const cx = bx, cy = by;
  for (let y = Math.max(y0, cy - 1); y <= Math.min(y1, cy + 1); y++) for (let x = Math.max(x0, cx - 1); x <= Math.min(x1, cx + 1); x++) { if ((x - x0) % 2 === 0 && (y - y0) % 2 === 0) continue; const v = at(x, y); if (v > best) { best = v; bx = x; by = y; } }
  return { v: best, x: bx, y: by };
}

/** Labels kept Next pictures with the deck's cards. -> states with { name, form, score, margin } (name null if unsure). */
export function labelStates(states, side, templates) {
  if (!states.length || !templates.length) return states.map((s) => ({ ...s, name: null, score: 0, margin: 0 }));
  const [W, H] = winSize(side), ints = states.map((s) => integrals(s.g, W, H));
  // 1. find where the card sits: full search on a few pictures, then only look around that spot
  const anchors = [], step = Math.max(1, Math.floor(states.length / 12));
  for (let i = 0; i < states.length && anchors.length < 12; i += step) {
    let b = null;
    for (const T of templates) { if (T.form !== 'm' || T.sc !== 1) continue; const r = bestAt(states[i].g, W, H, ints[i], T); if (!b || r.v > b.v) b = { ...r, T }; }
    if (b && b.v >= 0.7) anchors.push({ cx: b.x + b.T.w / 2, cy: b.y + b.T.h / 2 });
  }
  const med = (a) => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };
  const cx = anchors.length >= 2 ? med(anchors.map((a) => a.cx)) : null, cy = anchors.length >= 2 ? med(anchors.map((a) => a.cy)) : null;
  return states.map((s, i) => {
    const per = {};
    for (const T of templates) {
      const R = T.form === 'm' ? 3 : 7;   // Evolution and Hero pictures carry a crown and glow, so their art sits a little differently
      const r = cx === null ? bestAt(s.g, W, H, ints[i], T) : bestAt(s.g, W, H, ints[i], T, Math.round(cx - T.w / 2) - R, Math.round(cx - T.w / 2) + R, Math.round(cy - T.h / 2) - R, Math.round(cy - T.h / 2) + R);
      if (!per[T.name] || r.v > per[T.name].v) per[T.name] = { v: r.v, form: T.form };
    }
    const ranked = Object.entries(per).sort((a, b) => b[1].v - a[1].v);
    const [name, top] = ranked[0], second = ranked[1]?.[1].v ?? 0;
    const score = Math.round(top.v * 100) / 100, margin = Math.round((top.v - second) * 100) / 100;
    const ok = score >= 0.55 && margin >= 0.06;
    return { t0: s.t0, t1: s.t1, name: ok ? name : null, form: ok ? top.form : null, score, margin };
  });
}

/** Labelled pictures -> the cards Next showed, in order: [{ t, name, score, margin }] (one per change). */
export function nextSequence(labels) {
  const seq = [];
  for (const l of labels) {
    if (!l.name) continue;
    const last = seq[seq.length - 1];
    if (last && last.name === l.name) { if (l.score > last.score) { last.score = l.score; last.margin = Math.max(last.margin, l.margin); } continue; }
    seq.push({ t: l.t0, name: l.name, score: l.score, margin: l.margin });
  }
  return seq;
}

/** Name plays from the Next sequence: the card played at change k is the one shown at change k+3. The elixir cost
 *  must agree; if it does not, a neighbouring change (one missed or extra) is tried. -> plays with card/sure/by. */
export function namePlays(plays, seq, deck) {
  const cost = Object.fromEntries(deck.map((c) => [c.name, c.cost]));
  // pair plays with changes by time, in order (a change happens the moment a card is played)
  const at = new Array(plays.length).fill(-1); let j = 1;
  plays.forEach((p, i) => {
    while (j < seq.length && seq[j].t < p.t - 1.2) j++;
    if (j < seq.length && Math.abs(seq[j].t - p.t) <= 1.2) { at[i] = j; j++; }
  });
  return plays.map((p, i) => {
    if (p.other || at[i] < 0) return p;
    for (const [d, pen] of [[3, 0], [2, 0.2], [4, 0.2]]) {
      const c = seq[at[i] + d];
      if (!c || cost[c.name] !== p.cost) continue;
      const sure = Math.max(0.5, Math.min(0.98, 0.55 + c.margin * 2 + (c.score - 0.6)) - pen);
      return { ...p, card: c.name, guess: c.name, sure: Math.round(sure * 100) / 100, by: 'art', other: false };
    }
    return p;
  });
}
