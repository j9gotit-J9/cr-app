// Trends: six charts, each with one plain sentence above it. Thin samples say so instead of guessing.
import { card, esc, pct, range, record, rangeBar, notEnough, plural } from '../ui.js';
import { journey, hourHeat, towerStrip, leakBars } from '../charts.js';

const MIN = 8;
const twoPlus = (k) => k === '3+' || Number(k) >= 2; // the data's loss-run buckets are 0, 1, 2 and '3+'
const sum = (ts) => { const t = { n: 0, w: 0, l: 0, d: 0 }; for (const x of ts) { t.n += x.n; t.w += x.w; t.l += x.l; t.d += x.d; } return t; };
const wr = (t) => (t.w + t.l ? t.w / (t.w + t.l) : null);
const hr = (h) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
const block = (title, insight, chart, extra = '') => card(title, `<p class="insight">${insight}</p>${chart === '' ? '' : chart || notEnough(title.toLowerCase())}${extra}`);

function hourInsight(byHour) {
  // Group hours into 4-hour windows so each window has a usable sample.
  const win = [0, 4, 8, 12, 16, 20].map((s) => ({ s, t: sum([0, 1, 2, 3].map((k) => byHour?.[(s + k) % 24]).filter(Boolean)) })).filter((w) => w.t.n >= MIN);
  if (win.length < 2) return 'Not enough games across different hours yet to compare them.';
  win.sort((a, b) => wr(b.t) - wr(a.t));
  const b = win[0], w = win[win.length - 1];
  const f = (x) => `${hr(x.s)}–${hr((x.s + 4) % 24)}`;
  return `Best window so far is <b>${f(b)}</b> (${pct(wr(b.t))}, ${plural(b.t.n, 'game')}); weakest is <b>${f(w)}</b> (${pct(wr(w.t))}, ${plural(w.t.n, 'game')}). Treat gaps under ~15 points as noise.`;
}

function tiltInsight(s) {
  const al = s?.afterLosses || {};
  const base = al['0'], more = sum(Object.entries(al).filter(([k]) => twoPlus(k)).map(([, v]) => v));
  if (!base || base.n < MIN || more.n < MIN) return 'Not enough games after back-to-back losses yet to check for tilt.';
  const a = wr(base), b = wr(more);
  const clear = more.w + more.l && Math.abs(a - b) > 0.15;
  return `After 2+ losses in a row you win <b>${pct(b)}</b> (${plural(more.n, 'game')}) vs <b>${pct(a)}</b> otherwise. ${clear ? 'That gap is big enough to take seriously: consider stopping after two losses.' : 'That gap is small, so there is no clear tilt yet.'}`;
}

function tower(strip) {
  const losses = (strip || []).filter((m) => m.result === 'loss');
  if (losses.length < 5) return 'Not enough recent losses yet to describe how they end.';
  const blow = losses.filter((m) => m.opp.crowns === 3).length;
  return `Of your last ${losses.length} losses, <b>${blow}</b> were three-crown losses and ${losses.length - blow} were closer.`;
}

function level(st) {
  const e = st?.byLevelEdge || {};
  const rows = Object.entries(e).filter(([, t]) => t.n > 0);
  const even = e['Even'], up = e['Much higher level'] || e['Higher level'];
  let s = 'Not enough games in each level bracket yet to compare.';
  const short = [even && ['even levels', even], up && ['a level edge', up]].filter((x) => x && x[1].n < MIN);
  if (rows.length && short.length) s = `Not enough games yet to compare: ${short.map(([k, t]) => `${k} has ${t.n}, and ${MIN} are needed`).join('; ')}.`;
  if (even?.n >= MIN && up?.n >= MIN) s = `With a level edge you win <b>${pct(up.wr)}</b> (${plural(up.n, 'game')}); at even levels <b>${pct(even.wr)}</b> (${even.n}). ${up.lo > even.hi ? 'Levels clearly matter for you.' : 'The ranges overlap, so the edge is not proven yet.'}`;
  const bars = rows.map(([k, t]) => `<div class="crow"><div class="top"><b>${esc(k)}</b><span class="small">${record(t)} · ${pct(t.wr)} <span class="muted">(${t.n})</span></span></div>${rangeBar(t)}<div class="small muted">range ${range(t)}</div></div>`).join('');
  return block('Level advantage', s, rows.length ? bars : '');
}

