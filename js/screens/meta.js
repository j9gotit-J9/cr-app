// Meta: what the opponents I actually face are playing, and whether it is shifting.
import { card, esc, pct, notEnough, cardImg, plural } from '../ui.js';

const TREND = { rising: ['▲ rising', 'warn'], falling: ['▼ falling', 'good'], steady: ['– steady', ''] };
const tr = (t) => (t ? `<span class="small ${TREND[t][1]}">${TREND[t][0]}</span>` : '<span class="small muted">trend: not enough data yet</span>');
const pts = (a) => { const d = Math.round((a.recent - a.early) * 100); return d === 0 ? '' : ` (${d > 0 ? '+' : ''}${d} pts)`; };

export function render({ data }) {
  const m = data.meta;
  if (!m || !m.sample) return `<h1>Meta</h1>${card('', notEnough('what you are facing'))}`;
  const top = m.archetypes[0];
  const risers = m.archetypes.filter((a) => a.trend === 'rising'), fallers = m.archetypes.filter((a) => a.trend === 'falling');
  const shift = m.trendReady
    ? (risers.length || fallers.length ? `${risers.length ? `Rising: <b>${esc(risers[0].name)}</b>${pts(risers[0])}. ` : ''}${fallers.length ? `Falling: <b>${esc(fallers[0].name)}</b>${pts(fallers[0])}.` : ''}` : 'No deck type has shifted by 10+ points between your earlier and recent games.')
    : `Trends need ${m.minHalf}+ games in both the earlier and recent half of your saved games. You have ${m.sample} in total.`;
  const hdr = `<h1>Meta</h1><p class="muted small" style="margin:-6px 2px 10px">${m.sample} opponents you faced. Not the whole player base.</p>`;

  const types = card('Deck types you face', `<p class="insight">Most common is <b>${esc(top.name)}</b> (${pct(top.share)} of games).${top.wr !== null && top.wrN >= 8 ? ` You win ${pct(top.wr)} against it (${plural(top.wrN, 'game')}).` : ' Not enough games against it to judge your results yet.'} ${shift}</p>
    ${m.archetypes.map((a) => `<div class="crow"><div class="top"><b>${esc(a.name)}</b><span class="small">${pct(a.share)} <span class="muted">(${plural(a.n, 'game')})</span></span></div>
      <div class="bar"><i style="width:${Math.max(3, Math.round(a.share * 100))}%"></i></div>
      <div class="top small" style="margin-top:3px"><span>${tr(a.trend)}</span><span class="muted">${a.wrN >= 8 ? `you win ${pct(a.wr)}` : 'results: not enough data yet'}</span></div></div>`).join('')}
    <p class="muted small" style="margin-top:8px">Deck types are rule-based approximations.</p>`);

  const cards = card('Cards they bring most', `<p class="insight">Share of opponent decks that include the card.</p>
    <div class="dk">${m.cards.slice(0, 12).map((c) => `<div class="tile">${cardImg(c.name, data.icons, '', 'ci tl') || '<span class="tl ph"></span>'}<span class="tn">${esc(c.name)}</span><span class="lv">${pct(c.share)}</span>${c.trend ? `<span class="small ${TREND[c.trend][1]}" style="font-size:11px">${TREND[c.trend][0]}</span>` : ''}</div>`).join('')}</div>`);

  const forms = card('Evolutions and Heroes', `<p class="insight"><b>${pct(m.evoShare)}</b> of opponent decks had an Evolution and <b>${pct(m.heroShare)}</b> had a Hero.${m.avgElixir ? ` Their decks average ${m.avgElixir.toFixed(2)} elixir.` : ''}</p>
    ${m.forms.map((f) => `<div class="crow"><div class="top"><b>${esc(f.name)}</b><span class="small">${pct(f.share)} <span class="muted">(${plural(f.n, 'game')})</span></span></div></div>`).join('')}`);
  return hdr + types + cards + forms;
}
