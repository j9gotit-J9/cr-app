// Friends (owner's phone): invite a friend, approve his join code, see who is set up, remove someone.
// Approving starts the update job with the code: it adds him, collects his games and publishes his locked file.
import { esc, card } from '../ui.js';
import { loadSettings } from '../data.js';
import { readJoinCode } from '../join.js';
import { requestUpdate } from '../updater.js';

const API = 'https://api.github.com/repos';
const joinLink = () => `${location.origin}${location.pathname}#/join`;
let FR = null;                       // { list, live: { id: bool } } loaded from the repo

export function render() {
  const s = loadSettings();
  if (!s.repo || !s.token || s.tag) return `<h1>Friends</h1>${card('Only on the owner\'s phone', '<p class="small">Adding friends happens on the phone that runs the app\'s updates. If you want your own stats, go to <a href="#/join">Get your own stats</a>.</p>')}`;
  const list = FR?.list;
  const rows = !list ? '<p class="muted small" id="fr-load">Loading your friends…</p>' : !list.length ? '<p class="muted small">No friends added yet.</p>'
    : list.map((p) => `<div class="kv"><span><b>${esc(p.n || 'Friend')}</b> <span class="muted small">${esc(p.tag)}${p.added ? ` · added ${new Date(p.added).toLocaleDateString()}` : ''}</span><br>${friendStatus(p)}</span><button type="button" class="ghost sm" data-rm="${esc(p.id)}" data-n="${esc(p.n || p.tag)}">Remove</button></div>`).join('');
  const anyLive = !!list && list.some((p) => FR.live[p.id]);          // the setup steps stay open until one friend is live
  return `<h1>Friends</h1>
    <p class="muted small">Friends see their own stats in this app, locked with their own password. They never see yours.</p>
    ${card('1. Invite', `<p class="small">Send a friend this link. He enters his player tag, his name and a password, and gets a code to send back to you.</p>
      <div class="codebox">${esc(joinLink())}</div><button type="button" id="fr-invite">Send the link</button><p class="muted small" id="fr-inote" style="margin:6px 0 0"></p>`)}
    ${card('2. Approve', `<p class="small">When his message arrives: long-press it, tap <b>Copy</b>, then tap <b>Paste</b> here.</p>
      <button type="button" id="fr-paste">Paste his message</button>
      <textarea id="fr-text" rows="3" placeholder="…or paste it here yourself" style="margin-top:8px"></textarea>
      <div id="fr-found"></div>`)}
    ${card('Your friends', rows)}
    <details class="card info" ${anyLive ? '' : 'open'}><summary><b>One-time setup: let the update job publish friends' stats</b></summary>
      <p class="small">WHY: friends' locked files live on the public app site, and the update job needs permission to put them there. You do this once; after that, approving is one paste.</p>
      <ol class="small" style="padding-left:20px">
        <li>In Safari, open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a> (sign in if asked).</li>
        <li><b>Token name:</b> type <code>cr-app publish</code>. <b>Expiration:</b> pick the longest option offered, or <b>No expiration</b> if you see it.</li>
        <li><b>Repository access:</b> tap <b>Only select repositories</b>, then pick <b>cr-app</b>.</li>
        <li><b>Permissions:</b> tap <b>Add permissions</b> (or open <b>Repository permissions</b>), find <b>Contents</b> and set it to <b>Read and write</b>.</li>
        <li>Tap <b>Generate token</b> at the bottom (tap it again if GitHub asks you to confirm), then tap the copy icon next to the token (it starts with <code>github_pat_</code>). WHY: GitHub shows it only once.</li>
        <li>Open <a href="https://github.com/${esc(s.repo)}/settings/secrets/actions/new" target="_blank" rel="noopener">your data repo's new-secret page</a>.</li>
        <li><b>Name:</b> type <code>PUBLISH_TOKEN</code> exactly. <b>Secret:</b> paste the token. Tap <b>Add secret</b>.</li>
        <li>Come back here and tap <b>Update now</b> on Home (or approve a friend). Friends then show <b>Stats live</b> after a minute or two.</li>
      </ol>
      <p class="muted small">This token can only change files in the public cr-app repo. It cannot read your data repo. If you picked an expiry date, redo these steps when it runs out (friends' stats stop updating, and their status here turns yellow).</p></details>`;
}

