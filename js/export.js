// Download your saved games as a spreadsheet file (CSV). Built on the phone from the data already unlocked;
// nothing is sent anywhere. Opponents appear as deck types and cards only, never by name.
const q = (v) => { const t = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };

export function matchesCsv(matches, tz) {
  const head = ['time_local', 'result', 'my_crowns', 'opp_crowns', 'my_deck_type', 'opp_deck_type', 'my_avg_elixir', 'opp_avg_elixir', 'elixir_leaked_me', 'elixir_leaked_opp', 'my_cards', 'opp_cards', 'has_replay'];
  const fmt = (iso) => { try { return new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso)); } catch { return iso; } };
  const rows = (matches || []).map((m) => [fmt(m.t), m.result, m.score?.[0], m.score?.[1], m.me?.arch, m.opp?.arch, m.me?.avg, m.opp?.avg, m.leak?.me, m.leak?.opp,
    (m.me?.cards || []).map((c) => c.n).join(' | '), (m.opp?.cards || []).map((c) => c.n).join(' | '), m.replay ? 'yes' : '']);
  return [head, ...rows].map((r) => r.map(q).join(',')).join('\n') + '\n';
}

export function downloadText(name, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
