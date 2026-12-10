// Clash Royale trivia. Accuracy first: most questions are built from the official card list the app downloads
// (elixir cost, rarity, Evolution / Hero pictures), so they stay right when cards change. A short list of game rules
// that do not change, and a few questions about your own stats, complete it. Nothing is invented.

const RULES = [
  ['How many cards are in a battle deck?', '8', ['6', '8', '10', '12'], 'A deck is always 8 cards.'],
  ['How many cards do you hold in your hand at once?', '4', ['3', '4', '5', '6'], 'You hold 4; the "Next" card waits beside them.'],
  ['What is the most elixir you can hold?', '10', ['8', '9', '10', '12'], 'The bar stops at 10; anything more is wasted.'],
  ['How long is a regular battle before overtime?', '3 minutes', ['2 minutes', '3 minutes', '4 minutes', '5 minutes'], 'Regular time is 3:00.'],
  ['When does double elixir start in a regular battle?', 'With 1 minute left', ['With 2 minutes left', 'With 1 minute left', 'With 30 seconds left', 'Only in overtime'], 'The last minute of regular time is double elixir.'],
  ['How many crowns do you get for destroying the King Tower?', '3', ['1', '2', '3', '4'], 'The King Tower is worth all 3 crowns.'],
  ['How many crowns is one Princess Tower worth?', '1', ['1', '2', '3', 'None'], 'Each Princess Tower is worth 1 crown.'],
  ['How many Princess Towers does each player start with?', '2', ['1', '2', '3', '4'], 'Two Princess Towers guard the King Tower.'],
  ['What happens when crowns are tied as regular time runs out?', 'Overtime is played', ['The game is a draw', 'Overtime is played', 'The player with more elixir wins', 'Both players lose'], 'A tie at 0:00 goes to overtime.'],
  ['What does double elixir do?', 'Elixir fills twice as fast', ['Cards cost half', 'Elixir fills twice as fast', 'Your bar holds 20', 'Towers deal double damage'], 'The bar refills twice as fast.'],
  ['In normal time, about how often do you gain 1 elixir?', 'Every 2.8 seconds', ['Every 1.4 seconds', 'Every 2 seconds', 'Every 2.8 seconds', 'Every 4 seconds'], 'One elixir every 2.8 s (1.4 s in double elixir).'],
  ['After you play a card, when can it come back to your hand?', 'After 4 more cards are played', ['Right away', 'After 2 more cards', 'After 4 more cards are played', 'After 8 more cards'], 'A played card goes to the back of the queue behind the other 4.'],
  ['What does the "Next" card show?', 'The card that joins your hand next', ['Your opponent\'s next card', 'The card that joins your hand next', 'Your best card', 'The card you just played'], 'It is the front of your queue.'],
  ['What starts the King Tower shooting?', 'It takes damage or a Princess Tower falls', ['Double elixir', 'It takes damage or a Princess Tower falls', 'Overtime', 'Your elixir reaches 10'], 'Until then the King Tower sleeps.'],
];
const RARITY = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', champion: 'Champion' };

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const takeOther = (pool, n, not) => shuffle(pool.filter((x) => !not(x))).slice(0, n);
const Q = (key, q, answer, options, why, src) => ({ key, q, answer, options: shuffle([...new Set(options)]).slice(0, 4), why, src });