const WHY = { notfound: 'The game has no player with this tag. He probably mistyped it: ask him to tap Start over on his join page and copy the tag straight from the game, then approve his new code and remove this one.', api: 'The game\'s servers refused the request this time. It retries on the next update.', error: 'His update failed this time. It retries on the next update.' };
function friendStatus(p) {
  const st = FR.status?.[p.id];
  if (st && !st.ok) return `<span class="small bad">Problem: ${esc(WHY[st.why] || WHY.error)}</span>`;
  if (FR.live[p.id]) return '<span class="small good">Stats live</span>';
  return `<span class="small warn">${st?.ok ? 'Games collected, but not on the site yet: do the one-time setup below.' : 'Waiting for the first update (a minute or two).'}</span>`;
}

async function loadFriends() {
  const s = loadSettings();
  try {
    const r = await fetch(`${API}/${s.repo}/contents/data/players.json?_=${Date.now()}`, { cache: 'no-store', headers: { Authorization: `Bearer ${s.token}`, Accept: 'application/vnd.github.raw+json' } });
    const list = r.status === 404 ? [] : r.ok ? await r.json() : null;
    if (!list) throw new Error(String(r.status));
    const live = {};
    const status = {};
    await Promise.all(list.map(async (p) => {
      try { live[p.id] = (await fetch(`data/${p.id}.enc`, { method: 'HEAD', cache: 'no-store' })).ok; } catch { live[p.id] = false; }
      try { const q = await fetch(`${API}/${s.repo}/contents/data/players/${p.id}/status.json?_=${Date.now()}`, { cache: 'no-store', headers: { Authorization: `Bearer ${s.token}`, Accept: 'application/vnd.github.raw+json' } }); if (q.ok) status[p.id] = await q.json(); } catch { /* no status yet */ }
    }));
    FR = { list: list.map(({ id, tag, n, added }) => ({ id, tag, n, added })), live, status };
  } catch (e) { FR = null; const el = document.getElementById('fr-load'); if (el) el.textContent = `Could not load your friends (${e.message}). Check your connection.`; return false; }
  return true;
}

export function bind({ redraw }) {
  const s = loadSettings(); if (!s.repo || !s.token || s.tag) return;
  if (!FR) loadFriends().then((ok) => ok && location.hash.startsWith('#/friends') && redraw());
  document.getElementById('fr-invite')?.addEventListener('click', async () => {
    const text = `Get your own Clash Royale stats: open this, enter your player tag and a password, and send me the code it gives you. ${joinLink()}`;
    const n = document.getElementById('fr-inote');
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); n.textContent = 'Copied. Paste it in a message.'; } catch { n.textContent = 'Copy the link above.'; }
  });
  const ta = document.getElementById('fr-text'), found = document.getElementById('fr-found');
  const show = (text) => {
    const j = readJoinCode(text);
    found.innerHTML = !text.trim() ? '' : !j ? '<p class="small bad">No join code in that. Ask him to send the whole message the app made.</p>'
      : `<div class="kv" style="margin-top:10px"><span>Add <b>${esc(j.name || 'this friend')}</b> <span class="muted small">${esc(j.tag)}</span></span></div><button type="button" id="fr-ok">Approve</button><p class="muted small" id="fr-st" style="margin:6px 0 0"></p>`;
    document.getElementById('fr-ok')?.addEventListener('click', async (e) => {
      e.target.disabled = true; const st = document.getElementById('fr-st');
      const r = await requestUpdate({ inputs: { add: j.code }, onStatus: (m) => { st.textContent = m.replace('Updating', 'Adding him and collecting his games'); } });
      if (r.ok) { st.textContent = `${j.name || 'He'} is added. His stats go live in a minute or two (once the one-time setup below is done).`; ta.value = ''; FR = null; setTimeout(() => location.hash.startsWith('#/friends') && redraw(), 2500); }
      else { e.target.disabled = false; st.textContent = r.reason === 'permission' ? 'Your update key is not allowed to start the update job. Check Settings.' : `Did not work: ${r.detail || r.reason}. Try again in a minute.`; }
    });
  };
  ta?.addEventListener('input', () => show(ta.value));
  document.getElementById('fr-paste')?.addEventListener('click', async () => { try { ta.value = await navigator.clipboard.readText(); show(ta.value); } catch { ta.focus(); found.innerHTML = '<p class="small">Long-press the box above and tap <b>Paste</b>.</p>'; } });
  document.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(`Remove ${b.dataset.n}? His stats file is taken off the site.`)) return;
    b.disabled = true; b.textContent = 'Removing…';
    const r = await requestUpdate({ inputs: { remove: b.dataset.rm }, onStatus: () => {} });
    FR = null; if (!r.ok) alert(`Did not work: ${r.detail || r.reason}`); redraw();
  }));
}
