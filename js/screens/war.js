// Clan war: this week's race, and how my last weeks went. Only my own numbers and clan totals.
import { card, esc, pct, notEnough } from '../ui.js';

const PHASE = { training: 'Training days', warDay: 'War days', colosseum: 'Colosseum' };
const DAY = (p) => (typeof p === 'number' ? ((p % 7) >= 3 ? p % 7 - 2 : null) : null);

function now(c, per) {
  if (!c) return notEnough('this week\'s war');
  const phase = PHASE[c.periodType] || 'Clan war';
  const me = c.me;
  const tail = c.periodType === 'training' ? '<p class="muted small">Training days: decks are not used yet. War days are when fame is earned.</p>' : '';
  return `<div class="row"><div><div class="big">${me ? me.decksUsedToday ?? '–' : '–'}<span class="muted small" style="font-size:16px;letter-spacing:0"> of ${per / 4}</span></div><div class="muted small">your decks used today</div></div>
    <div><div class="mid">${me?.fame ?? '–'}</div><div class="muted small">your fame this week</div></div></div>
    <p style="margin-top:10px">${esc(phase)}${DAY(c.periodIndex) ? `, day ${DAY(c.periodIndex)}` : ''}. Clan is <b>${c.rank ? `#${c.rank}` : '–'}</b>${c.clans ? ` of ${c.clans}` : ''} with ${c.clanFame.toLocaleString()} fame.</p>
    <p class="muted small">${c.idleToday} of ${c.members} clan members have not used a deck today (count only).</p>${tail}`;
}

function bars(weeks, per) {
  if (!weeks.length) return notEnough('past war weeks');
  return `<div class="wbars">${weeks.slice().reverse().map((w) => {
    const used = w.me?.decksUsed ?? 0;
    return `<div class="wb" title="${used} of ${per} decks"><i style="height:${Math.round((used / per) * 100)}%" class="${used >= per ? 'full' : used === 0 ? 'none' : ''}"></i><span>${used}</span></div>`;
  }).join('')}</div><p class="muted small">Decks you used each week (of ${per}), oldest to newest.</p>`;
}

function trend(w) {
  const wk = w.weeks.filter((x) => x.me && x.clanFame !== undefined).slice(0, 8);
  if (wk.length < 2) return '';
  const ranks = wk.filter((x) => typeof x.rank === 'number'), rankTxt = ranks.length ? `<div class="stat"><div class="k">Clan rank</div><div class="v">#${ranks[0].rank}</div><div class="s">last week${ranks.length > 1 ? ` (was #${ranks[1].rank})` : ''}</div></div>` : '';
  const perDeck = wk.filter((x) => x.me.decksUsed > 0 && typeof x.me.fame === 'number'), fpd = perDeck.length ? Math.round(perDeck.reduce((a, x) => a + x.me.fame, 0) / perDeck.reduce((a, x) => a + x.me.decksUsed, 0)) : null;
  const full = wk.filter((x) => x.me.decksUsed >= w.decksPerWeek).length;
  return `<div class="stats">${rankTxt}<div class="stat"><div class="k">Full weeks</div><div class="v">${full}/${wk.length}</div><div class="s">all ${w.decksPerWeek} decks used</div></div>${fpd !== null ? `<div class="stat"><div class="k">Fame per deck</div><div class="v">${fpd}</div><div class="s">your average</div></div>` : ''}${w.fameShare !== null && w.fameShare !== undefined ? `<div class="stat"><div class="k">Share of clan fame</div><div class="v">${pct(w.fameShare)}</div><div class="s">${w.fameShare > 1 / (w.weeks[0]?.members || 50) ? 'above' : 'below'} an even split</div></div>` : ''}</div>`;
}

export function render({ data }) {
  const w = data.war;
  if (!w) return `<h1>Clan hub</h1>${card('', '<p class="muted">No clan war data yet. It appears after the next update if you are in a clan.</p>')}`;
  const sum = w.ready
    ? `<p class="insight">Over your last ${w.played} war weeks you used <b>${pct(w.deckRate)}</b> of your decks and earned about <b>${w.avgFame.toLocaleString()}</b> fame a week${w.fameShare !== null ? `, ${pct(w.fameShare)} of your clan's total` : ''}.</p>`
    : `<p class="muted">Needs ${w.minWeeks}+ war weeks you played in for averages; ${w.played} so far.</p>`;
  const rows = w.weeks.slice(0, 6).map((x) => `<div class="crow"><div class="top"><b>Week ${x.section + 1}</b><span class="small">${x.me ? `${x.me.decksUsed ?? 0}/${w.decksPerWeek} decks · ${x.me.fame ?? 0} fame` : 'did not play'} · clan #${x.rank ?? '–'}${typeof x.trophyChange === 'number' ? ` (${x.trophyChange >= 0 ? '+' : ''}${x.trophyChange})` : ''}</span></div></div>`).join('');
  return `<h1>Clan hub</h1><p class="muted small">Your river race: how often you play your decks and how your clan finishes.</p>
    ${trend(w)}
    ${card('This week', now(w.current, w.decksPerWeek))}
    ${card('Your recent weeks', `${sum}${bars(w.weeks.slice(0, 10), w.decksPerWeek)}`)}
    ${card('Week by week', rows || notEnough('past war weeks'))}`;
}
