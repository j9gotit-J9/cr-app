// Names each play from the 8 cards in that side's deck, using two facts:
//   1. a play's cost must match the card (plays.js gives exact costs), and
//   2. the card cycle: you hold 4 cards; a played card goes to the back of a queue of 4 and comes back after 4 more plays,
//      so the same card can never be played twice within 5 plays.
// A beam search keeps the most likely hand/queue states. Confidence = how much of the final beam agrees on each play.

const keyOf = (h, q) => [...h].sort().join('|') + '#' + q.join('|');
const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
const combos = (a, k) => (k === 0 ? [[]] : a.flatMap((x, i) => combos(a.slice(i + 1), k - 1).map((c) => [x, ...c])));

/** deck: [{ name, cost }] (8); plays: [{ cost }]. -> [{ card|null, sure: 0..1, kind: 'card'|'other' }] */
export function decodePlays(deck, plays, { beam = 600, offByOne = 0.04, other = 0.004, abilities = [] } = {}) {
  const cards = deck.map((c) => c.name), cost = Object.fromEntries(deck.map((c) => [c.name, c.cost]));
  if (cards.length !== 8 || new Set(cards).size !== 8 || cards.some((n) => typeof cost[n] !== 'number')) return plays.map(() => ({ card: null, sure: 0, kind: 'card' }));
  let states = [];
  for (const h of combos(cards, 4)) { const rest = cards.filter((c) => !h.includes(c)); for (const q of perms(rest)) states.push({ h, q, lp: 0, path: [] }); }
  const lp0 = -Math.log(states.length); states.forEach((s) => { s.lp = lp0; });
  for (const p of plays) {
    const next = new Map();
    const add = (h, q, lp, choice, s) => { const k = keyOf(h, q); const o = next.get(k); if (!o || o.lp < lp) next.set(k, { h, q, lp, path: [...s.path, choice] }); };
    for (const s of states) {
      for (const c of s.h) {
        const d = Math.abs(cost[c] - p.cost); if (d > 1) continue;
        const w = d === 0 ? 1 : offByOne;
        const h = [...s.h.filter((x) => x !== c), s.q[0]], q = [...s.q.slice(1), c];
        add(h, q, s.lp + Math.log(w), c, s);
      }
      // a drop that is not a card (champion ability, misread): no change to the cycle
      add(s.h, s.q, s.lp + Math.log(abilities.includes(p.cost) ? 0.25 : other), null, s);
    }
    states = [...next.values()].sort((a, b) => b.lp - a.lp).slice(0, beam);
  }
  if (!states.length) return plays.map(() => ({ card: null, sure: 0, kind: 'card' }));
  const top = states[0].lp, wts = states.map((s) => Math.exp(s.lp - top)), tot = wts.reduce((a, b) => a + b, 0);
  return plays.map((_, i) => {
    const best = states[0].path[i];
    const agree = states.reduce((a, s, j) => a + (s.path[i] === best ? wts[j] : 0), 0) / tot;
    // two cards with the same cost can always be swapped without breaking the cycle, so the cycle alone can never
    // tell them apart: never report more than a coin flip for those (the card art in the video can settle it)
    const twin = best && deck.some((c) => c.name !== best && c.cost === cost[best]);
    return { card: best, sure: Math.round((twin ? Math.min(agree, 0.5) : agree) * 100) / 100, kind: best ? 'card' : 'other' };
  });
}
