# Delivery Note (two-page summary)

**2026-12-15.** This is the short version. The [README](../README.md) has the full results, every version and all limitations.

## What this is
A small layer around Claude Code that cuts the tokens I spend without lowering the quality of the answers, plus the test set I used to check it. Success meant fewer tokens per task on five scripted tasks while keeping quality: on each task, the score could fall at most 2 points below the baseline (out of 25), and no rubric item could drop by more than 1 (`tasks/rubric.md`).

## Starting point
About 98% of my chat tokens (estimated, 1,552 conversations) and 97% of my Claude Code tokens (exact, 10 sessions) went to Claude re-reading earlier context, not to new questions and answers. Chats with 51+ turns were 8% of chats but 90% of tokens. In the test set, every call also re-read ~34k tokens of Claude Code's own instructions and tool definitions, and "summarize at the end" turns triggered extra calls that each re-read the whole context.

## MBA 290T knowledge used
- **Agent tools:** tool definitions are part of the prompt on every call, so loading fewer tools is a direct saving.
- **LLM behavior:** context is re-sent each turn, so long histories and extra tool calls multiply cost.
- **Evaluation:** fixed scripted tasks, a 5-item rubric, and a short control task so the system can't win by only helping long tasks.
- **Workflow design:** handoff memos instead of whole conversations, and matching each request to the setup it needs.

## What is new
Three rules run around every Claude Code request: load only the tools a request needs, answer in chat instead of saving files, and turn long pasted history into a short memo. Later versions added back what grading showed was lost, and v7 added three quality rules (interview formats, a full English check, no working notes). The same rules run in my daily Claude Code setup, with a hook that suggests a fresh session when context grows. For chat, a Chrome extension offers a new chat at a break from 20 turns (by 25 at the latest) and suggests a matching project.

## What is delivered
| Item | Where |
|---|---|
| The system, v1 to v7 (v7 is the one I use) | `system/` |
| Five test tasks and the scoring rubric | `tasks/` |
| Scripts to run the tests and measure usage | `scripts/` |
| Token, cost and quality data | `results/` |
| Rules, hooks and the job-fit skill I use daily | `daily-use/` |
| Chrome extension that offers a new chat at a break from 20 turns, links the split chats, and suggests a matching project | `chat-switch-ext/` |
| Findings and write-ups for each version | `notes/` |
| Hours log (46.75 hours) | Google Sheet, shared separately |

## Main result
On the five test tasks, v7, the version I use, spent 82% fewer tokens than the baseline (3,221k → 572k) and cost 50% less at API prices. Its quality was 111 of 125 against the baseline's 113: four tasks scored the same, and the task that resumes a long discussion lost 2 points (still within the success criterion) because its short memo left out dropped options and a draft. v7 is v4 plus three rules for v4's weak spots, mainly missed English mistakes; v4 itself was -84% tokens and -56% cost but scored lower (108.5). v5 was about 20% cheaper than v4, but it mixed up a decision in one task's final summary, so I did not adopt it. Every version run on all five tasks cut tokens by 82–86%, so I chose between them on quality.

I also ran a small test of when to move to a new chat, using two made-up conversations. A memo made at a clean break scored 1.75 points below the full conversation on average (out of 25); a memo made mid-task scored 3.75 below. This suggests finishing the current piece of work before switching.

In my real chat use (estimated from a Dec 15 export, per reply), replies used fewer tokens after the Nov 25 rules (76k in the 30 days before → 50k), and the Chrome extension added little on top (47k from Dec 9). The result depends on which "before" window I use: the 21 days before Nov 25 were already at 49k. In my real Claude Code use (exact), tokens per model call fell 42% after Nov 25 (290k → 169k).

The Chrome extension's project suggestion was right for 70 of the 91 chats where it made one (77%), tested on 343 of my chats that are already in a project. I loosened its cut-offs on Dec 15 because the first, stricter ones (29 of 34 right) made only 2 suggestions in a week. Since Dec 15, one click moves the chat into the suggested project.

## How to check it
1. Run `node scripts/compare.js baseline v4 v7` for the token and cost totals (any versions can be named). Per-turn data is in `results/runs.csv`.
2. Read `results/quality.csv`. The notes column records my review of each score.
3. To run a task yourself, follow "How to run" in the README. The task inputs contain personal data and are not in the repository, so the original runs can't be reproduced from the repository alone.

## Where the data comes from
| Data | Source | Exact or estimated | In the repository |
|---|---|---|---|
| Chat usage | My claude.ai exports (Nov 25 and Dec 15) | Estimated | Totals only |
| Claude Code usage | Local logs (10 sessions for the baseline; 39 before and after Nov 25), read by `scripts/cc_usage.js` | Exact | Totals only |
| Test runs | Five tasks run with `scripts/run_task.js` | Exact | `results/runs.csv` |
| Quality scores | Scored by Claude, then reviewed by me | Judgment, using `tasks/rubric.md` | `results/quality.csv` |
| Project suggestion test | Titles of my own chats, read in my browser | Exact counts | Totals only |
| Switching test | Two made-up conversations, 12 runs | Judgment, scored by Claude | Summary in the README only |
| Task inputs and full answers | My own documents and chats | n/a | No, they contain personal data |

## What to keep in mind
- These are results on scripted tasks from one person's usage, mostly with one run per condition. Savings in daily use should be smaller.
- Chat numbers are estimates from an export. Claude Code numbers are exact.
- The switching test is too small to prove the pattern, and Claude knew which condition it was scoring. It did not test the Chrome extension itself.
- I also tried a shorter handoff memo (v6) on one task. It used about 13% fewer tokens than v4 over two runs, but both answers missed a schedule conflict. I have not scored it or adopted it.
