// Small view helpers shared by every screen. All text from data goes through esc().
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;   // "1 game", "2 games"
export const pct = (x, d = 0) => (x === null || x === undefined ? '–' : (x * 100).toFixed(d) + '%');
export const range = (t) => `${pct(t.lo)}–${pct(t.hi)}`;
export const record = (t) => `${t.w}–${t.l}${t.d ? `–${t.d}` : ''}`;

// Color + word so meaning never depends on color alone.
export function tone(wr, n, minN = 8) {
  if (wr === null || n < minN) return { cls: 'warn', word: 'not enough data yet' };
  if (wr >= 0.55) return { cls: 'good', word: 'strong' };
  if (wr <= 0.45) return { cls: 'bad', word: 'struggling' };
  return { cls: '', word: 'even' };
}

export const card = (title, body, extra = '') => `<section class="card ${extra}">${title ? `<h2>${esc(title)}</h2>` : ''}${body}</section>`;

export function dots(results) {
  return `<div class="dots" aria-label="Recent results">${results.map((r) => `<span class="dot ${r === 'win' ? 'w' : r === 'loss' ? 'l' : 'd'}"></span>`).join('')}</div>`;
}

// Inline-SVG sparkline; values may contain nulls (skipped).
export function spark(values, { color = 'var(--accent)' } = {}) {
  const v = values.filter((x) => typeof x === 'number');
  if (v.length < 2) return '<p class="muted small">Not enough trophy data yet.</p>';
  const min = Math.min(...v), max = Math.max(...v), span = max - min || 1;
  const pts = v.map((y, i) => `${((i / (v.length - 1)) * 300).toFixed(1)},${(58 - ((y - min) / span) * 52).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 300 64" preserveAspectRatio="none" role="img" aria-label="Trophy trend"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}

export function dayKey(iso, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

export function prettyDate(iso, tz) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(iso));
}

export const notEnough = (what) => `<p class="muted">Not enough data yet for ${esc(what)}.</p>`;

// Season trophies from the trophy log: Path of Legend value if present, else Trophy Road.
export const seasonValue = (e) => (typeof e?.pol === 'number' ? e.pol : e?.trophies);

// Change over one local day: from the last value before that day (or the day's first value) to its last value.
export function trophyDay(log, day, tz) {
  const vals = (log || []).map((e) => ({ day: dayKey(e.t, tz), v: seasonValue(e) })).filter((e) => typeof e.v === 'number');
  const today = vals.filter((e) => e.day === day);
  if (!today.length) return null;
  const before = [...vals].reverse().find((e) => e.day < day);
  if (!before && today.length < 2) return null; // one reading cannot show a change
  const from = before ? before.v : today[0].v;
  const to = today[today.length - 1].v;
  return { delta: to - from, from, to };
}

// Cell color for win-rate heatmaps: red (0%) through grey (50%) to green (100%).
// Below minN games the cell stays neutral so a thin sample never looks like a verdict.
export function heat(wr, n, minN = 5) {
  if (wr === null || wr === undefined || n < minN) return 'background:#1a222c;color:#6f7d8b';
  const hue = Math.round(wr * 120);
  return `background:hsl(${hue} 50% ${22 + Math.abs(wr - 0.5) * 12}%);color:#f2f6fa`;
}

// Win rate with its plausible range: track 0-100%, band = range, dot = observed, tick = 50%.
export function rangeBar(t) {
  if (t.wr === null || t.wr === undefined) return '';
  const lo = (t.lo * 100).toFixed(1), w = ((t.hi - t.lo) * 100).toFixed(1), at = (t.wr * 100).toFixed(1);
  const col = t.hi < 0.5 ? 'var(--bad)' : t.lo > 0.5 ? 'var(--good)' : 'var(--muted)';
  return `<div class="rbar" role="img" aria-label="${pct(t.wr)}, range ${pct(t.lo)} to ${pct(t.hi)}"><i class="band" style="left:${lo}%;width:${w}%;background:${col}"></i><i class="dotm" style="left:${at}%"></i><i class="mid"></i></div>`;
}

// Card picture from Supercell's own asset host (addresses come from the official card list).
// form: 'Evo' | 'Hero' | 'Evo+Hero' | '' ; falls back to the plain picture, or nothing (text stays).
const OK = /^https:\/\/api-assets\.clashroyale\.com\//;
// A card without artwork (brand-new card, or the picture failed to load) gets a letter tile instead of nothing.
const initials = (name) => String(name || '?').replace(/[^A-Za-z0-9 .]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
export const cardPlaceholder = (name, cls = 'ci') => `<span class="${cls} ci-ph" role="img" aria-label="${esc(name)}">${esc(initials(name))}</span>`;

export function cardImg(name, icons, form = '', cls = 'ci') {
  const e = icons?.[name];
  const u = e && ((form.includes('Hero') && e.h) || (form.includes('Evo') && e.e) || e.m);
  if (!u || !OK.test(u)) return cardPlaceholder(name, cls);
  return `<img class="${cls}" src="${esc(u)}" alt="" data-n="${esc(name)}" loading="lazy" decoding="async">`;
}

// "Ladder" is Trophy Road; the Path of Legend mode names all contain "Ranked".
export const modeName = (mode) => (/ladder/i.test(mode || '') ? 'Trophy Road' : /ranked|pathoflegend/i.test(mode || '') ? 'Ranked' : String(mode || '').replace(/_/g, ' '));

// Method notes ("how this is worked out") folded away so the numbers come first.
export const info = (html, label = 'How this is worked out') => `<details class="info"><summary>${esc(label)}</summary><div class="small muted">${html}</div></details>`;
// Card name that opens the card's page.
export const cardLink = (name, inner = null) => `<a class="clink" href="#/card/${encodeURIComponent(name)}">${inner ?? esc(name)}</a>`;
// Back link for screens reached from another screen.
export const back = (href, label) => `<a class="back" href="${href}" data-back><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>${esc(label)}</a>`;
// Sub-tabs inside one bottom tab (e.g. Decks: My decks / Deck lab / Deck check).
export const subnav = (items, cur) => `<nav class="seg subnav" aria-label="Sections">${items.map(([k, l]) => `<a href="#/${k}" class="${k === cur ? 'on' : ''}">${esc(l)}</a>`).join('')}</nav>`;
export const MATCHUP_TABS = [['matchups', 'By card'], ['playbook', 'By deck type']];
export const DECK_TABS = [['decks', 'My decks'], ['decklab', 'Deck lab'], ['deckcheck', 'Deck check']];
// Rows with exactly the same record (cards that always come in the same deck) are shown once, together.
export function groupSame(rows, rec = (r) => r) {
  const out = [];
  for (const r of rows) { const t = rec(r), k = `${t.w}-${t.l}-${t.d ?? 0}-${t.n}`; const g = out.find((x) => x.k === k); if (g) g.items.push(r); else out.push({ k, items: [r] }); }
  return out;
}
