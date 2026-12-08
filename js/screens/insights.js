// Insights: the full "Do this next" list. Home shows the top three using the same renderer.
import { card, esc, plural } from '../ui.js';

const PILL = { strong: 'good', moderate: '', early: 'warn' };
const MEANING = { strong: 'Strong: 30+ games and the range clearly supports it.', moderate: 'Moderate: the range supports it, with a smaller sample.', early: 'Early: a visible gap that more games must confirm.' };

export function actionList(actions, limit = 99) {
  const list = (actions || []).slice(0, limit);
  if (!list.length) return '<p class="muted">Not enough data yet. Actions appear once a pattern has at least 8 games behind it, and each one shows how many games it rests on.</p>';
  return list.map((a, i) => `<div class="crow"><div class="top"><b>${i + 1}. ${esc(a.title)}</b></div>
    <p class="small" style="margin:4px 0 6px">${esc(a.detail)}</p>
    <span class="pill ${PILL[a.confidence] || ''}">${esc(a.confidence)} · ${plural(a.n, 'game')}</span>
    ${a.link ? ` <a class="small" href="${esc(a.link)}" style="color:var(--accent);margin-left:6px">See the data ›</a>` : ''}</div>`).join('');
}

export function render({ data }) {
  return `<h1>Insights</h1>
    <p class="muted small" style="margin:-6px 2px 10px">Ranked by how sure the data is and how many games it affects.</p>
    ${card('Do this next', actionList(data.actions))}
    ${card('How to read the labels', `<p class="small">${Object.values(MEANING).map(esc).join('</p><p class="small">')}</p><p class="small muted">Rules, not guesses: every action is a fixed comparison of your own results. Nothing here predicts a single game.</p>`)}`;
}
