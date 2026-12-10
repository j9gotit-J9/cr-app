import { plural } from './ui.js';
// Share a report as a picture. Drawn by hand on a canvas (text only, no card art), so it is
// never blocked by cross-site image rules. It contains no names, no tokens, no data password.
const W = 1080, H = 1350;
const C = { bg: '#070b11', card: '#0f1720', line: '#1c2834', text: '#eef3f8', muted: '#8d9db0', good: '#34d399', bad: '#ff6b7a', accent: '#4cc2ff' };
// Pick up the colour theme chosen in Settings so a shared picture matches the app.
const syncTheme = () => { try { const cs = getComputedStyle(document.documentElement); for (const [k, v] of [['accent', '--accent'], ['bg', '--bg'], ['card', '--card'], ['line', '--line']]) { const x = cs.getPropertyValue(v).trim(); if (/^#[0-9a-f]{3,8}$/i.test(x)) C[k] = x; } } catch { /* not in a browser */ } };

function wrap(ctx, text, maxW) {
  const out = []; let line = '';
  for (const w of String(text).split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

function canvas() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  return { c, ctx };
}
function box(ctx, y, h) { ctx.fillStyle = C.card; ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(50, y, W - 100, h, 24); ctx.fill(); ctx.stroke(); }
function text(ctx, s, x, y, { size = 34, color = C.text, weight = 500, align = 'left' } = {}) {
  ctx.font = `${weight} ${size}px -apple-system, "SF Pro Text", Roboto, Arial, sans-serif`; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(s, x, y);
}
function para(ctx, s, x, y, maxW, o = {}) {
  const size = o.size || 32; ctx.font = `${o.weight || 500} ${size}px -apple-system, Arial, sans-serif`;
  for (const l of wrap(ctx, s, maxW)) { text(ctx, l, x, y, o); y += size * 1.35; }
  return y;
}
function footer(ctx) { text(ctx, 'Clash Royale analytics · my own games', W / 2, H - 40, { size: 24, color: C.muted, align: 'center' }); }

export function drawMatch(m, tz, prettyDate, time) {
  syncTheme();
  const { c, ctx } = canvas();
  const win = m.result === 'win', draw = m.result === 'draw';
  text(ctx, `${win ? 'Win' : draw ? 'Draw' : 'Loss'} ${m.score[0]}–${m.score[1]}`, 60, 130, { size: 96, weight: 800, color: win ? C.good : draw ? C.muted : C.bad });
  text(ctx, `${prettyDate(m.t, tz)}, ${time(m.t, tz)} · ${m.mode || 'Ranked'}`, 60, 185, { size: 30, color: C.muted });
  box(ctx, 230, 190);
  text(ctx, 'DECKS', 90, 280, { size: 24, color: C.muted, weight: 700 });
  text(ctx, `Me: ${m.me.arch}`, 90, 335, { size: 38, weight: 700 });
  text(ctx, `${m.me.avg ?? '–'} avg elixir · ${m.me.cycle ?? '–'} cycle`, W - 90, 335, { size: 26, color: C.muted, align: 'right' });
  text(ctx, `Them: ${m.opp.arch}`, 90, 395, { size: 38, weight: 700 });
  text(ctx, `${m.opp.avg ?? '–'} avg elixir · ${m.opp.cycle ?? '–'} cycle`, W - 90, 395, { size: 26, color: C.muted, align: 'right' });
  box(ctx, 450, 330);
  text(ctx, 'TOWERS AT THE END', 90, 500, { size: 24, color: C.muted, weight: 700 });
  const tw = (label, t, x) => {
    text(ctx, label, x, 560, { size: 30, weight: 700 });
    const rows = [['King', t.king], ...[...(t.princess || [])].sort((a, b) => (b || 0) - (a || 0)).map((p, i, all) => [all.length === 1 ? 'Princess' : i === 0 ? 'Princess (higher)' : 'Princess (lower)', p])];
    rows.forEach(([k, v], i) => { text(ctx, k, x, 615 + i * 52, { size: 28, color: C.muted }); text(ctx, !v ? 'destroyed' : String(v), x + 330, 615 + i * 52, { size: 30, align: 'right' }); });
  };
  tw('Mine', m.towers.me, 90); tw('Theirs', m.towers.opp, 570);
  box(ctx, 810, 440);
  text(ctx, 'WHAT THE DATA SHOWS', 90, 860, { size: 24, color: C.muted, weight: 700 });
  let y = 915;
  for (const w of (m.why || []).slice(0, 4)) { y = para(ctx, `• ${w}`, 90, y, W - 200, { size: 31 }) + 12; if (y > 1200) break; }
  footer(ctx);
  return c;
}

export function drawWeek(w, pct) {
  syncTheme();
  const { c, ctx } = canvas();
  text(ctx, 'My week', 60, 120, { size: 80, weight: 800 });
  text(ctx, `${plural(w.games, 'game')} · ${w.daysPlayed} day${w.daysPlayed === 1 ? '' : 's'} · last 7 days`, 60, 175, { size: 30, color: C.muted });
  box(ctx, 220, 230);
  text(ctx, `${w.w}–${w.l}`, 90, 360, { size: 130, weight: 800 });
  text(ctx, pct(w.wr), W - 90, 335, { size: 80, weight: 800, align: 'right', color: C.accent });
  text(ctx, `range ${pct(w.lo)}–${pct(w.hi)}`, W - 90, 395, { size: 28, color: C.muted, align: 'right' });
  box(ctx, 480, 700);
  let y = 550; const line = (k, v) => { text(ctx, k, 90, y, { size: 26, color: C.muted, weight: 700 }); y = para(ctx, v, 90, y + 48, W - 200, { size: 36, weight: 700 }) + 30; };
  if (w.compare) line('VS THE WEEK BEFORE', `${w.compare.pts === 0 ? 'Same' : `${w.compare.pts > 0 ? 'Up' : 'Down'} ${Math.abs(w.compare.pts)} points`} (${pct(w.compare.prevWr)}, ${plural(w.compare.prevN, 'game')})${w.compare.clear ? '' : ' · not clearly different yet'}`);
  if (w.bestDeck) line('BEST DECK TYPE', `${w.bestDeck.name} (${w.bestDeck.w}–${w.bestDeck.l})`);
  if (w.toughest) line('TOUGHEST OPPONENTS', `${w.toughest.name} decks (${w.toughest.w}–${w.toughest.l})`);
  if (w.trophyDelta !== null && w.trophyDelta !== undefined) line('TROPHIES', `${w.trophyDelta >= 0 ? '+' : ''}${w.trophyDelta} this week`);
  footer(ctx);
  return c;
}

export async function shareCanvas(c, name) {
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  if (!blob) throw new Error('Could not make the picture.');
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'saved';
}
