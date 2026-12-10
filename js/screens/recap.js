// Recap: a summary of your whole saved history that reads like a season review. Text you can share.
import { card, esc, pct, plural, prettyDate, notEnough, record } from '../ui.js';

let TEXT = '';
export function bind() {
  document.getElementById('rc-share')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    try { if (navigator.share) await navigator.share({ text: TEXT }); else { await navigator.clipboard.writeText(TEXT); b.textContent = 'Copied'; } } catch { /* cancelled */ }
  });
}

export function render({ data }) {
  const r = data.results, rec = data.records, tz = data.tz;
  if (!r?.total?.n || r.total.n < 20) return `<h1>Recap</h1>${card('', notEnough('a recap (needs 20+ games)'))}`;
  const t = r.total, lines = [], d = (iso) => esc(prettyDate(iso, tz));
  const first = r.curve[0]?.t, last = r.curve[r.curve.length - 1]?.t;
  const peak = rec?.peak, best = rec?.bestDay, worst = rec?.worstDay;
  const pb = data.playbook?.rows || [], win = pb.find((x) => x.verdict === 'winning'), lose = pb.find((x) => x.verdict === 'losing');
  const dl = data.decklab;
  const facts = [
    [String(t.n), `games · ${prettyDate(first, tz)} to ${prettyDate(last, tz)}`],
    [record(t), `${pct(t.wr)} win rate`],
    [rec?.winStreak ? `${rec.winStreak.n} in a row` : '–', 'best win streak'],
    [peak ? peak.trophies.toLocaleString() : '–', 'peak trophies'],
  ];
  lines.push(`My Clash Royale recap: ${plural(t.n, 'game')}, ${record(t)} (${pct(t.wr)}).`);
  if (rec?.winStreak) lines.push(`Best win streak: ${rec.winStreak.n}.`);
  if (best) lines.push(`Best day: ${prettyDate(best.t, tz)} (${best.w}-${best.l}).`);
  if (win) lines.push(`Best matchup: ${win.arch} (${pct(win.wr)}).`);
  if (lose) lines.push(`Toughest: ${lose.arch} (${pct(lose.wr)}).`);
  TEXT = lines.join('\n');
  return `<h1>Recap</h1><p class="muted small">Your whole saved history in one page.</p>
    <section class="card hero"><h2>The numbers</h2><div class="stats" style="margin:0">${facts.map(([v, k]) => `<div class="stat"><div class="v">${esc(v)}</div><div class="s">${esc(k)}</div></div>`).join('')}</div></section>
    ${card('Highlights', `<ul class="why" style="margin:0">
      ${best ? `<li>Best day: <b>${d(best.t)}</b>, ${best.w}–${best.l}.</li>` : ''}${worst ? `<li>Roughest day: <b>${d(worst.t)}</b>, ${worst.w}–${worst.l}.</li>` : ''}
      ${win ? `<li>Best matchup: <b>${esc(win.arch)}</b> decks (${pct(win.wr)} over ${plural(win.n, 'game')}).</li>` : ''}${lose ? `<li>Toughest matchup: <b>${esc(lose.arch)}</b> decks (${pct(lose.wr)} over ${plural(lose.n, 'game')}).</li>` : ''}
      ${dl?.best ? `<li>Best deck: <b>${esc(dl.best.arch)}</b> (${pct(dl.best.wr)} over ${plural(dl.best.n, 'game')}).</li>` : ''}
      ${data.timing?.ready && data.timing.bestBlock ? `<li>Best time of day: <b>${esc(data.timing.bestBlock[0].toLowerCase())}</b> (${pct(data.timing.bestBlock[1].wr)}).</li>` : ''}</ul>`)}
    <button type="button" id="rc-share">Share this recap</button>`;
}
