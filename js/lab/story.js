// Builds the story of a match from what the video shows: named plays, exact tower HP, both players' elixir.
// Pushes are anchored on win-condition cards (only when card names are known): who committed what, how the other
// side answered and how fast, what HP it cost, and what each side's elixir was at that moment.
import { detectPlays, splitCombined, timeline, levels, ticksOf, clockText } from './plays.js';
import { decodePlays } from './decode.js';
import { classifyDeck } from '../archetype.js';
import { nextChanges, identify, nameGroups } from './hands.js';
import { labelStates, nextSequence, namePlays, deckTemplates } from './cardart.js';

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const CHAMPIONS = new Set(['archerqueen', 'goldenknight', 'skeletonking', 'mightyminer', 'monk', 'littleprince', 'goblinstein', 'bossbandit']);
const BUILDINGS = new Set(['tesla', 'cannon', 'infernotower', 'bombtower', 'goblincage', 'tombstone', 'furnace', 'goblinhut', 'barbarianhut', 'elixircollector']);
// cards that are often placed on defence; as a 'stopped push' they only count when not answering something
const DUAL = new Set(['megaknight', 'pekka', 'bandit', 'electrogiant', 'elixirgolem']);
const SPELLS = new Set(['zap', 'thelog', 'log', 'arrows', 'fireball', 'poison', 'lightning', 'rocket', 'earthquake', 'giantsnowball', 'barbarianbarrel', 'royaldelivery', 'tornado', 'void', 'goblincurse', 'vines', 'freeze']);
export const TOWER_NAMES = { me_left: 'your left tower', me_right: 'your right tower', opp_left: 'their left tower', opp_right: 'their right tower' };

/** Elixir level (whole number) of one side at time t. */
export function elixirAt(lv, t) { let v = null; for (const s of lv) { if (s.a <= t) v = s.v; else break; } return v; }

/** Clean HP readings: HP never goes up, a new lower value must be seen twice in a row, and a tower whose number
 *  disappears for the rest of the match (after being read) was destroyed. -> { max, drops: [{t, from, to}], end, destroyed } */
export function cleanHp(readings, endT) {
  const ok = readings.filter((r) => typeof r.v === 'number' && r.v > 0 && r.v < 10000);
  if (ok.length < 3) return null;
  // keep the longest run of readings that never goes up (HP only falls): stray misreads lose the vote
  const n = ok.length, len = new Array(n).fill(1), prev = new Array(n).fill(-1);
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (ok[j].v >= ok[i].v && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prev[i] = j; }
  let end = 0; for (let i = 1; i < n; i++) if (len[i] >= len[end]) end = i;
  const keep = []; for (let i = end; i >= 0; i = prev[i]) keep.unshift(ok[i]);
  // a value must be seen at least twice (or be the last reading) to count as a real level
  const lvl = keep.filter((r, i) => (keep[i + 1] && keep[i + 1].v === r.v) || (keep[i - 1] && keep[i - 1].v === r.v) || i === keep.length - 1);
  if (!lvl.length) return null;
  const max = lvl[0].v; let cur = max; const drops = [];
  for (const r of lvl) if (r.v < cur) { drops.push({ t: r.t, from: cur, to: r.v }); cur = r.v; }
  const lastRead = ok[ok.length - 1].t;
  const destroyed = cur < max && endT - lastRead > 3 ? lastRead + 0.5 : null;   // it was hit, then its number vanished for good
  if (destroyed) drops.push({ t: destroyed, from: cur, to: 0, destroyed: true });
  const merged = []; for (const d of drops) { const p = merged[merged.length - 1]; if (p && d.t - p.t < 1.5) { p.to = d.to; p.destroyed = d.destroyed || p.destroyed; } else merged.push({ ...d }); }
  return { max, drops: merged, end: destroyed ? 0 : cur, destroyed, reads: ok.length };
}

