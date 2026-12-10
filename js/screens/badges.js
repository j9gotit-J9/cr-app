// Badges: milestones from your career numbers and your saved games. Locked ones show how close you are.
import { card, esc, plural } from '../ui.js';
import { journal } from '../local.js';

export function badges(data) {
  const sc = data.latest?.scalars || {}, rec = data.records || {}, pb = data.playbook?.rows || [], war = data.war, lv = data.latest?.extra?.pol?.leagueNumber;
  const days = Object.values(data.results?.byDay || {});
  const perfect = days.filter((d) => d.n >= 5 && d.l === 0).length, bigDay = Math.max(0, ...days.map((d) => d.w));
  const beat = pb.filter((r) => r.w > 0).length, winning = pb.filter((r) => r.n >= 8 && r.wr !== null && r.wr > 0.5).length;
  const full = (war?.weeks || []).filter((w) => w.me && w.me.decksUsed >= (war.decksPerWeek || 16)).length;
  const notes = Object.keys(journal()).length, three = data.margins?.threeCrownWins ?? 0;
  const B = (id, name, desc, v, goal, group) => ({ id, name, desc, v: typeof v === 'number' ? v : 0, goal, group, done: typeof v === 'number' && v >= goal });
  return [
    B('w1k', 'Battle-hardened', 'Win 1,000 battles (career)', sc.wins, 1000, 'Career'), B('w5k', 'Veteran', 'Win 5,000 battles (career)', sc.wins, 5000, 'Career'),
    B('c1k', 'Crown collector', '1,000 three-crown wins (career)', sc.threeCrownWins, 1000, 'Career'), B('cl', 'Deep collection', 'Collection level 2,000', sc.collectionLevel, 2000, 'Career'),
    B('t10', 'Ten thousand', 'Reach 10,000 trophies', sc.bestTrophies, 10000, 'Career'), B('pol7', 'Climber', 'Reach Path of Legend league 7', lv, 7, 'Career'), B('pol10', 'Top league', 'Reach Path of Legend league 10', lv, 10, 'Career'),
    B('s5', 'On a roll', 'Win 5 in a row', rec.winStreak?.n, 5, 'Saved games'), B('s10', 'Unstoppable', 'Win 10 in a row', rec.winStreak?.n, 10, 'Saved games'), B('s15', 'Legendary run', 'Win 15 in a row', rec.winStreak?.n, 15, 'Saved games'),
    B('pd', 'Perfect day', 'A day of 5+ games with no losses', perfect, 1, 'Saved games'), B('bd', 'Big day', 'Win 12 games in one day', bigDay, 12, 'Saved games'),
    B('3c', 'Demolition', '50 three-crown wins in saved games', three, 50, 'Saved games'), B('all', 'Seen it all', 'Win against 8 different deck types', beat, 8, 'Saved games'),
    B('mu', 'All-rounder', 'A winning record against 6 deck types (8+ games each)', winning, 6, 'Saved games'),
    B('war', 'War machine', 'Use all your war decks in 4 weeks', full, 4, 'Clan'), B('j10', 'Student of the game', 'Tag or note 10 matches in your journal', notes, 10, 'Habits'),
  ];
}

export function render({ data }) {
  const list = badges(data), done = list.filter((b) => b.done).length;
  const groups = [...new Set(list.map((b) => b.group))];
  const tile = (b) => `<div class="badge ${b.done ? 'on' : ''}"><div class="bi">${b.done ? '★' : `${Math.min(99, Math.floor((b.v / b.goal) * 100))}%`}</div><b>${esc(b.name)}</b><span class="s">${esc(b.desc)}</span>${b.done ? '' : `<span class="s faint">${b.v.toLocaleString()} / ${b.goal.toLocaleString()}</span>`}</div>`;
  return `<h1>Badges</h1><p class="muted small">Career badges use your profile; the rest use games this app has saved.</p>
    <section class="card hero"><div class="row" style="align-items:flex-end;margin-bottom:12px"><div><div class="big">${done}<span class="muted" style="font-size:22px"> / ${list.length}</span></div><div class="muted small">badges earned</div></div></div><div class="meter" style="height:12px"><i style="width:${Math.round((done / list.length) * 100)}%;background:linear-gradient(90deg,var(--accent2),var(--accent))"></i></div></section>
    ${groups.map((g) => `<div class="group">${esc(g)}</div><div class="menu">${list.filter((b) => b.group === g).sort((a, b) => b.done - a.done || b.v / b.goal - a.v / a.goal).map(tile).join('')}</div>`).join('')}`;
}
export const nextBadge = (data) => badges(data).filter((b) => !b.done && b.v > 0).sort((a, b) => b.v / b.goal - a.v / a.goal)[0] || null;
