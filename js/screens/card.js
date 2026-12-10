// Card page: everything the app knows about one card: playing it, playing against it, its level, and recent games.
import { card, esc, pct, range, record, rangeBar, plural, cardImg, prettyDate, back, info } from '../ui.js';

let TZ = 'America/New_York';
const res = (m) => `<a class="mrow" href="#/match/${encodeURIComponent(m.id)}"><b class="${m.result === 'win' ? 'good' : m.result === 'loss' ? 'bad' : 'warn'}" style="min-width:58px">${m.result === 'win' ? 'Win' : m.result === 'loss' ? 'Loss' : 'Draw'} ${m.score?.[0]}–${m.score?.[1]}</b><span class="muted small">vs ${esc(m.opp?.arch || '')}</span><span class="muted small">${esc(prettyDate(m.t, TZ))}</span></a>`;

function line(label, t, extra = '') {
  if (!t || !t.n) return `<div class="crow"><div class="top"><b>${label}</b><span class="muted small">no games</span></div></div>`;
  return `<div class="crow"><div class="top"><b>${label}</b><span class="small">${record(t)} · ${pct(t.wr)} <span class="muted">(${t.n})</span></span></div>${rangeBar(t)}<p class="muted small" style="margin:0">range ${range(t)}${extra}</p></div>`;
}

export function render({ data, arg }) {
  const name = arg || '';
  const icons = data.icons || {}, tz = data.tz; TZ = tz;
  const mine = (data.decks?.byCard || []).find((c) => c.name === name);
  const vs = data.matchups?.allOppCards?.[name];
  const lvl = (data.collection?.cards || []).find((c) => c.name === name);
  const meta = (data.meta?.cards || []).find((c) => c.name === name);
  const label = (data.matchups?.counters || []).find((c) => c.name === name)?.label;
  const ms = data.matches || [];
  const withIt = ms.filter((m) => (m.me?.cards || []).some((c) => c.n === name)), vsIt = ms.filter((m) => (m.opp?.cards || []).some((c) => c.n === name));
  const decks = (data.decks?.decks || []).filter((d) => d.cards.includes(name)).sort((a, b) => b.n - a.n).slice(0, 3);
  const cost = icons[name]?.c;
  if (!mine && !vs && !lvl && !meta && !withIt.length && !vsIt.length) return `${back('#/more', 'Back')}<h1>${esc(name)}</h1>${card('', '<p class="muted">This card does not appear in your saved games yet.</p>')}`;
  const total = data.counts?.solo || 0;
  const recent = (list) => list.slice(0, 6).map(res).join('') || '<p class="muted small">None in your recent games.</p>';
  return `${back('#/more', 'Back')}
    <section class="card hero"><div style="display:flex;gap:16px;align-items:center">${cardImg(name, icons, '', 'ci xl')}<div><h1 style="margin:0">${esc(name)}</h1>
      <p class="muted small" style="margin:4px 0 0">${cost !== undefined ? `${cost} elixir · ` : ''}${lvl ? `your level ${lvl.level}${lvl.maxed ? ' (max)' : ''}` : 'not in your collection data'}${lvl?.maxEvo ? ` · Evo ${lvl.evo ? 'unlocked' : 'locked'}` : ''}</p>
      ${label ? `<span class="pill ${label === 'hard counter' ? 'bad' : label === 'early warning' || label === 'leaning against me' ? 'warn' : 'good'}" style="margin-top:8px">${esc(label)}</span>` : ''}</div></div></section>
    <div class="stats">
      <div class="stat"><div class="k">You play it</div><div class="v">${mine ? plural(mine.n, 'game') : '–'}</div><div class="s">${mine && total ? `${pct(mine.n / total)} of your games` : 'not in your decks'}</div></div>
      <div class="stat"><div class="k">Opponents bring it</div><div class="v">${meta ? pct(meta.share) : vs && total ? pct(vs.n / total) : '–'}</div><div class="s">${meta ? `of decks you face · ${esc(meta.trend)}` : vs ? `of your games (${vs.n})` : 'not seen yet'}</div></div>
    </div>
    ${card('Results', (mine ? line('When you play it', mine, mine && typeof mine.vsOverall === 'number' ? ` · ${mine.vsOverall >= 0 ? '+' : ''}${Math.round(mine.vsOverall * 100)} pts vs your overall` : '') : '') + line('When they play it', vs))}
    ${lvl ? card('Level', `<div class="kv"><span>Your level</span><b>${lvl.level}${lvl.maxed ? ' (max)' : ''}</b></div>${lvl.oppN ? `<div class="kv"><span>Opponent copies you out-level</span><b>${pct(lvl.pct)} of ${lvl.oppN}</b></div>` : ''}${!lvl.maxed && lvl.need ? `<div class="kv"><span>Cards toward next level</span><b>${lvl.have} / ${lvl.need}</b></div>` : ''}`) : ''}
    ${decks.length ? card('Your decks with it', decks.map((d) => `<div class="kv"><span>${esc(d.archetype)}</span><span>${record(d)} · ${pct(d.wr)} <span class="muted">(${d.n})</span></span></div>`).join('')) : ''}
    ${card('Recent games with it', recent(withIt))}${card('Recent games against it', recent(vsIt))}
    ${info('"When they play it" counts every game where the opponent\'s deck had this card, whether or not it decided the game. Ranges show what the true win rate could plausibly be with this many games.')}`;
}
