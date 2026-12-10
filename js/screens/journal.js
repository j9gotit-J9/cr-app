// Journal: your own tags and notes on matches (add them from a match's page). Stored on this phone.
import { card, esc, notEnough, prettyDate } from '../ui.js';
import { journal, TAGS } from '../local.js';
import { downloadText } from '../export.js';

let D = null, FILTER = '';

export function bind() {
  document.getElementById('jr-tags')?.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; FILTER = FILTER === b.dataset.t ? '' : b.dataset.t; document.getElementById('app').innerHTML = render({ data: D }); bind(); });
  document.getElementById('jr-export')?.addEventListener('click', () => {
    const j = journal(), q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = Object.entries(j).map(([t, e]) => { const m = (D.matches || []).find((x) => x.t === t); return [t, m?.result, m ? `${m.score?.[0]}-${m.score?.[1]}` : '', m?.opp?.arch, e.tags.join(' | '), e.note].map(q).join(','); });
    downloadText('journal.csv', ['time,result,score,opponent_deck_type,tags,note', ...rows].join('\n') + '\n');
  });
}

export function render({ data }) {
  D = data;
  const j = journal(), items = Object.entries(j).map(([t, e]) => ({ t, e, m: (data.matches || []).find((x) => x.t === t) })).sort((a, b) => (a.t < b.t ? 1 : -1));
  if (!items.length) return `<h1>Journal</h1>${card('', `<div class="empty"><b>Nothing here yet</b>Open any match, then tag it or write a note. It shows up here, and you can filter by tag.</div><a class="btn" href="#/matches">Go to matches</a>`)}`;
  const counts = TAGS.map((t) => [t, items.filter((i) => i.e.tags.includes(t)).length]).filter(([, n]) => n);
  const shown = FILTER ? items.filter((i) => i.e.tags.includes(FILTER)) : items;
  return `<h1>Journal</h1><p class="muted small">${items.length} tagged or noted ${items.length === 1 ? 'match' : 'matches'}. Kept on this phone.</p>
    <div id="jr-tags" style="margin-bottom:12px">${counts.map(([t, n]) => `<button type="button" class="tag ${FILTER === t ? 'on' : ''}" data-t="${esc(t)}">${esc(t)} · ${n}</button>`).join('')}</div>
    ${shown.map(({ t, e, m }) => `<a class="card" href="#/match/${m ? encodeURIComponent(m.id) : ''}" style="display:block;text-decoration:none;color:var(--text)"><div style="display:flex;justify-content:space-between;gap:8px"><b class="${m?.result === 'win' ? 'good' : m?.result === 'loss' ? 'bad' : ''}">${m ? `${esc(m.result[0].toUpperCase() + m.result.slice(1))} ${m.score?.[0]}–${m.score?.[1]}` : 'Match'}</b><span class="muted small">${esc(prettyDate(t, data.tz))}</span></div>
      <div class="muted small">${m ? `vs ${esc(m.opp?.arch || '')}` : 'older than the saved list'}</div><div style="margin-top:6px">${e.tags.map((x) => `<span class="pill acc" style="margin-right:4px">${esc(x)}</span>`).join('')}</div>${e.note ? `<p class="small" style="margin:8px 0 0">${esc(e.note)}</p>` : ''}</a>`).join('')}
    <button type="button" class="ghost" id="jr-export">Download journal (CSV)</button>`;
}
