// A deck drawn like the in-game deck screen: 4 x 2 tiles, picture, level, and an Evo/Hero tag.
// cards: [{ n: name, l: levels below max or null, f: 'Evo' | 'Hero' | 'Evo+Hero' | '' }]
// Each tile opens that card's page. With { copy: true } and card ids known, adds the game's own "copy deck" link.
import { esc, cardImg } from './ui.js';

const TOP = 16; // every card tops out at level 16 in the game's own numbering
const rank = (c) => (c.f ? 0 : 1);
export const cardHref = (name) => `#/card/${encodeURIComponent(name)}`;

/** The game's copy-deck link (opens Clash Royale). Needs every card's id; forms (Evo/Hero) are not part of the link. */
export function copyLink(names, icons) {
  const ids = names.map((n) => icons?.[n]?.i);
  return ids.length === 8 && ids.every((i) => Number.isInteger(i)) ? `https://link.clashroyale.com/deck/en?deck=${ids.join(';')}` : null;
}

export function deckGrid(cards, icons, { copy = false } = {}) {
  const list = [...(cards || [])].sort((a, b) => rank(a) - rank(b)); // Evo/Hero cards first, like the evo slots
  const link = copy ? copyLink(list.map((c) => c.n), icons) : null;
  return `<div class="dk">${list.map((c) => `<a class="tile" href="${cardHref(c.n)}" aria-label="${esc(c.n)}">
    ${c.f ? `<span class="tf f-${esc(c.f.replace('+', ''))}">${esc(c.f.replace('+', ' + '))}</span>` : ''}
    ${cardImg(c.n, icons, c.f || '', 'ci tl') || '<span class="tl ph"></span>'}
    <span class="tn">${esc(c.n)}</span>
    ${typeof c.l === 'number' ? `<span class="lv">${c.l === 0 ? 'MAX' : 'Lv ' + (TOP - c.l)}</span>` : ''}</a>`).join('')}</div>${link ? `<a class="btn ghost sm copydeck" href="${esc(link)}" target="_blank" rel="noopener">Copy deck to Clash Royale</a>${list.some((c) => c.f) ? '<p class="muted small" style="margin:6px 0 0">The game\'s link carries cards and order, not Evo/Hero forms: check those after copying.</p>' : ''}` : ''}`;
}
