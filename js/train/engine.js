// Training engine: a believable opponent whose elixir and card cycle are known exactly, and questions about them.
// Game rules used (Supercell support page "Elixir" + the in-game rules):
//  - a battle starts with 5 elixir; elixir caps at 10 (anything past 10 is wasted, "leaking")
//  - 1 elixir every 2.8 s for the first two minutes, every 1.4 s in the last minute (double elixir),
//    every 1.4 s in the first minute of overtime and every 2.8/3 s in its last minute (triple elixir)
//  - 8-card deck: 4 in hand, the rest wait in order. A played card goes to the back, so the 4 cards NOT in hand are
//    always the last 4 played, and a card comes back to the hand after 4 more plays.
export const START = 5, CAP = 10, BEAT = 2.8;
/** Seconds per elixir at time t (seconds since the battle started). */
export const periodAt = (t) => (t < 120 ? BEAT : t < 240 ? BEAT / 2 : BEAT / 3);
export const clockOf = (t) => { const ot = t >= 180, left = Math.max(0, Math.round(ot ? 300 - t : 180 - t)); return `${ot ? 'OT ' : ''}${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; };

/** Small fast seeded random generator (same seed, same drill: the daily puzzle is the same all day). */
export function rng(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : [...String(seed)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0, 2166136261);
  const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.shuffle = (arr) => { const a2 = [...arr]; for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a2[i], a2[j]] = [a2[j], a2[i]]; } return a2; };
  return r;
}

const NO_DRILL = new Set(['Mirror', 'Elixir Collector', 'Archer Queen', 'Golden Knight', 'Skeleton King', 'Mighty Miner', 'Monk', 'Little Prince', 'Goblinstein', 'Boss Bandit']);
/** Usable for counting drills: 8 cards with fixed costs, no Mirror (cost varies), no Elixir Collector (makes elixir),
 *  no Champions (they leave the cycle while alive). */
export const drillable = (deck) => Array.isArray(deck) && deck.length === 8 && deck.every((c) => typeof c.cost === 'number' && c.cost > 0 && !NO_DRILL.has(c.name));

/** Elixir after `dt` seconds of regen from `e` starting at time t (rate changes are followed exactly). */
export function regen(e, t, dt) {
  let left = dt, now = t;
  while (left > 1e-9 && e < CAP) {
    const edge = now < 120 ? 120 : now < 180 ? 180 : now < 240 ? 240 : Infinity, step = Math.min(left, edge - now);
    e = Math.min(CAP, e + step / periodAt(now)); now += step; left -= step;
  }
  return e;
}

/**
 * Simulates one opponent for `length` seconds (180 = regular time; up to 300 with overtime).
 * pace: 'calm' | 'normal' | 'fast' — how much they wait before playing and how often they pair cards.
 * -> { deck, plays: [{ t, card, cost, before, after }], start: hand/queue, e(t), hand(t), at10: [{a,b}] }
 */
export function simulate(deck, { seed = 1, length = 180, pace = 'normal' } = {}) {
  const r = rng(seed), P = { calm: { extra: [1, 4], pair: 0.15, leak: 0.25 }, normal: { extra: [0, 3], pair: 0.3, leak: 0.15 }, fast: { extra: [0, 1], pair: 0.45, leak: 0.08 } }[pace];
  const order = r.shuffle(deck.map((c) => c.name)), cost = Object.fromEntries(deck.map((c) => [c.name, c.cost]));
  let hand = order.slice(0, 4), queue = order.slice(4);
  const startHand = [...hand], startQueue = [...queue], plays = [];
  // elixir is always worked out the same way: what they had after their last play, plus regen since then
  let base = START, baseT = 0;
  const eAt = (T) => regen(base, baseT, T - baseT);
  const play = (c, t) => {
    const before = eAt(t);
    plays.push({ t: +t.toFixed(2), card: c, cost: cost[c], before: +before.toFixed(2), after: +(before - cost[c]).toFixed(2) });
    base = before - cost[c]; baseT = +t.toFixed(2);
    hand = hand.filter((x) => x !== c); hand.push(queue.shift()); queue.push(c);
  };
  const newPlan = () => {
    const c = r.pick(hand);
    if (r() < P.leak) return { card: c, leak: r.int(1, 4) * 0.5 };   // sometimes they sit at 10 for a moment first (leaking)
    return { card: c, want: Math.min(CAP, cost[c] + r.int(P.extra[0], P.extra[1])) };
  };
  // the opening: most players wait a few seconds (often until 7+) before the first card
  let plan = { card: r.pick(hand.filter((c) => cost[c] <= 7)) || hand[0], want: Math.min(CAP, r.int(7, 10)) }, t = 0, fullSince = null;
  while (t < length) {
    t = Math.round((t + 0.05) * 100) / 100;
    const e = eAt(t);
    if (e >= CAP - 1e-9) { if (fullSince === null) fullSince = t; } else fullSince = null;
    if (plays.length && t - plays[plays.length - 1].t < 0.4) continue;
    const ready = plan.leak ? fullSince !== null && t - fullSince >= plan.leak : e >= plan.want;
    if (!ready || e < cost[plan.card]) continue;
    play(plan.card, t); fullSince = null;
    // pair a second card right behind it (a push), if they can afford one
    if (r() < P.pair) {
      const gap = Math.round((0.4 + r() * 1.2) * 100) / 100, t2 = t + gap, opts = hand.filter((c) => cost[c] <= eAt(t2));
      if (opts.length && t2 < length) { play(r.pick(opts), t2); t = Math.round(t2 * 100) / 100; }
    }
    plan = newPlan();
  }
  const sim = { deck, cost, plays, length, startHand, startQueue };
  sim.e = (T) => { let v = START, now = 0; for (const p of plays) { if (p.t > T) break; v = regen(v, now, p.t - now) - p.cost; now = p.t; } return regen(v, now, T - now); };
  sim.before = (T) => plays.filter((p) => p.t <= T);
  sim.hand = (T) => { let h = [...startHand], q = [...startQueue]; for (const p of sim.before(T)) { h = h.filter((x) => x !== p.card); h.push(q.shift()); q.push(p.card); } return { hand: h, queue: q }; };
  return sim;
}

// ---- questions
const fmt = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, '');

/** The count from the start of the battle to T, step by step: the explanation shown after answering. In a real game
 *  you cannot see their bar, so this is exactly how you would have to know it. */
export function countSteps(sim, T) {
  // shown to one decimal; each line's numbers add up exactly as written
  const r1 = (x) => Math.round(x * 10) / 10, steps = [`${clockOf(0)}: everyone starts with ${START}`];
  let e = START, now = 0, R = START;
  for (const p of sim.plays.filter((x) => x.t <= T)) {
    const g = regen(e, now, p.t - now), G = r1(g), full = g >= CAP - 1e-6;
    steps.push(`${clockOf(p.t)}: ${fmt(R)} + ${fmt(G - R)} (${fmt(p.t - now)}s)${full ? ' = 10, full' : ` = ${fmt(G)}`}, ${p.card} −${p.cost} → ${fmt(G - p.cost)}`);
    e = g - p.cost; now = p.t; R = r1(G - p.cost);
  }
  const g = regen(e, now, T - now), G = r1(g);
  steps.push(`${clockOf(T)} (now): ${fmt(R)} + ${fmt(G - R)} (${fmt(T - now)}s) = ${fmt(G)}${g >= CAP - 1e-6 ? ', full' : ''}, so ${Math.floor(g + 1e-6)} on their bar`);
  return steps;
}

export const KINDS = { elixir: 'Elixir count', hand: 'Their hand', back: 'Card coming back', afford: 'Can they play it?' };

/** A question at time T. -> { kind, T, prompt, type: 'number'|'pick4'|'choice', choices, answer, explain[] } */
export function question(sim, T, kind, r = rng(T * 1000)) {
  const ps = sim.before(T), { hand, queue } = sim.hand(T), e = sim.e(T), have = Math.floor(e + 1e-6);
  if (kind === 'elixir') {
    return { kind, T, type: 'number', prompt: 'How much elixir do they have right now?', answer: have, explain: countSteps(sim, T) };
  }
  const last4 = ps.slice(-4).map((p) => p.card).reverse();                 // newest first
  if (kind === 'hand') {
    return { kind, T, type: 'pick4', prompt: 'Tap the 4 cards in their hand right now.', choices: sim.deck.map((c) => c.name), answer: [...hand].sort(),
      explain: [`Their last 4 plays (newest first): ${last4.join(', ')}.`, 'Those 4 are out of their hand, waiting to come back. The other 4 cards are what they are holding.', `In hand: ${[...hand].join(', ')}.`] };
  }
  if (kind === 'back') {
    const c = r() < 0.75 ? r.pick(last4) : r.pick(hand);
    const k = last4.indexOf(c);                                             // 0 = just played
    const ans = k < 0 ? 0 : 4 - k;
    return { kind, T, type: 'choice', prompt: `How many more cards must they play before ${c} is back in their hand?`, card: c,
      choices: ['It is in their hand now', '1', '2', '3', '4'], answer: ans === 0 ? 'It is in their hand now' : String(ans),
      explain: k < 0 ? [`${c} was not among their last 4 plays (${last4.join(', ')}), so it is in their hand.`]
        : [`Their last 4 plays, newest first: ${last4.join(', ')}.`, `${c} is number ${k + 1} in that list. A played card comes back after 4 more plays, so it needs ${4 - k} more.`] };
  }
  // afford
  const c = r.pick(sim.deck.map((x) => x.name)), inHand = hand.includes(c), enough = have >= sim.cost[c];
  const A = inHand && enough ? 'Yes' : !inHand && !enough ? 'No: not in hand and not enough elixir' : !inHand ? 'No: not in their hand' : 'No: not enough elixir';
  return { kind, T, type: 'choice', prompt: `Could they play ${c} (${sim.cost[c]}) right now?`, card: c,
    choices: ['Yes', 'No: not in their hand', 'No: not enough elixir', 'No: not in hand and not enough elixir'], answer: A,
    explain: [`In hand? ${inHand ? 'Yes' : `No: it was one of their last 4 plays (${last4.join(', ')})`}.`, `Elixir: they have ${have}, it costs ${sim.cost[c]}${enough ? '' : ' (not enough)'}.`] };
}

/** Grades an answer: 'right' | 'close' | 'wrong'. Elixir within 1 is close; 3 of 4 hand cards is close. */
export function grade(q, given) {
  if (q.type === 'number') { const d = Math.abs(Number(given) - q.answer); return d === 0 ? 'right' : d === 1 ? 'close' : 'wrong'; }
  if (q.type === 'pick4') { const hit = given.filter((x) => q.answer.includes(x)).length; return hit === 4 && given.length === 4 ? 'right' : hit === 3 ? 'close' : 'wrong'; }
  return given === q.answer ? 'right' : 'wrong';
}

/** Freeze points for a drill: spread over the simulated time, not right on top of a play, and (for cycle questions)
 *  only after the first 4 plays, since before that nobody can know the hand. */
export function freezeTimes(sim, n, kinds, r) {
  const out = [], need4 = kinds.some((k) => k !== 'elixir');
  const first = need4 ? (sim.plays[3]?.t ?? sim.length) + 1 : 12;
  const span = sim.length - first - 2; if (span <= 0) return out;
  for (let i = 0; i < n; i++) {
    let T = first + (span * (i + 0.2 + r() * 0.6)) / n;
    const near = sim.plays.find((p) => Math.abs(p.t - T) < 0.8); if (near) T = near.t + 1;
    out.push(+T.toFixed(2));
  }
  return out;
}

/** Levels: what is asked, how the opponent plays, and how the drill is shown. Unlocked one by one at 80%. */
export const LEVELS = [
  { n: 1, name: 'Elixir basics', kinds: ['elixir'], pace: 'calm', length: 110, live: false, help: true, about: 'Single elixir, plays listed with the clock. Count from the start.' },
  { n: 2, name: 'Elixir in real time', kinds: ['elixir'], pace: 'calm', length: 110, live: true, help: true, about: 'Plays appear as they happen. The clock is your only help.' },
  { n: 3, name: 'The cycle', kinds: ['hand', 'back'], pace: 'normal', length: 110, live: false, help: true, about: 'Which 4 cards are in their hand, and when a card comes back.' },
  { n: 4, name: 'Cycle in real time', kinds: ['hand', 'back', 'afford'], pace: 'normal', length: 110, live: true, help: false, about: 'Cycle questions while plays stream in. No list to look back at.' },
  { n: 5, name: 'Both, into double', kinds: ['elixir', 'hand', 'afford'], pace: 'normal', length: 180, live: true, help: false, about: 'Elixir and cycle together, through the double elixir minute.' },
  { n: 6, name: 'Pro: overtime', kinds: ['elixir', 'afford', 'back'], pace: 'fast', length: 300, live: true, help: false, about: 'Fast pairs, double and triple elixir. What top players track every game.' },
];
