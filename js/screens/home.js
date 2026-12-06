// Home: today's (or last session's) summary, form, trophies, collection level, top problem.
import { card, dots, spark, pct, range, record, tone, esc, dayKey, prettyDate, notEnough } from '../ui.js';

export function render({ data }) {
  const r = data.results, tz = data.tz, curve = r.curve || [];
  if (!curve.length) return `<h1>Home</h1>${card('', notEnough('your first matches') + `<p class="small muted">Matches are collected automatically every 30 minutes.</p>`)}`;

  const today = dayKey(new Date().toISOString(), tz);
  const lastDay = dayKey(curve[curve.length - 1].t, tz);
  const day = curve.some((c) => dayKey(c.t, tz) === today) ? today : lastDay;
  const label = day === today ? 'Today' : `Last played · ${prettyDate(curve[curve.length - 1].t, tz)}`;
  const t = r.byDay[day];
  const dayCurve = curve.filter((c) => dayKey(c.t, tz) === day);
  const tr = dayCurve.map((c) => c.trophies).filter((x) => x !== null);
  const delta = tr.length >= 2 ? tr[tr.length - 1] - tr[0] : null;
  const wt = t ? tone(t.wr, t.n, 5) : { cls: '', word: '' };

  const recent = curve.slice(-12).map((c) => c.result);
  const s = r.streaks.current;
  const streakTxt = s > 0 ? `${s}-win streak` : s < 0 ? `${-s}-loss streak` : 'no streak';
  const sc = data.latest?.scalars || {};
  const top = (data.matchups?.counters || []).find((c) => c.label === 'hard counter');

  return `
    <h1>Home</h1>
    ${card(label, `
      <div class="row">
        <div><div class="big ${wt.cls}">${t ? record(t) : '–'}</div><div class="muted small">wins–losses</div></div>
        <div><div class="big">${t ? pct(t.wr) : '–'}</div><div class="muted small">win rate${t && t.n < 5 ? ' (few games)' : ''}</div></div>
      </div>
      <p class="insight" style="margin-top:12px">${delta === null ? 'Trophy change not available for this day.' : `Trophies <b class="${delta >= 0 ? 'good' : 'bad'}">${delta >= 0 ? '+' : ''}${delta}</b> over ${dayCurve.length} games.`}</p>
      ${spark(curve.slice(-60).map((c) => c.trophies))}
    `)}
    ${card('Form', `
      <p class="insight">Last ${recent.length} games · <b>${esc(streakTxt)}</b></p>${dots(recent)}
    `)}
    <div class="row">
      ${card('Collection level', `<div class="mid">${sc.collectionLevel ?? '–'}</div><div class="muted small">${sc.trophies ? sc.trophies.toLocaleString() + ' trophies' : ''}</div>`)}
      ${card('Matches saved', `<div class="mid">${data.counts.solo}</div><div class="muted small">1v1 games analyzed</div>`)}
    </div>
    ${card('Biggest problem right now', top
      ? `<p class="insight">Opponents with <b>${esc(top.name)}</b>: you win <b class="bad">${top.w} of ${top.n}</b> (${pct(top.wr)}, plausible range ${range(top)}).</p><span class="pill bad">hard counter · ${top.n} games</span>`
      : `<p class="muted">No confirmed hard counter yet. A card needs at least ${data.matchups?.minRankGames ?? 8} games and a clearly low range before it is called one.</p>`)}
    ${card('Do this next', `<p class="muted">Ranked, concrete actions arrive in a later step. They will always show how many games they rest on.</p>`)}
  `;
}
