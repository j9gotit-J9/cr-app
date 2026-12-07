// Inline-SVG chart builders for the Trends screen. Pure functions: data in, markup out.
// Colors come from CSS variables so they follow the theme; meaning is never color-only.
import { esc, seasonValue } from './ui.js';

const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}" style="display:block">${body}</svg>`;

// 1. Trophy journey: line from the trophy log, one dot per game, shaded play sessions.
export function journey(log, curve) {
  const pts = (log || []).map((e) => ({ t: Date.parse(e.t), v: seasonValue(e) })).filter((e) => typeof e.v === 'number');
  if (pts.length < 3) return null;
  const W = 320, H = 150, L = 34, R = 6, T = 8, B = 16;
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t || t0 + 1, span = t1 - t0 || 1;
  const vs = pts.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), vspan = hi - lo || 1;
  const x = (t) => L + ((t - t0) / span) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / vspan) * (H - T - B);
  const at = (t) => { let v = pts[0].v; for (const p of pts) { if (p.t <= t) v = p.v; else break; } return v; };
  const sess = {};
  for (const c of curve || []) { const t = Date.parse(c.t); (sess[c.session] ||= []).push(t); }
  const shade = Object.values(sess).map((a) => { const x1 = x(Math.min(...a)), x2 = x(Math.max(...a)); return `<rect x="${x1.toFixed(1)}" y="${T}" width="${Math.max(2, x2 - x1).toFixed(1)}" height="${H - T - B}" fill="var(--accent)" opacity="0.12"/>`; }).join('');
  const line = pts.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const dots = (curve || []).filter((c) => c.result !== 'draw').map((c) => { const t = Date.parse(c.t); return `<circle cx="${x(t).toFixed(1)}" cy="${y(at(t)).toFixed(1)}" r="2.2" fill="${c.result === 'win' ? 'var(--good)' : 'var(--bad)'}"/>`; }).join('');
  const lab = (v, yy) => `<text x="${L - 4}" y="${yy + 3}" text-anchor="end" font-size="9" fill="var(--muted)">${v}</text>`;
  const body = `${shade}<polyline points="${line}" fill="none" stroke="var(--text)" stroke-width="1.4" opacity="0.7"/>${dots}${lab(hi, T)}${lab(lo, H - B)}
    <text x="${L}" y="${H - 3}" font-size="9" fill="var(--muted)">${esc(new Date(t0).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}</text>
    <text x="${W - R}" y="${H - 3}" text-anchor="end" font-size="9" fill="var(--muted)">${esc(new Date(t1).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}</text>`;
  return svg(W, H, body, 'Trophy journey with wins and losses');
}

// 3. Weekday x hour heatmap (0 = Monday). Cells under minN games stay neutral.
export function hourHeat(heatmap, minN = 4) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], L = 28, cw = 12.2, ch = 18, W = L + 24 * cw;
  let cells = '';
  for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) {
    const t = heatmap?.[`${d}-${h}`];
    let fill = 'var(--line)', op = 0.35;
    if (t && t.n >= minN && t.wr !== null) { fill = `hsl(${Math.round(t.wr * 120)} 55% 38%)`; op = 1; }
    cells += `<rect x="${(L + h * cw).toFixed(1)}" y="${d * (ch + 2)}" width="${cw - 1}" height="${ch}" rx="2" fill="${fill}" opacity="${op}"/>`;
  }
  const rows = days.map((n, d) => `<text x="0" y="${d * (ch + 2) + 13}" font-size="9" fill="var(--muted)">${n}</text>`).join('');
  const hrs = [0, 6, 12, 18].map((h) => `<text x="${L + h * cw}" y="${7 * (ch + 2) + 10}" font-size="9" fill="var(--muted)">${h === 0 ? '12a' : h === 12 ? '12p' : h > 12 ? h - 12 + 'p' : h + 'a'}</text>`).join('');
  return svg(W, 7 * (ch + 2) + 14, rows + cells + hrs, 'Win rate by weekday and hour');
}

