// Inline-SVG chart builders for the Trends screen. Pure functions: data in, markup out.
// Colors come from CSS variables so they follow the theme; meaning is never color-only.
import { esc, seasonValue } from './ui.js';

const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}" style="display:block">${body}</svg>`;

// 1. Trophy journey: one line, last 7 days, a dot per recent game (green win, red loss).
export function journey(log, curve) {
  const all = (log || []).map((e) => ({ t: Date.parse(e.t), v: seasonValue(e) })).filter((e) => typeof e.v === 'number');
  if (all.length < 3) return null;
  const end = all[all.length - 1].t, pts = all.filter((p) => p.t >= end - 7 * 864e5);
  if (pts.length < 3) return null;
  const W = 320, H = 150, L = 40, R = 8, T = 10, B = 20;
  const t0 = pts[0].t, span = end - t0 || 1;
  const vs = pts.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), vspan = hi - lo || 1;
  const x = (t) => L + ((t - t0) / span) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / vspan) * (H - T - B);
  const at = (t) => { let v = pts[0].v; for (const p of pts) { if (p.t <= t) v = p.v; else break; } return v; };
  const line = pts.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const games = (curve || []).filter((c) => c.result !== 'draw' && Date.parse(c.t) >= t0).slice(-40);
  const dots = games.map((c) => { const t = Date.parse(c.t); return `<circle cx="${x(t).toFixed(1)}" cy="${y(at(t)).toFixed(1)}" r="3.2" fill="${c.result === 'win' ? 'var(--good)' : 'var(--bad)'}"/>`; }).join('');
  const lab = (v, yy) => `<text x="${L - 6}" y="${yy + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${v}</text><line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--line)"/>`;
  const d = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return svg(W, H, `${lab(hi, T)}${lab(lo, H - B)}<polyline points="${line}" fill="none" stroke="var(--text)" stroke-width="2" opacity="0.75" stroke-linejoin="round"/>${dots}
    <text x="${L}" y="${H - 4}" font-size="11" fill="var(--muted)">${esc(d(t0))}</text><text x="${W - R}" y="${H - 4}" text-anchor="end" font-size="11" fill="var(--muted)">${esc(d(end))}</text>`, 'Trophies over the last 7 days');
}

// 3. Weekday x 4-hour window. The win rate is written in the cell; cells under minN games stay blank.
export function hourHeat(heatmap, minN = 5) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'All'], wins = ['12-4a', '4-8a', '8-12', '12-4p', '4-8p', '8-12a'];
  const L = 34, cw = 47, ch = 28, W = L + 6 * cw, rowY = (d) => 20 + d * (ch + 3) + (d === 7 ? 8 : 0);
  let cells = '';
  for (let d = 0; d < 8; d++) for (let w = 0; w < 6; w++) {
    const t = { n: 0, w: 0, l: 0 };
    for (const dd of d === 7 ? [0, 1, 2, 3, 4, 5, 6] : [d]) for (let h = w * 4; h < w * 4 + 4; h++) { const c = heatmap?.[`${dd}-${h}`]; if (c) { t.n += c.n; t.w += c.w; t.l += c.l; } }
    const ok = t.n >= minN && t.w + t.l > 0, r = ok ? t.w / (t.w + t.l) : null;
    cells += `<rect x="${L + w * cw}" y="${rowY(d)}" width="${cw - 3}" height="${ch}" rx="5" fill="${ok ? `hsl(${Math.round(r * 120)} 50% 30%)` : 'var(--line)'}" opacity="${ok ? 1 : 0.4}"/>`
      + (ok ? `<text x="${L + w * cw + (cw - 3) / 2}" y="${rowY(d) + 18}" text-anchor="middle" font-size="12" font-weight="600" fill="#fff">${Math.round(r * 100)}</text>` : '');
  }
  const cols = wins.map((n, w) => `<text x="${L + w * cw + (cw - 3) / 2}" y="12" text-anchor="middle" font-size="11" fill="var(--muted)">${n}</text>`).join('');
  const rows = days.map((n, d) => `<text x="0" y="${rowY(d) + 18}" font-size="11" ${d === 7 ? 'font-weight="700" fill="var(--text)"' : 'fill="var(--muted)"'}>${n}</text>`).join('');
  return svg(W, rowY(7) + ch + 4, cols + rows + cells, 'Win rate by weekday and time of day');
}

