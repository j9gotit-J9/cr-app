// Friends board: everyone's games today, this week and last week, side by side; the weekly competition (points for
// 1st/2nd/3rd in five categories); a head-to-head comparer; and each person's days this week.
// The board comes inside your own stats file (made by the update job). Names and numbers only, no tags.
import { card, esc, pct, cardImg } from '../ui.js';

const PERIODS = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['last', 'Last week']];
const MEDAL = ['🥇', '🥈', '🥉'];
let P = 'week', A = null, B = null, ICONS = {};

const sign = (v) => (v === null || v === undefined ? '–' : `${v > 0 ? '+' : ''}${v}`);
const wl = (s) => `${s.w}–${s.l}`;
const dayName = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
const niceDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function render({ data }) {
  const b = data?.board; ICONS = data?.icons || {};
  if (b && P === 'yesterday' && !b.players?.[0]?.yesterday) P = 'week';   // a board made before Yesterday existed
  if (!b?.players?.length) return `<h1>Board</h1>${card('No board yet', '<p class="small">The board compares you with your friends: today, this week, and a weekly competition. It appears after the next update once at least one friend has joined. Invite friends under <a href="#/friends">More → Friends</a>.</p>')}`;
  const ps = b.players, me = ps.find((p) => p.id === b.self), byId = Object.fromEntries(ps.map((p) => [p.id, p]));
  const name = (id) => `${esc(byId[id]?.name || 'Player')}${id === b.self ? ' <span class="pill">you</span>' : ''}`;
  const S = (p) => p[P];
  if (!A || !byId[A]) A = me?.id || ps[0].id;
  if (!B || !byId[B] || B === A) B = (ps.find((p) => p.id !== A) || ps[0]).id;

  const seg = `<nav class="seg" role="tablist">${PERIODS.map(([k, l]) => `<button type="button" role="tab" class="${k === P ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</nav>`;
  const head = P === 'today' ? `Today, ${niceDay(b.today)}` : P === 'yesterday' ? `Yesterday, ${niceDay(b.yesterday)}` : P === 'week' ? `Week of ${niceDay(b.week)} (Mon–Sun)` : `Week of ${niceDay(b.lastWeek)}`;

  // weekly competition (not for "today": one day is too short to crown anyone)
  const comp = P === 'last' ? b.compLast : b.compWeek;
  const daily = P === 'today' || P === 'yesterday';
  const tour = daily ? '' : card(P === 'week' ? 'This week\'s competition' : 'Last week\'s final standings', `
    ${b.champion && P === 'week' ? `<p class="small" style="margin:0 0 10px">👑 Last week's champion: <b>${name(b.champion)}</b></p>` : ''}
    ${comp.standings.map((s, i) => `<div class="kv bd-row${s.id === b.self ? ' me' : ''}"><span>${s.points > 0 && i < 3 ? MEDAL[i] : `<span class="bd-pl">${i + 1}</span>`} ${name(s.id)}</span><span><b>${s.points}</b> <span class="muted small">pts · ${s.wins} wins</span></span></div>`).join('')}
    <p class="muted small" style="margin:8px 0 0">Five categories below. 1st place gets 3 points, 2nd 2, 3rd 1 (ties share the place).${P === 'week' ? ' Final at the end of Sunday.' : ''}</p>`);
  const cats = daily ? '' : `<div class="bd-cats">${comp.cats.map((c) => `<section class="card bd-cat"><h2>${esc(c.name)}</h2>${c.note ? `<p class="muted small" style="margin:-4px 0 6px">${esc(c.note)}</p>` : ''}${c.ranked.length ? c.ranked.slice(0, 5).map((x) => `<div class="kv${x.id === b.self ? ' me' : ''}"><span>${x.place <= 3 ? MEDAL[x.place - 1] : x.place} ${name(x.id)}</span><b>${esc(x.show)}</b></div>`).join('') : '<p class="muted small" style="margin:0">Nobody yet.</p>'}</section>`).join('')}</div>`;

  // everyone's numbers
  const rows = [...ps].sort((x, y) => (S(y).w - S(x).w) || ((S(y).wr ?? -1) - (S(x).wr ?? -1)));
  const table = card('Everyone', `<div class="bd-scroll"><table class="bd-t"><thead><tr><th></th><th>W–L</th><th>Win %</th><th>Trophies</th><th>3-crown</th><th>Best run</th></tr></thead><tbody>
    ${rows.map((p) => { const s = S(p); return `<tr class="${p.id === b.self ? 'me' : ''}"><td>${name(p.id)}</td><td>${s.games ? wl(s) : '–'}</td><td>${s.games ? pct(s.wr) : '–'}</td><td class="${s.gain > 0 ? 'good' : s.gain < 0 ? 'bad' : ''}">${sign(s.gain)}</td><td>${s.three}</td><td>${s.best}</td></tr>`; }).join('')}
    </tbody></table></div><p class="muted small" style="margin:8px 0 0">Trophies = Trophy Road plus ranked. Each person's numbers are as fresh as their last update.</p>`);

  // head to head
  const opt = (sel) => ps.map((p) => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}${p.id === b.self ? ' (you)' : ''}</option>`).join('');
  const pa = byId[A], pb = byId[B], sa = S(pa), sb = S(pb);
  const line = (label, va, vb, show = (v) => v, higher = true) => {
    const ok = va !== null && vb !== null && va !== undefined && vb !== undefined && va !== vb;
    const aw = ok && (higher ? va > vb : va < vb), bw = ok && !aw;
    return `<div class="h2h"><span class="${aw ? 'good b' : ''}">${va === null || va === undefined ? '–' : show(va)}</span><span class="muted small">${label}</span><span class="${bw ? 'good b' : ''}">${vb === null || vb === undefined ? '–' : show(vb)}</span></div>`;
  };
  const h2h = card('Head to head', `<div class="h2h-pick"><select id="bd-a" aria-label="First player">${opt(A)}</select><span class="muted">vs</span><select id="bd-b" aria-label="Second player">${opt(B)}</select></div>
    ${line('Games', sa.games, sb.games)}${line('Wins', sa.w, sb.w)}${line('Losses', sa.l, sb.l, (v) => v, false)}
    ${line('Win rate', sa.games ? sa.wr : null, sb.games ? sb.wr : null, pct)}${line('Trophies won', sa.gain, sb.gain, sign)}
    ${line('3-crown wins', sa.three, sb.three)}${line('Best win streak', sa.best, sb.best)}${line('Crowns', sa.crowns, sb.crowns)}
    ${line('Trophies now', pa.trophies, pb.trophies)}${pa.pol || pb.pol ? line('Ranked trophies', pa.pol, pb.pol) : ''}
    ${vsLine(b, A, B)}<p class="muted small" style="margin:8px 0 0">Green = ahead. ${P === 'today' ? 'Today only.' : P === 'yesterday' ? 'Yesterday only.' : P === 'week' ? 'This week so far.' : 'Last week.'}</p>`);

  // days this week
  const max = Math.max(1, ...ps.flatMap((p) => p.daily.map((d) => d.w + d.l)));
  const days = P === 'week' ? card('Day by day', `${ps.map((p) => `<div class="bd-days"><span class="bd-dn">${name(p.id)}</span><div class="bd-bars">${p.daily.map((d) => `<div class="bd-day" title="${dayName(d.day)}: ${d.w}–${d.l}"><div class="bd-stack" style="height:${Math.round(((d.w + d.l) / max) * 100)}%"><i class="l" style="flex:${d.l}"></i><i class="w" style="flex:${d.w}"></i></div><span>${dayName(d.day)[0]}</span></div>`).join('')}</div></div>`).join('')}
    <p class="muted small" style="margin:8px 0 0">Bar height = games that day. <span class="good">Green</span> wins, <span class="bad">red</span> losses.</p>`) : '';

  // streaks and decks
  const extra = card('Right now', ps.map((p) => `<div class="kv"><span>${name(p.id)}</span><span class="small">${p.streak ? `<b class="${p.streak.kind === 'win' ? 'good' : 'bad'}">${p.streak.n} ${p.streak.kind === 'win' ? 'win' : 'loss'}${p.streak.n === 1 ? '' : (p.streak.kind === 'win' ? 's' : 'es')} in a row</b>` : '–'}${p.deck ? ` · <span class="muted">${esc(p.deck.arch)} this week (${p.deck.w}–${p.deck.l})</span>` : ''}</span></div>`).join(''));

  return `<h1>Board</h1><p class="muted small">${head}. <a href="#/friends">Invite friends</a>. Updated ${new Date(b.generated).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.</p>${seg}${tour}${h2h}${friendlyCard(b, name)}${table}${cats}${days}${extra}`;
}

// ---- friendly battles: when you 1v1 each other (found in both your battle logs, counted once)
const pairOf = (b, x, y) => (b.vs?.pairs || []).find((p) => (p.a === x && p.z === y) || (p.a === y && p.z === x));
function vsLine(b, x, y) {
  const p = pairOf(b, x, y); if (!p?.games) return '';
  const xw = p.a === x ? p.aw : p.zw, yw = p.a === x ? p.zw : p.aw;
  return `<div class="h2h"><span class="${xw > yw ? 'good b' : ''}">${xw}</span><span class="muted small">Against each other (all time)</span><span class="${yw > xw ? 'good b' : ''}">${yw}</span></div>`;
}
const miniDeck = (names) => `<div class="vs-deck">${names.slice(0, 8).map((n) => cardImg(n, ICONS)).join('')}</div>`;
function friendlyCard(b, name) {
  const vs = b.vs;
  if (!vs) return '';
  if (!vs.pairs.length) return card('Friendly battles', '<p class="small" style="margin:0">When two of you 1v1 each other (a friendly battle, or a clan friendly), it shows up here: who is ahead, crowns, and every battle with both decks. None yet.</p>');
  const form = (p) => p.form.map((f) => `<i class="vs-dot ${f === 'd' ? '' : f === 'a' ? 'a' : 'z'}"></i>`).join('');
  const pairs = vs.pairs.map((p) => `<div class="vs-pair">
      <div class="vs-names"><span class="${p.aw > p.zw ? 'good b' : ''}">${name(p.a)}</span><b class="vs-score">${p.aw} – ${p.zw}</b><span class="${p.zw > p.aw ? 'good b' : ''}">${name(p.z)}</span></div>
      <div class="muted small vs-sub">${p.games} ${p.games === 1 ? 'battle' : 'battles'}${p.draws ? ` · ${p.draws} draw${p.draws === 1 ? '' : 's'}` : ''} · crowns ${p.ac}–${p.zc} · 3-crowns ${p.a3}–${p.z3}${p.week.games ? ` · this week ${p.week.aw}–${p.week.zw}` : ''}</div>
      <div class="vs-form" title="Newest first">${form(p)}</div></div>`).join('');
  const recent = vs.recent.slice(0, 8).map((g) => `<details class="vs-game"><summary><span class="muted small">${new Date(g.t).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span> <span class="${g.winner === g.a ? 'good b' : ''}">${name(g.a)}</span> <b>${g.ca}–${g.cz}</b> <span class="${g.winner === g.z ? 'good b' : ''}">${name(g.z)}</span></summary>
      <div class="small muted" style="margin:6px 0 2px">${name(g.a)}'s deck</div>${miniDeck(g.deckA)}<div class="small muted" style="margin:6px 0 2px">${name(g.z)}'s deck</div>${miniDeck(g.deckZ)}</details>`).join('');
  return card('Friendly battles', `${pairs}<div class="group" style="margin-top:12px">Latest battles</div>${recent}<p class="muted small" style="margin:8px 0 0">Every 1v1 between two of you, from your battle logs. Dots: newest first, green for the player on the left. Tap a battle to see both decks.</p>`);
}

export function bind({ redraw }) {
  document.querySelectorAll('.seg [data-p]').forEach((x) => x.addEventListener('click', () => { P = x.dataset.p; redraw(); }));
  document.getElementById('bd-a')?.addEventListener('change', (e) => { A = e.target.value; if (A === B) B = null; redraw(); });
  document.getElementById('bd-b')?.addEventListener('change', (e) => { B = e.target.value; if (A === B) A = null; redraw(); });
}

/** Small Home card: this week's top 3 and your place. */
export function boardHome(b) {
  if (!b?.players?.length || b.players.length < 2) return '';
  const byId = Object.fromEntries(b.players.map((p) => [p.id, p])), st = b.compWeek.standings, mine = st.findIndex((s) => s.id === b.self);
  return card('Friends board', `${st.slice(0, 3).map((s, i) => `<div class="kv${s.id === b.self ? ' me' : ''}"><span>${s.points > 0 ? MEDAL[i] : i + 1} ${esc(byId[s.id]?.name || 'Player')}${s.id === b.self ? ' <span class="pill">you</span>' : ''}</span><b>${s.points} pts</b></div>`).join('')}
    ${mine >= 3 ? `<p class="small" style="margin:6px 0 0">You are <b>${mine + 1}th</b> with ${st[mine].points} pts.</p>` : ''}<a class="btn ghost" href="#/board">Open the board</a>`);
}
