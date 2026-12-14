// Join: a friend opens the website, enters his player tag, a name and a password, and sends the code it makes to
// the person who shared the app. Once they approve it (one paste in their app), his stats appear here.
import { esc, card } from '../ui.js';
import { loadSettings, saveSettings } from '../data.js';
import { makeJoinCode, tagProblem, normTag, joinMessage } from '../join.js';

export function render({ source, errorCode } = {}) {
  const s = loadSettings();
  if (s.tag && source && source !== 'sample' && !errorCode) return `<h1>You're in</h1>${card('Your stats are live', `<p class="small">Signed in as <b>${esc(s.tag)}</b>. New games are added by the app's automatic updates (about every half hour).</p><a class="btn" href="#/home">Go to my stats</a>`)}`;
  if (s.repo && s.token && !s.tag) return `<h1>Join</h1>${card('This phone is the owner\'s', '<p class="small">This app is already set up with your own data. To add a friend, send him the link to this page and approve his code under <a href="#/friends">More → Friends</a>.</p>')}`;
  if (s.joinCode) return sent(s);
  return `<h1>Get your own stats</h1>
    <p class="muted small">Three quick steps. Your stats are locked with a password only you know; nobody else can open them.</p>
    <form id="join" autocomplete="off" class="card">
      <h2>1. Your player tag</h2>
      <p class="small" style="margin:0 0 8px">In Clash Royale, tap <b>your name</b> at the top left of the main screen. Your tag is under your name and starts with <b>#</b>. Tap it, then tap <b>Copy</b>, and paste it here.</p>
      <input id="j-tag" type="text" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="#ABC123" value="${esc(s.tag || '')}">
      <h2 style="margin-top:18px">2. Your name</h2>
      <p class="small" style="margin:0 0 8px">So the person who sent you this knows it is you.</p>
      <input id="j-name" type="text" autocorrect="off" maxlength="24" placeholder="e.g. Mike">
      <h2 style="margin-top:18px">3. Pick a password</h2>
      <p class="small" style="margin:0 0 8px">At least 8 characters. It locks your stats file, and it never leaves this phone. Write it down: if you lose it, you have to join again.</p>
      <input id="j-pw" type="password" autocomplete="new-password" placeholder="password">
      <input id="j-pw2" type="password" autocomplete="new-password" placeholder="the same password again" style="margin-top:8px">
      <p class="small bad" id="j-err" role="alert" style="min-height:1.2em;margin:10px 0 0"></p>
      <button type="submit" id="j-go">Make my join code</button>
    </form>
    <p class="muted small">Already joined on another phone? <a href="#/settings">Sign in with your tag and password</a>.</p>`;
}

function sent(s) {
  return `<h1>Almost there</h1>
    ${card('Send your code', `<p class="small">Send this to the person who gave you the app link. They paste it into their app to approve you. It does <b>not</b> contain your password.</p>
      <button type="button" id="j-share">Send it (Messages, Snapchat…)</button>
      <button type="button" class="ghost" id="j-copy">Copy it instead</button>
      <p class="muted small" id="j-note" style="margin:8px 0 0"></p>`)}
    ${card('What happens next', `<ol class="small" style="padding-left:20px;margin:0"><li>They approve you (one paste in their app).</li><li>Their update job collects your games and makes your locked stats file. That takes a minute or two.</li><li>Open this app again: your stats load by themselves. Until then you will see "Waiting for approval".</li></ol>
      <p class="muted small" style="margin:10px 0 0">The game only keeps your last 25 or so battles, so your history starts from about then and grows as you play.</p>
      <a class="btn" href="#/home">Go to my stats</a>`)}
    ${card('Made a mistake?', `<p class="small" style="margin:0 0 8px">Tag: <b>${esc(s.tag)}</b>${s.joinName ? ` · Name: <b>${esc(s.joinName)}</b>` : ''}</p><button type="button" class="ghost" id="j-redo">Start over</button>`)}
    <p class="muted small"><b>Make it an app:</b> in Safari tap the Share button (square with an arrow), scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>. Do this before you leave this page: the app on your home screen keeps your sign-in separately from Safari, so if you add it later, sign in there with your tag and password under Settings.</p>`;
}

export async function shareCode(s = loadSettings(), note = () => {}) {
  const text = joinMessage(s.joinCode, s.joinName);
  try { if (navigator.share) { await navigator.share({ text }); note('Sent? Now wait for them to approve it.'); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); note('Copied. Paste it in a message to them.'); } catch { note('Could not copy here. Long-press the code below and copy it.'); }
}

export function bind({ redraw, onSave }) {
  const f = document.getElementById('join');
  if (f) f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = (m) => { document.getElementById('j-err').textContent = m; };
    const tag = normTag(document.getElementById('j-tag').value), name = document.getElementById('j-name').value.trim(), pw = document.getElementById('j-pw').value, pw2 = document.getElementById('j-pw2').value;
    const tp = tagProblem(tag); if (tp) return err(tp);
    if (pw.length < 8) return err('The password needs at least 8 characters.');
    if (pw !== pw2) return err('The two passwords are not the same.');
    const b = document.getElementById('j-go'); b.disabled = true; b.textContent = 'Making your code… (a second or two)';
    try {
      const code = await makeJoinCode({ tag, name, password: pw });
      await onSave({ tag, password: pw, joinCode: code, joinName: name });   // saves and reloads (shows "waiting" until approved)
    } catch { b.disabled = false; b.textContent = 'Make my join code'; err('Something went wrong making the code. Try again.'); }
  });
  const note = (m) => { const n = document.getElementById('j-note'); if (n) n.textContent = m; };
  document.getElementById('j-share')?.addEventListener('click', () => shareCode(loadSettings(), note));
  document.getElementById('j-copy')?.addEventListener('click', async () => { const s = loadSettings(); try { await navigator.clipboard.writeText(joinMessage(s.joinCode, s.joinName)); note('Copied. Paste it in a message to them.'); } catch { note(s.joinCode); } });
  document.getElementById('j-redo')?.addEventListener('click', () => { if (confirm('Start over with a new tag or password?')) onSave({}); });
}
