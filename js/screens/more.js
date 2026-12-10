// "More" menu: every screen that is not in the bottom bar, grouped by what you are trying to do.
import { GROUPS, tileLink, icon } from '../nav.js';

export function render() {
  return `<h1>More</h1><p class="muted small">Everything the app can show you, grouped by what you want to do.</p>
    ${GROUPS.map(([name, items]) => `<div class="group">${name}</div><div class="menu">${items.map(tileLink).join('')}</div>`).join('')}
    <div class="menu"><a class="mtile" href="#/settings"><span class="ic">${icon('gear')}</span><b>Settings</b><span class="s">Sign in, look and feel, backup</span></a></div>`;
}
