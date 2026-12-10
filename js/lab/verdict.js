// "Why you won or lost": every match usually comes down to one or a few things. This ranks what the video shows:
// pushes that took big damage (and WHY they got through: you were short on elixir, your usual answer was not in your
// hand, you answered late or too small, it was a counterpush after a bad trade), bad and good elixir trades, elixir
// leaked at 10, a slow bleed of small hits, a collapse in double elixir, and the overtime tiebreaker. Ranked by how
// much tower damage (or elixir) each was worth. It cannot see placement or troop targeting, and says so.
import { TOWER_NAMES } from './story.js';

const n = (x) => Math.round(x).toLocaleString('en-US');
// a card's name for a sentence that already starts with Your/Their: "Their 3-elixir card", not "Their a 3-elixir card"
const nm = (st, p) => st.label(p).replace(/^an? /, '');
const plays = (st, side) => st.sides[side].plays.filter((p) => !p.other);

/** Cards in a side's hand just before time t: deck minus the card in Next minus the last 3 played (the cycle). Also
 *  how many plays away each missing card is. null when a recent play is unnamed or the cycle does not add up. */
export function handAt(st, side, t) {
  const S = st.sides[side]; if (!S.deck || !S.seq?.length) return null;
  const next = [...S.seq].reverse().find((x) => x.t <= t - 0.05); if (!next) return null;
  const last3 = plays(st, side).filter((p) => p.t < t - 0.05).slice(-3);
  if (last3.length < 3 || last3.some((p) => !p.card)) return null;
  const queue = [next.name, ...last3.map((p) => p.card)];             // order: in Next, then oldest to newest played
  if (new Set(queue).size !== 4) return null;
  const hand = S.deck.map((c) => c.name).filter((x) => !queue.includes(x));
  if (hand.length !== 4) return null;
  return { hand: new Set(hand), away: Object.fromEntries(queue.map((x, i) => [x, i + 1])) };
}

const lead = (st, a) => { const w = a.cards.find((c) => c.card && st.sides[a.side].win.has(c.card.toLowerCase())); return w || [...a.cards].sort((x, y) => y.cost - x.cost)[0] || null; };

