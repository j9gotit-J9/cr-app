// Settings: connect the app to the private data repo (once), or go back to sample data.
import { card, esc, plural } from '../ui.js';
import { loadSettings } from '../data.js';
import { matchesCsv, downloadText } from '../export.js';
import { backup, restore } from '../local.js';
let DATA = null;

const hrs = (iso) => (iso ? (Date.now() - Date.parse(iso)) / 36e5 : null);
const span = (h) => (h < 1 ? 'under an hour' : h < 48 ? `${Math.round(h)} hours` : `${Math.round(h / 24)} days`);
// Plain-language check of whether the numbers can be trusted right now, with the fix for each problem.
function health(data, source, s) {
  if (source === 'sample') return '';
  const out = [], gen = hrs(data.generated), last = hrs(data.matches?.[0]?.t), reps = (data.matches || []).filter((m) => m.replay).length;
  if (gen !== null && gen > 12) out.push(`<li><b>Last update ran ${span(gen)} ago.</b> Tap <b>Update now</b> on Home${s.repo && s.token ? '' : ' (needs the update token below)'}.</li>`);
  else if (gen !== null) out.push(`<li>Last update ran ${span(gen)} ago.</li>`);
  if (last !== null) out.push(`<li>Newest saved game: ${span(last)} ago.${last > 48 && gen !== null && gen < 12 ? ' Updates are working; you just have not played since.' : ''}</li>`);
  const ot = Object.entries(data.scope?.otherTypes || {});
  if (ot.length) out.push(`<li>Not counted (other game modes): ${ot.map(([k, n]) => `${esc(k.replace(/_/g, ' '))} ×${n}`).join(', ')}. If one of these is a mode you play for trophies, tell me.</li>`);
  if (reps) out.push(`<li>${reps} game${reps === 1 ? '' : 's'} with a replay analysis.</li>`);
  return out.length ? `<ul class="small" style="margin:6px 0 0;padding-left:18px">${out.join('')}</ul>` : '';
}

let OPEN = true;
const acc = (title, body) => `<details class="card" ${OPEN ? 'open' : ''}><summary><h2 style="margin:0">${esc(title)}</h2></summary><div style="margin-top:8px">${body}</div></details>`;
const THEMES = [['blue', 'Arena Blue', '#4cc2ff'], ['gold', 'Royal Gold', '#ffc247'], ['violet', 'Poison Violet', '#b794ff'], ['mint', 'Elixir Mint', '#5eead4']];
const lookCard = () => { let cur = 'blue', bg = 'navy', tx = 'normal'; try { cur = localStorage.getItem('cr-theme') || 'blue'; bg = localStorage.getItem('cr-bg') || 'navy'; tx = localStorage.getItem('cr-text') || 'normal'; } catch { /* ignore */ } return card('Look', `<p class="small muted">Pick the accent colour. It changes buttons, charts and highlights.</p><div class="swatches" id="themes">${THEMES.map(([k, n, c]) => `<button type="button" class="swatch ${cur === k ? 'on' : ''}" data-theme="${k}" style="background:${c}" aria-label="${n}"></button>`).join('')}</div>
  <label>Background</label><div class="seg" id="bgs">${[['navy', 'Night navy'], ['black', 'True black (OLED)']].map(([k, n]) => `<button type="button" class="${(bg === k) ? 'on' : ''}" data-bg="${k}">${n}</button>`).join('')}</div><p class="muted small" style="margin:-6px 0 0">True black saves a little battery on iPhone OLED screens.</p>
  <label>Text size</label><div class="seg" id="txts">${[['normal', 'Normal'], ['large', 'Large']].map(([k, n]) => `<button type="button" class="${(tx === k) ? 'on' : ''}" data-tx="${k}">${n}</button>`).join('')}</div>`); };
const backupCard = () => card('Backup of notes and goals', `<p class="small muted">Your journal, goals and replay notes live only on this phone. Download a backup now and then; load it on a new phone or after clearing the app.</p><button type="button" class="ghost" id="bk-save">Download backup</button><label for="bk-file">Restore from a backup file</label><input id="bk-file" type="file" accept=".json,application/json"><p class="small" id="bk-msg" style="margin-top:8px"></p>`);