export function makeGenerators(data) {
  const icons = data?.icons || {};
  const cards = Object.entries(icons).map(([name, v]) => ({ name, cost: v.c, evo: !!v.e, hero: !!v.h, rarity: v.r })).filter((c) => c.name);
  const costed = cards.filter((c) => Number.isInteger(c.cost));
  const G = [];
  if (costed.length >= 8) {
    G.push(() => { const c = pick(costed), wrong = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((x) => x !== c.cost).sort((a, b) => Math.abs(a - c.cost) - Math.abs(b - c.cost)).slice(0, 4)).slice(0, 3);
      return Q(`cost:${c.name}`, `How much elixir does ${c.name} cost?`, String(c.cost), [String(c.cost), ...wrong.map(String)], `${c.name} costs ${c.cost} elixir.`, 'card'); });
    G.push(() => { const c = pick(costed), others = takeOther(costed, 3, (x) => x.cost === c.cost);
      return Q(`costN:${c.name}`, `Which of these costs ${c.cost} elixir?`, c.name, [c.name, ...others.map((x) => x.name)], `${c.name} costs ${c.cost}. ${others.map((x) => `${x.name} ${x.cost}`).join(', ')}.`, 'card'); });
    G.push(() => { const four = []; for (const c of shuffle(costed)) { if (!four.some((x) => x.cost === c.cost)) four.push(c); if (four.length === 4) break; } if (four.length < 4) return null; const hi = four.reduce((a, b) => (b.cost > a.cost ? b : a));
      return Q(`most:${four.map((x) => x.name).sort().join()}`, 'Which of these costs the most elixir?', hi.name, four.map((x) => x.name), four.sort((a, b) => b.cost - a.cost).map((x) => `${x.name} ${x.cost}`).join(', ') + '.', 'card'); });
    G.push(() => { const c = pick(costed), same = costed.filter((x) => x.cost === c.cost && x.name !== c.name); if (!same.length) return null; const a = pick(same), others = takeOther(costed, 3, (x) => x.cost === c.cost);
      return Q(`same:${c.name}:${a.name}`, `Which card costs the same as ${c.name}?`, a.name, [a.name, ...others.map((x) => x.name)], `Both cost ${c.cost} elixir.`, 'card'); });
  }
  const evo = cards.filter((c) => c.evo), noEvo = cards.filter((c) => !c.evo), hero = cards.filter((c) => c.hero), noHero = cards.filter((c) => !c.hero);
  if (evo.length >= 3 && noEvo.length >= 3) {
    G.push(() => { const c = pick(evo), o = takeOther(noEvo, 3, () => false); return Q(`evo:${c.name}`, 'Which of these cards has an Evolution?', c.name, [c.name, ...o.map((x) => x.name)], `${c.name} has an Evolution; the others do not.`, 'card'); });
    G.push(() => { const c = pick(noEvo), o = takeOther(evo, 3, () => false); return Q(`noevo:${c.name}`, 'Which of these cards has NO Evolution?', c.name, [c.name, ...o.map((x) => x.name)], `The other three all have Evolutions.`, 'card'); });
  }
  if (hero.length >= 2 && noHero.length >= 3) G.push(() => { const c = pick(hero), o = takeOther(noHero, 3, () => false); return Q(`hero:${c.name}`, 'Which of these cards has a Hero form?', c.name, [c.name, ...o.map((x) => x.name)], `${c.name} has a Hero form; the others do not.`, 'card'); });
  const rar = cards.filter((c) => RARITY[c.rarity]);
  if (rar.length >= 20) {
    G.push(() => { const c = pick(rar); return Q(`rar:${c.name}`, `What rarity is ${c.name}?`, RARITY[c.rarity], [RARITY[c.rarity], ...shuffle(Object.values(RARITY).filter((x) => x !== RARITY[c.rarity])).slice(0, 3)], `${c.name} is ${RARITY[c.rarity]}.`, 'card'); });
    const champs = rar.filter((c) => c.rarity === 'champion');
    if (champs.length) G.push(() => { const c = pick(champs), o = takeOther(rar, 3, (x) => x.rarity === 'champion'); return Q(`champ:${c.name}`, 'Which of these is a Champion?', c.name, [c.name, ...o.map((x) => x.name)], `${c.name} is a Champion.`, 'card'); });
    const legs = rar.filter((c) => c.rarity === 'legendary');
    if (legs.length) G.push(() => { const c = pick(legs), o = takeOther(rar, 3, (x) => x.rarity === 'legendary'); return Q(`leg:${c.name}`, 'Which of these is Legendary?', c.name, [c.name, ...o.map((x) => x.name)], `${c.name} is Legendary.`, 'card'); });
  }
  G.push(() => { const r = pick(RULES); return Q(`rule:${r[0]}`, r[0], r[1], r[2], r[3], 'rule'); });
  // your own stats
  const byCard = (data?.decks?.byCard || []).filter((c) => c.n >= 10);
  if (byCard.length >= 4) G.push(() => { const top = [...byCard].sort((a, b) => b.n - a.n), a = top[0], o = shuffle(top.slice(1, 8)).slice(0, 3);
    return Q('me:most', 'Which card have you played the most (in your saved games)?', a.name, [a.name, ...o.map((x) => x.name)], `${a.name}: ${a.n} games.`, 'you'); });
  const pb = (data?.playbook?.rows || []).filter((r) => r.n >= 8 && r.wr !== null);
  if (pb.length >= 4) G.push(() => { const best = [...pb].sort((a, b) => b.wr - a.wr)[0], o = shuffle(pb.filter((r) => r !== best)).slice(0, 3);
    return Q('me:bestvs', 'Which deck type do you beat most often?', best.arch, [best.arch, ...o.map((r) => r.arch)], `${best.arch}: ${Math.round(best.wr * 100)}% wins over ${best.n} games.`, 'you'); });
  const tb = data?.timing?.ready && data.timing.bestBlock;
  if (tb) G.push(() => Q('me:time', 'At what time of day do you win most?', tb[0], [tb[0], ...['Overnight', 'Morning', 'Afternoon', 'Evening'].filter((x) => x !== tb[0])], `${tb[0]}: ${Math.round(tb[1].wr * 100)}% over ${tb[1].n} games.`, 'you'));
  return G;
}

