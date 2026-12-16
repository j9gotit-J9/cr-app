import { boardHome } from './board.js';
import { hasHelper } from '../helper.js';
import { load as trainLoad, streak as trainStreak, dayKey as trainDay } from '../train/progress.js';
import { loadSettings } from '../data.js';
import { goals } from '../local.js';
import { progress } from './goals.js';
import { nextBadge } from './badges.js';
import { sessionsOf, stopRule } from './sessions.js';
import { ALL, tileLink } from '../nav.js';
// Home: today's (or last session's) summary, form, trophies, collection level, top problem.
import { actionList } from './insights.js';
import { weeklyCard, bindWeekly } from './weekly.js';

let WEEK = null;
import { card, dots, spark, pct, range, record, tone, esc, dayKey, prettyDate, notEnough, trophyDay, seasonValue, plural } from '../ui.js';

const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

export function bind({ onUpdate, redraw }) {
  document.getElementById('upd-btn')?.addEventListener('click', onUpdate); bindWeekly(WEEK);
  document.getElementById('wn-ok')?.addEventListener('click', () => { try { localStorage.setItem(WN_KEY, WN_VER); } catch { /* ignore */ } document.getElementById('wn')?.remove(); });
  const ed = document.getElementById('home-edit');
  ed?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const L = layout(), i = L.findIndex((x) => x.k === b.dataset.k);
    if (b.dataset.a === 'toggle') L[i].on = !L[i].on;
    if (b.dataset.a === 'up' && i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
    if (b.dataset.a === 'down' && i < L.length - 1) [L[i + 1], L[i]] = [L[i], L[i + 1]];
    saveLayout(L); redraw?.();
  });
  document.getElementById('home-cust')?.addEventListener('click', () => { EDIT = !EDIT; redraw?.(); });
  document.getElementById('home-reset')?.addEventListener('click', () => { try { localStorage.removeItem(LAY_KEY); } catch { /* ignore */ } redraw?.(); });
}

// What's new: shown once per release on Home until dismissed.
const WN_KEY = 'cr-whatsnew', WN_VER = '2026-12-10f';
const WHATS_NEW = ['Train (More → Train): lessons and drills for counting their elixir and card cycle, six levels, and a daily puzzle', 'Replay lab: "Why you won / lost" at the top of every analysed match, saved into the match', 'Replay lab: opponent cards named from the card art in your video'];
const whatsNew = () => { let seen = null; try { seen = localStorage.getItem(WN_KEY); } catch { /* ignore */ } return seen === WN_VER ? '' : `<section class="card hero" id="wn"><h2>New in this update</h2><ul class="why" style="margin:0 0 4px">${WHATS_NEW.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><button type="button" class="sm" id="wn-ok">Got it</button></section>`; };

// Home layout: which sections show and in what order (kept on this phone).
const LAY_KEY = 'cr-home-v1';
const trainState = () => { const p = trainLoad(); return { done: p.daily[trainDay()], streak: trainStreak(p) }; };
const SECTIONS = [['today', 'Today'], ['board', 'Friends board'], ['train', 'Daily training puzzle'], ['plan', 'Plan for your next session'], ['stats', 'Quick stats'], ['form', 'Form'], ['goals', 'Goals'], ['tilt', 'Take-a-break warning'], ['actions', 'Do this next'], ['habit', 'Habit to work on'], ['problem', 'Biggest problem'], ['week', 'This week'], ['damage', 'Tower damage'], ['badge', 'Next badge'], ['jump', 'Shortcuts']];
let EDIT = false;
function layout() {
  let saved = []; try { saved = JSON.parse(localStorage.getItem(LAY_KEY)) || []; } catch { /* ignore */ }
  const known = saved.filter((x) => SECTIONS.some(([k]) => k === x.k));
  // a section added in an update goes in its default place, not at the bottom
  SECTIONS.forEach(([k], i) => { if (!known.some((x) => x.k === k)) known.splice(Math.min(i, known.length), 0, { k, on: true }); });
  return known;
}
const saveLayout = (L) => { try { localStorage.setItem(LAY_KEY, JSON.stringify(L)); } catch { /* ignore */ } };