// 2. Final tower state: last 12 games, oldest left. Top = your towers still standing, bottom = theirs.
export function towerStrip(strip) {
  const g = (strip || []).slice(-12); // data is oldest first; show the newest 12, oldest on the left
  if (!g.length) return null;
  const cw = 26, s = 18, W = 38 + g.length * cw, gap = 20;
  const stand = (t) => { const p = (t.princess || []).filter((v) => v > 0).length; return [t.king > 0, p >= 1, p >= 2]; };
  const sq = (up, x, yy, c) => `<rect x="${x}" y="${yy}" width="${s}" height="${s}" rx="4" fill="${up ? c : 'none'}" stroke="${c}" stroke-width="1.2" opacity="${up ? 1 : 0.4}"/>`;
  const cols = g.map((m, i) => {
    const x = 38 + i * cw, c = m.result === 'win' ? 'var(--good)' : m.result === 'loss' ? 'var(--bad)' : 'var(--warn)';
    return stand(m.me).map((u, k) => sq(u, x, 14 + k * (s + 2), 'var(--good)')).join('')
      + stand(m.opp).map((u, k) => sq(u, x, 14 + 3 * (s + 2) + gap + k * (s + 2), 'var(--bad)')).join('')
      + `<text x="${x + s / 2}" y="10" text-anchor="middle" font-size="11" font-weight="700" fill="${c}">${m.result === 'win' ? 'W' : m.result === 'loss' ? 'L' : 'D'}</text>`;
  }).join('');
  const H = 14 + 6 * (s + 2) + gap + 4;
  return svg(W, H, `<text x="0" y="${14 + 32}" font-size="11" fill="var(--muted)">You</text><text x="0" y="${14 + 3 * (s + 2) + gap + 32}" font-size="11" fill="var(--muted)">Them</text>${cols}`, 'Towers standing at the end of the last games');
}

// 12. Elixir leaked per game: last 15 games, number above each bar, dashed line = average.
export function leakBars(recent, avg) {
  const g = (recent || []).slice(-15); // data is oldest first; show the newest 15
  if (!g.length) return null;
  const W = 320, H = 130, bw = (W - 8) / g.length, max = Math.max(6, ...g.map((r) => r.mine ?? 0));
  const h = (v) => (v / max) * (H - 36);
  const bars = g.map((r, i) => { const v = r.mine ?? 0, x = 4 + i * bw; return `<rect x="${x.toFixed(1)}" y="${(H - 24 - h(v)).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${h(v).toFixed(1)}" rx="3" fill="${r.result === 'win' ? 'var(--good)' : r.result === 'loss' ? 'var(--bad)' : 'var(--warn)'}"/><text x="${(x + (bw - 4) / 2).toFixed(1)}" y="${(H - 27 - h(v)).toFixed(1)}" text-anchor="middle" font-size="9" fill="var(--muted)">${v.toFixed(0)}</text>`; }).join('');
  const ay = avg == null ? null : H - 24 - h(avg);
  const line = ay === null ? '' : `<line x1="0" x2="${W}" y1="${ay}" y2="${ay}" stroke="var(--text)" stroke-dasharray="3 3" opacity="0.6"/>`;
  return svg(W, H, bars + line + `<text x="4" y="${H - 3}" font-size="11" fill="var(--muted)">older</text><text x="${W - 4}" y="${H - 3}" text-anchor="end" font-size="11" fill="var(--muted)">newest</text>`, 'Elixir leaked in the last games');
}

// 9. Level distribution as three buckets: share of cards that are maxed, 1-2 below, 3+ below.
export function distBars(opp, mine) {
  const share = (h) => { const e = Object.entries(h || {}).map(([k, v]) => [+k, v]); const n = e.reduce((a, [, v]) => a + v, 0);
    if (!n) return null; const f = (fn) => e.filter(([k]) => fn(k)).reduce((a, [, v]) => a + v, 0) / n; return [f((k) => k === 0), f((k) => k >= 1 && k <= 2), f((k) => k >= 3)]; };
  const o = share(opp), m = share(mine);
  if (!o || !m) return null;
  const row = (label, who, v, col) => `<div class="trow" style="grid-template-columns:64px 1fr 44px"><span class="small">${who}</span><div class="bar" style="height:12px"><i style="width:${Math.max(2, Math.round(v * 100))}%;background:${col}"></i></div><span class="small">${Math.round(v * 100)}%</span></div>`;
  return ['At max level', '1–2 levels below', '3+ levels below'].map((l, i) => `<p style="margin:10px 0 2px"><b>${l}</b></p>${row(l, 'You', m[i], 'var(--accent)')}${row(l, 'Opponents', o[i], 'var(--muted)')}`).join('');
}

