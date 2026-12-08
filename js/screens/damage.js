// Damage: how much damage your towers dealt and took, game by game. ESTIMATES: the game only reports each tower's
// HP at the end, so a full-health tower is assumed to be the highest HP ever seen for that tower. Troop damage and
// damage tanked by troops are not in the game's data, so they are not shown.
import { card, esc, pct, plural, rangeBar, range, notEnough } from '../ui.js';

const num = (n) => Math.round(n).toLocaleString('en-US');

function pair(dealt, taken) {
  const mx = Math.max(dealt, taken, 1);
  const row = (label, v, col) => `<div class="small" style="display:flex;justify-content:space-between"><span>${label}</span><b>${num(v)}</b></div><div style="height:12px;border-radius:6px;background:#1a222c;margin:3px 0 10px"><i style="display:block;height:100%;width:${(v / mx * 100).toFixed(1)}%;border-radius:6px;background:${col}"></i></div>`;
  return row('Damage your towers dealt (per game)', dealt, 'var(--good)') + row('Damage your towers took (per game)', taken, 'var(--bad)');
}

// One bar per game, oldest left: height = your share of all tower damage, colour = result, line = 50%.
function trend(rows) {
  const W = 320, H = 130, L = 38, B = 18, T = 8, n = rows.length, bw = (W - L - 6) / n;
  const y = (v) => T + (1 - v) * (H - T - B);
  const bars = rows.map((r, i) => `<rect x="${(L + i * bw + 1).toFixed(1)}" y="${y(r.share).toFixed(1)}" width="${Math.max(2, bw - 2).toFixed(1)}" height="${(H - B - y(r.share)).toFixed(1)}" rx="1.5" fill="${r.result === 'win' ? 'var(--good)' : 'var(--bad)'}" opacity="0.85"/>`).join('');
  const lab = (v) => `<text x="${L - 4}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${v * 100}%</text><line x1="${L}" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" ${v === 0.5 ? 'stroke-dasharray="4 3"' : ''}/>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Your share of tower damage in each of the last ${n} games, green for wins and red for losses" style="display:block">${lab(0)}${lab(0.5)}${lab(1)}${bars}<text x="${L}" y="${H - 3}" font-size="11" fill="var(--muted)">older</text><text x="${W - 6}" y="${H - 3}" text-anchor="end" font-size="11" fill="var(--muted)">newer</text></svg>
    <p class="small muted" style="margin:4px 0 0">Each bar is one game: how much of all the tower damage in it was yours. <span style="color:var(--good)">Green</span> = win, <span style="color:var(--bad)">red</span> = loss.</p>`;
}

export function render({ data }) {
  const d = data.damage;
  if (!d || d.n === undefined) return `<h1>Damage</h1>${card('', notEnough('tower damage (this data was saved before the Damage screen existed; the next update adds it)'))}`;
  if (d.avgDealt === undefined) return `<h1>Damage</h1>${card('', `<p class="muted">Needs at least ${d.minGames} finished games with tower readings; you have ${d.n}.</p>`)}`;
  const share = d.avgShare, tone = share >= 0.55 ? 'good' : share <= 0.45 ? 'bad' : '';
  const [hi, mid, lo] = d.buckets;
  const bucket = (b) => `<div class="crow"><div class="top"><span><b>${esc(b.label)}</b></span><span class="small">${b.n ? `${pct(b.wr)} win · ${plural(b.n, 'game')}` : 'no games'}</span></div>${b.n >= 5 ? `${rangeBar(b)}<div class="small muted">plausible range ${range(b)}</div>` : '<div class="small muted">too few games to judge</div>'}</div>`;
  const story = [];
  if (d.unlucky >= 2) story.push(`You lost <b>${plural(d.unlucky, 'game')}</b> in which you did at least 55% of the tower damage. Those are the games where you were ahead and still lost the crown race, usually to a late push or a tower you couldn't finish.`);
  if (d.lucky >= 2) story.push(`You won <b>${plural(d.lucky, 'game')}</b> while taking more tower damage than you dealt. Those wins came from converting fewer chances.`);
  if (typeof d.kingShare === 'number') story.push(`<b>${pct(d.kingShare)}</b> of your tower damage went to the king tower, and ${pct(1 - d.kingShare)} to princess towers.`);
  const arch = (d.arch || []);
  return `<h1>Damage</h1>
    <p class="muted small" style="margin:-6px 2px 10px">Tower damage over your last ${plural(d.n, 'game')}. These are estimates; see the last card.</p>
    ${card('Per game', `${pair(d.avgDealt, d.avgTaken)}<p class="insight">Your towers deal <b class="${tone}">${pct(share)}</b> of all tower damage on average.</p>`)}
    ${card('Does winning the damage race win games?', `${bucket(hi)}${bucket(mid)}${bucket(lo)}<p class="muted small" style="margin-top:8px">If the first row is near 100% and the last near 0%, damage decides your games, and the way to win more is to take towers down faster or defend more cleanly. If the rows are close together, something else (elixir, timing, matchups) is deciding them.</p>`)}
    ${story.length ? card('What stands out', story.map((t) => `<p>${t}</p>`).join('')) : ''}
    ${card('Game by game', trend(d.trend))}
    ${arch.length ? card('By opponent deck type', `<p class="muted small">Your share of tower damage against each type (lowest first), with your win rate. 5+ games each.</p>${arch.map((a) => `<div class="crow"><div class="top"><span><b>${esc(a.name)}</b></span><span class="small">${pct(a.share)} of damage · ${pct(a.wr)} win · ${a.n}</span></div></div>`).join('')}`) : ''}
    ${card('What this can and cannot tell you', `<p class="small">The game's data gives the HP each tower had left at the end, nothing in between. So "damage dealt" is how much HP the other side's towers lost (a destroyed tower counts as its full HP), and a full-health tower is assumed to be the highest HP I have ever seen for that tower (your king ${num(d.caps.me.king)}, their king ${num(d.caps.opp.king)}, your princess ${num(d.caps.me.princess)}, theirs ${num(d.caps.opp.princess)}).</p>
      <p class="small"><b>Not available:</b> damage done by your troops, and damage your troops tanked. The game does not record either, and reading them from replay videos is not reliable. Tower damage is the part that is real.</p>`)}`;
}
