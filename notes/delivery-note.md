# Delivery Note

**Draft, 2026-12-12.** The comparison of my real chat usage before and after the change will be added after the Dec 15 export.

## What this is
A small layer around Claude Code that cuts the tokens I spend without lowering the quality of the answers, plus the test set I used to check it. Start with the [README](../README.md) for the full results and limitations.

## What is delivered
| Item | Where |
|---|---|
| The system, v1 to v5 (v4 is the one I use) | `system/` |
| Five test tasks and the scoring rubric | `tasks/` |
| Scripts to run the tests and measure usage | `scripts/` |
| Token, cost and quality data | `results/` |
| Rules, hooks and the job-fit skill I use daily | `daily-use/` |
| Chrome extension that offers a new chat after 20 turns | `chat-switch-ext/` |
| Findings and write-ups for each version | `notes/` |

## Main result
On the five test tasks, v4 used 84% fewer tokens than the baseline (mean of two runs) and cost 56% less at API prices. In both runs, every task scored within 2 points of the baseline out of 25, which meets my rule for keeping quality. v5 was about 20% cheaper than v4, but it mixed up a decision in one task's final summary, so I did not adopt it.

I also ran a small test of when to move to a new chat, using two made-up conversations. A memo made at a clean break scored 1.75 points below the full conversation on average (out of 25); a memo made mid-task scored 3.75 below. This suggests finishing the current piece of work before switching.

## How to check it
1. Run `node scripts/compare.js` for the baseline, v1 and v2 totals. Per-turn data for v4 and v5 is in `results/runs.csv`.
2. Read `results/quality.csv`. The notes column says whether I reviewed a score or whether it is still Claude's provisional score.
3. To run a task yourself, follow "How to run" in the README. The task inputs contain personal data and are not in the repository, so the original runs can't be reproduced from the repository alone.

## Where the data comes from
| Data | Source | Exact or estimated | In the repository |
|---|---|---|---|
| Chat usage | My claude.ai export (1,552 conversations) | Estimated | Totals only |
| Claude Code usage | Local logs of 10 sessions, read by `scripts/cc_usage.js` | Exact | Totals only |
| Test runs | Five tasks run with `scripts/run_task.js` | Exact | `results/runs.csv` |
| Quality scores | Claude's provisional scores; the notes column shows which ones I reviewed | Judgment, using `tasks/rubric.md` | `results/quality.csv` |
| Switching test | Two made-up conversations, 12 runs | Judgment, scored by Claude | Summary in the README only |
| Task inputs and full answers | My own documents and chats | n/a | No, they contain personal data |

## What to keep in mind
- These are results on scripted tasks from one person's usage, mostly with one run per condition. Savings in daily use should be smaller.
- Chat numbers are estimates from an export. Claude Code numbers are exact.
- The switching test is too small to prove the pattern, and Claude knew which condition it was scoring. It did not test the Chrome extension itself.
- I also tried a shorter handoff memo (v6) on one task. It used about 13% fewer tokens than v4 over two runs, but both answers missed a schedule conflict. I have not scored it or adopted it.
