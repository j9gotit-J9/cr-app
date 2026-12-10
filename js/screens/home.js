import { loadSettings } from '../data.js';
import { ALL, tileLink } from '../nav.js';
// Home: today's (or last session's) summary, form, trophies, collection level, top problem.
import { actionList } from './insights.js';
import { weeklyCard, bindWeekly } from './weekly.js';

let WEEK = null;
import { card, dots, spark, pct, range, record, tone, esc, dayKey, prettyDate, notEnough, trophyDay, seasonValue, plural } from '../ui.js';

const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

export function bind({ onUpdate }) { document.getElementById('upd-btn')?.addEventListener('click', onUpdate); bindWeekly(WEEK); }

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

  const canUpd = !!(loadSettings().repo && loadSettings().token);
  const fresh = source === 'sample' ? '' : `<div class="row" style="align-items:center;margin:-4px 2px 12px"><span class="muted small">Newest saved game: ${esc(ago(curve[curve.length - 1].t))}</span>${canUpd ? '<button class="ghost" id="upd-btn" style="width:auto;min-height:44px;margin:0;flex:none;padding:0 14px">Update now</button>' : ''}</div>`;
  const trophyNow = sc.trophies ? sc.trophies.toLocaleString() : '–';
  const pj = data.projector?.ready ? data.projector : null;
  const hello = (() => { const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hour12: false }).format(new Date())) % 24; return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; })();
  return `
    <h1>${hello}</h1>
    <p class="muted small">${data.scope ? `${esc(data.scope.name)} games${data.scope.ranked && data.scope.other ? ` · ${plural(data.scope.other, 'other-mode game')} tracked separately` : ''}` : ''}</p>${fresh}
    <section class="card hero"><h2>${esc(label)}</h2>
      <div class="row" style="align-items:flex-end">
        <div><div class="big ${wt.cls}">${t ? record(t) : '–'}</div><div class="muted small">wins–losses</div></div>
        <div style="text-align:right"><div class="big">${t ? pct(t.wr) : '–'}</div><div class="muted small">win rate${t && t.n < 5 ? ' (few games)' : ''}</div></div>
      </div>
      <p class="insight" style="margin:14px 0 0">${delta === null ? 'Trophy change can\'t be measured for this day yet.' : `Season trophies <b class="${delta >= 0 ? 'good' : 'bad'}">${delta >= 0 ? '+' : ''}${delta}</b> over ${plural(dayCurve.length, 'game')}.`}</p>
      ${spark(series)}
    </section>
    <div class="stats three">
      <div class="stat"><div class="k">Trophies</div><div class="v">${trophyNow}</div><div class="s">${pj ? `${pj.perDay >= 0 ? '+' : ''}${pj.perDay}/day` : ' '}</div></div>
      <div class="stat"><div class="k">Collection</div><div class="v">${sc.collectionLevel ?? '–'}</div><div class="s">level</div></div>
      <div class="stat"><div class="k">Games</div><div class="v">${data.counts.solo}</div><div class="s">analysed</div></div>
    </div>
    ${card('Form', `<p class="insight" style="margin:0">Last ${plural(recent.length, 'game')} · <b>${esc(streakTxt)}</b></p>${dots(recent)}`)}
    ${tiltCard(data)}
    ${card('Do this next', actionList(data.actions, 3) + ((data.actions || []).length > 3 ? '<a class="btn ghost" href="#/insights">See all actions</a>' : ''))}
    ${card('Biggest problem right now', top
      ? `<p class="insight">Opponents with <b>${esc(top.name)}</b>: you win <b class="bad">${top.w} of ${top.n}</b> (${pct(top.wr)}, plausible range ${range(top)}).</p><span class="pill ${top.label === 'hard counter' ? 'bad' : 'warn'}">${esc(top.label)} · ${plural(top.n, 'game')}</span>${top.label === 'early warning' ? '<p class="muted small" style="margin-top:8px">Small sample: with many cards checked, some look bad by chance. It becomes a hard counter at 15+ games.</p>' : ''}`
      : `<p class="muted" style="margin:0">No confirmed hard counter yet. A card needs at least ${plural(data.matchups?.minRankGames ?? 8, 'game')} and a clearly low range before it is called one.</p>`)}
    ${weeklyCard(data.weekly)}
    ${data.damage?.avgDealt !== undefined ? card('Tower damage', `<p class="insight">You deal <b class="${data.damage.avgShare >= 0.55 ? 'good' : data.damage.avgShare <= 0.45 ? 'bad' : ''}">${pct(data.damage.avgShare)}</b> of all tower damage: about ${data.damage.avgDealt.toLocaleString('en-US')} dealt vs ${data.damage.avgTaken.toLocaleString('en-US')} taken per game.</p><a class="small" href="#/damage">See the damage breakdown ›</a>`) : ''}
    <div class="group">Jump to</div><div class="menu">${['playbook', 'timing', 'decklab', 'projector'].map((k) => tileLink(ALL.find((x) => x[0] === k))).join('')}</div>
  `;
}
