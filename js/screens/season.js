// Season: where I stand, last season for comparison, and a goal with a rough pace.
import { card, esc, notEnough, plural } from '../ui.js';

const KEY = 'cr_goal';
const getGoal = () => { try { return Number(localStorage.getItem(KEY)) || null; } catch { return null; } };
const fmt = (n) => (typeof n === 'number' ? n.toLocaleString() : '–');

export function bind() {
  document.getElementById('goal-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = Number(document.getElementById('goal').value);
    try { v > 0 ? localStorage.setItem(KEY, String(v)) : localStorage.removeItem(KEY); } catch { /* ignore */ }
    window.dispatchEvent(new Event('hashchange'));
  });
}

function pace(s, goal) {
  const p = s.pace, now = s.current?.trophies ?? p?.to;
  if (!goal) return '<p class="muted">Set a goal to see a rough pace.</p>';
  if (typeof now !== 'number') return notEnough('your current trophies');
  const need = goal - now;
  if (need <= 0) return `<p class="insight">You are already at ${fmt(now)}, past your goal of ${fmt(goal)}.</p>`;
  if (!p?.ready) return `<p class="insight"><b>${fmt(need)}</b> to go.</p><p class="muted">Not enough data yet for a pace. It needs ${p?.minGames ?? 20}+ games with trophy readings this season; ${p?.games ?? 0} so far.</p>`;
  if (p.perGame <= 0) return `<p class="insight"><b>${fmt(need)}</b> to go. Over your last ${plural(p.games, 'game')} your trophies changed by ${p.delta}, so at this pace you would not reach it.</p><p class="muted small">Trophy gains per game are not constant, so treat this as a rough guide.</p>`;
  const games = Math.ceil(need / p.perGame), perDay = s.seasonGames / p.days;
  const conf = p.games >= 50 ? 'moderate' : 'early';
  return `<p class="insight"><b>${fmt(need)}</b> to go. At the pace of your last ${plural(p.games, 'game')} (${p.perGame >= 0 ? '+' : ''}${p.perGame.toFixed(1)} per game) that is about <b>${plural(fmt(games), 'game')}</b>${perDay >= 1 ? `, roughly ${Math.ceil(games / perDay)} days at your usual ${plural(Math.round(perDay), 'game')} a day` : ''}.</p>
    <span class="pill ${conf === 'moderate' ? '' : 'warn'}">${conf} · ${plural(p.games, 'game')}</span>
    <p class="muted small" style="margin-top:8px">A rough guide: gains and losses per game vary, and a bad streak or a season reset changes it.</p>`;
}

export function render({ data }) {
  const s = data.season;
  if (!s || (!s.current && !s.pace)) return `<h1>Season</h1>${card('', notEnough('your season'))}`;
  const c = s.current, goal = getGoal();
  const cmp = (r, label) => (r ? `<div class="top"><span>${label}</span><b>${fmt(r.trophies)}${r.league ? ` <span class="muted small">league ${r.league}</span>` : ''}</b></div>` : '');
  const vsLast = c?.trophies != null && s.last?.trophies != null ? c.trophies - s.last.trophies : null;
  const stand = card('Where you stand', `<div class="big">${fmt(c?.trophies ?? s.pace?.to)}</div>
    <p class="muted small">${c?.league ? `League ${c.league}` : ''}${c?.rank ? ` · global rank ${fmt(c.rank)}` : ''}${s.seasonGames ? ` · ${plural(s.seasonGames, 'game')} saved this season` : ''}</p>
    ${vsLast !== null ? `<p class="insight">${vsLast >= 0 ? `${fmt(vsLast)} above` : `${fmt(-vsLast)} below`} where last season ended.</p>` : ''}
    <div class="list" style="margin-top:6px">${cmp(s.last, 'Last season')}${cmp(s.best, 'Best season')}</div>
    <p class="muted small" style="margin-top:8px">League names and promotion points are not in the game's data, so only numbers from the game are shown.</p>`);
  const sug = Math.ceil(((c?.trophies ?? s.pace?.to ?? 0) + 1) / 250) * 250;
  const goalCard = card('Goal and pace', `<form id="goal-form"><label for="goal">Trophy goal for this season</label>
    <input id="goal" type="text" inputmode="numeric" value="${esc(goal ?? '')}" placeholder="e.g. ${sug}"><button type="submit">Save goal</button></form>
    <div style="margin-top:12px">${pace(s, goal)}</div>`);
  return `<h1>Season</h1>${stand}${goalCard}`;
}
