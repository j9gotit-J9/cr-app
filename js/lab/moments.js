// Key moments and on-screen commentary, built from the match story (story.js). Every sentence is backed by
// something the video showed: a named play (or its cost when the card is uncertain), exact tower HP, or elixir.
import { TOWER_NAMES } from './story.js';

const n = (x) => Math.round(x).toLocaleString('en-US');
const WORDS = ['', '', 'two', 'three', 'four', 'five', 'six'];
const list = (arr0) => {
  const c = new Map(); for (const x of arr0) c.set(x, (c.get(x) || 0) + 1);
  const arr = [...c].map(([x, k]) => (k === 1 ? x : /^a \d/.test(x) ? `${WORDS[k] || k} ${x.slice(2)}s` : `${x} ×${k}`));
  return arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}`;
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function attackMoment(st, a) {
  const mine = a.side === 'me', L = st.short;
  const cards = a.cards.length ? list(a.cards.map(L)) : 'troops already on the board', tcards = cards.replace(/^a /, '');
  const ans = a.answer.length ? list(a.answer.map(L)) : null;
  const towerTxt = a.per.map((p) => `${TOWER_NAMES[p.k]} ${p.down ? `falls (${n(p.from)} → 0)` : `loses ${n(p.lost)} HP (${n(p.from)} → ${n(p.to)})`}`);
  const defElx = a.foeElixir, attElx = a.ownElixir, secs = a.secs < 3 ? 'within a few seconds' : `in ${a.secs}s`;
  let lesson, key;
  if (!mine) {
    if (a.reaction === null) { key = 'none'; lesson = 'Nothing was played against it. If you could not afford an answer, your elixir went somewhere else first.'; }
    else if (a.reaction > 3.5) { key = 'late'; lesson = `Your first answer came ${a.reaction.toFixed(1)}s after their ${L(a.cards[0] || a.answer[0])}. Answering sooner keeps the damage down.`; }
    else if (defElx !== null && defElx <= 3) { key = 'low'; lesson = `You only had ${defElx} elixir when they committed (they had ${attElx ?? '?'}). Keep enough back to answer their win condition.`; }
    else if (a.answerCost < a.cost - 2) { key = 'light'; lesson = `You spent ${a.answerCost} elixir against their ${a.cost}: not enough to stop it.`; }
    else { key = 'cards'; lesson = 'Your answer was in time and big enough, so look at which of their cards reached the tower and what would beat it.'; }
  } else {
    if (defElx !== null && defElx <= 3) { key = 'punish'; lesson = `It worked because they only had ${defElx} elixir when you committed. Punishing a low bar is the best time to push.`; }
    else if (a.reaction === null || a.reaction > 3.5) { key = 'theylate'; lesson = a.reaction === null ? 'They did not answer it at all.' : `They answered ${a.reaction.toFixed(1)}s late.`; }
    else if (a.answerCost < a.cost - 2) { key = 'theylight'; lesson = `They under-defended (${a.answerCost} elixir against your ${a.cost}).`; }
    else { key = 'strong'; lesson = `Strong push: it got through a ${a.answerCost}-elixir answer.`; }
  }
  const down = a.per.some((p) => p.down);
  return {
    kind: down ? 'down' : 'hit', side: a.foe, lesson: key, lost: a.lost, tone: mine ? 'good' : 'bad', score: a.lost / 400 + (down ? 6 : 0),
    start: Math.max(0, a.t0 - 4), hit: a.t0, end: a.end + 1,
    title: !a.cards.length ? `${mine ? 'Their' : 'Your'} towers lost ${n(a.lost)} HP${down ? ' and a tower fell' : ''}` : `${mine ? 'Your' : 'Their'} ${tcards} ${down ? `took down ${list(a.per.filter((p) => p.down).map((p) => TOWER_NAMES[p.k]))}` : `hit ${list(a.per.map((p) => TOWER_NAMES[p.k]))} for ${n(a.lost)}`}`,
    captions: [
      { at: Math.max(0, a.t0 - 2.5), text: `${a.clock} · ${mine ? `You have ${attElx ?? '?'} elixir, they have ${defElx ?? '?'}` : `They have ${attElx ?? '?'} elixir, you have ${defElx ?? '?'}`}.${!mine && defElx !== null && defElx <= 3 ? ' You are low, so a push now is hard to stop.' : ''}`, hold: true },
      ...(a.cards.length ? [{ at: a.t0, text: `${mine ? 'You play' : 'They play'} ${cards} (${a.cost} elixir).` }] : []),
      ...(ans ? [{ at: a.answer[0].t, text: `${mine ? 'They answer' : 'You answer'} with ${ans}${a.reaction === null ? '' : a.reaction < 0.3 ? ' right away' : `, ${a.reaction.toFixed(1)}s later`}.` }] : []),
      { at: a.end + 1, text: `${cap(list(towerTxt))} ${secs}. ${lesson}`, hold: true },
    ],
  };
}

function stoppedMoment(st, p, counter) {
  const mine = p.side === 'me', L = st.short, cards = list(p.cards.map(L)) || L(p.win), ans = p.answer.length ? list(p.answer.map(L)) : null;
  const trade = p.cost - p.answerCost;
  let lesson; const key = mine ? (p.foeElixir !== null && p.foeElixir >= 7 ? 'intofull' : 'stopped') : 'defended';
  if (mine) {
    if (trade < 0) lesson = `They had to spend more than you to stop it, so it was still a fair trade${p.foeElixir !== null && p.foeElixir >= 7 ? `, but with ${p.foeElixir} elixir they could afford anything` : ''}.`;
    else if (p.foeElixir !== null && p.foeElixir >= 7) lesson = `They had ${p.foeElixir} elixir when you went in, so they could answer with anything. Push right after they spend.`;
    else if (p.answer.length === 1) lesson = `One ${L(p.answer[0])} (${p.answer[0].cost}) stopped it. Bait that card out first, or push when it is not in their hand.`;
    else lesson = 'It was defended without tower damage. Add support behind the win condition, or wait for a better moment.';
  } else lesson = counter ? `Then your counter-push took ${n(counter.lost)} HP. Defend, then punish: that is the pattern to repeat.` : 'After a good defence like this, counter-push while they are low.';
  return {
    kind: 'stopped', side: p.side, lesson: key, tone: mine ? 'bad' : 'good', score: 1.5 + Math.max(0, mine ? -trade : trade) / 2 + (p.cost >= 6 ? 1 : 0) + (counter ? 2 : 0),
    start: Math.max(0, p.t0 - 4), hit: p.t0, end: p.end,
    title: mine ? `Your ${cards.replace(/^a /, '')} push did no damage` : `You stopped their ${cards.replace(/^a /, '')}${ans ? ` with ${p.answerCost} elixir` : ''}`,
    captions: [
      { at: Math.max(0, p.t0 - 2.5), text: `${p.clock} · ${mine ? `You have ${p.ownElixir ?? '?'} elixir, they have ${p.foeElixir ?? '?'}` : `They have ${p.ownElixir ?? '?'} elixir, you have ${p.foeElixir ?? '?'}`}.`, hold: true },
      { at: p.t0, text: `${mine ? 'You play' : 'They play'} ${cards} (${p.cost} elixir).` },
      ...(ans ? [{ at: p.answer[0].t, text: `${mine ? 'They answer' : 'You answer'} with ${ans} (${p.answerCost} elixir).` }] : []),
      { at: p.end, text: `No tower damage. ${mine ? 'You' : 'They'} spent ${p.cost}, ${mine ? 'they' : 'you'} spent ${p.answerCost}${trade !== 0 ? ` (${Math.abs(trade)} elixir ${(mine ? trade < 0 : trade > 0) ? 'in your favour' : 'in theirs'})` : ''}. ${lesson}`, hold: true },
    ],
  };
}

function leakMoment(st, l, side) {
  const mine = side === 'me';
  return { kind: 'leak', side, lesson: mine ? 'leak' : 'theyleak', tone: mine ? 'bad' : 'good', score: l.wasted * 1.2, start: Math.max(0, l.t - 3), hit: l.t, end: l.t + l.secs,
    title: `${mine ? 'You' : 'Opponent'} sat at full elixir for ${Math.round(l.secs)}s`,
    captions: [{ at: l.t, text: `${st.clock(l.t)} · ${mine ? 'Your' : 'Their'} elixir is full.` }, { at: l.t + l.secs, text: `${Math.round(l.secs)}s at 10 elixir: about ${l.wasted} elixir ${mine ? 'wasted. Place something cheap at the back instead of waiting.' : 'wasted by them.'}`, hold: true }] };
}

export function findMoments(st, max = 10) {
  const out = [];
  for (const a of st.attacks) if (a.lost >= 300 || a.per.some((p) => p.down)) out.push(attackMoment(st, a));
  for (const p of st.stopped) {
    const counter = p.side === 'opp' ? st.attacks.find((a) => a.side === 'me' && a.t0 > p.t0 && a.t0 - p.t0 < 15) : null;
    if (p.cost >= 4) out.push(stoppedMoment(st, p, counter));
  }
  for (const side of ['me', 'opp']) for (const l of st.sides[side].leaks) if (l.wasted >= 2) out.push(leakMoment(st, l, side));
  if (st.tiebreak) {
    const tb = st.tiebreak, won = tb.winner === 'me', whose = tb.k.startsWith('me') ? 'your' : 'their';
    out.push({ kind: 'down', side: won ? 'me' : 'opp', lesson: 'tiebreak', tone: won ? 'good' : 'bad', score: 99, start: Math.max(0, tb.t - 8), hit: tb.t, end: tb.t,
      title: `Overtime ran out level: the tiebreaker destroyed ${whose} ${TOWER_NAMES[tb.k].replace(/^(your|their) /, '')} (lowest tower, ${n(tb.hp)} HP). ${won ? 'You win' : 'They win'}.`,
      captions: [{ at: tb.t, text: `Time's up with crowns level. The lowest tower on the field (${whose}, ${n(tb.hp)} HP) is destroyed: ${won ? 'you win' : 'they win'}. ${won ? 'Chip damage in overtime decided this.' : 'Every bit of chip damage counts in overtime.'}`, hold: true }] });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, max).sort((a, b) => a.hit - b.hit).map((m) => ({ ...m, clock: st.clock(m.hit) }));
}

