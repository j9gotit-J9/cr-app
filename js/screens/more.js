// "More" menu: search across screens, cards and deck types, then every screen grouped by what you want to do.
import { GROUPS, ALL, tileLink, icon } from '../nav.js';
import { esc, cardImg } from '../ui.js';

let D = null;
export function searchIndex(data) {
  const cards = [...new Set([...(data.decks?.byCard || []).map((c) => c.name), ...Object.keys(data.matchups?.allOppCards || {}), ...(data.collection?.cards || []).map((c) => c.name)])].sort();
  const archs = (data.playbook?.rows || []).map((r) => r.arch);
  return [...ALL.map(([k, name, sub]) => ({ kind: 'Screen', label: name, sub, href: `#/${k}` })),
    ...cards.map((n) => ({ kind: 'Card', label: n, href: `#/card/${encodeURIComponent(n)}`, card: n })),
    ...archs.map((a) => ({ kind: 'Deck type', label: a, sub: 'Playbook', href: `#/playbook/${encodeURIComponent(a)}` }))];
}
export function search(index, q) {
  const s = q.trim().toLowerCase(); if (!s) return [];
  const score = (x) => { const l = x.label.toLowerCase(); return l === s ? 0 : l.startsWith(s) ? 1 : l.split(/\s+/).some((w) => w.startsWith(s)) ? 2 : l.includes(s) ? 3 : (x.sub || '').toLowerCase().includes(s) ? 4 : 9; };
  return index.map((x) => [score(x), x]).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0] || a[1].label.localeCompare(b[1].label)).slice(0, 12).map(([, x]) => x);
}

export function bind() {
  const box = document.getElementById('srch'), out = document.getElementById('srch-out'), menu = document.getElementById('menu-all'); if (!box) return;
  const idx = searchIndex(D || {});
  box.addEventListener('input', () => {
    const r = search(idx, box.value); menu.hidden = !!box.value.trim();
    out.innerHTML = !box.value.trim() ? '' : r.length ? `<div class="card"><div class="list">${r.map((x) => `<a href="${x.href}"><span style="display:flex;align-items:center;gap:10px">${x.card ? cardImg(x.card, D?.icons || {}, '', 'ci') : ''}<span><b>${esc(x.label)}</b><br><span class="muted small">${esc(x.kind)}${x.sub ? ' · ' + esc(x.sub) : ''}</span></span></span><span class="chev">›</span></a>`).join('')}</div></div>` : `<div class="card"><div class="empty"><b>Nothing found</b>Try a card name, a deck type like "Hog", or a screen.</div></div>`;
  });
}

export function render({ data } = {}) {
  D = data;
  return `<h1>More</h1><input id="srch" class="search" type="search" placeholder="Search cards, deck types, screens" autocomplete="off" aria-label="Search">
    <div id="srch-out"></div><div id="menu-all">
    ${GROUPS.map(([name, items]) => `<div class="group">${name}</div><div class="menu">${items.map(tileLink).join('')}</div>`).join('')}
    <div class="menu"><a class="mtile" href="#/settings"><span class="ic">${icon('gear')}</span><b>Settings</b><span class="s">Sign in, look and feel, backup</span></a></div></div>`;
}