// 8. Collection grid: one cell per card, colored by levels below max (green = max).
export function gapColor(gap) { return `hsl(${Math.max(0, 125 - gap * 32)} 45% 28%)`; }

// 10. Deck profile radar: win rate against each deck type this deck has faced (3+ games each).
// Dashed ring = 50%. Axis labels carry the game count so thin axes are visible.
export function radar(vs) {
  const ax = Object.entries(vs || {}).filter(([, t]) => t.n >= 3 && t.wr !== null).sort((a, b) => b[1].n - a[1].n).slice(0, 6);
  if (ax.length < 3) return null;
  const W = 380, H = 250, cx = 190, cy = 125, R = 66, n = ax.length;
  const pt = (i, f) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; };
  const ring = (f, dash) => `<polygon points="${ax.map((_, i) => pt(i, f).map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--line)" ${dash ? 'stroke-dasharray="4 3" stroke="var(--muted)"' : ''}/>`;
  const spokes = ax.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${pt(i, 1)[0].toFixed(1)}" y2="${pt(i, 1)[1].toFixed(1)}" stroke="var(--line)"/>`).join('');
  const shape = ax.map(([, t], i) => pt(i, Math.max(0.04, t.wr)).map((v) => v.toFixed(1)).join(',')).join(' ');
  const dots = ax.map(([, t], i) => { const [x, y] = pt(i, Math.max(0.04, t.wr)); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="${t.wr >= 0.5 ? 'var(--good)' : 'var(--bad)'}"/>`; }).join('');
  const labels = ax.map(([k, t], i) => { const [x, y] = pt(i, 1.38); const anc = x < cx - 8 ? 'end' : x > cx + 8 ? 'start' : 'middle';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anc}" font-size="11" fill="var(--text)">${esc(k)}</text><text x="${x.toFixed(1)}" y="${(y + 13).toFixed(1)}" text-anchor="${anc}" font-size="11" fill="var(--muted)">${Math.round(t.wr * 100)}% · ${t.n}</text>`; }).join('');
  return svg(W, H, `${ring(1)}${ring(0.5, true)}${spokes}<polygon points="${shape}" fill="var(--accent)" fill-opacity="0.22" stroke="var(--accent)" stroke-width="2"/>${dots}${labels}`, 'Deck win rate by opponent deck type');
}

// 11. Synergy matrix: win rate when two of my most-used cards share a deck. Blank = under minN games.
export function synergyMatrix(m, minN = 8) {
  if (!m?.cards?.length || m.cards.length < 3) return null;
  const k = m.cards.length, L = 58, cw = (310 - L) / k, T = 56;
  let cells = '';
  for (let i = 0; i < k; i++) for (let j = 0; j <= i; j++) {
    const t = m.cells[`${i}-${j}`], ok = t && t.n >= minN && t.wr !== null;
    const x = L + j * cw, y = T + i * cw;
    cells += `<rect x="${x + 1}" y="${y + 1}" width="${cw - 2}" height="${cw - 2}" rx="4" fill="${ok ? `hsl(${Math.round(t.wr * 120)} 50% 30%)` : 'var(--line)'}" opacity="${ok ? 1 : 0.35}"/>`
      + (ok ? `<text x="${x + cw / 2}" y="${y + cw / 2 + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="#fff">${Math.round(t.wr * 100)}</text>` : '');
  }
  const short = (n) => (n.length > 8 ? n.slice(0, 7) + '…' : n);
  const rows = m.cards.map((n, i) => `<text x="${L - 4}" y="${T + i * cw + cw / 2 + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${esc(short(n))}</text>`).join('');
  const cols = m.cards.map((n, j) => `<text transform="translate(${L + j * cw + cw / 2 - 2},${T - 4}) rotate(-60)" font-size="11" fill="var(--muted)">${esc(short(n))}</text>`).join('');
  return svg(320, T + k * cw + 4, rows + cols + cells, 'Win rate when two cards share a deck');
}