// Shown only when you are on a loss streak AND your own history says streaks cost you: win rate after 2+ losses
// is clearly below your win rate otherwise (15+ points, 8+ games each).
function tiltCard(data) {
  const cur = data.results?.streaks?.current, al = data.results?.sessions?.afterLosses;
  if (typeof cur !== 'number' || cur > -2 || !al || !al['0']) return '';
  const base = al['0'], more = Object.entries(al).filter(([k]) => k === '3+' || Number(k) >= 2).map(([, v]) => v).reduce((a, t) => ({ n: a.n + t.n, w: a.w + t.w, l: a.l + t.l }), { n: 0, w: 0, l: 0 });
  const wr = (t) => (t.w + t.l ? t.w / (t.w + t.l) : null);
  if (base.n < 8 || more.n < 8 || wr(base) === null || wr(more) === null || wr(base) - wr(more) < 0.15) return '';
  return card('Take a break?', `<p class="insight">You have lost <b class="bad">${-cur} in a row</b>. After two or more losses you win <b class="bad">${pct(wr(more))}</b> (${plural(more.n, 'game')}) vs <b>${pct(wr(base))}</b> otherwise. Your own history says the next game is usually a worse one.</p><p class="muted small">Based on your saved games; a gap this size is unlikely to be luck. It is a nudge, not a rule.</p>`);
}

