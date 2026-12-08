// "Replay analysis" card for a match report: elixir of both players over the game, plus every play.
// Numbers are read from a screen recording of the replay, so they are estimates; the card says so.
import { card, esc, pct } from './ui.js';

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function chart(r) {
  const W = 320, H = 150, L = 24, R = 6, T = 8, B = 20, n = r.series.me.length - 1;
  const x = (i) => L + (i / n) * (W - L - R), y = (v) => T + (1 - v / 10) * (H - T - B);
  const path = (a) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const grid = [0, 5, 10].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 4}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${v}</text>`).join('');
  const dot = (p, side, a) => { const i = Math.min(n, Math.max(0, 180 - p.c)); return `<circle cx="${x(i).toFixed(1)}" cy="${y(a[i]).toFixed(1)}" r="2.6" fill="${side === 'me' ? 'var(--accent)' : 'var(--bad)'}" stroke="var(--bg, #0b1117)" stroke-width="1"/>`; };
  const dots = ['me', 'opp'].map((s) => (r.plays[s] || []).map((p) => dot(p, s, r.series[s])).join('')).join('');
  const dbl = x(120);
  const bands = moments(r).filter((m) => m.kind === 'behind' || m.kind === 'capped').map((m) => `<rect x="${x(m.a).toFixed(1)}" y="${T}" width="${Math.max(2, x(m.b) - x(m.a)).toFixed(1)}" height="${H - T - B}" fill="${m.kind === 'behind' ? 'var(--bad)' : 'var(--accent)'}" opacity="0.13"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Elixir of both players over the game, with each card play marked" style="display:block">${grid}${bands}
    <line x1="${dbl}" x2="${dbl}" y1="${T}" y2="${H - B}" stroke="var(--muted)" stroke-dasharray="3 3"/><text x="${dbl + 3}" y="${T + 9}" font-size="10" fill="var(--muted)">double elixir</text>
    <path d="${path(r.series.opp)}" fill="none" stroke="var(--bad)" stroke-width="1.6" opacity="0.9"/><path d="${path(r.series.me)}" fill="none" stroke="var(--accent)" stroke-width="1.8"/>${dots}
    <text x="${L}" y="${H - 5}" font-size="11" fill="var(--muted)">3:00</text><text x="${W - R}" y="${H - 5}" text-anchor="end" font-size="11" fill="var(--muted)">0:00</text></svg>
    <p class="small" style="margin:4px 0 0"><span style="color:var(--accent)">●</span> You &nbsp; <span style="color:var(--bad)">●</span> Opponent &nbsp; <span class="muted">dots are card plays · red band = they had 3+ more elixir · blue band = you were at full elixir</span></p>`;
}

const mmss = (c) => `${Math.floor(c / 60)}:${String(Math.round(c) % 60).padStart(2, '0')}`;
const avgOf = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

// Everything below is computed on the phone from the elixir series (one value per game second, 3:00 -> 0:00) and the plays.
function facts(r) {
  const me = r.series.me, opp = r.series.opp, n = me.length - 1, P = r.plays;
  const phase = (from, to) => { const a = [], b = []; for (let i = from; i <= to && i <= n; i++) { a.push(me[i]); b.push(opp[i]); } return { edge: avgOf(a) - avgOf(b), me: avgOf(a), opp: avgOf(b) }; };
  const capped = (a) => a.filter((v) => v >= 10).length;
  const first = (side) => (P[side] || []).filter((p) => p.card).sort((a, b) => b.c - a.c)[0] || (P[side] || [])[0];
  // biggest opponent push: most elixir they spent inside any 8-second window
  let best = null;
  const opl = [...(P.opp || [])].sort((a, b) => b.c - a.c);
  for (const p of opl) { const w = opl.filter((q) => q.c <= p.c && q.c > p.c - 8); const cost = w.reduce((t, q) => t + q.cost, 0); if (!best || cost > best.cost) best = { c: p.c, cost, cards: w.map((q) => q.card).filter(Boolean) }; }
  return { dbl: phase(120, n), norm: phase(0, 119), capMe: capped(me), capOpp: capped(opp), firstMe: first('me'), firstOpp: first('opp'), push: best };
}

// Stretches worth a look, all derived from the elixir series and plays. Index i = clock 180 - i.
function moments(r) {
  const me = r.series.me, opp = r.series.opp, n = me.length - 1, out = [];
  const runs = (test, minLen) => { const res = []; let a = null; for (let i = 0; i <= n + 1; i++) { const ok = i <= n && test(i); if (ok && a === null) a = i; if (!ok && a !== null) { if (i - a >= minLen) res.push([a, i - 1]); a = null; } } return res; };
  for (const [a, b] of runs((i) => opp[i] - me[i] >= 3, 8)) { let g = 0; for (let i = a; i <= b; i++) g = Math.max(g, opp[i] - me[i]); out.push({ kind: 'behind', a, b, text: `<b>${mmss(180 - a)}–${mmss(180 - b)}:</b> they had up to ${g} more elixir than you for ${b - a + 1} s. This is when you were most exposed to a push.` }); }
  for (const [a, b] of runs((i) => me[i] >= 10, 6)) out.push({ kind: 'capped', a, b, text: `<b>${mmss(180 - a)}–${mmss(180 - b)}:</b> you sat at full elixir for ${b - a + 1} s, so elixir was being wasted.` });
  // slow answers: their 4+ elixir play, then how long until your next play
  const mine = (r.plays.me || []).map((p) => p.c).sort((x, y) => y - x);
  const slow = [];
  for (const p of r.plays.opp || []) if (p.cost >= 4 && p.c <= 165) { const nxt = mine.find((c) => c < p.c); if (nxt !== undefined) slow.push({ p, wait: p.c - nxt }); else slow.push({ p, wait: p.c }); }
  slow.sort((x, y) => y.wait - x.wait);
  for (const { p, wait } of slow.slice(0, 2)) if (wait >= 5) out.push({ kind: 'slow', a: 180 - p.c, b: 180 - p.c + wait, text: `<b>${mmss(p.c)}:</b> they played ${esc(p.card || 'a ' + p.cost + '-elixir card')} and your next play came ${wait} s later.` });
  return out.sort((x, y) => x.a - y.a);
}

function momentsCard(r) {
  const ms = moments(r);
  if (!ms.length) return '';
  return `<h3 style="margin:14px 0 0;font-size:14px">Moments worth a look</h3><ul class="small" style="margin:8px 0 0;padding-left:18px">${ms.slice(0, 7).map((m) => `<li style="margin:6px 0">${m.text}</li>`).join('')}</ul>`;
}

function takeaways(r, m) {
  const f = facts(r), s = r.stats || {}, out = [];
  const lead = (e) => (Math.abs(e) < 0.3 ? 'about even' : e > 0 ? `you ahead by ${e.toFixed(1)} elixir on average` : `them ahead by ${(-e).toFixed(1)} elixir on average`);
  out.push(`<b>First two minutes (normal elixir):</b> ${lead(f.norm.edge)}.`);
  out.push(`<b>Last minute (double elixir):</b> ${lead(f.dbl.edge)}.`);
  if (f.firstMe && f.firstOpp) out.push(`<b>Openers:</b> you played ${esc(f.firstMe.card || 'a card')} at ${mmss(f.firstMe.c)}, they played ${esc(f.firstOpp.card || 'a card')} at ${mmss(f.firstOpp.c)}.`);
  if (f.capMe >= 5 || f.capOpp >= 5) out.push(`<b>Sitting at full elixir (10):</b> you for ${f.capMe} s, them for ${f.capOpp} s.${f.capMe > f.capOpp + 5 ? ' Elixir that fills past 10 is wasted, so that is play time you gave away.' : ''}`);
  if (f.push && f.push.cost >= 8) out.push(`<b>Their biggest push:</b> about ${f.push.cost} elixir spent in 8 seconds around ${mmss(f.push.c)}${f.push.cards.length ? ` (${f.push.cards.map(esc).join(', ')})` : ''}.`);
  if (typeof s.time_ahead === 'number') out.push(`<b>Overall:</b> you had more elixir than them ${pct(s.time_ahead)} of the game (average edge ${s.elixir_edge >= 0 ? '+' : ''}${s.elixir_edge}).`);
  if (s.reaction?.median_s !== undefined && s.reaction?.median_s !== null && s.reaction.n >= 3) out.push(`<b>Answering big plays (4+ elixir):</b> you took about ${s.reaction.median_s} s to respond (${s.reaction.n} times).`);
  if (m?.dmg) {
    const spent = (side) => (r.plays[side] || []).reduce((t, p) => t + p.cost, 0), sm = spent('me'), so = spent('opp');
    if (sm && so) out.push(`<b>Tower damage for the elixir spent (estimates):</b> you spent ${sm} elixir and dealt about ${m.dmg.dealt.toLocaleString('en-US')} damage (${Math.round(m.dmg.dealt / sm)} per elixir); they spent ${so} and dealt about ${m.dmg.taken.toLocaleString('en-US')} (${Math.round(m.dmg.taken / so)} per elixir). Higher means each elixir turned into more tower damage.`);
  }
  if (s.avg_cost) out.push(`<b>Average card cost:</b> ${s.avg_cost.me} for you, ${s.avg_cost.opp} for them.`);
  return `<ul class="small" style="margin:8px 0 0;padding-left:18px">${out.map((t) => `<li style="margin:6px 0">${t}</li>`).join('')}</ul>`;
}

function usage(r) {
  const tally = (side) => { const m = {}; for (const p of r.plays[side] || []) { const k = p.card || 'Unknown'; (m[k] ||= { n: 0, cost: p.cost }).n++; } return Object.entries(m).sort((a, b) => b[1].n - a[1].n); };
  const col = (side, title) => `<div style="flex:1;min-width:0"><div class="small"><b>${title}</b></div>${tally(side).map(([k, v]) => `<div class="small" style="display:flex;justify-content:space-between;gap:6px"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(k)}</span><span class="muted">${v.n}×</span></div>`).join('')}</div>`;
  return `<div style="display:flex;gap:16px;margin-top:10px">${col('me', 'You played')}${col('opp', 'They played')}</div>`;
}

function plays(r) {
  const rows = [...(r.plays.me || []).map((p) => ({ ...p, who: 'You' })), ...(r.plays.opp || []).map((p) => ({ ...p, who: 'Them' }))].sort((a, b) => b.c - a.c);
  const at = (p) => { const i = Math.min(r.series.me.length - 1, Math.max(0, 180 - p.c)); return r.series[p.who === 'You' ? 'me' : 'opp'][i]; };
  return `<details style="margin-top:10px"><summary class="small" style="cursor:pointer">Play by play (${rows.length})</summary>${rows.map((p) => `<div class="crow"><div class="top"><span class="small"><b>${clock(p.c)}</b> · <span style="color:var(--${p.who === 'You' ? 'accent' : 'bad'})">${p.who}</span></span><span class="small">${p.card ? esc(p.card) + (p.sure ? '' : ' <span class="muted">(likely)</span>') : '<span class="muted">ability or unseen</span>'} · ${p.cost} elixir</span></div></div>`).join('')}</details>`;
}

export function replayCard(r, m) {
  if (!r?.series?.me?.length) return '';
  return card('Replay analysis', `${chart(r)}${takeaways(r, m)}${momentsCard(r)}<h3 style="margin:14px 0 0;font-size:14px">Cards played</h3>${usage(r)}${plays(r)}<p class="muted small" style="margin-top:8px">Read from a screen recording of this replay, so card names and timings are estimates. "Likely" means the card could be another one of the same cost.</p>`);
}
