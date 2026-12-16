// Update now for friends, through the free helper (it holds the GitHub key the public app cannot).
// 1. ask the helper to start the update job (or follow one already running);
// 2. wait for the job to finish; 3. wait for the site to publish his new stats file, then reload.
import { HELPER_URL } from './config.js';
export const hasHelper = () => !!HELPER_URL;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function friendUpdate(tag, { onStatus = () => {}, fileUrl, timeoutMs = 300000 } = {}) {
  const version = async () => { try { const r = await fetch(`${fileUrl}?_=${Date.now()}`, { method: 'HEAD', cache: 'no-store' }); return r.ok ? (r.headers.get('etag') || r.headers.get('last-modified') || 'here') : null; } catch { return null; } };
  const before = await version();
  onStatus('Starting an update…');
  let j;
  try { const r = await fetch(`${HELPER_URL}/update`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tag }) }); j = await r.json(); }
  catch { return { ok: false, detail: 'Could not reach the update helper. Check your connection.' }; }
  if (!j?.ok) return { ok: false, detail: j?.error || 'The update helper said no.' };
  onStatus(j.followed ? 'An update is already running… (about a minute)' : 'Updating… (about a minute)');
  const end = Date.now() + timeoutMs;
  let done = false;
  while (!done && Date.now() < end) {
    await wait(6000);
    try {
      const s = await (await fetch(`${HELPER_URL}/status`, { cache: 'no-store' })).json();
      const run = j.run ? s.runs?.find((x) => x.id === j.run) : s.runs?.find((x) => Date.parse(x.created) >= Date.parse(j.since) - 10000);
      if (run?.status === 'completed') { if (run.conclusion !== 'success') return { ok: false, detail: 'The update job failed on GitHub. Try again in a minute.' }; done = true; }
    } catch { /* keep waiting */ }
  }
  if (!done) return { ok: false, detail: 'The update is taking longer than usual; it may still finish.' };
  onStatus('Almost there: publishing your stats…');           // the site takes about a minute to put the new file up
  while (Date.now() < end) { const v = await version(); if (v && v !== before) return { ok: true }; await wait(8000); }
  return { ok: true, late: true };
}