// 2. Final tower state strip: one column per recent game, 3 squares mine (top) and 3 theirs (bottom).
export function towerStrip(strip) {
  if (!strip?.length) return null;
  const n = strip.length, cw = Math.min(14, 300 / n), s = cw - 2;
  const stand = (t) => { const p = (t.princess || []).filter((v) => v > 0).length; return [t.king > 0, p >= 1, p >= 2]; };
  const col = (m, i) => {
    const x = i * cw + 1;
    const sq = (up, yy, c) => `<rect x="${x}" y="${yy}" width="${s}" height="${s}" rx="2" fill="${up ? c : 'transparent'}" stroke="${c}" stroke-width="0.8" opacity="${up ? 0.9 : 0.35}"/>`;
    const mine = stand(m.me).map((u, k) => sq(u, k * (s + 1), 'var(--good)')).join('');
    const theirs = stand(m.opp).map((u, k) => sq(u, 3 * (s + 1) + 6 + k * (s + 1), 'var(--bad)')).join('');
    const mark = `<rect x="${x}" y="${6 * (s + 1) + 10}" width="${s}" height="3" rx="1" fill="${m.result === 'win' ? 'var(--good)' : m.result === 'loss' ? 'var(--bad)' : 'var(--warn)'}"/>`;
    return mine + theirs + mark;
  };
  const strip2 = [...strip].reverse(); // oldest on the left
  return svg(n * cw, 6 * (s + 1) + 14, strip2.map(col).join(''), 'Towers standing at the end of recent games');
}

// 12. Elixir leaked per game: bars for me, line = my average.
export function leakBars(recent, avg) {
  if (!recent?.length) return null;
  const n = recent.length, W = 320, H = 100, bw = (W - 20) / n, max = Math.max(8, ...recent.map((r) => r.mine ?? 0));
  const y = (v) => H - 12 - (v / max) * (H - 24);
  const bars = [...recent].reverse().map((r, i) => `<rect x="${(16 + i * bw).toFixed(1)}" y="${y(r.mine ?? 0).toFixed(1)}" width="${(bw - 1.5).toFixed(1)}" height="${((r.mine ?? 0) / max * (H - 24)).toFixed(1)}" rx="1.5" fill="${r.result === 'win' ? 'var(--good)' : r.result === 'loss' ? 'var(--bad)' : 'var(--warn)'}" opacity="0.85"/>`).join('');
  const line = avg !== null && avg !== undefined ? `<line x1="14" x2="${W}" y1="${y(avg)}" y2="${y(avg)}" stroke="var(--text)" stroke-dasharray="3 3" opacity="0.6"/><text x="${W}" y="${y(avg) - 3}" text-anchor="end" font-size="9" fill="var(--muted)">avg ${avg.toFixed(1)}</text>` : '';
  return svg(W, H, bars + line + `<text x="0" y="${H - 2}" font-size="9" fill="var(--muted)">older</text><text x="${W}" y="${H - 2}" text-anchor="end" font-size="9" fill="var(--muted)">newest</text>`, 'Elixir leaked per game');
}

// 9. Level distribution: share of cards at each "levels below max", opponents' cards vs mine.
export function distCurve(opp, mine) {
  const keys = [...Object.keys(opp || {}), ...Object.keys(mine || {})].map(Number);
  if (!keys.length) return null;
  const top = Math.max(5, ...keys), W = 320, H = 110, L = 6, bw = (W - L * 2) / (top + 1);
  const norm = (h) => { const s = Object.values(h || {}).reduce((a, b) => a + b, 0) || 1; return Array.from({ length: top + 1 }, (_, g) => (h?.[g] || 0) / s); };
  const a = norm(opp), b = norm(mine), max = Math.max(...a, ...b, 0.01);
  const y = (v) => H - 18 - (v / max) * (H - 30);
  const pts = (arr) => arr.map((v, g) => `${(L + bw * g + bw / 2).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const labels = a.map((_, g) => `<text x="${(L + bw * g + bw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9" fill="var(--muted)">${g === 0 ? 'max' : '-' + g}</text>`).join('');
  return svg(W, H, `<polyline points="${pts(a)}" fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="4 3"/><polyline points="${pts(b)}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>${labels}`, 'Card levels: you versus opponents');
}

// 8. Collection grid: one cell per card, colored by levels below max (green = max).
export function gapColor(gap) { return `hsl(${Math.max(0, 125 - gap * 32)} 45% 28%)`; }