/** Every play and tower change in order, for the play-by-play list. */
export function playByPlay(st) {
  const rows = [];
  for (const side of ['me', 'opp']) for (const p of st.sides[side].plays) rows.push({ t: p.t, side, kind: p.other ? 'other' : 'play', text: p.other ? (p.ability ? `${p.ability}'s Hero ability (${p.cost} elixir)` : `${p.cost} elixir spent (ability or unreadable)`) : st.label(p), cost: p.cost, sure: p.sure });
  for (const [k, v] of Object.entries(st.hp)) if (v) for (const d of v.drops) rows.push({ t: d.t, side: k.startsWith('me') ? 'me' : 'opp', kind: d.destroyed ? 'down' : 'hp', text: d.destroyed ? `${cap(TOWER_NAMES[k])} destroyed${d.tiebreak ? ' (tiebreaker: lowest tower when overtime ran out)' : ''}` : `${cap(TOWER_NAMES[k])} −${n(d.from - d.to)} (${n(d.to)} left)` });
  return rows.sort((a, b) => a.t - b.t).map((r) => ({ ...r, clock: st.clock(r.t) }));
}

/** Headline numbers for the summary card. */
export function summary(st) {
  const towers = (side) => Object.entries(st.hp).filter(([k, v]) => v && k.startsWith(side)).map(([k, v]) => ({ k, end: v.end, max: v.max, down: !!v.destroyed }));
  const react = st.attacks.filter((a) => a.side === 'opp' && a.reaction !== null && a.start - a.t0 < 8).map((a) => a.reaction).sort((x, y) => x - y);
  return {
    me: { plays: st.sides.me.plays.filter((p) => !p.other).length, wasted: st.sides.me.wasted, towers: towers('me'), dealt: st.attacks.filter((a) => a.side === 'me').reduce((x, a) => x + a.lost, 0) },
    opp: { plays: st.sides.opp.plays.filter((p) => !p.other).length, wasted: st.sides.opp.wasted, towers: towers('opp'), dealt: st.attacks.filter((a) => a.side === 'opp').reduce((x, a) => x + a.lost, 0) },
    reaction: react.length ? react[react.length >> 1] : null,
    named: st.named, double: st.tl.double !== null,
  };
}

