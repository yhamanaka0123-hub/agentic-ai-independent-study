# v5 design: route tasks to models by task type (2026-12-10)

Status: built and run once (2026-12-10). Tokens and cost are measured. Quality is reviewed by Yuka: tasks 1a, 1b, 2 and 4 score 21, 21, 22 and 21 (baselines 22, 23, 23, 23), all within the "keeps quality" rule in `tasks/rubric.md` (1b and 4 are at the limit of -2); task 3 fails it: it drops to 19 (baseline 22) because the Haiku-written final memo moved a fall decision to spring.

What was built: one regex rule (`routeModel` in `system/v5.js`) on top of v4. It sends fixed-procedure turns (summarize, list, table, format) to Haiku and keeps compare, rewrite and judgment turns on the default model. There is no multi-agent orchestrator. 

## Decision (Yuka, 2026-12-10): not adopted
v5 is not used in daily use; daily use stays on the v4 rules. Reasons: cost fell only 14% (tokens about the same), quality fell 1–2 points on 4 tasks, and on task 3 the Haiku-written final memo mixed up a decision (moved MBA 290N from fall to spring). Keeping decisions correct in long chats is the main quality goal of this study, so a 14% saving is not worth that risk. Caveat: one run per task, so this is a conclusion from a single trial.

## Where the idea came from
On 11/25 the question was whether the tasks had to be fixed in advance, or whether an orchestrator could route any task and cut tokens. The answer then: the system can work for any task, but measuring the effect needs fixed tasks, so the test tasks are a yardstick, not the scope. The orchestrator idea had three parts:

1. Route by task: simple work to a light model (Haiku), hard work to a strong model.
2. When a chat gets long, write a handoff memo and move to a new chat.
3. Give each task only the notes and files it needs.

Parts 2 and 3 went into v1–v4 (long-chat handoff and memo, the chat-switch extension, the tool router `WEB_PATTERN`, and `MEMO_MODEL = 'haiku'` for memos). Part 1, routing the main work between models, was never built. v5 adds it.

## What v5 changes
- **Fixed-procedure work → Haiku.** Summarizing long history, searching files or records, reformatting, writing rows into a table.
- **Thinking work → the strong model (current default).** Design, rewriting prose, answers that need judgment.
- **How to decide:** start with a simple rule, in the same style as `WEB_PATTERN` in `system/v4.js` (find / summarize / format → Haiku). Build a separate orchestrator only if the rule turns out to be too weak.
- **Where it runs:**
  - Test harness: `system/v5.js`, extending v4 with a model choice per task.
  - Daily use in Claude Code: a rule in `daily-use/CLAUDE.md` to hand fixed-procedure work to a subagent with `model: haiku`.
  - claude.ai: the chat-switch extension cannot change the model by itself; at most it can suggest using Haiku for that kind of request.

## How to measure
- Run the same tasks as before (`tasks/task1a`, `task1b`, `task2`, `task3`, `task4`) with v4 and v5.
- Compare tokens, cost, and quality (`tasks/rubric.md`, max 25).
- If a task's quality drops under Haiku, send that task type back to the strong model and note it.

## Risks to check
- A subagent starts fresh and re-reads its context each time, so for short tasks routing may add tokens instead of saving them (a guess; the measurement will show it).
- Cost matters as well as tokens: Haiku tokens are cheaper, so total cost may fall even where tokens do not.
- The routing rule may misclassify a request; log which model each task went to.

## Open questions
- Which of the five tasks contain enough fixed-procedure work for routing to matter.
- Whether to route a whole task to one model, or split one task into a Haiku part and a strong-model part.

## First results (1 run per task, 2026-12-10)

| Task | Turns sent to Haiku | v4 cost | v5 cost | Change |
|---|---|---|---|---|
| task1a-apply | 5 | $1.56 | $1.50 | -4% |
| task1b-interview | 5 | $3.10 | $2.70 | -13% |
| task2-assignment-plan | 2, 6 | $0.86 | $0.47 | -45% |
| task3-continue-discussion | 6 | $0.97 | $0.89 | -8% |
| task4-quick-check | 2 | $0.11 | $0.11 | 0% |
| **Total** | | **$6.60** | **$5.67** | **-14%** |

Total tokens barely moved (520k -> 518k): routing saves money, not tokens. One run per task, so small differences are noise. Next: score v5 quality, mainly the Haiku turns.