export function render({ data, source }) {
  WEEK = data.weekly;
  const r = data.results, tz = data.tz, curve = r.curve || [];
  if (!curve.length) return `<h1>Home</h1>${card('', notEnough('your first matches') + `<p class="small muted">Matches are collected when you open the app and on a schedule.</p>`)}`;

  const today = dayKey(new Date().toISOString(), tz);
  const lastDay = dayKey(curve[curve.length - 1].t, tz);
  const day = curve.some((c) => dayKey(c.t, tz) === today) ? today : lastDay;
  const label = day === today ? 'Today' : `Last played · ${prettyDate(curve[curve.length - 1].t, tz)}`;
  const t = r.byDay[day];
  const dayCurve = curve.filter((c) => dayKey(c.t, tz) === day);
  const td = trophyDay(data.trophyLog, day, tz);
  const tr = dayCurve.map((c) => c.trophies).filter((x) => x !== null);
  const delta = td ? td.delta : tr.length >= 2 ? tr[tr.length - 1] - tr[0] : null;
  const log = data.trophyLog || [];
  const series = log.length >= 2 ? log.slice(-60).map(seasonValue) : curve.slice(-60).map((c) => c.trophies);
  const wt = t ? tone(t.wr, t.n, 5) : { cls: '', word: '' };
  const recent = curve.slice(-12).map((c) => c.result);
  const s = r.streaks.current;
  const streakTxt = s > 0 ? `${s}-win streak` : s < 0 ? `${-s}-loss streak` : 'no streak';
  const sc = data.latest?.scalars || {};
  const counters = data.matchups?.counters || [];
  const top = counters.find((c) => c.label === 'hard counter') || counters.find((c) => c.label === 'early warning');
  const canUpd = !!(loadSettings().repo && loadSettings().token) || !!(loadSettings().tag && hasHelper());
  const fresh = source === 'sample' ? '' : `<div class="fresh"><span class="muted small">Newest game: ${esc(ago(curve[curve.length - 1].t))}</span>${canUpd ? '<button class="ghost sm" id="upd-btn" type="button">Update now</button>' : loadSettings().tag ? '<span class="muted small">Updates automatically</span>' : ''}</div>`;
  const pj = data.projector?.ready ? data.projector : null;
  const hello = (() => { const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hour12: false }).format(new Date())) % 24; return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; })();
  const gs = goals(), hb = data.habits?.ready ? data.habits.habits.find((x) => x.key === data.habits.focus) : null, nb = nextBadge(data);

  const plan = (() => {
    const out = [];
    const ss = curve.length >= 30 ? sessionsOf(curve) : [], rule = [2, 3, 4].map((n) => stopRule(ss, n)).filter((x) => x.sessions >= 3 && x.saved > 0).sort((a, b) => b.saved - a.saved)[0];
    if (rule) out.push(['Stop rule', `Stop after <b>${rule.n} losses in a row</b>. It would have kept ${rule.saved} trophies over your saved sessions.`, '#/sessions']);
    else if (data.timing?.sessionDrop && data.timing.sessionDrop.early.wr - data.timing.sessionDrop.late.wr >= 0.1) out.push(['Session length', `Keep it to about <b>5 games</b>: your win rate falls from ${pct(data.timing.sessionDrop.early.wr)} to ${pct(data.timing.sessionDrop.late.wr)} later in a session.`, '#/timing']);
    const tb = data.timing?.ready ? data.timing : null;
    if (tb?.bestBlock && tb.worstBlock && tb.bestBlock[1].wr - tb.worstBlock[1].wr >= 0.1) out.push(['Best time', `You win most in the <b>${esc(tb.bestBlock[0].toLowerCase())}</b> (${pct(tb.bestBlock[1].wr)}) and least in the ${esc(tb.worstBlock[0].toLowerCase())} (${pct(tb.worstBlock[1].wr)}).`, '#/timing']);
    const worst = (data.playbook?.rows || []).find((r) => r.verdict === 'losing' || r.verdict === 'tough');
    if (worst) out.push(['Watch out', `<b>${esc(worst.arch)}</b> decks (${pct(worst.wr)}): ${esc((worst.plan.find((p) => !/^Only /.test(p)) || '').split('. ')[0])}.`, `#/playbook/${encodeURIComponent(worst.arch)}`]);
    return out;
  })();
  const S = {
    plan: () => (plan.length ? card('Plan for your next session', plan.map(([k, txt, href]) => `<a class="planrow" href="${href}"><span class="pill acc">${esc(k)}</span><span>${txt}</span></a>`).join('')) : ''),
    today: () => `<section class="card hero"><h2>${esc(label)}</h2>
      <div class="row" style="align-items:flex-end">
        <div><div class="big ${wt.cls}">${t ? record(t) : '–'}</div><div class="muted small">wins–losses</div></div>
        <div style="text-align:right"><div class="big">${t ? pct(t.wr) : '–'}</div><div class="muted small">win rate${t && t.n < 5 ? ' (few games)' : ''}</div></div>
      </div>
      <p class="insight" style="margin:14px 0 0">${delta === null ? 'Trophy change can\'t be measured for this day yet.' : `Season trophies <b class="${delta >= 0 ? 'good' : 'bad'}">${delta >= 0 ? '+' : ''}${delta}</b> over ${plural(dayCurve.length, 'game')}.`}</p>
      ${spark(series)}<a class="small" href="#/day/${day}">See ${day === today ? 'today\'s' : 'that day\'s'} games ›</a></section>`,
    stats: () => `<div class="stats three">
      <a class="stat" href="#/projector"><div class="k">Trophies</div><div class="v">${sc.trophies ? sc.trophies.toLocaleString() : '–'}</div><div class="s">${pj ? `${pj.perDay >= 0 ? '+' : ''}${pj.perDay}/day` : '&nbsp;'}</div></a>
      <a class="stat" href="#/collection"><div class="k">Collection</div><div class="v">${sc.collectionLevel?.toLocaleString?.() ?? "–"}</div><div class="s">level</div></a>
      <a class="stat" href="#/matches"><div class="k">Games</div><div class="v">${data.counts.solo}</div><div class="s">analysed</div></a></div>`,
    form: () => card('Form', `<p class="insight" style="margin:0">Last ${plural(recent.length, 'game')} · <b>${esc(streakTxt)}</b></p>${dots(recent)}`),
    goals: () => (gs.length ? card('Goals', `<div class="goalrow">${gs.slice(0, 4).map((g) => { const p = progress(g, curve, tz); return `<a href="#/goals" class="gmini"><span class="ring ${p.done ? 'done' : ''}" style="--p:${p.pct}" data-t="${p.v}/${g.target}"></span><span class="s">${esc({ wins: 'Wins', games: 'Games', streak: 'Streak', trophies: 'Trophies' }[g.kind])} · ${g.period === 'day' ? 'today' : 'week'}</span></a>`; }).join('')}</div>`) : ''),
    tilt: () => tiltCard(data),
    actions: () => card('Do this next', actionList(data.actions, 3) + ((data.actions || []).length > 3 ? '<a class="btn ghost" href="#/insights">See all actions</a>' : '')),
    habit: () => (hb ? card('Habit to work on', `<div style="display:flex;gap:12px;align-items:center"><span class="grade ${hb.grade === 'C' ? 'warn' : 'bad'}">${esc(hb.grade)}</span><div><b>${esc(hb.title)}</b><p class="small muted" style="margin:2px 0 0">${esc(hb.impact)}</p></div></div><a class="small" href="#/habits">See all habits ›</a>`) : ''),
    problem: () => card('Biggest problem right now', top
      ? `<p class="insight">Opponents with <a class="clink" href="#/card/${encodeURIComponent(top.name)}"><b>${esc(top.name)}</b></a>: you win <b class="bad">${top.w} of ${top.n}</b> (${pct(top.wr)}, plausible range ${range(top)}).</p><span class="pill ${top.label === 'hard counter' ? 'bad' : 'warn'}">${esc(top.label)} · ${plural(top.n, 'game')}</span>${top.label === 'early warning' ? '<p class="muted small" style="margin-top:8px">Small sample: with many cards checked, some look bad by chance. It becomes a hard counter at 15+ games.</p>' : ''}`
      : `<p class="muted" style="margin:0">No confirmed hard counter yet. A card needs at least ${plural(data.matchups?.minRankGames ?? 8, 'game')} and a clearly low range before it is called one.</p>`),
    week: () => weeklyCard(data.weekly),
    damage: () => (data.damage?.avgDealt !== undefined ? card('Tower damage', `<p class="insight">You deal <b class="${data.damage.avgShare >= 0.55 ? 'good' : data.damage.avgShare <= 0.45 ? 'bad' : ''}">${pct(data.damage.avgShare)}</b> of all tower damage: about ${data.damage.avgDealt.toLocaleString('en-US')} dealt vs ${data.damage.avgTaken.toLocaleString('en-US')} taken per game.</p><a class="small" href="#/damage">See the damage breakdown ›</a>`) : ''),
    badge: () => (nb ? card('Next badge', `<div style="display:flex;gap:12px;align-items:center"><span class="ring" style="--p:${Math.floor((nb.v / nb.goal) * 100)}" data-t="${Math.floor((nb.v / nb.goal) * 100)}%"></span><div><b>${esc(nb.name)}</b><p class="small muted" style="margin:2px 0 0">${esc(nb.desc)} · ${nb.v.toLocaleString()} / ${nb.goal.toLocaleString()}</p></div></div><a class="small" href="#/badges">All badges ›</a>`) : ''),
    board: () => boardHome(data.board),
    train: () => { const tp = trainState(); return card('Daily training puzzle', `<p class="insight" style="margin:0 0 10px">${tp.done !== undefined ? `Done today (${Math.round(tp.done * 100)}%). Streak: <b>${tp.streak} ${tp.streak === 1 ? 'day' : 'days'}</b>.` : `5 quick questions on counting their elixir and cycle.${tp.streak ? ` Keep your <b>${tp.streak}-day</b> streak going.` : ''}`}</p><a class="btn${tp.done !== undefined ? ' ghost' : ''}" href="#/train">${tp.done !== undefined ? 'Open Train' : 'Start today\'s puzzle'}</a>`); },
    jump: () => `<div class="group">Jump to</div><div class="menu">${['playbook', 'habits', 'upgrades', 'sessions'].map((k) => ALL.find((x) => x[0] === k)).filter(Boolean).map(tileLink).join('')}</div>`,
  };
  const L = layout();
  const editor = EDIT ? card('Customise Home', `<p class="small muted">Show, hide and reorder the sections. Saved on this phone.</p><div id="home-edit">${L.map((x, i) => `<div class="edrow"><button type="button" class="tgl ${x.on ? 'on' : ''}" data-k="${x.k}" data-a="toggle" aria-label="${x.on ? 'Hide' : 'Show'}"></button><span>${esc(SECTIONS.find(([k]) => k === x.k)[1])}</span><button type="button" class="ghost sm" data-k="${x.k}" data-a="up" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button><button type="button" class="ghost sm" data-k="${x.k}" data-a="down" ${i === L.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button></div>`).join('')}</div><button type="button" class="ghost" id="home-reset">Reset to default</button>`) : '';
  return `
    <h1>${hello}</h1>
    <p class="muted small">${data.scope ? `${esc(data.scope.name)} games${data.scope.ranked && data.scope.other ? ` · ${plural(data.scope.other, 'other-mode game')} tracked separately` : ''}` : ''}</p>${fresh}
    ${source === 'sample' ? '' : whatsNew()}${editor}
    ${L.filter((x) => x.on).map((x) => S[x.k]()).join('\n')}
    <button type="button" class="ghost" id="home-cust">${EDIT ? 'Done customising' : 'Customise Home'}</button>
  `;
}
