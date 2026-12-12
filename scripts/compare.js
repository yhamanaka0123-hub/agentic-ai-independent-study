// Compare conditions per task: mean tokens over all runs (n shown), API-equivalent cost, mean quality.
// Usage: node scripts/compare.js [baseline] [v1] [v2]   (default: baseline v1 v2)
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const conds = process.argv.slice(2).length ? process.argv.slice(2) : ['baseline', 'v1', 'v2'];
const rows = fs.readFileSync(path.join(root, 'results/runs.csv'), 'utf8').trim().split('\n').slice(1).map(l => l.split(','));
const quality = Object.fromEntries(fs.readFileSync(path.join(root, 'results/quality.csv'), 'utf8').trim().split('\n').slice(1)
  .map(l => { const c = l.split(','); return [c[0], +c[6]]; }));

// cost_usd is the running total of its session, so a run costs its last turn's value,
// plus turn 0 (the handoff memo), which is a separate session. Token columns are per turn.
const runs = {};
for (const r of rows) {
  const [id, task, cond] = r;
  if (task.startsWith('pilot')) continue;
  runs[id] = runs[id] || { task, cond, t: 0, memoUsd: 0, chatUsd: 0 };
  runs[id].t += +r[9];
  if (r[3] === '0') runs[id].memoUsd += +r[10]; else runs[id].chatUsd = +r[10];
}
for (const r of Object.values(runs)) r.usd = r.memoUsd + r.chatUsd;
const groups = {};
for (const [id, r] of Object.entries(runs)) (groups[r.task + '|' + r.cond] = groups[r.task + '|' + r.cond] || []).push({ id, ...r });
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const stat = g => g && { n: g.length, t: mean(g.map(x => x.t)), usd: mean(g.map(x => x.usd)), min: Math.min(...g.map(x => x.t)), max: Math.max(...g.map(x => x.t)),
  q: (qs => qs.length ? mean(qs).toFixed(0) : '-')(g.map(x => quality[x.id]).filter(x => x !== undefined)) };
const k = n => Math.round(n / 1000).toLocaleString() + 'k';

const tasks = [...new Set(Object.values(runs).map(r => r.task))].sort();
console.log(`| Task | ${conds.map(c => `${c} tokens (n)`).join(' | ')} | ${conds.slice(1).map(c => `${c} change`).join(' | ')} | Quality (${conds.join(' / ')}) |`);
console.log('|' + '---|'.repeat(1 + conds.length * 2));
const tot = Object.fromEntries(conds.map(c => [c, { t: 0, usd: 0 }]));
for (const t of tasks) {
  const s = conds.map(c => stat(groups[t + '|' + c]));
  if (s.some(x => !x)) continue;
  conds.forEach((c, i) => { tot[c].t += s[i].t; tot[c].usd += s[i].usd; });
  const cells = s.map(x => x.n > 1 ? `${k(x.t)} (${x.n}; ${k(x.min)}–${k(x.max)})` : `${k(x.t)} (1)`);
  const ch = s.slice(1).map(x => `${Math.round(100 * (x.t / s[0].t - 1))}%`);
  console.log(`| ${t} | ${cells.join(' | ')} | ${ch.join(' | ')} | ${s.map(x => x.q).join(' / ')} |`);
}
const b = tot[conds[0]];
console.log(`| **Total** | ${conds.map(c => k(tot[c].t)).join(' | ')} | ${conds.slice(1).map(c => `${Math.round(100 * (tot[c].t / b.t - 1))}% (cost ${Math.round(100 * (tot[c].usd / b.usd - 1))}%)`).join(' | ')} | |`);
