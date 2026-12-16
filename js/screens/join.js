// Join: a friend opens the website, types his player tag (and his name), and that's it. His stats appear after the
// app's next update. Friends' stats are not secret: his tag is his sign-in. The owner's stats are never shown here.
import { esc, card } from '../ui.js';
import { loadSettings } from '../data.js';
import { tagProblem, normTag, requestJoin, friendLogin } from '../join.js';
import { hasHelper } from '../helper.js';

export function render({ source, errorCode } = {}) {
  const s = loadSettings();
  if (s.repo && s.token && !s.tag) return `<h1>Join</h1>${card('This phone is the owner\'s', '<p class="small">This app is set up with your own data. To add a friend, just send him the link to this page (More → Friends).</p>')}`;
  if (s.tag && source && source !== 'sample' && !errorCode) return `<h1>You're in</h1>${card('Your stats are live', `<p class="small">Signed in as <b>${esc(s.tag)}</b>. ${hasHelper() ? 'Tap <b>Update now</b> on Home after you play.' : 'New games are added each time the app updates.'}</p><a class="btn" href="#/home">Go to my stats</a><button type="button" class="ghost" id="j-out">Sign out</button>`)}`;
  if (s.tag && errorCode === 'waiting') return `<h1>Setting up your stats</h1>${card('You are signed up', `<p class="small">Tag <b>${esc(s.tag)}</b>${s.joinName ? ` · ${esc(s.joinName)}` : ''}.</p>
      ${hasHelper() ? '<p class="small">Tap <b>Make my stats now</b>. It takes about two minutes: the app collects your games, then publishes your stats.</p>' : '<p class="small">Your stats get made on the app\'s next update. That can take <b>a few hours</b>: updates run a few times a day, and every time the app\'s owner opens it. You do not need to do anything; just open the app again later.</p>'}
      <p class="muted small">The game only keeps your last 25 or so battles, so your history starts there and grows from then on.</p>
      <button type="button" id="j-check">${hasHelper() ? 'Make my stats now' : 'Check now'}</button><button type="button" class="ghost" id="j-out">Wrong tag? Start over</button><p class="muted small" id="j-note" style="margin:8px 0 0"></p>`)}`;
  return `<h1>Sign in</h1>
    <p class="muted small">See your own Clash Royale stats, analyse your replays and train. All you need is your player tag.</p>
    <form id="join" autocomplete="off" class="card">
      <h2>Your player tag</h2>
      <p class="small" style="margin:0 0 8px">In Clash Royale, tap <b>your name</b> at the top left of the main screen. Your tag is under your name and starts with <b>#</b>. Tap it, then <b>Copy</b>, and paste it here.</p>
      <input id="j-tag" type="text" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="#ABC123" value="${esc(s.tag || '')}">
      <h2 style="margin-top:18px">Your name <span class="muted" style="text-transform:none;letter-spacing:0">(optional)</span></h2>
      <input id="j-name" type="text" autocorrect="off" maxlength="24" placeholder="e.g. Mike">
      <p class="small bad" id="j-err" role="alert" style="min-height:1.2em;margin:10px 0 0"></p>
      <button type="submit" id="j-go">Show my stats</button>
      <p class="muted small" style="margin:10px 0 0">No password: your tag is your sign-in, and anyone who knows a tag could look up the same stats. Already joined on another phone? Just enter your tag again.</p>
    </form>
    <p class="small"><a href="#/home" id="j-sample">Just looking? Browse sample data</a> · <a href="#/settings">App owner? Connect your data</a></p>
    <p class="muted small"><b>Make it an app:</b> in Safari tap the Share button (square with an arrow), scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>. Then open it from your home screen and enter your tag there: the home-screen app keeps its own sign-in, separate from Safari.</p>`;
}

export function bind({ onSave, onUpdate }) {
  const err = (m) => { const e = document.getElementById('j-err'); if (e) e.textContent = m; };
  document.getElementById('join')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const tag = normTag(document.getElementById('j-tag').value), name = document.getElementById('j-name').value;
    const tp = tagProblem(tag); if (tp) return err(tp);
    const b = document.getElementById('j-go'); b.disabled = true; b.textContent = 'One moment…';
    try { await requestJoin(tag, name, true); } catch { /* already joined players load anyway; the app retries the request on its next open */ }
    await onSave(friendLogin(tag, name));         // loads his stats if they exist, otherwise shows "setting up"
    if (hasHelper()) onUpdate?.();                // with the helper: make (or refresh) his stats right away
  });
  document.getElementById('j-out')?.addEventListener('click', () => onSave({}));
  document.getElementById('j-sample')?.addEventListener('click', () => { try { localStorage.setItem('cr_sample_ok', '1'); } catch { /* fine */ } });
  document.getElementById('j-check')?.addEventListener('click', async () => {
    const s = loadSettings(), n = document.getElementById('j-note'); if (n) n.textContent = 'Checking…';
    if (hasHelper()) { if (n) n.textContent = 'Making your stats… (about two minutes; the bar at the top shows progress)'; onUpdate?.(); return; }
    try { await requestJoin(s.tag, s.joinName); } catch { /* retried later */ }
    await onSave(s);
  });
}
