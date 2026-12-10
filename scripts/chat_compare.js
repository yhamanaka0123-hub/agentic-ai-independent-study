// Before/after comparison of chat usage around one or more cutoff dates (e.g. 2026-11-25 2026-12-09). Aggregates only; never prints titles or text.
// Each assistant reply is assigned to a period by its own timestamp, so a chat started before the cutoff
// and continued after counts on both sides. Token estimate matches scripts/chat_estimate.js.
const fs = require('fs');
const [file, ...cuts] = process.argv.slice(2);
if (!cuts.length) cuts.push('2026-11-25');
cuts.sort();
const cutoff = cuts[0];
const CAP = 200000;
const convs = JSON.parse(fs.readFileSync(file, 'utf8'));
const est = s => { if (!s) return 0; let a = 0, o = 0; for (const ch of s) (ch.charCodeAt(0) < 128 ? a++ : o++); return Math.round(a / 4 + o); };
const bt = b => b.type === 'text' ? b.text : b.type === 'thinking' ? b.thinking : b.type === 'tool_use' ? JSON.stringify(b.input || '')
  : b.type === 'tool_result' ? (typeof b.content === 'string' ? b.content : JSON.stringify(b.content || '')) : '';

const day = ms => new Date(ms).toISOString().slice(0, 10);
const addDays = (d, n) => day(Date.parse(d) + n * 864e5);
const last = convs.flatMap(c => (c.chat_messages || []).map(m => m.created_at)).sort().pop().slice(0, 10);
const afterDays = (Date.parse(last) - Date.parse(cutoff)) / 864e5 + 1;
const periods = [
  ['all before', '0000', addDays(cutoff, -1)],
  [`${afterDays}d before`, addDays(cutoff, -afterDays), addDays(cutoff, -1)],
  ['30d before', addDays(cutoff, -30), addDays(cutoff, -1)],
  ...cuts.map((c, i) => [cuts.length > 1 ? `from ${c}` : 'after', c, i + 1 < cuts.length ? addDays(cuts[i + 1], -1) : last]),
];
const replies = [], starts = [];
for (const c of convs) {
  const msgs = (c.chat_messages || []).slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
  let ctx = 0, turns = 0;
  for (const m of msgs) {
    let t = 0;
    for (const b of m.content || []) t += est(bt(b));
    for (const a of m.attachments || []) t += est(a.extracted_content);
    if (m.sender === 'assistant') { turns++; replies.push({ d: m.created_at.slice(0, 10), ctx: Math.min(ctx, CAP), out: t, turn: turns }); }
    ctx += t;
  }
  if (turns) starts.push({ d: (msgs[0].created_at || '').slice(0, 10), turns });
}
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
console.log('period          days replies rep/day  tok/day  tok/reply medCtx  ctx>50k%reps  ctx>50k%tok  newChats  medTurns/chat');
for (const [name, from, to] of periods) {
  const r = replies.filter(x => x.d >= from && x.d <= to);
  const s = starts.filter(x => x.d >= from && x.d <= to);
  const first = r.map(x => x.d).sort()[0] || from;
  const days = (Date.parse(to) - Date.parse(from < first ? first : from)) / 864e5 + 1;
  const tok = r.reduce((a, x) => a + x.ctx + x.out, 0);
  const big = r.filter(x => x.ctx > 50000);
  const bigTok = big.reduce((a, x) => a + x.ctx + x.out, 0);
  console.log([name.padEnd(14), String(days).padStart(5), String(r.length).padStart(7), (r.length / days).toFixed(1).padStart(7),
    Math.round(tok / days / 1000 + 0) + 'k'.padStart(1), Math.round(tok / Math.max(r.length, 1) / 1000) + 'k',
    Math.round(med(r.map(x => x.ctx)) / 1000) + 'k', (100 * big.length / Math.max(r.length, 1)).toFixed(0) + '%',
    (100 * bigTok / Math.max(tok, 1)).toFixed(0) + '%', s.length, med(s.map(x => x.turns))].join('  '));
}
