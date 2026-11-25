// Estimate token usage per Claude chat conversation from a claude.ai data export.
// Usage: node scripts/chat_estimate.js private/chat-export/conversations.json
// Tokens are approximated: ASCII chars / 4, other chars (e.g. Japanese) ~1 token each.
// Hidden system prompts and raw file bytes are not in the export, so these are underestimates.
const fs = require('fs');
const file = process.argv[2] || 'private/chat-export/conversations.json';
const CAP = 200000;
const convs = JSON.parse(fs.readFileSync(file, 'utf8'));

const est = s => {
  if (!s) return 0;
  let ascii = 0, other = 0;
  for (const ch of s) (ch.charCodeAt(0) < 128 ? ascii++ : other++);
  return Math.round(ascii / 4 + other);
};
const blockText = b => {
  switch (b.type) {
    case 'text': return b.text;
    case 'thinking': return b.thinking;
    case 'tool_use': return JSON.stringify(b.input || '');
    case 'tool_result': return typeof b.content === 'string' ? b.content : JSON.stringify(b.content || '');
    default: return '';
  }
};

const rows = [];
for (const c of convs) {
  const msgs = (c.chat_messages || []).slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
  let ctx = 0, cumIn = 0, out = 0, turns = 0, tools = 0, attach = 0;
  for (const m of msgs) {
    let t = 0;
    for (const b of m.content || []) { t += est(blockText(b)); if (b.type === 'tool_use') tools++; }
    for (const a of m.attachments || []) { const x = est(a.extracted_content); t += x; attach += x; }
    // Context per reply can't exceed the model window; long chats get compacted. Cap at CAP.
    if (m.sender === 'assistant') { cumIn += Math.min(ctx, CAP); out += t; turns++; }
    ctx += t;
  }
  rows.push({ date: (c.created_at || '').slice(0, 10), name: (c.name || '(no title)').slice(0, 50), turns, tools, ctx, cumIn, out, attach, total: cumIn + out });
}

const sum = (a, k) => a.reduce((s, r) => s + r[k], 0);
const M = n => (n / 1e6).toFixed(1) + 'M';
const active = rows.filter(r => r.turns > 0);
console.log(`conversations: ${active.length}, est. total tokens: ${M(sum(active, 'total'))} (re-read input ${M(sum(active, 'cumIn'))}, output ${M(sum(active, 'out'))})`);

const byMonth = {};
for (const r of active) { const k = r.date.slice(0, 7); byMonth[k] = byMonth[k] || { n: 0, t: 0 }; byMonth[k].n++; byMonth[k].t += r.total; }
console.log('\nmonth   convs  tokens');
for (const k of Object.keys(byMonth).sort()) console.log(`${k}  ${String(byMonth[k].n).padStart(4)}  ${M(byMonth[k].t)}`);

const sorted = active.slice().sort((a, b) => b.total - a.total);
const top10 = sum(sorted.slice(0, Math.ceil(sorted.length * 0.1)), 'total');
console.log(`\ntop 10% of conversations = ${(100 * top10 / sum(active, 'total')).toFixed(0)}% of tokens`);
const buckets = [[1, 5], [6, 20], [21, 50], [51, 1e9]];
console.log('\nturns     convs  share of tokens');
for (const [lo, hi] of buckets) { const g = active.filter(r => r.turns >= lo && r.turns <= hi); console.log(`${lo}-${hi > 1e8 ? '' : hi}`.padEnd(10) + String(g.length).padStart(5) + '  ' + (100 * sum(g, 'total') / sum(active, 'total')).toFixed(0) + '%'); }

console.log('\ntop 25 conversations:');
for (const r of sorted.slice(0, 25)) console.log(`${r.date} turns=${String(r.turns).padStart(3)} tools=${String(r.tools).padStart(3)} ${M(r.total).padStart(6)}  ${r.name}`);

if (process.argv[3]) fs.writeFileSync(process.argv[3], 'date,turns,tools,context,reread_input,output,attachments,total,name\n' + active.map(r => [r.date, r.turns, r.tools, r.ctx, r.cumIn, r.out, r.attach, r.total, JSON.stringify(r.name)].join(',')).join('\n'));
