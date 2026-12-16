# v1 results (2026-11-25)

Same 5 test tasks and scripted turns as the baseline, run with `node scripts/run_task.js <task> v1`. Table from `node scripts/compare.js`.

| Task | Baseline tokens | v1 tokens | Change | Cost change | Quality (base → v1) |
|---|---|---|---|---|---|
| task1a-apply | 617,357 | 99,088 | -84% | -44% | 22 → 21 |
| task1b-interview | 1,069,719 | 231,211 | -78% | -36% | 23 → 23 |
| task2-assignment-plan | 661,772 | 59,593 | -91% | -78% | 23 → 23 |
| task3-continue-discussion | 951,274 | 126,058 | -87% | -80% | 22 → 21 |
| task4-quick-check | 83,896 | 11,716 | -86% | -61% | 23 → 23 |
| **Total** | 3,384,018 | 527,666 | **-84%** | **-59%** | |

Cost figures corrected 2026-12-11 (the script had added up a running total; tokens were not affected).

Quality scores were first given by Claude with `tasks/rubric.md` (max 25); I reviewed them later and they did not change (`results/quality.csv`). Every v1 run meets the "keeps quality" rule (total no more than 2 below baseline, no item down by more than 1).

## What v1 does (`system/v1.js`)
Three task-agnostic rules, applied to every call:
1. **Route tools per request.** Load web tools only when the request asks for research; otherwise load no tools and skip MCP servers. A one-word prompt costs ~38.5k tokens with the default setup, ~4.8k with web tools only, and ~3.5k with none.
2. **Answer in chat.** An appended instruction tells Claude not to save files, memories or documents unless asked. In the baseline, final "summarize" turns took 4 calls (saving memories, trying to create docs), each re-reading the full context.
3. **Compress long pasted history.** If pasted history is over ~8k estimated tokens, a light model (Haiku) turns it into a handoff memo once, and the memo is pasted instead. In task 3 the memo cost 72k tokens once, after which each turn cost 6–12k instead of 100–125k.

## Why cost fell less than tokens
Most removed tokens were cache reads, which are the cheapest kind. Web searches are billed per search, so research-heavy tasks (1a, 1b) kept more of their cost. The project's success criterion is tokens per task, and usage limits track tokens, so the token number is the main result.

## Quality notes
- 1a: v1 left `[tools]` placeholders in two resume bullets instead of leaving the original lines (less ready to use).
- 3: the memo kept the decisions and open items, but v1 asked whether the user would still be enrolled in spring 2027. The full history made clear it is the final semester. Compression can drop context like this.

## Next ideas
- Make memo creation part of the normal flow (save a short handoff when an application is submitted), so 1b-style tasks never need the full history.
- Check whether routing by keywords misses research requests phrased differently.
- Run each condition more than once; single runs vary.
