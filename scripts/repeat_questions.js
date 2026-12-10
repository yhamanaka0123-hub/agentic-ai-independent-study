// Count how often I ask the same kind of question in claude.ai, and what it costs.
// Usage: node --max-old-space-size=4096 scripts/repeat_questions.js <conversations.json> [--since YYYY-MM-DD]
// - Sorts each chat into question types by keywords in its title and first message (rough; a chat can match several).
// - For each type: chats, share of all estimated tokens, and median turns per chat.
// - A type with many chats or many turns is a candidate for a skill (a fixed answer format),
//   so one answer has everything and I do not have to ask again.
// - Token estimate: each assistant reply re-reads the whole chat so far (capped at 200k).
// - Prints counts only, never chat titles or text.
// Replaces the first version, which grouped chats by text similarity: job postings differ
// every time, so it mostly found translation requests.
const fs = require('fs');
const CAP = 200000;
const est = s => { if (!s) return 0; let a = 0, o = 0; for (const ch of s) (ch.charCodeAt(0) < 128 ? a++ : o++); return Math.round(a / 4 + o); };
const bt = b => b.type === 'text' ? b.text : b.type === 'thinking' ? b.thinking
  : b.type === 'tool_use' ? JSON.stringify(b.input || '')
  : b.type === 'tool_result' ? (typeof b.content === 'string' ? b.content : JSON.stringify(b.content || '')) : '';

const TYPES = {
  'job fit': /(合って|あって|向いて|fit|マッチ|応募すべき|出す(価値|かち)|worth applying)/i,
  interview: /(面接|interview|ケース面接|case interview)/i,
  'cover letter': /(カバーレター|cover letter|志望動機|motivation|essay|エッセイ)/i,
  resume: /(レジュメ|resume|履歴書|\bcv\b)/i,
  networking: /(coffee chat|networking|コーヒーチャット|お礼|thank you|follow.?up)/i,
  translation: /(和訳|翻訳|translat|英訳)/i,
  company: /(どんな会社|company research|企業研究)/i,
};

const args = process.argv.slice(2);
const file = args[0];
if (!file) { console.error('usage: node scripts/repeat_questions.js <conversations.json> [--since YYYY-MM-DD]'); process.exit(1); }
const i = args.indexOf('--since'); const from = i > 0 ? args[i + 1] : '';

let total = 0, chats = 0;
const r = {}; for (const k in TYPES) r[k] = { n: 0, tok: 0, turns: [] };
for (const c of JSON.parse(fs.readFileSync(file, 'utf8'))) {
  if (from && (c.created_at || '') < from) continue;
  const msgs = (c.chat_messages || []).slice().sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  const first = msgs.find(m => m.sender === 'human'); if (!first) continue;
  let ctx = 0, tok = 0, turns = 0;
  for (const m of msgs) {
    let t = 0; for (const b of m.content || []) t += est(bt(b)); for (const a of m.attachments || []) t += est(a.extracted_content);
    if (m.sender === 'assistant') { turns++; tok += Math.min(ctx, CAP) + t; }
    ctx += t;
  }
  total += tok; chats++;
  const text = (c.name || '') + ' ' + (first.content || []).map(bt).join(' ').slice(0, 300);
  for (const k in TYPES) if (TYPES[k].test(text)) { r[k].n++; r[k].tok += tok; r[k].turns.push(turns); }
}
console.log(`${chats} chats${from ? ' since ' + from : ''}`);
console.log('type'.padEnd(13) + 'chats'.padStart(6) + 'tokens'.padStart(8) + '  median turns');
for (const k of Object.keys(r).sort((a, b) => r[b].tok - r[a].tok)) {
  const s = r[k].turns.sort((a, b) => a - b);
  console.log(k.padEnd(13) + String(r[k].n).padStart(6) + ((100 * r[k].tok / (total || 1)).toFixed(1) + '%').padStart(8) + '  ' + (s[s.length >> 1] || 0));
}
