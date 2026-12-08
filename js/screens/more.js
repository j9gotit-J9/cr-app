// "More" menu: links to every screen that is not in the bottom tab bar.
import { card } from '../ui.js';

const ITEMS = [['lab', 'Replay lab'], ['scout', 'Scout'], ['season', 'Season'], ['collection', 'Collection'], ['meta', 'Meta'], ['trends', 'Trends'], ['damage', 'Damage'], ['records', 'Records'], ['swap', 'Swap tester'], ['war', 'Clan war'], ['insights', 'Insights']];

export function render() {
  return `<h1>More</h1>${card('', `<div class="list">
    ${ITEMS.map(([k, name]) => `<a href="#/${k}"><span>${name}</span><span class="chev">›</span></a>`).join('')}
    <a href="#/settings"><span>Settings</span><span class="chev">›</span></a></div>`)}`;
}
