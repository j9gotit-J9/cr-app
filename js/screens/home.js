// Home: today's (or last session's) summary, form, trophies, collection level, top problem.
import { actionList } from './insights.js';
import { card, dots, spark, pct, range, record, tone, esc, dayKey, prettyDate, notEnough, trophyDay, seasonValue } from '../ui.js';

export function render({ data }) {
  const r = data.results, tz = data.tz, curve = r.curve || [];
  if (!curve.length) return `<h1>Home</h1>${card('', notEnough('your first matches') + `<p class="small muted">Matches are collected automatically every 30 minutes.</p>`)}`;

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

  return `
    <h1>Home</h1>
    ${data.scope ? `<p class="muted small" style="margin:-6px 2px 10px">${esc(data.scope.name)} games only${data.scope.ranked && data.scope.other ? ` · ${data.scope.other} other-mode games tracked separately` : ''}</p>` : ''}
    ${card(label, `
      <div class="row">
        <div><div class="big ${wt.cls}">${t ? record(t) : '–'}</div><div class="muted small">wins–losses</div></div>
        <div><div class="big">${t ? pct(t.wr) : '–'}</div><div class="muted small">win rate${t && t.n < 5 ? ' (few games)' : ''}</div></div>
      </div>
      <p class="insight" style="margin-top:12px">${delta === null ? 'Trophy change can\'t be measured for this day yet: the app needs two readings, and it started saving them recently.' : `Season trophies <b class="${delta >= 0 ? 'good' : 'bad'}">${delta >= 0 ? '+' : ''}${delta}</b> over ${dayCurve.length} games.`}</p>
      ${spark(series)}
    `)}
    ${card('Form', `
      <p class="insight">Last ${recent.length} games · <b>${esc(streakTxt)}</b></p>${dots(recent)}
    `)}
    <div class="row">
      ${card('Collection level', `<div class="mid">${sc.collectionLevel ?? '–'}</div><div class="muted small">${sc.trophies ? sc.trophies.toLocaleString() + ' trophies' : ''}</div>`)}
      ${card('Matches saved', `<div class="mid">${data.counts.solo}</div><div class="muted small">1v1 games analyzed</div>`)}
    </div>
    ${card('Biggest problem right now', top
      ? `<p class="insight">Opponents with <b>${esc(top.name)}</b>: you win <b class="bad">${top.w} of ${top.n}</b> (${pct(top.wr)}, plausible range ${range(top)}).</p><span class="pill ${top.label === 'hard counter' ? 'bad' : 'warn'}">${esc(top.label)} · ${top.n} games</span>${top.label === 'early warning' ? '<p class="muted small" style="margin-top:8px">Small sample: with many cards checked, some look bad by chance. It becomes a hard counter at 15+ games.</p>' : ''}`
      : `<p class="muted">No confirmed hard counter yet. A card needs at least ${data.matchups?.minRankGames ?? 8} games and a clearly low range before it is called one.</p>`)}
    ${card('Do this next', actionList(data.actions, 3) + ((data.actions || []).length > 3 ? '<a class="btn ghost" href="#/insights">See all actions</a>' : ''))}
  `;
}
