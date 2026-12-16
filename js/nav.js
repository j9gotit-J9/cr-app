// One list of every screen, used by the More menu and the Home shortcuts. Icons are inline SVG paths (24x24, stroke).
const I = {
  book: 'M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10', clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  decks: 'M5 5h8v10H5zM11 9h8v10h-8z', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  flag: 'M6 3v18M6 4h11l-2 4 2 4H6', trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM6 5H3v2a3 3 0 0 0 3 3M18 5h3v2a3 3 0 0 1-3 3M12 13v4M8 20h8', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', bars: 'M5 20V10M12 20V4M19 20v-7', collect: 'M4 6h16M4 12h16M4 18h16', swap: 'M7 7h11l-3-3M17 17H6l3 3', shield: 'M12 3l8 3v6c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9V6z',
  grade: 'M4 4h16v16H4zM8 15l2.5-6 2.5 6M9 13h3M15 10v4M13 12h4', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', medal: 'M12 13a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM8 3h8l-2 8h-4z', up: 'M12 19V5M5 12l7-7 7 7', check: 'M4 12l5 5L20 6', clan: 'M4 21V9l8-6 8 6v12M9 21v-6h6v6',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7M18 14a6 6 0 0 1 4 5.6V21',
  brain: 'M9 4a3 3 0 0 0-3 3v1a3 3 0 0 0-2 5 3 3 0 0 0 2 4 3 3 0 0 0 5 2V4.5A2.5 2.5 0 0 0 9 4zM15 4a3 3 0 0 1 3 3v1a3 3 0 0 1 2 5 3 3 0 0 1-2 4 3 3 0 0 1-5 2V4.5A2.5 2.5 0 0 1 15 4z',
  quiz: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', note: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5', cam: 'M3 7h11v10H3zM14 11l7-4v10l-7-4', gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1', gift: 'M4 9h16v4H4zM6 13v8h12v-8M12 9v12M12 9c-2-4-6-3-5 0 .5 1.5 3 1 5 0zM12 9c2-4 6-3 5 0-.5 1.5-3 1-5 0z',
};
export const icon = (k) => `<svg viewBox="0 0 24 24"><path d="${I[k]}"/></svg>`;
export const GROUPS = [
  ['With friends', [
    ['board', 'Friends board', 'Today, this week and the weekly competition', 'trophy'], ['friends', 'Friends', 'Invite friends and manage who is in', 'users']]],
  ['Improve your play', [
    ['train', 'Train', 'Learn elixir and cycle counting', 'brain'], ['playbook', 'Playbook', 'A plan for each deck type you face', 'book'], ['timing', 'Timing', 'When you play your best', 'clock'],
    ['decklab', 'Deck lab', 'Which of your decks and cards work', 'decks'], ['scout', 'Scout', 'Your record vs the deck type you face', 'eye'],
    ['habits', 'Habits', 'Your play habits graded A to F', 'grade'], ['upgrades', 'Upgrades', 'Which card to level next', 'up'],
    ['deckcheck', 'Deck check', 'Paste a deck, see your history', 'check'], ['damage', 'Damage', 'Tower damage dealt and taken', 'bolt'],
    ['insights', 'Insights', 'Ranked actions to take next', 'target'], ['sessions', 'Sessions', 'Your sessions and a stop rule', 'layers']]],
  ['Progress and goals', [
    ['projector', 'Projector', 'When you reach a trophy target', 'trend'], ['goals', 'Goals', 'Your own targets and progress', 'flag'],
    ['season', 'Season', 'Where this season stands', 'trophy'], ['records', 'Records', 'Streaks, best and worst days', 'star'],
    ['trends', 'Trends', 'How your results move over time', 'bars'], ['calendar', 'Calendar', 'Every day you played', 'cal'],
    ['badges', 'Badges', 'Milestones you have earned', 'medal'], ['recap', 'Recap', 'A shareable summary of your season', 'gift']]],
  ['Library and tools', [
    ['journal', 'Journal', 'Your tags and notes on matches', 'note'], ['collection', 'Collection', 'Levels and closest upgrades', 'collect'],
    ['meta', 'Meta', 'The decks you face most', 'shield'], ['swap', 'Swap tester', 'What a card change would do', 'swap'],
    ['war', 'Clan hub', 'River race and participation', 'clan'], ['lab', 'Replay lab', 'Analyse a screen recording', 'cam'], ['trivia', 'Trivia', 'Test your Clash Royale knowledge', 'quiz']]],
];
export const ALL = GROUPS.flatMap(([, items]) => items);
export const tileLink = ([k, name, sub, ic]) => `<a class="mtile" href="#/${k}"><span class="ic">${icon(ic)}</span><b>${name}</b><span class="s">${sub}</span></a>`;
export const settingsIcon = icon('gear');
