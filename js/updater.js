// Starts the "Collect" job on GitHub from the phone, then waits for it to finish.
// WHY: GitHub's own 30-minute timer has not been firing for this repo, so the app asks for
// an update itself when opened. Needs the token's "Actions: Read and write" permission.
import { loadSettings } from './data.js';

const API = 'https://api.github.com/repos';
const H = (s) => ({ Authorization: `Bearer ${s.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// -> { ok: true } | { ok: false, reason: 'settings'|'permission'|'error', detail? }
export async function requestUpdate({ onStatus = () => {}, timeoutMs = 150000 } = {}) {
  const s = loadSettings();
  if (!s.repo || !s.token) return { ok: false, reason: 'settings' };
  const since = Date.now() - 5000;
  let res;
  try {
    res = await fetch(`${API}/${s.repo}/actions/workflows/collect.yml/dispatches`, { method: 'POST', headers: { ...H(s), 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main' }) });
  } catch { return { ok: false, reason: 'error', detail: 'No connection.' }; }
  if (res.status === 403 || res.status === 404) return { ok: false, reason: 'permission' };
  if (res.status !== 204) return { ok: false, reason: 'error', detail: 'GitHub answered ' + res.status };
  onStatus('Updating… (about 40 seconds)');
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    await wait(6000);
    try {
      const r = await fetch(`${API}/${s.repo}/actions/runs?event=workflow_dispatch&per_page=5`, { headers: H(s) });
      if (!r.ok) continue;
      const run = (await r.json()).workflow_runs?.find((x) => Date.parse(x.created_at) >= since);
      if (run?.status === 'completed') return run.conclusion === 'success' ? { ok: true } : { ok: false, reason: 'error', detail: 'The update job failed on GitHub.' };
    } catch { /* keep waiting */ }
  }
  return { ok: false, reason: 'error', detail: 'The update is taking longer than expected; it may still finish.' };
}

const LAST = 'cr_last_update';
export const lastAttempt = () => Number(localStorage.getItem(LAST) || 0);
export const markAttempt = () => { try { localStorage.setItem(LAST, String(Date.now())); } catch { /* ignore */ } };
export const due = (mins = 20) => Date.now() - lastAttempt() > mins * 60000;