const SEEN = 'cr-trivia-seen', SCORE = 'cr-trivia-score';
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

/** Next question, avoiding the last 60 asked. Weighted towards card questions (there are hundreds of those). */
export function nextQuestion(data, gens = makeGenerators(data)) {
  const seen = rd(SEEN, []);
  for (let i = 0; i < 40; i++) {
    const q = pick(gens)(); if (!q || q.options.length < 4 || !q.options.includes(q.answer) || new Set(q.options).size < 4) continue;
    if (seen.includes(q.key) && i < 30) continue;
    wr(SEEN, [...seen.slice(-59), q.key]); return q;
  }
  return null;
}
export const score = () => rd(SCORE, { right: 0, asked: 0, streak: 0, best: 0 });
export function answer(q, choice) {
  const s = score(), ok = choice === q.answer;
  s.asked++; if (ok) { s.right++; s.streak++; s.best = Math.max(s.best, s.streak); } else s.streak = 0;
  wr(SCORE, s); return { ok, s };
}

/** A self-contained trivia card that runs inside any element. */
export function mountTrivia(el, data) {
  const gens = makeGenerators(data); let q = null;
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const draw = () => {
    q = nextQuestion(data, gens); const s = score();
    if (!q) { el.innerHTML = '<p class="muted small">Trivia needs the card list from an update.</p>'; return; }
    el.innerHTML = `<div class="tq"><div class="tq-top"><span class="pill acc">${q.src === 'you' ? 'About you' : q.src === 'rule' ? 'Rules' : 'Cards'}</span><span class="muted small">${s.right}/${s.asked} right · streak ${s.streak}${s.best ? ` · best ${s.best}` : ''}</span></div>
      <p class="tq-q">${esc(q.q)}</p><div class="tq-opts">${q.options.map((o) => `<button type="button" class="ghost tq-o" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div><div class="tq-why"></div></div>`;
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.tq-o'); if (b && q && !el.querySelector('.tq-o.right, .tq-o.wrong')) {
      const r = answer(q, b.dataset.o);
      el.querySelectorAll('.tq-o').forEach((x) => { if (x.dataset.o === q.answer) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); x.disabled = true; });
      el.querySelector('.tq-why').innerHTML = `<p class="small" style="margin:10px 0 8px"><b class="${r.ok ? 'good' : 'bad'}">${r.ok ? 'Right.' : 'Not quite.'}</b> ${esc(q.why)}</p><button type="button" class="sm tq-next">Next question</button>`;
      return;
    }
    if (e.target.closest('.tq-next')) draw();
  });
  draw();
  return { redraw: draw };
}
