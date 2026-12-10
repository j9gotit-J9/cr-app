// Projector: when you reach a target, from your own pace. Type a target and the pace you expect; it does the maths.
import { card, esc, spark, notEnough, plural } from '../ui.js';

let P = null;
const fmtDays = (d) => (!isFinite(d) || d < 0 ? null : d < 1 ? 'under a day' : d < 14 ? `${Math.ceil(d)} days` : `about ${Math.round(d / 7)} weeks`);
const dateIn = (d) => new Date(Date.now() + d * 86400000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function bind() {
  const g = (id) => document.getElementById(id); if (!g('pj-target')) return;
  const run = () => {
    const target = Number(g('pj-target').value), gpd = Number(g('pj-gpd').value), wr = Number(g('pj-wr').value) / 100;
    const need = target - P.current, out = [];
    const a = fmtDays(need / P.perDay);
    out.push(need <= 0 ? '<p class="insight">You are already at or above that target.</p>' : P.perDay > 0 && a ? `<p class="insight">At your recent pace (<b>${P.perDay >= 0 ? '+' : ''}${P.perDay}/day</b>): <b>${a}</b>, around <b>${dateIn(need / P.perDay)}</b>.</p>` : '<p class="insight">At your recent pace you would not get there: the last two weeks are flat or down.</p>');
    if (P.avgWin !== null && P.avgLoss !== null && gpd > 0 && need > 0) {
      const per = wr * P.avgWin + (1 - wr) * P.avgLoss, day = per * gpd, b = fmtDays(need / day);
      out.push(day > 0 && b ? `<p class="insight">With <b>${plural(gpd, 'game')}</b> a day at <b>${Math.round(wr * 100)}%</b>: <b>${b}</b> (${day >= 0 ? '+' : ''}${day.toFixed(1)}/day, about ${per.toFixed(1)} per game).</p>` : `<p class="insight">At ${Math.round(wr * 100)}% you gain about ${per.toFixed(1)} per game, which does not climb. You need a win rate above ${Math.round((-P.avgLoss / (P.avgWin - P.avgLoss)) * 100)}% to go up.</p>`);
    }
    g('pj-out').innerHTML = out.join('');
  };
  ['pj-target', 'pj-gpd', 'pj-wr'].forEach((id) => g(id).addEventListener('input', run)); run();
}

export function render({ data }) {
  const p = data.projector;
  if (!p?.ready) return `<h1>Projector</h1>${card('', notEnough('a projection (needs two weeks of saved trophy readings)'))}`;
  P = p;
  const step = p.kind === 'pol' ? 100 : 100, next = Math.ceil((p.current + 1) / step) * step;
  return `<h1>Projector</h1><p class="muted small">Your pace over the last ${p.windowDays} days: ${plural(p.games, 'game')}, ${p.wr === null ? '–' : Math.round(p.wr * 100) + '% wins'}.</p>
    <section class="card hero"><h2>${esc(p.unit)}</h2><div class="row" style="align-items:flex-end"><div><div class="big">${p.current.toLocaleString()}</div><div class="muted small">now</div></div><div style="text-align:right"><div class="mid ${p.trend === 'up' ? 'good' : p.trend === 'down' ? 'bad' : ''}">${p.perDay >= 0 ? '+' : ''}${p.perDay}</div><div class="muted small">per day</div></div></div>${spark(p.series)}</section>
    ${card('When do I reach…', `<label for="pj-target" style="margin-top:0">Target</label><input id="pj-target" type="number" inputmode="numeric" value="${next}">
      <div class="row"><div><label for="pj-gpd">Games a day</label><input id="pj-gpd" type="number" inputmode="decimal" value="${Math.max(1, Math.round(p.gamesPerDay ?? 5))}"></div><div><label for="pj-wr">Win rate %</label><input id="pj-wr" type="number" inputmode="numeric" value="${p.wr === null ? 50 : Math.round(p.wr * 100)}"></div></div>
      <div id="pj-out" style="margin-top:14px"></div>`)}
    ${p.avgWin !== null && p.avgLoss !== null ? card('Per game', `<div class="kv"><span>Average win</span><b class="good">+${p.avgWin.toFixed(1)}</b></div><div class="kv"><span>Average loss</span><b class="bad">${p.avgLoss.toFixed(1)}</b></div><p class="muted small" style="margin-top:8px">From your last ${p.windowDays} days. Estimates, not a guarantee: matchmaking changes as you climb.</p>`) : ''}`;
}
