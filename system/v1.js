// Token-saving system, version 1. Task-agnostic rules applied around every Claude Code call.
// 1. Route tools per request: load only the tools a request needs (web tools for research, none otherwise).
//    Claude Code's own instructions and built-in tool definitions are ~34k tokens, re-read on every call.
// 2. Answer in chat: tell Claude not to save files, memories or docs unless asked,
//    because each extra call re-reads the whole context.
// 3. Compress long pasted history: if a pasted earlier conversation is long, turn it into a short
//    handoff memo once, with a light model, and paste the memo instead.

const WEB_PATTERN = /調べ|リサーチ|ニュース|最新|どんな会社|research|latest|news|look up/i;
const COMPRESS_THRESHOLD = 8000; // estimated tokens
const MEMO_MODEL = 'haiku';

const APPEND_PROMPT = [
  'Answer directly in this chat.',
  'Do not create or save files, memories, or documents unless the user explicitly asks.',
  'Use a tool only when the answer cannot be given well without it, and keep searches few.'
].join(' ');

const MEMO_PROMPT = `以下は、以前の会話の記録です。この話を新しい会話で再開するための引き継ぎメモを作ってください。
- 決まったこと、提出・送信したもの（文面は原文のまま）、まだ決まっていないこと、次にやること、を見出しごとに箇条書きで
- 数字、固有名詞、日付は正確に残す
- 推測は書かない。全体で800語以内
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