export function render({ data, source, note, error }) {
  DATA = data; OPEN = source === 'sample';
  const s = loadSettings();
  const status = source === 'sample'
    ? 'Showing <b>sample data</b> (not your real matches).'
    : source === 'cached' ? `Offline: showing the last saved copy. ${esc(note)}` : `Live data, generated ${esc(new Date(data.generated).toLocaleString())}.`;
  return `
    <h1>Settings</h1>
    ${error ? `<div class="banner err">${esc(error)}</div>` : ''}
    ${card('Data', `<p>${status}</p><p class="muted small">${data.counts.battles} matches stored · ${data.counts.snapshots} collection snapshots · data format v${data.v ?? '?'}.</p>${health(data, source, s)}`)}
    ${acc('Connect your data', `
      <p class="muted small">Entered once, saved only on this phone. The token needs <b>Contents: read</b> on your private repo (and <b>Actions: read and write</b> for the app to start updates, see below).</p>
      <form id="conn" autocomplete="off">
        <label for="repo">Repo (owner/name)</label>
        <input id="repo" type="text" inputmode="url" autocapitalize="off" autocorrect="off" value="${esc(s.repo || '')}" placeholder="owner/repo">
        <label for="token">GitHub token</label>
        <input id="token" type="password" autocapitalize="off" value="${esc(s.token || '')}" placeholder="github_pat_…">
        <label for="pw">Data password</label>
        <input id="pw" type="password" autocapitalize="off" value="${esc(s.password || '')}" placeholder="the password you chose">
        <button type="submit">Save and load</button>
        <button type="button" class="ghost" id="sample">Use sample data</button>
      </form>`)}
    ${acc('Let the app update itself', `<p class="small">WHY: GitHub's own timer has not been starting updates, so the app starts one when you open it (or tap <b>Update now</b> on Home). That needs one extra permission on your token. The token stays the same; you only edit it.</p>
      <ol class="why small"><li>On github.com tap your profile picture, then <b>Settings</b>.</li><li>Scroll the left menu to the bottom and tap <b>Developer settings</b>.</li><li>Tap <b>Personal access tokens</b>, then <b>Fine-grained tokens</b>, then your token's name.</li><li>Tap <b>Edit</b> (top right).</li><li>Under <b>Repository permissions</b> tap <b>+ Add permissions</b> (or find the list), choose <b>Actions</b>, and set it to <b>Read and write</b>.</li><li>Tap <b>Update</b> at the bottom, then <b>Update</b> again to confirm.</li></ol>
      <p class="muted small">This lets the token start and watch the update job on that one repo. It cannot read the secrets stored there.</p>`)}
    ${lookCard()}
    ${card('Back up your games', `<p class="small">Saves your recent games as a spreadsheet file (CSV) you can open in Excel, Numbers or Google Sheets. WHY: the game itself only keeps about 25 battles, so a copy of your own is worth having.</p>
      <button type="button" id="csv-btn">Download games (CSV)</button><p class="muted small" id="csv-note"></p>`)}
    ${backupCard()}
    ${acc('Friend sign-in (player tag)', `
      <p class="muted small">For friends: your stats are saved as a scrambled file that only your password opens. The owner has to add your tag first. Saved only on this phone.</p>
      <form id="signin" autocomplete="off">
        <label for="tag">Player tag (find it in the game under your name, starts with #)</label>
        <input id="tag" type="text" autocapitalize="characters" autocorrect="off" value="${esc(s.tag || '')}" placeholder="#ABC123">
        <label for="tpw">Your password</label>
        <input id="tpw" type="password" autocapitalize="off" value="${s.tag ? esc(s.password || '') : ''}" placeholder="the password you gave the owner">
        <details style="margin:6px 0 10px"><summary class="small" style="cursor:pointer">Optional: let this app start updates</summary>
          <p class="muted small">Only if the owner gave you an update key. It can start the update job and nothing else; it cannot read anyone's data.</p>
          <label for="trepo">Repo (owner/name)</label>
          <input id="trepo" type="text" autocapitalize="off" autocorrect="off" value="${esc(s.tag ? s.repo || '' : '')}" placeholder="owner/repo">
          <label for="ttok">Update key</label>
          <input id="ttok" type="password" autocapitalize="off" value="${s.tag ? esc(s.token || '') : ''}" placeholder="github_pat_…">
        </details>
        <button type="submit">Sign in</button>
      </form>`)}
    ${acc('If something looks wrong', `<p class="small"><b>Numbers look old.</b> Tap <b>Update now</b> on Home and wait about 40 seconds. WHY: the app only shows the last copy GitHub saved, and an update refreshes it.</p>
      <p class="small"><b>"Wrong password".</b> The data password must be exactly the one you set when you set this up. Retype it above and tap Save and load.</p>
      <p class="small"><b>"GitHub rejected the token".</b> Fine-grained tokens expire. Make a new one (same steps as before: read-only Contents on your data repo, plus Actions read and write), paste it above and tap Save and load.</p>
      <p class="small"><b>Update fails or never finishes.</b> Open the update job on GitHub and read the red line: ${s.repo ? `<a href="https://github.com/${esc(s.repo)}/actions" style="color:var(--accent)">your Actions page</a>` : 'your repo\'s Actions page'}. Tap the newest run, then <b>collect</b>. Send me that line.</p>
      <p class="small"><b>A card has no picture.</b> Pictures load from Supercell's servers, so they need a connection. The card's name is always shown.</p>
      <p class="muted small">Your matches are stored encrypted in your private GitHub repo. Nothing about you is in this public app.</p>`)}
    ${acc('How to read this app', `<p class="small muted">Every win rate shows how many games it rests on. Under 8 games the app says "not enough data yet". Deck types are rule-based approximations.</p>`)}

    ${acc('How it works', `<ol class="why small"><li>GitHub reads your Clash Royale battle log through the official API and saves new games, encrypted.</li><li>It computes the numbers (win rates with their plausible ranges, matchups, collection levels) and saves them, still encrypted.</li><li>This app downloads that file and unlocks it on your phone with your password.</li></ol>
      <p class="muted small">The game only keeps your last 25 or so battles, so games are saved as they happen and older ones can't be recovered. Opponents are never stored by name.</p>`)}
    ${acc('Credits', `<p class="legal">Card pictures belong to Supercell and load from its servers. This is unofficial fan content: not affiliated with, endorsed, sponsored or specifically approved by Supercell, and Supercell is not responsible for it. See Supercell's Fan Content Policy: supercell.com/fan-content-policy.</p>`)}
  `;
}

export function bind({ onSave, onSample }) {
  document.getElementById('themes')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]'); if (!b) return;
    document.documentElement.dataset.theme = b.dataset.theme; try { localStorage.setItem('cr-theme', b.dataset.theme); } catch { /* ignore */ }
    document.querySelectorAll('#themes .swatch').forEach((x) => x.classList.toggle('on', x === b));
  });
  document.getElementById('txts')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tx]'); if (!b) return;
    if (b.dataset.tx === 'normal') delete document.documentElement.dataset.text; else document.documentElement.dataset.text = b.dataset.tx;
    try { localStorage.setItem('cr-text', b.dataset.tx); } catch { /* ignore */ }
    document.querySelectorAll('#txts button').forEach((x) => x.classList.toggle('on', x === b));
  });
  document.getElementById('bgs')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bg]'); if (!b) return;
    if (b.dataset.bg === 'navy') delete document.documentElement.dataset.bg; else document.documentElement.dataset.bg = b.dataset.bg;
    try { localStorage.setItem('cr-bg', b.dataset.bg); } catch { /* ignore */ }
    document.querySelectorAll('#bgs button').forEach((x) => x.classList.toggle('on', x === b));
  });
  document.getElementById('bk-save')?.addEventListener('click', () => downloadText('cr-notes-backup.json', backup(), 'application/json'));
  document.getElementById('bk-file')?.addEventListener('change', async (e) => {
    const msg = document.getElementById('bk-msg'), f = e.target.files[0]; if (!f) return;
    try { const r = await restore(await f.text()); msg.textContent = `Restored ${r.journal} journal entries, ${r.goals} goals, ${r.labNotes} replay notes.`; } catch (err) { msg.textContent = err.message || 'Could not read that file.'; }
  });
  document.getElementById('csv-btn')?.addEventListener('click', () => {
    const n = DATA?.matches?.length || 0;
    downloadText('cr-games.csv', matchesCsv(DATA?.matches, DATA?.tz));
    document.getElementById('csv-note').textContent = `Saved ${plural(n, 'game')}.`;
  });
  document.getElementById('signin')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const tag = val('tag').trim();
    if (!tag || !val('tpw')) return;
    onSave({ tag, password: val('tpw'), repo: val('trepo').trim(), token: val('ttok').trim() });
  });
  document.getElementById('conn')?.addEventListener('submit', (e) => {
    e.preventDefault();
    onSave({ repo: val('repo').trim(), token: val('token').trim(), password: val('pw') });
  });
  document.getElementById('sample')?.addEventListener('click', onSample);
}
const val = (id) => document.getElementById(id).value;
