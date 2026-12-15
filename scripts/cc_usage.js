// Weekly summary of my real (interactive) Claude Code usage, from the local session logs.
// Usage: node scripts/cc_usage.js [--since 2026-11-01] [--split 2026-11-25 ...]  (--split adds a per-period summary; per_call = tokens per model call)
// Prints aggregate numbers only (no conversation content), so the output is safe to commit.
const fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(os.homedir(), '.claude', 'projects');
const sinceArg = process.argv.indexOf('--since');
const since = sinceArg > 0 ? process.argv[sinceArg + 1] : '2000-01-01';

const weekOf = iso => { const d = new Date(iso); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const sessions = [];
for (const dir of fs.readdirSync(root)) {
  if (dir.includes('private-runs')) continue; // scripted test runs are measured separately
  const p = path.join(root, dir);
  if (!fs.statSync(p).isDirectory()) continue;
  for (const f of fs.readdirSync(p).filter(x => x.endsWith('.jsonl'))) {
    let start = null, calls = 0, total = 0, cacheRead = 0; const seen = new Set();
    for (const line of fs.readFileSync(path.join(p, f), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let j; try { j = JSON.parse(line); } catch { continue; }
      if (j.timestamp && !start) start = j.timestamp;
      const m = j.message;
      if (j.type === 'assistant' && m && m.usage && !seen.has(m.id)) {
        seen.add(m.id); calls++;
        const u = m.usage;
        cacheRead += u.cache_read_input_tokens || 0;
        total += (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
      }
    }
    if (start && start.slice(0, 10) >= since && calls) sessions.push({ day: start.slice(0, 10), week: weekOf(start), calls, total, cacheRead });
  }
}

const M = n => (n / 1e6).toFixed(1) + 'M';
const byWeek = {};
for (const s of sessions) (byWeek[s.week] = byWeek[s.week] || []).push(s);
console.log('week_of     sessions  total   per_session  median_calls  long_sessions(100+ calls)  cache_read');
for (const w of Object.keys(byWeek).sort()) {
  const g = byWeek[w], t = g.reduce((a, s) => a + s.total, 0), cr = g.reduce((a, s) => a + s.cacheRead, 0);
  const calls = g.map(s => s.calls).sort((a, b) => a - b), med = calls[Math.floor(calls.length / 2)];
  console.log(`${w}  ${String(g.length).padStart(8)}  ${M(t).padStart(6)}  ${M(t / g.length).padStart(11)}  ${String(med).padStart(12)}  ${String(g.filter(s => s.calls >= 100).length).padStart(25)}  ${(100 * cr / t).toFixed(0)}%`);
}

const splitArg = process.argv.indexOf('--split');
if (splitArg > 0) {
  const cuts = process.argv.slice(splitArg + 1).filter(a => /^\d{4}-\d{2}-\d{2}$/.test(a)).sort();
  const label = d => { let i = cuts.findIndex(c => d < c); if (i < 0) i = cuts.length; return i === 0 ? `before ${cuts[0]}` : `from ${cuts[i - 1]}`; };
  const byP = {};
  for (const s of sessions) (byP[label(s.day)] = byP[label(s.day)] || []).push(s);
  console.log('\nperiod             sessions  per_session  per_call  median_calls  long_sessions(100+ calls)');
  for (const p of [`before ${cuts[0]}`, ...cuts.map(c => `from ${c}`)]) {
    const g = byP[p]; if (!g) continue;
    const t = g.reduce((a, s) => a + s.total, 0), c = g.reduce((a, s) => a + s.calls, 0);
    const calls = g.map(s => s.calls).sort((a, b) => a - b), med = calls[Math.floor(calls.length / 2)];
    console.log(`${p.padEnd(17)}  ${String(g.length).padStart(8)}  ${M(t / g.length).padStart(11)}  ${(Math.round(t / c / 1000) + 'k').padStart(8)}  ${String(med).padStart(12)}  ${String(g.filter(s => s.calls >= 100).length).padStart(25)}`);
  }
}
