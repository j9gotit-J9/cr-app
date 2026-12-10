// Decks for the drills: the ones you actually face (from your games), else four classic decks.
import { drillable, rng } from './engine.js';
const CLASSIC = [
  ['Hog cycle', [['Hog Rider', 4], ['Musketeer', 4], ['Ice Golem', 2], ['Ice Spirit', 1], ['Skeletons', 1], ['Cannon', 3], ['Fireball', 4], ['The Log', 2]]],
  ['Golem beatdown', [['Golem', 8], ['Night Witch', 4], ['Baby Dragon', 4], ['Lumberjack', 4], ['Mega Minion', 3], ['Lightning', 6], ['Barbarian Barrel', 2], ['Tornado', 3]]],
  ['Log bait', [['Goblin Barrel', 3], ['Princess', 3], ['Goblin Gang', 3], ['Knight', 3], ['Inferno Tower', 5], ['Rocket', 6], ['The Log', 2], ['Ice Spirit', 1]]],
  ['X-Bow', [['X-Bow', 6], ['Tesla', 4], ['Archers', 3], ['Knight', 3], ['Ice Spirit', 1], ['Skeletons', 1], ['Fireball', 4], ['The Log', 2]]],
];
/** -> [{ label, deck: [{ name, cost }] }], most-faced first. */
export function deckPool(data) {
  const icons = data?.icons || {}, seen = new Map();
  for (const m of (data?.matches || []).slice(0, 300)) {
    const deck = (m.opp?.cards || []).map((c) => ({ name: c.n, cost: icons[c.n]?.c }));
    if (!drillable(deck)) continue;
    const key = deck.map((c) => c.name).sort().join('|'), x = seen.get(key) || { label: m.opp?.arch ? `${m.opp.arch} you faced` : 'A deck you faced', deck, n: 0 };
    x.n++; seen.set(key, x);
  }
  const faced = [...seen.values()].sort((a, b) => b.n - a.n).slice(0, 25);
  const classic = CLASSIC.map(([label, cards]) => ({ label, deck: cards.map(([name, cost]) => ({ name, cost: typeof icons[name]?.c === 'number' ? icons[name].c : cost })) }));
  return faced.length >= 3 ? faced : [...faced, ...classic];
}
export const pickDeck = (data, seed) => { const pool = deckPool(data); return rng(seed).pick(pool); };
