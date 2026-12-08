// "This week" card for Home: last 7 days against the 7 before, with honest minimums per line.
import { card, esc, pct, plural } from '../ui.js';
import { drawWeek, shareCanvas } from '../share.js';

export function bindWeekly(w) {
  document.getElementById('share-week')?.addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try { const r = await shareCanvas(drawWeek(w, pct), 'my-week.png'); b.textContent = r === 'saved' ? 'Saved to your downloads' : 'Share as picture'; } catch (err) { b.textContent = err.message; }
    b.disabled = false;
  });
}

const hr = (h) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
const small = (n) => (n < 10 ? ' <span class="warn small">small sample</span>' : '');

export function weeklyCard(w) {
  if (!w?.ready) return '';
  const rows = [];
  if (w.compare) {
    const d = w.compare.pts;
    rows.push(`<p>${d === 0 ? 'Same win rate as' : `<b class="${w.compare.clear ? (d > 0 ? 'good' : 'bad') : ''}">${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} points</b> from`} the week before (${pct(w.compare.prevWr)}, ${plural(w.compare.prevN, 'game')}). ${w.compare.clear ? 'That gap is clear.' : 'Not clearly different yet: the ranges overlap.'}</p>`);
  } else rows.push('<p class="muted">No comparison yet: it needs 8+ games in each week.</p>');
  if (w.bestDeck) rows.push(`<p>Best deck type: <b>${esc(w.bestDeck.name)}</b> (${w.bestDeck.w}–${w.bestDeck.l}, ${pct(w.bestDeck.wr)})${small(w.bestDeck.n)}</p>`);
  if (w.toughest) rows.push(`<p>Toughest opponents: <b>${esc(w.toughest.name)}</b> decks (${w.toughest.w}–${w.toughest.l}, ${pct(w.toughest.wr)})${small(w.toughest.n)}</p>`);
  if (w.bestWindow) rows.push(`<p>Best time: <b>${hr(w.bestWindow.startHour)}–${hr((w.bestWindow.startHour + 4) % 24)}</b> (${pct(w.bestWindow.wr)}, ${plural(w.bestWindow.n, 'game')})</p>`);
  if (w.trophyDelta !== null) rows.push(`<p>Trophies this week: <b class="${w.trophyDelta >= 0 ? 'good' : 'bad'}">${w.trophyDelta >= 0 ? '+' : ''}${w.trophyDelta}</b></p>`);
  return card('This week', `<div class="row"><div><div class="big">${w.w}–${w.l}</div><div class="muted small">${plural(w.games, 'game')} · ${w.daysPlayed} day${w.daysPlayed === 1 ? '' : 's'}</div></div><div><div class="mid">${pct(w.wr)}</div><div class="muted small">range ${pct(w.lo)}–${pct(w.hi)}</div></div></div>
    <div style="margin-top:10px">${rows.join('')}</div>
    <p class="muted small">Last 7 days. Picks need ${w.minPick}+ games with that deck or opponent type.</p>
    <button class="btn" id="share-week" style="width:100%;margin-top:6px">Share as picture</button>`);
}
