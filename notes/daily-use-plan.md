# Daily-use plan (next step after v2)

This is the plan as written on 2026-11-25. What I actually did is in the README ("Daily use"): the rules went into the global `~/.claude/CLAUDE.md`, and a handoff memo is written only when I move work to a new session or ask for one.

The test runs show the rules work in scripted, headless Claude Code. The stronger evidence is whether my **real** usage drops. Plan:

## What to change in daily use
1. **Fewer tools per session.** In the Claude desktop app, turn off connectors a session does not need (Gmail, Calendar, job tracker, etc.). Their tool descriptions are loaded into every call.
2. **Answer in chat.** Add the v1/v2 rule ("don't save files, memories or docs unless I ask") to each project's `CLAUDE.md`.
3. **Hand off instead of continuing.** When a conversation passes ~50 turns or a task is done, ask for a handoff memo (the `handoff` skill), start a new session, and paste only the memo. For job applications, save the memo when applying, and use it when an interview invite comes.
4. **Chat too.** Same habit in Claude chat: new conversation + short memo instead of continuing a 100+ turn thread.

## How to measure
- Claude Code: `node scripts/cc_usage.js --since 2026-11-26` each week. Compare tokens per session, median calls, and the number of 100+ call sessions with the weeks before. Note: the week of 2026-11-23 includes one-call login checks from setting up this project.
- Chat: request a new claude.ai export near the end and rerun `scripts/chat_estimate.js` on conversations after the change date.

## Limits
Real usage is not controlled: the mix of tasks changes week to week, so a drop could come from lighter work. Report it next to the controlled test-set results, not instead of them.
