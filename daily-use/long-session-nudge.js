// UserPromptSubmit hook: when a session's context gets long, ask Claude to suggest a handoff + fresh session.
// Part of the Applied Agentic AI independent study (token reduction). Every reply re-reads the whole context,
// so long sessions cost the most. Nudges once per band (120k, 220k, 320k ... tokens of context).
const fs = require('fs'), path = require('path'), os = require('os');

const FIRST = 120000, STEP = 100000;
let raw = '';
process.stdin.on('data', d => raw += d).on('end', () => {
  try {
    const input = JSON.parse(raw || '{}');
    const t = input.transcript_path;
    if (!t || !fs.existsSync(t)) return;
    let ctx = 0;
    for (const line of fs.readFileSync(t, 'utf8').split('\n')) {
      if (!line.includes('"usage"')) continue;
      try {
        const j = JSON.parse(line); const u = j.message && j.message.usage;
        if (j.type === 'assistant' && u) ctx = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
      } catch {}
    }
    if (ctx < FIRST) return;
    const band = Math.floor((ctx - FIRST) / STEP);
    const stateFile = path.join(os.tmpdir(), `claude-nudge-${input.session_id || 'x'}.txt`);
    const last = fs.existsSync(stateFile) ? parseInt(fs.readFileSync(stateFile, 'utf8')) : -1;
    if (band <= last) return;
    fs.writeFileSync(stateFile, String(band));
    const k = Math.round(ctx / 1000);
    console.log(JSON.stringify({
      systemMessage: `This session's context is about ${k}k tokens; every reply re-reads all of it.`,
      hookSpecificOutput: {
        hookEventName: 'UserPromptSubmit',
        additionalContext: `The session context is now about ${k}k tokens, and each reply re-reads all of it. After answering this message, briefly suggest (one or two sentences, in the user's language) writing a short handoff memo and continuing in a new session if the work will go on. Do not repeat this suggestion unless reminded again.`
      }
    }));
  } catch {}
});
