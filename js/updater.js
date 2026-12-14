// Starts the "Collect" job on GitHub from the phone, then waits for it to finish.
// WHY: GitHub's own 30-minute timer has not been firing for this repo, so the app asks for
// an update itself when opened. Needs the token's "Actions: Read and write" permission.
import { loadSettings } from './data.js';

const API = 'https://api.github.com/repos';
const H = (s) => ({ Authorization: `Bearer ${s.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// -> { ok: true } | { ok: false, reason: 'settings'|'permission'|'error', detail? }
export async function requestUpdate({ onStatus = () => {}, timeoutMs = 150000, inputs = null } = {}) {
  const s = loadSettings();
  if (!s.repo || !s.token) return { ok: false, reason: 'settings' };
  // An update already running or queued (opened the app a moment ago, or tapped twice)? Wait for that one instead.
  let since = Date.now() - 5000, res, existing = null;
  try {
    const r = await fetch(`${API}/${s.repo}/actions/runs?per_page=5`, { headers: H(s) });
    if (r.ok) existing = (await r.json()).workflow_runs?.find((x) => x.name === 'Collect' && x.status !== 'completed' && Date.now() - Date.parse(x.created_at) < 5 * 60000) || null;
  } catch { /* checked again below */ }
  // (a friend request must start its own run: it carries the friend's code)
  if (existing && !inputs) { onStatus('An update is already running… (about 40 seconds)'); return waitFor(s, (x) => x.id === existing.id, timeoutMs); }
  try {
    res = await fetch(`${API}/${s.repo}/actions/workflows/collect.yml/dispatches`, { method: 'POST', headers: { ...H(s), 'Content-Type': 'application/json' }, body: JSON.stringify(inputs ? { ref: 'main', inputs } : { ref: 'main' }) });
  } catch { return { ok: false, reason: 'error', detail: 'No connection.' }; }
  if (res.status === 403 || res.status === 404) return { ok: false, reason: 'permission' };
  if (res.status !== 204) return { ok: false, reason: 'error', detail: 'GitHub answered ' + res.status };
  onStatus('Updating… (about 40 seconds)');
  return waitFor(s, (x) => x.event === 'workflow_dispatch' && Date.parse(x.created_at) >= since, timeoutMs);
}

async function waitFor(s, match, timeoutMs) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    await wait(6000);
    try {
      const r = await fetch(`${API}/${s.repo}/actions/runs?per_page=8`, { headers: H(s) });
      if (!r.ok) continue;
      const run = (await r.json()).workflow_runs?.find(match);
      if (run?.status === 'completed') return run.conclusion === 'success' ? { ok: true } : { ok: false, reason: 'error', detail: 'The update job failed on GitHub. Your data is unchanged; try again in a minute.' };
    } catch { /* keep waiting */ }
  }
  return { ok: false, reason: 'error', detail: 'The update is taking longer than expected; it may still finish.' };
}

const LAST = 'cr_last_update';
export const lastAttempt = () => Number(localStorage.getItem(LAST) || 0);
export const markAttempt = () => { try { localStorage.setItem(LAST, String(Date.now())); } catch { /* ignore */ } };
export const due = (mins = 20) => Date.now() - lastAttempt() > mins * 60000;
