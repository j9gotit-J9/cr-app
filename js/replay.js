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
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Elixir of both players over the game, with each card play marked" style="display:block">${grid}
    <line x1="${dbl}" x2="${dbl}" y1="${T}" y2="${H - B}" stroke="var(--muted)" stroke-dasharray="3 3"/><text x="${dbl + 3}" y="${T + 9}" font-size="10" fill="var(--muted)">double elixir</text>
    <path d="${path(r.series.opp)}" fill="none" stroke="var(--bad)" stroke-width="1.6" opacity="0.9"/><path d="${path(r.series.me)}" fill="none" stroke="var(--accent)" stroke-width="1.8"/>${dots}
    <text x="${L}" y="${H - 5}" font-size="11" fill="var(--muted)">3:00</text><text x="${W - R}" y="${H - 5}" text-anchor="end" font-size="11" fill="var(--muted)">0:00</text></svg>
    <p class="small" style="margin:4px 0 0"><span style="color:var(--accent)">●</span> You &nbsp; <span style="color:var(--bad)">●</span> Opponent &nbsp; <span class="muted">dots are card plays</span></p>`;
}

function lines(r) {
  const s = r.stats || {}, out = [];
  if (typeof s.time_ahead === 'number') out.push(`You had more elixir than them <b>${pct(s.time_ahead)}</b> of the game (average edge ${s.elixir_edge >= 0 ? '+' : ''}${s.elixir_edge}).`);
  if (s.avg_cost) out.push(`Average card played: ${s.avg_cost.me} elixir for you, ${s.avg_cost.opp} for them.`);
  if (s.reaction?.median_s !== undefined && s.reaction?.median_s !== null && s.reaction.n >= 3) out.push(`You answered their big plays (4+ elixir) in about <b>${s.reaction.median_s} s</b> (${s.reaction.n} times).`);
  return out.map((t) => `<p style="margin:6px 0">${t}</p>`).join('');
}

function plays(r) {
  const rows = [...(r.plays.me || []).map((p) => ({ ...p, who: 'You' })), ...(r.plays.opp || []).map((p) => ({ ...p, who: 'Them' }))].sort((a, b) => b.c - a.c);
  return `<details><summary class="small" style="cursor:pointer">Every play (${rows.length})</summary>${rows.map((p) => `<div class="crow"><div class="top"><span class="small"><b>${clock(p.c)}</b> · ${p.who}</span><span class="small">${p.card ? esc(p.card) + (p.sure ? '' : ' <span class="muted">(likely)</span>') : '<span class="muted">ability or unseen</span>'} · ${p.cost}</span></div></div>`).join('')}</details>`;
}

export function replayCard(r) {
  if (!r?.series?.me?.length) return '';
  return card('Replay analysis', `${chart(r)}${lines(r)}${plays(r)}<p class="muted small" style="margin-top:8px">Read from a screen recording of this replay, so card names and timings are estimates. "Likely" means the card could be another one of the same cost.</p>`);
}