function leak(m) {
  const e = m?.elixirLeaked;
  if (!e?.available) return block('Elixir leaked', 'Elixir leaked is not reported for these games yet.', '');
  const k = e.winRateByMyLeak || {}, lo = k['<1'], hi = k['5+'];
  const s = lo?.n >= MIN && hi?.n >= MIN
    ? `When you leak under 1 elixir you win <b>${pct(lo.wr)}</b> (${plural(lo.n, 'game')}); at 5+ it is <b>${pct(hi.wr)}</b> (${hi.n}).`
    : `You leak <b>${(e.mineAvg ?? 0).toFixed(1)}</b> elixir a game on average; more games are needed to link it to results.`;
  return block('Elixir leaked per game', s, leakBars(e.recent, e.mineAvg), '<p class="muted small">Number on each bar is elixir leaked in that game (green win, red loss). Dashed line is your average over all games.</p>');
}

export function render({ data }) {
  const r = data.results || {}, n = data.counts?.solo ?? 0;
  if (!n) return `<h1>Trends</h1>${card('', notEnough('trends'))}`;
  const log = data.trophyLog || [];
  const j = log.length >= 3
    ? `Season trophies now <b>${(log[log.length - 1].pol ?? log[log.length - 1].trophies)?.toLocaleString?.()}</b>. The line is your last 7 days; each dot is a game (green win, red loss).`
    : 'Trophy points have only just started being saved, so the line fills in as you play.';
  return `<h1>Trends</h1>
    <p class="muted small" style="margin:-6px 2px 10px">${esc(data.scope?.name ?? '')} games · ${n} saved</p>
    ${block('Trophy journey', j, journey(log, r.curve) || '')}
    ${block('Best and worst hours', hourInsight(r.byHour), hourHeat(r.heatmap), '<p class="muted small">Numbers are win % in that 4-hour window. The bottom row (All) combines every weekday and is what the sentence above uses. Blank cells have too few games to judge.</p>')}
    ${block('Tilt check', tiltInsight(r.sessions), '', tiltRows(r.sessions))}
    ${block('How games end', tower(data.margins?.towerStrip), towerStrip(data.margins?.towerStrip), '<p class="muted small">Last 12 games, oldest left. Filled squares are towers still standing: yours on top (green), theirs below (red). W/L is the result.</p>')}
    ${level(data.strength)}
    ${leak(data.margins)}`;
}

function tiltRows(s) {
  const al = s?.afterLosses || {};
  const g = [['After a win or start', ['0']], ['After 1 loss', ['1']], ['After 2+ losses', Object.keys(al).filter(twoPlus)]];
  return g.map(([name, ks]) => { const t = sum(ks.map((k) => al[k]).filter(Boolean)); const ok = t.n >= MIN;
    return `<div class="crow"><div class="top"><b>${name}</b><span class="small">${ok ? `${record(t)} · ${pct(wr(t))}` : ''} <span class="muted">(${plural(t.n, 'game')})</span></span></div>${ok ? rangeBar({ ...t, wr: wr(t), ...wilson(t) }) : '<div class="small warn">not enough data yet</div>'}</div>`; }).join('');
}

// Local Wilson interval for combined groups (same formula as the collector).
function wilson(t) {
  const n = t.w + t.l, z = 1.96; if (!n) return { lo: 0, hi: 1 };
  const p = t.w / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return { lo: (c - m) / d, hi: (c + m) / d };
}