/** Per-card report for both sides: plays, pushes it was part of and the tower damage they did, enemy pushes it helped
 *  answer, and how sure the card's name is (and how it was worked out). */
export function cardReport(st) {
  const out = {};
  for (const side of ['me', 'opp']) {
    const rows = new Map();
    const key = (p) => p.card || st.label(p);   // uncertain plays share one honest "A or B" row
    for (const p of st.sides[side].plays) {
      if (p.other) continue;
      const k = key(p), r = rows.get(k) || { name: k, unsure: !p.card, cost: p.cost, plays: 0, pushes: 0, dmg: 0, downs: 0, answered: 0, stoppedClean: 0, sure: [], by: {} };
      r.plays++; r.sure.push(p.card ? p.sure : 0); r.by[p.by || 'cycle'] = (r.by[p.by || 'cycle'] || 0) + 1;
      for (const a of st.attacks) { if (a.side === side && a.cards.includes(p)) { r.pushes++; r.dmg += a.lost / Math.max(1, a.cards.length); r.downs += a.down.length ? 1 : 0; } if (a.foe === side && a.answer.includes(p)) r.answered++; }
      for (const x of st.stopped) if (x.foe === side && x.answer.includes(p)) { r.answered++; r.stoppedClean++; }
      rows.set(k, r);
    }
    out[side] = [...rows.values()].map((r) => ({ ...r, dmg: Math.round(r.dmg), sure: r.sure.reduce((a, b) => a + b, 0) / r.sure.length, by: Object.entries(r.by).sort((a, b) => b[1] - a[1])[0][0] })).sort((a, b) => b.plays - a.plays || b.dmg - a.dmg);
  }
  return out;
}
