// "More" menu plus placeholders for screens built in the next steps.
// Each placeholder already shows what data it will use, so nothing is a blank page.
import { card, esc } from '../ui.js';

const SCREENS = {
  matches: ['Matches', 'Every saved game with a plain-language report of what likely decided it.'],
  matchups: ['Matchups', 'Your win rate against opponent cards, evo/hero forms and deck types.'],
  decks: ['Decks', 'Win rate per deck, per card, and card-pair synergy.'],
  collection: ['Collection', 'Card levels against players at your trophy range, and your progress over time.'],
  trends: ['Trends', 'Trophy journey, best and worst hours, tilt check.'],
  season: ['Season', 'League standing, last season, and a goal with a rough pace.'],
  meta: ['Meta', 'What opponents at your trophy range are playing, and whether it is shifting.'],
  swap: ['Swap tester', 'Take a card out, put another in, and see what your own games say.'],
  war: ['Clan war', 'Your decks and fame in river race, and how your clan is doing.'],
  insights: ['Insights', 'The ranked "Do this next" list.'],
};

export function render({ route, data }) {
  if (route === 'more') {
    return `<h1>More</h1>${card('', `<div class="list">
      ${['season', 'collection', 'meta', 'trends', 'swap', 'war', 'insights'].map((k) => `<a href="#/${k}"><span>${SCREENS[k][0]}</span><span class="chev">›</span></a>`).join('')}
      <a href="#/settings"><span>Settings</span><span class="chev">›</span></a></div>`)}`;
  }
  const [title, blurb] = SCREENS[route] || ['Screen', ''];
  return `<h1>${esc(title)}</h1>${card('Coming in the next step', `<p>${esc(blurb)}</p><p class="muted small">Based on ${data.counts.solo} saved 1v1 games.</p>`)}`;
}