/** The card this side most often answered `name` with in this match (an answer that held the damage under 400). */
function usualAnswer(st, side, name) {
  const counts = {};
  for (const a of [...st.attacks, ...st.stopped]) {
    if (a.side === side || !a.cards.some((c) => c.card === name)) continue;
    if (a.kind === 'attack' && a.lost >= 400) continue;
    const c = a.answer.find((x) => x.card); if (c) counts[c.card] = (counts[c.card] || 0) + 1;
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : null;
}

function pushFactor(st, a) {
  const mine = a.side === 'me', foe = a.foe, L = lead(st, a), who = L ? `${mine ? 'Your' : 'Their'} ${nm(st, L)}` : `${mine ? 'Your' : 'Their'} push`;
  const tower = a.per[0] ? TOWER_NAMES[a.per[0].k].replace(/^(your|their) /, '') : 'tower';
  const causes = [];
  // short on elixir when it started
  if (a.foeElixir !== null && a.ownElixir !== null && a.foeElixir <= 3 && a.ownElixir - a.foeElixir >= 3) {
    const before = plays(st, foe).filter((p) => p.t >= a.t0 - 10 && p.t < a.t0 - 0.2), spent = before.reduce((x, p) => x + p.cost, 0);
    causes.push({ key: mine ? 'punish' : 'short', text: mine
      ? `They had ${a.foeElixir} elixir to your ${a.ownElixir}${spent ? ` (they had just spent ${spent})` : ''}: you hit while they were low.`
      : `You had ${a.foeElixir} elixir to their ${a.ownElixir}${spent >= 4 ? `: you had just spent ${spent} on ${before.map((p) => st.short(p)).join(' + ')}` : ''}.` });
  }
  // the defender's usual answer was not in hand
  if (L?.card) {
    const U = usualAnswer(st, foe, L.card), h = U ? handAt(st, foe, a.t0) : null;
    if (U && h && !h.hand.has(U)) causes.push({ key: mine ? 'theircycle' : 'cycle', text: mine
      ? `Their usual answer to your ${L.card}, ${U}, was not in their hand (${h.away[U]} ${h.away[U] === 1 ? 'play' : 'plays'} away).`
      : `Your usual answer to ${L.card}, ${U}, was not in your hand (${h.away[U]} ${h.away[U] === 1 ? 'play' : 'plays'} away). Cycle it back before they can repeat this.` });
  }
  if (a.reaction === null && a.cards.length && !a.answer.length) causes.push({ key: mine ? 'theynone' : 'none', text: mine ? 'They put nothing down against it.' : 'Nothing was played against it.' });
  else if (a.reaction > 3.5) causes.push({ key: mine ? 'theylate' : 'late', text: `${mine ? 'They' : 'You'} answered ${a.reaction.toFixed(1)}s after it started.` });
  else if (a.answer.length && a.answerCost <= a.cost - 3) causes.push({ key: mine ? 'theylight' : 'light', text: `${mine ? 'Their' : 'Your'} answer (${a.answerCost} elixir) was small for a ${a.cost}-elixir push.` });
  // counterpush after a bad trade
  const prev = st.stopped.find((p) => p.side === foe && p.end <= a.t0 + 2 && a.t0 - p.t0 <= 18 && p.cost - p.answerCost >= 3);
  if (prev) causes.push({ key: mine ? 'counter' : 'countered', text: `It was a counterpush: ${mine ? 'their' : 'your'} ${prev.cost}-elixir push just before was stopped with ${prev.answerCost}, so ${mine ? 'you' : 'they'} had the elixir lead.` });
  const impact = a.lost + (a.down.length ? 4000 : 0);   // a destroyed tower outranks any amount of chip
  return { good: mine, impact, t: a.t0, clock: a.clock, key: causes[0]?.key || (mine ? 'push' : 'took'), causes: causes.map((c) => c.key),
    title: `${who} took ${n(a.lost)} from ${mine ? 'their' : 'your'} ${tower}${a.down.length ? ' and destroyed it' : ''}`,
    detail: causes.length ? causes.map((c) => c.text).join(' ') : (mine ? 'Clean push: no slip of theirs the video can see. Remember what you paired it with.' : 'No elixir or cycle slip the video can see; look at where your answer was placed.') };
}

/** -> { result, why: [factor], also: factor|null, headline } from the lab story. result: 'win'|'loss'|'draw'|null. */
export function verdict(st, result = null) {
  const f = [];
  for (const a of st.attacks) if (a.lost >= 600 || a.down.length) f.push(pushFactor(st, a));
  // elixir trades on pushes that did nothing
  for (const p of st.stopped) {
    const d = p.cost - p.answerCost; if (d < 3) continue;
    const mine = p.side === 'me', W = nm(st, p.win);
    f.push({ good: !mine, impact: d * 280, t: p.t0, clock: p.clock, key: mine ? 'badtrade' : 'goodtrade', causes: [mine ? 'badtrade' : 'goodtrade'],
      title: mine ? `Your ${p.cost}-elixir ${W} push was stopped with ${p.answerCost} (−${d} elixir)` : `You stopped their ${p.cost}-elixir ${W} push with ${p.answerCost} (+${d} elixir)`,
      detail: mine ? 'That elixir gap is what their next push gets to use.' : 'That elixir lead is yours to spend on the next push.' });
  }
  for (const side of ['me', 'opp']) {
    const w = st.sides[side].wasted || 0; if (w < 2) continue;
    const mine = side === 'me', ls = st.sides[side].leaks || [];
    f.push({ good: !mine, impact: w * 260, t: ls[0]?.t ?? 0, clock: ls[0] ? st.clock(ls[0].t) : '', key: mine ? 'leak' : 'theyleak', causes: [mine ? 'leak' : 'theyleak'],
      title: `${mine ? 'You' : 'They'} wasted about ${w} elixir sitting at 10${ls.length > 1 ? ` (${ls.length} times)` : ''}`,
      detail: mine ? 'At 10, every second waits for nothing. Drop something cheap at the back instead.' : 'Their wasted elixir was free for you.' });
  }
  // slow bleed and late collapse, from your side
  for (const side of ['opp', 'me']) {
    const hits = st.attacks.filter((a) => a.side === side), total = hits.reduce((x, a) => x + a.lost, 0), mine = side === 'me';
    if (total >= 1500 && hits.length >= 4 && Math.max(...hits.map((a) => a.lost)) < 0.4 * total)
      f.push({ good: mine, impact: total * 0.6, t: hits[0].t0, clock: hits[0].clock, key: mine ? 'chip' : 'bleed', causes: [mine ? 'chip' : 'bleed'],
        title: `${mine ? 'You chipped' : 'A slow bleed'}: ${hits.length} smaller hits added up to ${n(total)}${mine ? '' : ' on your towers'}`,
        detail: mine ? 'No single big push; steady pressure did it.' : 'None was big on its own. Spending a little more on defence early would have saved the total.' });
    if (st.tl.double !== null && total >= 1500) {
      const late = hits.filter((a) => a.t0 >= st.tl.double).reduce((x, a) => x + a.lost, 0);
      if (late >= 0.65 * total) f.push({ good: mine, impact: late * 0.5, t: st.tl.double, clock: st.clock(st.tl.double), key: mine ? 'latepush' : 'collapse', causes: [mine ? 'latepush' : 'collapse'],
        title: `${n(late)} of the ${n(total)} damage ${mine ? 'you did' : 'you took'} came in double elixir`,
        detail: mine ? 'You saved your best for when elixir was doubled.' : 'You held in single elixir and fell apart in double. With elixir twice as fast, defend with your whole hand, not one card.' });
    }
  }
  if (st.tiebreak) { const won = st.tiebreak.winner === 'me'; f.push({ good: won, impact: 99999, t: st.tiebreak.t - 8, clock: st.clock(st.tiebreak.t), key: 'tiebreak', causes: ['tiebreak'],
    title: `Overtime ran out level: the tiebreaker took ${won ? 'their' : 'your'} lowest tower (${n(st.tiebreak.hp)} HP)`, detail: won ? 'Your chip damage in overtime decided it.' : 'Any chip damage in overtime would have changed the result.' }); }

  if (!result) { const down = (s) => Object.entries(st.hp).filter(([k, v]) => k.startsWith(s) && v?.destroyed).length; result = down('opp') > down('me') ? 'win' : down('me') > down('opp') ? 'loss' : 'draw'; }
  const bad = f.filter((x) => !x.good).sort((a, b) => b.impact - a.impact), good = f.filter((x) => x.good).sort((a, b) => b.impact - a.impact);
  const why = (result === 'win' ? good : result === 'loss' ? bad : [...bad.slice(0, 2), ...good.slice(0, 1)]).slice(0, 3);
  const also = result === 'win' ? bad[0] || null : result === 'loss' ? good[0] || null : null;
  return { result, why, also, keys: why.flatMap((x) => x.causes) };
}

export const CAUSE_TEXT = {
  short: 'Caught short on elixir when they pushed', cycle: 'Your answer was not in your hand (cycle)', late: 'Answered their push late',
  none: 'Nothing played against their push', light: 'Answer too small for their push', countered: 'Counterpushed after a bad trade',
  badtrade: 'Your push was stopped cheaply', leak: 'Wasted elixir sitting at 10', bleed: 'Slow bleed of small hits', collapse: 'Fell apart in double elixir',
  tiebreak: 'Decided by the overtime tiebreaker', took: 'Their push got through',
  punish: 'Hit them while they were low', theircycle: 'Pushed when their answer was out of cycle', counter: 'Counterpushed off a good trade',
  goodtrade: 'Stopped their push cheaply', theyleak: 'They wasted elixir', chip: 'Chip damage added up', latepush: 'Won it in double elixir', push: 'Clean push got through',
  theynone: 'They had no answer', theylate: 'They answered late', theylight: 'Their answer was too small',
};
