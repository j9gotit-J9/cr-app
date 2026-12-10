// Collection: how my card levels compare with the opponents I face, what to upgrade, what is missing.
import { card, esc, pct, notEnough, spark, cardImg, plural } from '../ui.js';
import { distBars, gapColor } from '../charts.js';

const bar = (v, col = 'var(--accent)') => `<div class="bar"><i style="width:${Math.max(3, Math.min(100, Math.round(v * 100)))}%;background:${col}"></i></div>`;
const rows = (items) => items.map((x) => `<div class="crow"><div class="top"><b><a class="clink" href="#/card/${encodeURIComponent(x.name)}">${esc(x.name)}</a></b><span class="small">${x.right}</span></div>${x.bar || ''}<div class="small muted">${x.note}</div></div>`).join('');

export function render({ data }) {
  const c = data.collection;
  if (!c?.available) return `<h1>Collection</h1>${card('', notEnough('your collection') + '<p class="muted small">Your card levels are saved with each collection run; this fills in after the next one.</p>')}`;
  const lvl = data.latest?.scalars?.collectionLevel;
  const evoLeft = c.missingCount * 5;
  const maxed = c.cards.filter((x) => x.maxed).length, low = c.cards.filter((x) => x.gap >= 3).length;

  const summary = card('Collection level', `
    <div class="row"><div><div class="big">${lvl ?? '–'}</div><div class="muted small">of ${c.max.toLocaleString()} possible</div></div>
    <div><div class="mid">${c.levelsLeft}</div><div class="muted small">card levels left</div>
    <div class="mid" style="margin-top:6px">${evoLeft}</div><div class="muted small">from ${c.missingCount} Evo/Hero unlocks (5 each)</div></div></div>
    ${lvl ? bar(lvl / c.max) : ''}
    <p class="muted small" style="margin-top:8px">Collection Level = every card's level, plus 5 per Evolution and 5 per Hero. Formula and maximum: ${esc(c.source.formula)}. Approximate: Supercell changes this.</p>`);

  const pr = c.series.length >= 2 ? `${spark(c.series.map((p) => p.v))}<p class="muted small">From ${c.series[0].v} to ${c.series[c.series.length - 1].v} across ${c.series.length} saved snapshots.</p>` : '<p class="muted">Progress over time appears once a few snapshots are saved. One is saved each time your cards change.</p>';

  const ranked = c.cards.filter((x) => x.pct !== null && !x.maxed).sort((a, b) => a.pct - b.pct);
  const weak = ranked.slice(0, 6);
  const weakCard = card('Weakest vs opponents', weak.length
    ? `<p class="insight">Your <b>${esc(weak[0].name)}</b> is higher level than only <b>${pct(weak[0].pct)}</b> of the ${weak[0].oppN} copies opponents brought.</p>${rows(weak.map((x) => ({ name: x.name, right: `L${x.level} · ahead of ${pct(x.pct)}`, bar: bar(x.pct, x.pct < 0.35 ? 'var(--bad)' : 'var(--accent)'), note: `${x.oppN} opponent copies${x.used ? ` · in your deck ${x.used}×` : ''}` })))}
      <p class="muted small" style="margin-top:8px">"Opponents" are the ${c.oppDecks} players you faced at your trophy range, not all players. They only show cards they chose to play, and cards need ${c.minCardN}+ copies to be ranked.</p>`
    : notEnough(`the opponent comparison (needs ${c.minCardN}+ opponent copies per card)`));

  const ups = c.cards.filter((x) => !x.maxed && x.need && x.have !== null).map((x) => ({ ...x, f: x.have / x.need })).sort((a, b) => b.f - a.f).slice(0, 6);
  const upCard = card('Closest upgrades', ups.length
    ? `<p class="insight">${ups[0].f >= 1 ? `<b>${esc(ups[0].name)}</b> has enough copies to upgrade now.` : `Closest is <b>${esc(ups[0].name)}</b> at ${Math.round(ups[0].f * 100)}% of the copies for its next level.`}</p>${rows(ups.map((x) => ({ name: x.name, right: `${x.have} / ${x.need}`, bar: bar(x.f, x.f >= 1 ? 'var(--good)' : 'var(--accent)'), note: `L${x.level} → L${x.level + 1}${x.f >= 1 ? ' · ready (gold not tracked)' : ''}` })))}
      <p class="muted small" style="margin-top:8px">Copy counts needed: ${esc(c.source.need)}.</p>`
    : notEnough('upgrade progress'));

  const miss = c.missing.slice(0, 5);
  const missCard = card('Missing Evo / Hero', miss.length
    ? `<p class="insight">Each unlock is worth +5 Collection Level. Ranked by how often <i>you</i> play the card, then how often opponents bring that form.</p>${rows(miss.map((m) => ({ name: `${m.kind} ${m.name}`, right: `${m.used}× in your decks`, note: `Opponents had it ${m.oppSeen} times in ${plural(m.oppN, 'game')} with the card` })))}`
    : '<p class="muted">No missing Evo or Hero unlocks found.</p>');

  const dist = card('Level distribution', `<p class="insight">${maxed} of your ${c.cards.length} cards are maxed and ${low} are 3+ levels below max. Blue is you, grey is the opponents you faced.</p>${distBars(c.oppGapHist, c.myGapHist) || notEnough('the distribution')}`);

  const sorted = c.cards.filter((x) => !x.maxed).sort((a, b) => b.gap - a.gap || a.name.localeCompare(b.name));
  const grid = card('Cards still to level', `<p class="insight">${maxed} cards are already maxed and left out. Greener = closer to max; the number is levels below max.</p>
    <div class="grid" style="grid-template-columns:repeat(4,1fr)">${sorted.map((x) => `<div class="c" style="background:${gapColor(x.gap)};flex-direction:column;line-height:1.15;padding:6px 2px">${cardImg(x.name, data.icons, '', 'ci lg')}<span style="font-size:11px">${esc(x.name)}</span><span style="opacity:.8">${x.maxed ? 'max' : '-' + x.gap}</span></div>`).join('')}</div>`);

  return `<h1>Collection</h1>${summary}${card('Progress over time', pr)}${weakCard}${upCard}${missCard}${dist}${grid}`;
}
