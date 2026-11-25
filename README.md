# Cutting My Own Claude Token Usage

Applied Agentic AI Independent Study (Haas MBA, Fall B 2026, 1 unit). **Draft — midpoint version.**

I use Claude chat and Claude Code heavily every day. This project measures where my tokens actually go, builds a small task-agnostic layer around Claude Code that removes the waste, and checks on a fixed test set that output quality holds.

**Result so far:** across 5 test tasks, tokens per task fell **84%** (3.38M → 0.53M) with no meaningful quality drop (provisional rubric scores within 1 point of baseline).

## Starting point
- **Chat (1,552 conversations, estimated):** about 98% of tokens are Claude re-reading earlier conversation. Conversations with 51+ turns are 8% of conversations but 90% of tokens.
- **Claude Code (10 sessions, exact):** about 97% of tokens are cache reads of earlier context.
- **Test-set baseline:** every call re-reads ~34k tokens of built-in tool definitions, and "summarize at the end" turns trigger extra calls (saving memories, creating docs) that each re-read the whole context.

Details: [notes/baseline-findings.md](notes/baseline-findings.md).

## MBA 290T knowledge used
- **Agent tools:** tool definitions are part of the prompt on every call, so loading fewer tools is a direct saving.
- **LLM behavior:** context is re-sent each turn; long histories and extra tool calls multiply cost.
- **Evaluation:** fixed scripted tasks, a 5-item rubric, and a short control task so the system can't win by only helping long tasks.
- **Workflow design:** handoff memos instead of pasting whole conversations, matching each request to the setup it needs.

## What is new here
`system/v1.js` applies three rules to any request:
1. **Route tools per request** — web tools only when the request asks for research; otherwise no tools and no MCP servers.
2. **Answer in chat** — no unrequested file, memory or document saves.
3. **Compress long pasted history** — a light model turns it into a handoff memo once.

## Evidence
| Task | Baseline | v1 | Change | Quality (/25) |
|---|---|---|---|---|
| 1a Apply to a job (light research, tailor resume) | 617,357 | 99,088 | -84% | 22 → 21 |
| 1b Interview prep weeks later (paste 1a, deep research) | 1,069,719 | 231,211 | -78% | 23 → 23 |
| 2 Plan a course assignment | 661,772 | 59,593 | -91% | 23 → 23 |
| 3 Resume a long multi-day discussion | 951,274 | 126,058 | -87% | 22 → 21 |
| 4 Control: quick 2-turn English check | 83,896 | 11,716 | -86% | 23 → 23 |

API-equivalent cost fell 61% (less than tokens, because removed tokens were mostly cheap cache reads). Per-turn data: `results/runs.csv`; scores: `results/quality.csv`; write-up: [notes/v1-results.md](notes/v1-results.md).

## Limitations
- Chat numbers are estimates from an export; system prompts and file contents are missing.
- One run per task and condition; runs vary.
- Quality scores are provisional (scored by Claude) until I review them.
- Compression can drop context (task 3 lost that spring 2027 is my final semester).
- Tested in headless Claude Code with scripted turns, not my live interactive use; chat itself can't be changed this way.
- Five task types from one person's usage.

## How to run
Requires Node.js and Claude Code logged in with a subscription.
```bash
node scripts/run_task.js tasks/task2-assignment-plan.json baseline
node scripts/run_task.js tasks/task2-assignment-plan.json v1
node scripts/compare.js
```
Task inputs live in `private/` (personal data, not in the repository). `scripts/chat_estimate.js` estimates tokens from a claude.ai export.
