// A deck drawn like the in-game deck screen: 4 x 2 tiles, picture, level, and an Evo/Hero tag.
// cards: [{ n: name, l: levels below max or null, f: 'Evo' | 'Hero' | 'Evo+Hero' | '' }]
import { esc, cardImg } from './ui.js';

const TOP = 16; // every card tops out at level 16 in the game's own numbering
const rank = (c) => (c.f ? 0 : 1);

export function deckGrid(cards, icons) {
  const list = [...(cards || [])].sort((a, b) => rank(a) - rank(b)); // Evo/Hero cards first, like the evo slots
  return `<div class="dk">${list.map((c) => `<div class="tile">
    ${c.f ? `<span class="tf f-${esc(c.f.replace('+', ''))}">${esc(c.f.replace('+', ' + '))}</span>` : ''}
    ${cardImg(c.n, icons, c.f || '', 'ci tl') || '<span class="tl ph"></span>'}
    <span class="tn">${esc(c.n)}</span>
    ${typeof c.l === 'number' ? `<span class="lv">${c.l === 0 ? 'MAX' : 'Lv ' + (TOP - c.l)}</span>` : ''}</div>`).join('')}</div>`;
}
