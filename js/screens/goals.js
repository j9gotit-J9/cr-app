// Goals: targets you set yourself, checked against your saved games. Stored on this phone only.
import { card, esc, notEnough, plural, dayKey } from '../ui.js';
import { goals, setGoals } from '../local.js';

let D = null;
const KINDS = { wins: 'Win games', games: 'Play games', streak: 'Win in a row (best run)', trophies: 'Gain trophies' };
const W = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const mondayKey = (tz, now) => { const d = W.indexOf(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(now)); return dayKey(new Date(now - d * 86400000).toISOString(), tz); };

export function progress(g, curve, tz, now = new Date()) {
  const from = g.period === 'day' ? dayKey(now.toISOString(), tz) : mondayKey(tz, now);
  const rows = curve.filter((c) => dayKey(c.t, tz) >= from);
  let v = 0;
  if (g.kind === 'wins') v = rows.filter((c) => c.result === 'win').length;
  else if (g.kind === 'games') v = rows.length;
  else if (g.kind === 'streak') { let run = 0; for (const c of rows) { run = c.result === 'win' ? run + 1 : 0; v = Math.max(v, run); } }
  else { const t = rows.map((c) => c.trophies).filter((x) => typeof x === 'number'); const before = [...curve].reverse().find((c) => dayKey(c.t, tz) < from && typeof c.trophies === 'number'); const start = before ? before.trophies : t[0]; v = t.length ? Math.max(0, t[t.length - 1] - start) : 0; }
  return { v, pct: Math.min(100, Math.round((v / g.target) * 100)), done: v >= g.target };
}

function draw() {
  const list = document.getElementById('gl-list'); if (!list) return;
  const gs = goals(), curve = D.results?.curve || [];
  list.innerHTML = gs.length ? gs.map((g) => { const p = progress(g, curve, D.tz); return `<div class="card"><div style="display:flex;gap:14px;align-items:center"><div class="ring ${p.done ? 'done' : ''}" style="--p:${p.pct}" data-t="${p.pct}%"></div><div style="flex:1"><b>${esc(KINDS[g.kind])}: ${g.target}</b><div class="muted small">${g.period === 'day' ? 'Today' : 'This week'} · ${p.v} of ${g.target}${p.done ? ' · done' : ''}</div></div><button class="ghost sm" data-del="${esc(g.id)}" aria-label="Delete goal">Delete</button></div></div>`; }).join('') : `<div class="card"><div class="empty"><b>No goals yet</b>Add one below. Progress updates every time the app loads your games.</div></div>`;
}

export function bind() {
  draw();
  document.getElementById('gl-add')?.addEventListener('click', () => {
    const t = Number(document.getElementById('gl-target').value); if (!(t > 0)) return;
    setGoals([...goals(), { id: String(Date.now()), kind: document.getElementById('gl-kind').value, period: document.getElementById('gl-period').value, target: Math.round(t) }]); draw();
  });
  document.getElementById('gl-list')?.addEventListener('click', (e) => { const b = e.target.closest('[data-del]'); if (b) { setGoals(goals().filter((g) => g.id !== b.dataset.del)); draw(); } });
}

export function render({ data }) {
  D = data;
  if (!data.results?.curve?.length) return `<h1>Goals</h1>${card('', notEnough('goals'))}`;
  return `<h1>Goals</h1><p class="muted small">Targets you set yourself. Kept on this phone.</p><div id="gl-list"></div>
    ${card('New goal', `<label for="gl-kind" style="margin-top:0">I want to</label><select id="gl-kind">${Object.entries(KINDS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>
      <div class="row"><div><label for="gl-target">Target</label><input id="gl-target" type="number" inputmode="numeric" value="10"></div><div><label for="gl-period">Over</label><select id="gl-period"><option value="week">This week</option><option value="day">Today</option></select></div></div>
      <button type="button" id="gl-add">Add goal</button>`)}`;
}
