// Heuristic deck classifier. Rule-based and deliberately coarse so each bucket
// gets enough matches to mean something. The UI must call these "approximate".
// Unknown or new cards are ignored, never guessed at.
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const has = (names, list) => list.filter((n) => names.has(n)).length;

const SIEGE = ['xbow', 'mortar'];
const TANKS = ['golem', 'lavahound', 'electrogiant', 'giant', 'goblingiant'];
const ROYAL = ['royalgiant', 'royalhogs'];
const BRIDGE = ['pekka', 'battleram', 'bandit', 'royalghost', 'ramrider', 'darkprince', 'prince'];
const BAIT_PAYOFF = ['princess', 'dartgoblin', 'goblingang'];

// Cards seen as win conditions (for display and matchup breakdowns)
const WIN_CONS = [
  'xbow', 'mortar', 'golem', 'lavahound', 'electrogiant', 'giant', 'goblingiant', 'hogrider',
  'royalgiant', 'royalhogs', 'balloon', 'graveyard', 'goblinbarrel', 'miner', 'battleram',
  'ramrider', 'goblindrill', 'skeletonbarrel', 'wallbreakers', 'elixirgolem', 'pekka', 'megaknight', 'bandit',
];

export function deckStats(cards) {
  const costs = (cards || []).map((c) => c?.elixir).filter((x) => typeof x === 'number');
  const avg = costs.length ? costs.reduce((a, b) => a + b, 0) / costs.length : null;
  const cheapest = [...costs].sort((a, b) => a - b).slice(0, 4);
  const cycle = cheapest.length === 4 ? cheapest.reduce((a, b) => a + b, 0) : null;
  return { avgElixir: avg === null ? null : Math.round(avg * 100) / 100, cycleCost: cycle };
}

export function classifyDeck(cards) {
  const names = new Set((cards || []).map((c) => norm(c?.name)));
  const { avgElixir, cycleCost } = deckStats(cards);
  const winCons = WIN_CONS.filter((n) => names.has(n));
  let archetype = 'Other';
  if (has(names, SIEGE)) archetype = 'Siege';
  else if (names.has('graveyard')) archetype = 'Graveyard';
  else if (names.has('balloon')) archetype = 'Balloon';
  else if (has(names, ['golem', 'lavahound', 'electrogiant', 'goblingiant']) || (names.has('giant') && (avgElixir ?? 0) >= 3.8)) archetype = 'Beatdown';
  else if (names.has('hogrider')) archetype = 'Hog Cycle';
  else if (has(names, ROYAL)) archetype = 'Royal Push';
  else if (has(names, BRIDGE) >= 2) archetype = 'Bridge Spam';
  else if (names.has('goblinbarrel') && has(names, BAIT_PAYOFF) >= 1) archetype = 'Bait';
  else if (names.has('miner')) archetype = 'Miner Control';
  else if (names.has('goblindrill')) archetype = 'Drill Cycle';
  else if (names.has('giant') || names.has('pekka') || names.has('megaknight')) archetype = 'Beatdown';
  return { archetype, winCons, avgElixir, cycleCost, size: (cards || []).length };
}

export { norm };
