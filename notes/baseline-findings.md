# Baseline findings (2026-11-25)

## Data
- **Claude Code:** 10 local sessions (Sep–Nov 2026), exact token counts from the session logs in `~/.claude/projects/`.
- **Claude chat:** 1,552 conversations (Sep 2025–Nov 2026) from the claude.ai data export. Tokens are estimated from text length with `scripts/chat_estimate.js` (ASCII chars / 4, other chars ≈ 1 token each; each reply's re-read context capped at 200k tokens).

## Findings
1. **Re-reading context is almost all of the cost.** About 97% of Claude Code tokens were cache reads of the earlier conversation. In chat, about 98% of the estimated tokens were re-read input and about 2% were Claude's output.
2. **A few long conversations drive the total.** In chat:

   | Turns per conversation | Conversations | Share of tokens |
   |---|---|---|
   | 1–5 | 819 | ~0% |
   | 6–20 | 445 | 3% |
   | 21–50 | 161 | 7% |
   | 51+ | 127 | 90% |

   The top 10% of conversations account for 94% of estimated tokens. The two largest ran over 1,000 turns each.
3. **The same pattern shows up in both tools.** One Claude Code session with 460 calls used about 193M tokens, while short sessions used under 10M.

## Implication
The biggest lever is conversation length, which does not depend on the task type. Short conversations cost almost nothing, so optimizing them is not worth it.

## Design decision
- Build a **general** system that works on any task (for example: hand off and restart when a conversation gets long, route simple tasks to a lighter setup, load only the context a task needs).
- Measure it on a **fixed test set** of 3 recurring task types, so before/after comparisons are fair:
  1. Company research, interview prep, resume tailoring
  2. Reading a course assignment and deciding how to approach it
  3. Continuing a long, multi-day discussion
- Keep routing cheap (rules or a light model), since routing itself costs tokens.

## Test-set baseline (Claude Code headless, 2–6 scripted turns per task, 2026-11-25)
Run with `scripts/run_task.js`; per-turn numbers in `results/runs.csv`.

| Task | Turns | Total tokens | Cache read |
|---|---|---|---|
| task1a-apply (light research, tailor resume, apply) | 5 | 617,357 | 87% |
| task1b-interview (new session weeks later; pastes 1a conversation; deep research) | 5 | 1,069,719 | 90% |
| task2-assignment-plan | 6 | 661,772 | 85% |
| task3-continue-discussion | 6 | 951,274 | 88% |
| task4-quick-check (control: short 2-turn task) | 2 | 83,896 | 76% |

Task 1 was split into 1a and 1b after the first run (`pilot-task1-job-prep`, 989,339 tokens), because in practice applying and interview prep happen weeks apart in separate conversations, and the user has to re-establish what was submitted. Task 4 is a control: the system should not make short tasks heavier.

Observations:
- **Fixed setup overhead:** the first call already writes ~34k tokens of Claude Code instructions and tool definitions to cache before any task content, and every later call re-reads it.
- **Extra calls multiply cost:** in task1 and task3, the final "summarize" turn took 4 model calls (likely trying to save a file without permission) and cost 3–4x a normal turn, because each call re-reads the full context. Task1's first turn took 7 calls for web research (242k tokens).
- Quality was not scored yet at this point; it was scored later with `tasks/rubric.md` (`results/quality.csv`).

## Limitations
- Chat numbers are estimates. Hidden system prompts and raw file contents are not in the export, so they undercount; the 200k cap is an assumption about compaction.
- Claude Code sample is small (10 sessions).
- Raw data and per-conversation results stay in `private/` and are excluded from the repository.
