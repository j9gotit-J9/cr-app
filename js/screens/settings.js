// Settings: connect the app to the private data repo (once), or go back to sample data.
import { card, esc } from '../ui.js';
import { loadSettings } from '../data.js';

export function render({ data, source, note, error }) {
  const s = loadSettings();
  const status = source === 'sample'
    ? 'Showing <b>sample data</b> (not your real matches).'
    : source === 'cached' ? `Offline: showing the last saved copy. ${esc(note)}` : `Live data, generated ${esc(new Date(data.generated).toLocaleString())}.`;
  return `
    <h1>Settings</h1>
    ${error ? `<div class="banner err">${esc(error)}</div>` : ''}
    ${card('Data', `<p>${status}</p><p class="muted small">${data.counts.battles} matches stored · ${data.counts.snapshots} collection snapshots.</p>`)}
    ${card('Connect your data', `
      <p class="muted small">Entered once, saved only on this phone. The token needs read-only access to one repo.</p>
      <form id="conn" autocomplete="off">
        <label for="repo">Repo (owner/name)</label>
        <input id="repo" type="text" inputmode="url" autocapitalize="off" autocorrect="off" value="${esc(s.repo || '')}" placeholder="owner/repo">
        <label for="token">GitHub token (read-only)</label>
        <input id="token" type="password" autocapitalize="off" value="${esc(s.token || '')}" placeholder="github_pat_…">
        <label for="pw">Data password</label>
        <input id="pw" type="password" autocapitalize="off" value="${esc(s.password || '')}" placeholder="the password you chose">
        <button type="submit">Save and load</button>
        <button type="button" class="ghost" id="sample">Use sample data</button>
      </form>`)}
    ${card('Let the app update itself', `<p class="small">WHY: GitHub's own timer has not been starting updates, so the app starts one when you open it (or tap <b>Update now</b> on Home). That needs one extra permission on your token. The token stays the same; you only edit it.</p>
      <ol class="why small"><li>On github.com tap your profile picture, then <b>Settings</b>.</li><li>Scroll the left menu to the bottom and tap <b>Developer settings</b>.</li><li>Tap <b>Personal access tokens</b>, then <b>Fine-grained tokens</b>, then your token's name.</li><li>Tap <b>Edit</b> (top right).</li><li>Under <b>Repository permissions</b> tap <b>+ Add permissions</b> (or find the list), choose <b>Actions</b>, and set it to <b>Read and write</b>.</li><li>Tap <b>Update</b> at the bottom, then <b>Update</b> again to confirm.</li></ol>
      <p class="muted small">This lets the token start and watch the update job on that one repo. It cannot read the secrets stored there.</p>`)}
    ${card('Credits', `<p class="legal">Card pictures belong to Supercell and load from its servers. This is unofficial fan content: not affiliated with, endorsed, sponsored or specifically approved by Supercell, and Supercell is not responsible for it. See Supercell's Fan Content Policy: supercell.com/fan-content-policy.</p>`)}
    ${card('How to read this app', `<p class="small muted">Every win rate shows how many games it rests on. Under 8 games the app says "not enough data yet". Deck types are rule-based approximations.</p>`)}
  `;
}

export function bind({ onSave, onSample }) {
  document.getElementById('conn')?.addEventListener('submit', (e) => {
    e.preventDefault();
    onSave({ repo: val('repo').trim(), token: val('token').trim(), password: val('pw') });
  });
  document.getElementById('sample')?.addEventListener('click', onSample);
}
const val = (id) => document.getElementById(id).value;
