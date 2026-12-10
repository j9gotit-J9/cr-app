// Upgrade priority: which card to level next, ranked by how much you play it, how far behind opponents it is,
// and whether you already have the cards. Evolution unlocks for cards you play a lot are listed too.
import { card, esc, pct, plural, cardImg, notEnough, info } from '../ui.js';
import { cardHref } from '../deckview.js';

export function rank(cards, total) {
  return (cards || []).filter((c) => !c.maxed && c.used > 0).map((c) => {
    const use = total ? Math.min(1, c.used / total) : 0;
    const behind = c.oppN >= 8 ? 1 - c.pct : 0.5;            // share of opponents' copies at or above your level
    const ready = c.need ? Math.min(1, c.have / c.need) : 0;
    const score = use * 0.5 + behind * 0.35 + ready * 0.15;
    const why = [];
    why.push(`in ${pct(use)} of your games`);
    if (c.oppN >= 8) why.push(`ahead of ${pct(c.pct)} of ${c.oppN} opponent copies`);
    if (c.need) why.push(ready >= 1 ? 'you have enough cards now' : `${c.have}/${c.need} cards`);
    return { ...c, score, ready, why };
  }).sort((a, b) => b.score - a.score);
}

export function render({ data }) {
  const col = data.collection;
  if (!col?.cards?.length) return `<h1>Upgrades</h1>${card('', notEnough('upgrade advice (needs your card collection from an update)'))}`;
  const total = data.counts?.solo || 0, list = rank(col.cards, total).slice(0, 10), icons = data.icons || {};
  const evo = col.cards.filter((c) => c.maxEvo && !c.evo && c.used >= 10).sort((a, b) => b.used - a.used).slice(0, 4);
  if (!list.length) return `<h1>Upgrades</h1>${card('', '<div class="empty"><b>Everything you play is maxed</b>Nothing to upgrade among cards you use.</div>')}`;
  const top = list[0];
  return `<h1>Upgrades</h1><p class="muted small">What to level next, from your games and your opponents' card levels.</p>
    <section class="card hero"><h2>Upgrade next</h2><a href="${cardHref(top.name)}" style="display:flex;gap:14px;align-items:center;color:var(--text);text-decoration:none">${cardImg(top.name, icons, '', 'ci xl')}<div><div class="mid">${esc(top.name)}</div><p class="small muted" style="margin:4px 0 0">Level ${top.level} · ${esc(top.why.join(' · '))}</p></div></a></section>
    ${card('Priority list', list.map((c, i) => `<a class="urow" href="${cardHref(c.name)}"><span class="un">${i + 1}</span>${cardImg(c.name, icons, '', 'ci')}<span style="flex:1;min-width:0"><b>${esc(c.name)}</b> <span class="muted small">L${c.level}</span><br><span class="muted small">${esc(c.why.join(' · '))}</span></span>${c.ready >= 1 ? '<span class="pill good">ready</span>' : ''}</a>`).join(''))}
    ${evo.length ? card('Evolutions worth unlocking', evo.map((c) => `<div class="kv"><span>${esc(c.name)}</span><span>${plural(c.used, 'game')} played</span></div>`).join('') + '<p class="muted small" style="margin-top:8px">Cards you play often that have an Evolution you have not unlocked.</p>') : ''}
    ${info('Score = how much you play the card (half), how many opponents\' copies are at or above your level (about a third), and how close you are to having the cards (the rest). Gold is not in the game data, so check you can afford it.')}`;
}
