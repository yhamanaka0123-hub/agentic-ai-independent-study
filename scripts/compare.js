// Compare the latest baseline and v1 run of each task: tokens, API-equivalent cost, quality.
// Usage: node scripts/compare.js
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const rows = fs.readFileSync(path.join(root, 'results/runs.csv'), 'utf8').trim().split('\n').slice(1).map(l => l.split(','));
const q = Object.fromEntries(fs.readFileSync(path.join(root, 'results/quality.csv'), 'utf8').trim().split('\n').slice(1).map(l => { const c = l.split(','); return [c[0], +c[6]]; }));
const runs = {};
for (const r of rows) { const [id, task, cond] = r; if (task.startsWith('pilot')) continue; runs[id] = runs[id] || { task, cond, t: 0, usd: 0 }; runs[id].t += +r[9]; runs[id].usd += +r[10]; }
const latest = {};
for (const [id, r] of Object.entries(runs)) { const k = r.task + '|' + r.cond; if (!latest[k] || id > latest[k].id) latest[k] = { id, ...r }; }
const tasks = [...new Set(Object.values(latest).map(r => r.task))].sort();
let tb = 0, tv = 0, ub = 0, uv = 0;
console.log('| Task | Baseline tokens | v1 tokens | Change | Cost change | Quality (base → v1) |\n|---|---|---|---|---|---|');
for (const t of tasks) {
  const b = latest[t + '|baseline'], v = latest[t + '|v1']; if (!b || !v) continue;
  tb += b.t; tv += v.t; ub += b.usd; uv += v.usd;
  console.log(`| ${t} | ${b.t.toLocaleString()} | ${v.t.toLocaleString()} | ${Math.round(100 * (v.t / b.t - 1))}% | ${Math.round(100 * (v.usd / b.usd - 1))}% | ${q[b.id] ?? '-'} → ${q[v.id] ?? '-'} |`);
}
console.log(`| **Total** | ${tb.toLocaleString()} | ${tv.toLocaleString()} | ${Math.round(100 * (tv / tb - 1))}% | ${Math.round(100 * (uv / ub - 1))}% | |`);
