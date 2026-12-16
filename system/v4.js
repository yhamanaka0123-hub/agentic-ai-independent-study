// Token-saving system, version 4 (v3 + fixes for what grading v3 found, 2026-12-09).
// Fix F (task 3): the memo merged "a named person or an academic advisor" into one role. Keep people and roles exactly as the conversation states them.
// Fix G (task 1a): things to check were scattered after each item; put them together at the end.
// v3 fixes:
// Fix C (task 1a): shortening must not drop guesses-marked-as-guesses, things to check before sending, or next steps.
// Fix D (task 3): the memo keeps decisions separate from suggestions/plans.
// Fix E (task 1b): search as much as the answer needs, instead of keeping searches few.
// Earlier fixes, from v2:
// Fix A (task 3): the memo must keep the background facts the conversation relies on.
// Fix B (task 1a): never leave placeholders in rewritten documents; keep the original text instead.
// Task-agnostic rules applied around every Claude Code call:
// 1. Route tools per request: load only the tools a request needs (web tools for research, none otherwise).
//    Claude Code's own instructions and built-in tool definitions are ~34k tokens, re-read on every call.
// 2. Answer in chat: tell Claude not to save files, memories or docs unless asked,
//    because each extra call re-reads the whole context.
// 3. Compress long pasted history: if a pasted earlier conversation is long, turn it into a short
//    handoff memo once, with a light model, and paste the memo instead.

const WEB_PATTERN = /調べ|リサーチ|ニュース|最新|どんな会社|会社について|research|latest|news|look up|search/i;
const COMPRESS_THRESHOLD = 8000; // estimated tokens
const MEMO_MODEL = 'haiku';

const APPEND_PROMPT = [
  'Answer directly in this chat.',
  'Do not create or save files, memories, or documents unless the user explicitly asks.',
  'Use a tool only when the answer cannot be given well without it; when research is needed, search as much as a good answer needs.',
  'Keeping the answer focused must not drop what the user acts on: keep guesses marked as guesses, things to check before sending or submitting, and next steps. Put all the things to check together at the end of the answer, not scattered after each item.',
  'When rewriting the user\x27s documents, never leave placeholders such as [tools]; if a detail is unknown, keep the original wording and list what is missing after the text.'
].join(' ');

const MEMO_PROMPT = `以下は、以前の会話の記録です。この話を新しい会話で再開するための引き継ぎメモを作ってください。
- 最初に「前提」として、この人の状況（学年、卒業時期、目標、期限など、会話が当たり前としている事実）を書く
- 次に、決まったこと、提出・送信したもの（文面は原文のまま）、まだ決まっていないこと、次にやること、を見出しごとに箇条書きで
- 数字、固有名詞、日付は正確に残す
- 「決まったこと」と「提案・予定（まだ決まっていないこと）」は分けて書く。提案や予定を、決まったことや現状として書かない
- 会話で「推測」「要確認」とされていた点は、その扱いのまま残す
- 人の名前と役割は会話に書かれたとおりに書く。別々に書かれた人や窓口を1人にまとめたり、会話にない肩書きや関係を足したりしない
- 推測は書かない。全体で1000語以内
- メモだけを出力する`;

function estimateTokens(s) {
  let ascii = 0, other = 0;
  for (const ch of s) (ch.charCodeAt(0) < 128 ? ascii++ : other++);
  return Math.round(ascii / 4 + other);
}

function routeTools(text) {
  return WEB_PATTERN.test(text) ? ['WebSearch', 'WebFetch'] : [];
}

function toolArgs(tools) {
  // --tools "" disables all built-in tools; MCP servers are skipped with --strict-mcp-config.
  const list = tools.length ? tools.join(',') : '""';
  const args = ['--strict-mcp-config', '--tools', list, '--append-system-prompt', JSON.stringify(APPEND_PROMPT)];
  if (tools.length) args.push('--allowedTools', tools.join(','));
  return args;
}

module.exports = { estimateTokens, routeTools, toolArgs, COMPRESS_THRESHOLD, MEMO_MODEL, MEMO_PROMPT };
