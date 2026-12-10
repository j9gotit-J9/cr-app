// Trivia: four-choice questions about cards, game rules and your own stats. Card questions come from the official
// card list, so they stay correct when the game changes.
import { card } from '../ui.js';
import { mountTrivia, score } from '../trivia.js';

let D = null;
export function render({ data }) {
  D = data; const s = score();
  return `<h1>Trivia</h1><p class="muted small">Card questions are built from the official card list, so they update when the game does.${s.asked ? ` You have ${s.right} of ${s.asked} right so far.` : ''}</p>
    <section class="card hero" id="tv"></section>
    <button type="button" class="ghost" id="tv-reset">Reset my score</button>`;
}
export function bind() {
  const el = document.getElementById('tv'); if (!el) return;
  const t = mountTrivia(el, D);
  document.getElementById('tv-reset')?.addEventListener('click', () => { try { localStorage.removeItem('cr-trivia-score'); } catch { /* ignore */ } t.redraw(); });
}