/** HP a side lost in [a, b] (all its towers). */
const lostIn = (hp, side, a, b) => Object.entries(hp).filter(([k, v]) => v && k.startsWith(side)).reduce((s, [, v]) => s + v.drops.filter((d) => d.t >= a && d.t <= b).reduce((x, d) => x + (d.from - d.to), 0), 0);
const downIn = (hp, side, a, b) => Object.entries(hp).filter(([k, v]) => v && k.startsWith(side)).flatMap(([k, v]) => v.drops.filter((d) => d.destroyed && d.t >= a && d.t <= b).map(() => k));
const towerHit = (hp, side, a, b) => { let best = null; for (const [k, v] of Object.entries(hp)) if (v && k.startsWith(side)) { const l = v.drops.filter((d) => d.t >= a && d.t <= b).reduce((x, d) => x + d.from - d.to, 0); if (l && (!best || l > best.l)) best = { k, l, from: v.drops.find((d) => d.t >= a && d.t <= b).from, to: [...v.drops.filter((d) => d.t >= a && d.t <= b)].pop().to }; } return best; };

export function buildStory(an, decks = null, prints = {}, art = null) {
  const tl = timeline(an.me, an.opp, an.t);
  const lv = { me: levels(an.me, an.t), opp: levels(an.opp, an.t) };
  const sides = {};
  for (const side of ['me', 'opp']) {
    const deck = decks?.[side]?.length === 8 && decks[side].every((c) => typeof c.cost === 'number') ? decks[side] : null;
    let plays = detectPlays(an[side], an.t, { start: tl.start, end: tl.end });
    if (deck) plays = splitCombined(plays, deck.map((c) => c.cost));
    const champs = deck ? deck.some((c) => CHAMPIONS.has(norm(c.name))) : false;
    const named = deck ? decodePlays(deck, plays, { abilities: champs ? [1, 2, 3] : [] }) : plays.map(() => ({ card: null, sure: 0, kind: 'card' }));
    const alts = (cost) => (deck ? deck.filter((c) => c.cost === cost).map((c) => c.name) : []);
    plays = plays.map((p, i) => ({ ...p, side, card: named[i].sure >= 0.75 ? named[i].card : null, guess: named[i].card, sure: named[i].sure, other: named[i].kind === 'other', alts: alts(p.cost), by: 'cycle' }));
    // what the video showed: the card art that comes round in "Next" three plays later
    let groups = null, seq = null;
    if (deck && art && an.next?.[side]?.length) {
      // v2: the official card pictures matched against what Next showed
      const labels = labelStates(an.next[side], side, deckTemplates(deck, art));
      seq = nextSequence(labels.filter((l) => l.t0 >= tl.start - 1 && l.t0 <= tl.end + 1));
      plays = namePlays(plays, seq, deck);
      // elixir spent while Next did not change at all: an ability (Hero or Champion), not a card
      // (a Hero shows in its Hero picture every time it comes round; one look-alike picture is not enough)
      const forms = {}; for (const l of labels) if (l.name) { const f = (forms[l.name] ||= { h: 0, n: 0 }); if (l.form === 'h') f.h++; else f.n++; }
      const heroes = new Set(Object.entries(forms).filter(([, f]) => f.h >= 2 && f.h >= 2 * f.n).map(([n]) => n));
      for (const c of deck) if (CHAMPIONS.has(norm(c.name))) heroes.add(c.name);
      const starts = an.next[side].map((x) => x.t0);
      if (heroes.size) plays = plays.map((p) => (p.by !== 'art' && !starts.some((t) => Math.abs(t - p.t) <= 1.2) ? { ...p, other: true, card: null, guess: null, ability: heroes.size === 1 ? [...heroes][0] : null } : p));
    } else if (an.hands?.[side]?.length) {
      const id = identify(plays, nextChanges(an.hands, side, tl.start - 1).filter((c) => c.t <= tl.end + 1));
      groups = id.groups;
      const names = deck ? nameGroups(id.plays, id.groups, deck, prints) : {};
      plays = id.plays.map((p) => {
        const n = p.group !== null ? names[p.group] : null;
        if (n?.name) return { ...p, card: n.name, guess: n.name, sure: Math.round(Math.min(n.sure, 0.5 + p.look / 2) * 100) / 100, other: false, by: n.by };
        if (n && n.by === 'tie' && p.guess && !n.alts.includes(p.guess)) return { ...p, card: null, guess: null, sure: 0, by: 'tie' };
        return p;
      });
    }
    // a cost that only one card in the deck has can only be that card
    if (deck) plays = plays.map((p) => { if (p.card || p.other) return p; const only = deck.filter((c) => c.cost === p.cost); return only.length === 1 ? { ...p, card: only[0].name, guess: only[0].name, sure: Math.max(p.sure, 0.9), by: 'cost' } : p; });
    const win = deck ? new Set(classifyDeck(deck.map((c) => ({ name: c.name, elixir: c.cost }))).winCons) : new Set();
    // elixir wasted at the cap: time spent at 10 divided by the beat
    const tk = ticksOf(lv[side]), P = tk.length > 3 ? median(tk.slice(1).map((x, j) => x - tk[j]).filter((g) => g < 3.2)) : 2.8;
    const leaks = lv[side].filter((s) => s.v === 10 && s.a >= tl.start && s.a <= tl.end).map((s) => ({ t: s.a, secs: s.b - s.a, wasted: Math.floor((s.b - s.a) / (s.a > (tl.double ?? Infinity) ? P / 2 : P)) })).filter((x) => x.wasted >= 1);
    sides[side] = { deck, plays, groups, seq, win, leaks, wasted: leaks.reduce((a, x) => a + x.wasted, 0) };
  }
  const hp = Object.fromEntries(Object.entries(an.hp || {}).map(([k, r]) => [k, cleanHp(r, tl.end)]));
  // Overtime ran out with crowns level: the game destroys the single lowest tower on the field (the tiebreaker).
  // The video ends before that tower's number disappears, so mark it here.
  let tiebreak = null;
  if (tl.overtimeEnded) {
    const standing = Object.entries(hp).filter(([, v]) => v && !v.destroyed && v.end > 0).sort((a, b) => a[1].end - b[1].end);
    if (standing.length >= 2 && standing[0][1].end < standing[1][1].end) {
      const [k, v] = standing[0];
      hp[k] = { ...v, destroyed: true, tiebreak: true, drops: [...v.drops, { t: tl.end, from: v.end, to: 0, destroyed: true, tiebreak: true }] };
      tiebreak = { k, hp: v.end, t: tl.end, winner: k.startsWith('opp') ? 'me' : 'opp' };
    }
  }
  const label = (p) => (p.card || (p.alts.length >= 2 && p.alts.length <= 3 ? p.alts.join(' or ') : p.alts.length === 1 ? p.alts[0] : `a ${p.cost}-elixir card`));
  const short = (p) => (p.card || (p.alts.length === 2 ? p.alts.join(' or ') : `a ${p.cost}-elixir card`));
  const isWin = (p) => p.guess && sides[p.side].win.has(norm(p.guess)) && p.sure >= 0.5;

  const clock = (t) => clockText(tl.clockAt(t), tl.ot);
  const playsOf = (side, a, b) => sides[side].plays.filter((x) => x.t >= a && x.t <= b && !x.other);

  // 1. Damage bursts: drops on one side's towers less than 4 s apart belong together.
  const bursts = [];
  for (const side of ['me', 'opp']) {
    const drops = Object.entries(hp).filter(([k, v]) => v && k.startsWith(side)).flatMap(([k, v]) => v.drops.map((d) => ({ ...d, k }))).sort((x, y) => x.t - y.t);
    for (const d of drops) {
      const last = bursts.filter((x) => x.side === side).pop();
      if (last && d.t - last.end < 6) { last.end = d.t; last.lost += d.from - d.to; last.drops.push(d); } else bursts.push({ side, start: d.t, end: d.t, lost: d.from - d.to, drops: [d] });
    }
  }
  // 2. Attacks: each burst, with the attacker's cards that led to it and the defender's answer.
  const used = new Set(), attacks = [];
  for (const bu of bursts.sort((x, y) => x.start - y.start)) {
    const att = bu.side === 'me' ? 'opp' : 'me';
    const okCard = (x) => !BUILDINGS.has(norm(x.guess)) || sides[att].win.has(norm(x.guess));
    const wide = playsOf(att, bu.start - 18, bu.start + 0.5).filter(okCard), wcs = wide.filter(isWin);
    // a win condition up to 18 s earlier (Graveyard, Golem walk slowly) anchors the push; otherwise the last plays before the hit
    let cards = wcs.length ? wide.filter((x) => x.t >= wcs[wcs.length - 1].t - 3) : playsOf(att, bu.start - 12, bu.start + 0.5).filter(okCard);
    cards = cards.slice(-4);
    // cards they kept adding while the damage was happening are part of the same push
    for (const x of playsOf(att, bu.start + 0.5, bu.end - 0.5).filter(okCard)) if (!cards.includes(x) && cards.length < 6) cards.push(x);
    cards.forEach((x) => used.add(x));
    const t0 = cards.length ? cards[0].t : bu.start - 3;
    const answer = playsOf(bu.side, t0 - 0.5, bu.end).filter((x) => !isWin(x) || DUAL.has(norm(x.guess)));
    const prevA = attacks.filter((x) => x.side === att).pop();
    if (prevA && bu.start - prevA.end < 10 && (!cards.length || cards.some((c) => prevA.cards.includes(c)))) { for (const c of cards) if (!prevA.cards.includes(c)) { prevA.cards.push(c); prevA.cost += c.cost; } prevA.end = bu.end; prevA.lost += bu.lost; prevA.after = bu.drops[bu.drops.length - 1].to; prevA.towers = [...new Set([...prevA.towers, ...bu.drops.map((d) => d.k)])]; for (const d of bu.drops) { const q = prevA.per.find((x) => x.k === d.k); if (q) { q.to = d.to; q.lost += d.from - d.to; q.down = q.down || !!d.destroyed; } else prevA.per.push({ k: d.k, from: d.from, to: d.to, lost: d.from - d.to, down: !!d.destroyed }); } prevA.down.push(...bu.drops.filter((d) => d.destroyed).map((d) => d.k)); prevA.secs = Math.max(1, Math.round(prevA.end - prevA.start)); continue; }
    const towers = [...new Set(bu.drops.map((d) => d.k))];
    const per = towers.map((k) => { const ds = bu.drops.filter((d) => d.k === k); return { k, from: ds[0].from, to: ds[ds.length - 1].to, lost: ds.reduce((x, d) => x + d.from - d.to, 0), down: ds.some((d) => d.destroyed) }; }).sort((x, y) => y.lost - x.lost);
    attacks.push({ kind: 'attack', side: att, foe: bu.side, t0, per, start: bu.start, end: bu.end, lost: bu.lost, towers, down: bu.drops.filter((d) => d.destroyed).map((d) => d.k),
      before: bu.drops[0].from, after: bu.drops[bu.drops.length - 1].to, cards, cost: cards.reduce((x, c) => x + c.cost, 0), answer, answerCost: answer.reduce((x, c) => x + c.cost, 0),
      reaction: answer.length && cards.length ? Math.max(0, answer[0].t - t0) : null, foeElixir: elixirAt(lv[bu.side], t0 - 0.3), ownElixir: elixirAt(lv[att], t0 - 0.3), secs: Math.max(1, Math.round(bu.end - bu.start)), clock: clock(t0) });
  }
  // 3. Stopped pushes: a confidently named, pure win-condition card that led to no damage within 16 s.
  const stopped = [];
  for (const side of ['me', 'opp']) {
    const foe = side === 'me' ? 'opp' : 'me';
    for (const w of sides[side].plays.filter((x) => x.card && x.sure >= 0.75 && sides[side].win.has(norm(x.card)) && !used.has(x))) {
      if (DUAL.has(norm(w.card)) && playsOf(foe, w.t - 3, w.t - 0.1).length) continue;          // probably placed on defence
      if (bursts.some((bu) => bu.side === foe && bu.start >= w.t && bu.start <= w.t + 16)) continue;
      if (stopped.some((x) => x.side === side && w.t - x.t0 < 8)) continue;
      const cards = playsOf(side, w.t - 2, w.t + 4).filter((x) => !BUILDINGS.has(norm(x.guess)) || sides[side].win.has(norm(x.guess)));
      const answer = playsOf(foe, w.t - 0.5, w.t + 8).filter((x) => !isWin(x) || DUAL.has(norm(x.guess)));
      stopped.push({ kind: 'stopped', side, foe, t0: w.t, start: w.t, end: w.t + 9, win: w, cards, cost: cards.reduce((x, c) => x + c.cost, 0), answer, answerCost: answer.reduce((x, c) => x + c.cost, 0),
        reaction: answer.length ? Math.max(0, answer[0].t - w.t) : null, foeElixir: elixirAt(lv[foe], w.t - 0.3), ownElixir: elixirAt(lv[side], w.t - 0.3), clock: clock(w.t) });
    }
  }
  return { tl, lv, sides, hp, attacks, stopped, bursts, tiebreak, label, short, clock, named: !!(sides.me.deck || sides.opp.deck) };
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 2.8; };
