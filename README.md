# Cutting My Own Claude Token Usage

Applied Agentic AI Independent Study (Haas MBA, Fall B 2026, 1 unit). **Updated 2026-12-16.** Two-page summary: [notes/delivery-note.md](notes/delivery-note.md).

I use Claude chat and Claude Code heavily every day. This project measures where my tokens actually go, builds a small task-agnostic layer around Claude Code that removes the waste, and checks on a fixed test set that output quality holds.

**Success criterion:** fewer tokens per task on five scripted tasks while keeping quality: on each task, the score may fall at most 2 points below the baseline (out of 25), and no rubric item may drop by more than 1 (`tasks/rubric.md`).

**Main result:** I adopted v7 on 2026-12-15. It used **82% fewer tokens** than the baseline (3.22M → 0.57M), cost 50% less at API prices, and kept quality on all five tasks (111 of 125; baseline 113). Every version run on all five tasks cut tokens by 82–86%, so I chose on quality: v2 saved the most but lost quality on two tasks, and v5 (a cheaper model for simple turns) cut cost about 20% below v4 but got a decision wrong, so I adopted neither. In real use, Claude Code tokens per model call fell 42% (exact), and chat tokens per reply fell from 76k (30 days before Nov 25) to 47k (Dec 9–15; estimated). The hours log is a Google Sheet shared separately.

## Starting point
- **Chat (1,552 conversations, estimated):** about 98% of tokens are Claude re-reading earlier conversation. Conversations with 51+ turns are 8% of conversations but 90% of tokens.
- **Claude Code (10 sessions, exact):** about 97% of tokens are cache reads of earlier context.
- **Test-set baseline:** every call re-reads ~34k tokens of Claude Code's own instructions and tool definitions, and "summarize at the end" turns trigger extra calls (saving memories, creating docs) that each re-read the whole context.

Details: [notes/baseline-findings.md](notes/baseline-findings.md).

## MBA 290T knowledge used
- **Agent tools:** tool definitions are part of the prompt on every call, so loading fewer tools is a direct saving.
- **LLM behavior:** context is re-sent each turn; long histories and extra tool calls multiply cost.
- **Evaluation:** fixed scripted tasks, a 5-item rubric, and a short control task so the system can't win by only helping long tasks.
- **Workflow design:** handoff memos instead of pasting whole conversations, matching each request to the setup it needs.

### Sources
- **MBA 290T course materials:** the four ideas above.
- **Claude Code documentation:** the features the system is built on: print mode (`claude -p --output-format json`), `--tools`, `--allowedTools`, `--strict-mcp-config`, `--append-system-prompt`, `--settings`, `--model`, `--session-id` and `--resume`; `CLAUDE.md` files, hooks (`daily-use/long-session-nudge.js`, `daily-use/precompact-keep.js`) and skills (`daily-use/skills/`).
- **Chrome extension documentation:** Manifest V3 content scripts, used in `chat-switch-ext/`.
- **My own usage data:** claude.ai data exports and local Claude Code logs (see "Where the data comes from" in [notes/delivery-note.md](notes/delivery-note.md)).

## What is new here
`system/v1.js` applies three rules to any request:
1. **Route tools per request** — web tools only when the request asks for research; otherwise no tools and no MCP servers.
2. **Answer in chat** — no unrequested file, memory or document saves.
3. **Compress long pasted history** — a light model turns it into a handoff memo once.

`system/v2.js` fixes the two quality drops v1 showed: the memo keeps background facts (year, deadlines), and rewrites never leave placeholders.

`system/v3.js` and `system/v4.js` fix what grading v2 and v3 found: shortening must keep guesses marked as guesses, things to check before sending, and next steps (listed together at the end); the memo keeps decisions apart from suggestions and keeps people and roles exactly as stated; research searches as much as the answer needs.

`system/v5.js` adds one rule on top of v4: turns that follow a fixed procedure (summarize, list, table, format) go to Haiku, while compare, rewrite and judgment turns stay on the default model. It is a single regex rule, not a multi-agent orchestrator ([notes/v5-design.md](notes/v5-design.md)). **Not adopted:** it saved about 20% of cost against v4 (one run per task), but on task 3 the cheaper model moved a decision from fall to spring in the final memo, and keeping decisions correct is the main quality goal here.

`system/v7.js` adds three rules to v4 for weak spots I found while grading: cover every likely interview format, check every sentence for English mistakes, and leave out working notes. **Adopted for daily use (2026-12-15):** it uses about 13% more tokens than v4 but is still -82% against the baseline (cost -50%), and its total score (111 of 125) is the closest to the baseline (113) of any version run on all five tasks (see Evidence). `v6`, a shorter handoff memo, was tried on task 3 only: about 13% fewer tokens than v4 over two runs, but both answers missed a schedule conflict, so I dropped it.

**Daily use:** the same rules are in `~/.claude/CLAUDE.md` for all my Claude Code sessions, plus a hook that suggests a handoff and a fresh session once a session's context passes ~120k tokens. Chat gets a personal-preferences text ([notes/chat-preferences.md](notes/chat-preferences.md)). Real usage is tracked weekly with `scripts/cc_usage.js` ([notes/daily-use-plan.md](notes/daily-use-plan.md)).

- Chat, before and after (Dec 15 export, estimated, per reply; I compare per reply, not per day, because how much I used chat changed a lot between periods):

  | Period | Est. tokens per reply | Replies whose context passed 50k |
  |---|---|---|
  | Before Nov 25 (all; last 30 days) | 69k; 76k | 43%; 39% |
  | Nov 25–Dec 8 (rules only) | 50k | 26% |
  | Dec 9–15 (rules + Chrome extension) | 47k | 29% |

  Replies used fewer tokens after the rules, but the extension added little on top. The "before" level depends on the window: the 21 days before Nov 25 were already at 49k and 24%. The extension offered a new chat 51 times by Dec 15, and I moved 17 times. Most of the other times I was in the middle of something and wanted to keep going, which fits the switching test: a fixed turn count often lands mid-task. A better trigger would be a natural break (a task finished or the topic changed), not a number of turns. Version 0.2.8 adds this (see [Chrome extension](#chrome-extension) below), but I have not measured it in real use yet. The project suggestion, with its first strict cut-offs, appeared only twice in real use.
- Claude Code, before and after (exact, from local logs with `node scripts/cc_usage.js --split 2026-11-25`, measured on Dec 15): tokens per model call fell from 290k to 169k (-42%), and per session from 38.9M to 13.6M. Sessions with 100+ calls went from 4 of 8 (before Nov 25) to 5 of 31 (after). Part of the per-session drop is the hook moving me to fresh sessions, and the Nov 23 week includes one-call setup checks; the task mix also differs.
- `chat-switch-ext/` is a small Chrome extension for myself (see [Chrome extension](#chrome-extension) below).
- In Claude Code, a PreCompact hook (`daily-use/precompact-keep.js`) tells the summary what it must keep.
- Job-fit questions take a lot of back-and-forth (median 12 turns; only cover letters, with just 3 chats, were higher), so I turned my best answer format into a reusable skill (`daily-use/skills/job-fit/`).
- The files I install into `~/.claude` are kept in `daily-use/`.

## Evidence
| Task | Baseline | v2 | v4 (mean of 2 runs) | v4 change | Quality (/25, base / v2 / v4) |
|---|---|---|---|---|---|
| 1a Apply to a job (light research, tailor resume) | 617k | 70k | 91k (88k–93k) | -85% | 22 / 19 / 22 |
| 1b Interview prep weeks later (paste 1a, deep research) | 1,070k | 202k | 208k (193k–223k) | -81% | 23 / 22 / 22 |
| 2 Plan a course assignment | 500k (2 runs: 338k–662k) | 56k | 62k (62k–63k) | -88% | 23 / 23 / 22 |
| 3 Resume a long multi-day discussion | 951k | 128k | 134k (132k–135k) | -86% | 22 / 19 / 20 |
| 4 Control: quick 2-turn English check | 82k (2 runs) | 10k | 11k | -86% | 23 / 23 / 22 |
| **Total** | 3,221k | 466k | 506k | -84% | |

v4 was run twice, with similar totals (520k and 491k; -84% and -85%). The table shows the first run's quality scores; the second run scored 22 / 23 / 23 / 20 / 21 (same task order), so both runs keep quality within my rule on all five tasks. v1 and v3 token numbers are in `results/`. v3 was run on three tasks; I used its answers to write v4's fixes but did not record its scores. v5 vs the first v4 run: tokens about the same (520k → 518k), cost $1.93 → $1.54 (-20%), see [notes/v5-design.md](notes/v5-design.md).

With v2, API-equivalent cost fell 61% (v4: 56%; less than tokens, because removed tokens were mostly cheap cache reads). Per-turn data: `results/runs.csv`; scores: `results/quality.csv`; write-ups: [notes/v1-results.md](notes/v1-results.md), [notes/v2-results.md](notes/v2-results.md).

### v7: fixing v4's weak spots
| Task | v4 tokens (mean of 2) | v7 tokens | v4 quality (run 1, run 2) | v7 quality |
|---|---|---|---|---|
| 1a | 91k | 99k | 22, 22 | 22 |
| 1b | 208k | 249k (2 runs) | 22, 23 | 23, 23 |
| 2 | 62k | 66k | 22, 23 | 23 |
| 3 | 134k | 143k | 20, 20 | 20 |
| 4 | 11k | 16k (2 runs) | 22, 21 | 23, 23 |
| **Total** | 506k | 572k (-82% vs baseline) | | |

I reviewed all the v7 scores. The clearest gain is on task 4, where v7 corrected English mistakes that v4 missed. But I wrote the rules after seeing v4's answers to these same tasks, and scores move by a point or two between runs of the same version, so this does not show that v7 is better in general. I adopted it anyway: missing English mistakes is the costliest failure in my real use (applications and emails), and the extra tokens are small next to what the rules save.

### Does it matter when I switch to a new chat?
In daily use, summaries seemed worse when I moved to a new chat in the middle of something. I ran a small test on 2026-12-12 with two made-up conversations. Each was cut once at a clean break and once mid-task, and the same four follow-up questions were asked with either the full conversation or only a Haiku memo (two memos per cut, 12 runs in total).

| Where the conversation was cut | Memo score vs full conversation (/25, mean of 4) | Memo runs within 2 points |
|---|---|---|
| Clean break | -1.75 | 4 of 4 |
| Mid-task | -3.75 | 0 of 4 |

This suggests finishing the current piece of work before switching. The conversations were too short to save any tokens, so this test only compares quality. My own impression from using the extension is the same: moving at a good stopping point works much better.

### Chrome extension
Long chats are where most of my chat tokens go, so `chat-switch-ext/` (version 0.2.8) works on that directly. Each feature came from a problem I hit while using it:

| What I noticed | What the extension does now |
|---|---|
| Moving automatically at 20 turns cut me off mid-task | Asks first: move now, or keep going and be asked again at the next break, or 5 turns later at the latest |
| The prompt did not appear in some long chats | Also checks chats continued on my phone or after a reload |
| Split chats are hard to find again | Lists the earlier and later chats of the same thread as links |
| Related chats pile up outside projects | Suggests one existing project when similar chats are already there, and moves the chat there in one click |
| Of 51 prompts by Dec 15 I moved only 17 times; most others came mid-task | From 20 turns, asks only when my last message looks like a break (thanks or "done", "next" or "by the way", or a clear change of topic), and always by 25 turns. Added in 0.2.8: built, but not yet measured in real use |

The extension's interface is in Japanese because I built it for my own use. An English translation is below each image.

![Prompt asking whether to move to a new chat](chat-switch-ext/screenshots/move-prompt.png)

*From 20 turns, when my last message looks like a break. Text: "It's been 20 turns, and this looks like a good break, so you can move to a new chat." Buttons: "Good place to stop, move" and "Keep going a bit longer". If no break is found, it asks at 25 turns with slightly different wording.*

![Suggestion to add the chat to a project](chat-switch-ext/screenshots/project-suggest.png)

*When the title matches chats in a project. Text: "Add this chat to 'Independent Study'?" Buttons: "Add" and "Don't add".*

These two images show the extension's own messages and button styles. To keep my chat titles private, I drew them on an empty claude.ai page; the project name is an example.

The project suggestion compares chat titles. I tested it on my chats that are already in a project, leaving each one out in turn. The first, strict cut-offs made only 2 suggestions in a week of real use, so on 2026-12-15 I tested 18 settings and loosened them; a wrong suggestion costs only one click to close.

| Method | Suggestions made | Correct |
|---|---|---|
| Match the project's name (Dec 13, 341 chats) | 50 | 10 (20%) |
| Match chat titles, strict cut-offs (Dec 13, 341 chats) | 34 | 29 (85%) |
| Match chat titles, looser cut-offs (Dec 15, 343 chats, used) | 91 | 70 (77%) |

With the looser cut-offs (MATCH_MIN 0.4, MATCH_SHARE 0.6) it stays silent for about 73% of those chats. On chats outside projects it would suggest one for 178 of 1,341, up from 47 of 1,326. Looser settings than this dropped accuracy to about 55–60%. Counting long katakana words as one word did not help (30 of 36 correct, and it lost many good suggestions on outside chats), so I kept the simpler version. The cut-offs were chosen on the same chats, so real accuracy may be lower. Since 0.2.7, clicking "Add" moves the chat into the project (the same request claude.ai uses for "Add to project"); if that fails, it shows the manual steps.

## Reflection
**Most useful:** finding out what uses the most tokens. About 98% of my chat tokens (estimated) and 97% of my Claude Code tokens went to Claude re-reading earlier context, not to new questions and answers. Just 8% of my chats, the ones with 51 or more turns, used 90% of the chat tokens. That pointed to everything I built afterwards.

**What I will keep doing:** moving to a new chat at a good stopping point, and putting chats in a project when I want to control which sources Claude draws on. The extension I built makes both easier.

**What did not work:** three things.
1. **Cutting too much lowered quality.** v2 saved the most tokens but scored 3 points lower on two tasks, so v3 and v4 put some of the detail back.
2. **A cheaper model got a decision wrong.** v5 cut cost by about 20%, but it changed a decision in a final summary, so I did not adopt it.
3. **Moving to a new chat automatically cut me off mid-task.** The first version of the extension moved at 20 turns whether or not I was done. Now it asks first.

## Limitations
- Chat numbers are estimates from an export; system prompts and file contents are missing.
- The chat periods are not controlled: Dec 9–15 is only 7 days, falls in the busy end of the semester, and the work I did in chat differs between periods.
- Mostly one run per task and condition, and runs vary a lot (task 2 baseline: 338k vs 662k). v4 has two runs per task, and their scores differ by at most 1 point.
- Cost figures were corrected on 2026-12-11: the logged cost is a running total per session, and the first version of the script added it up every turn. Token counts were not affected.
- Claude scored every answer first with `tasks/rubric.md`, and I reviewed all of the scores; `results/quality.csv` notes each review.
- v4 is at the edge of my quality rule on task 3 (20 vs 22 in both runs) and, in the second run, on task 4 (21 vs 23, because it missed English mistakes). On task 3, its final memo keeps decisions right but is longer and harder to follow than the baseline, which opens with the goal. v7 is at the same edge on task 3 (20 vs 22).
- Compression can drop context (v1 lost that spring 2027 is my final semester; v2's memo prompt fixed this case).
- Test isolation matters: global rules and project memory leaked into early test runs (one invented a resume bullet). Those runs were discarded and re-run isolated.
- Daily-use rules can't route tools per request the way the test runner does, so real savings should be smaller than the test-set number.
- Tested in headless Claude Code with scripted turns, not my live interactive use; chat itself can't be changed this way.
- On Dec 10 I also changed Claude Code's auto-compact threshold to 400k tokens for all models. On Dec 13 I found it at 150k, where long sessions kept stopping to compact, and set it back to 400k; I don't know when it had changed. Real usage from Dec 10 mixes the effect of v4 with the effect of this setting, so I can't separate them.
- The Chrome extension has only been in use since Dec 9, so there are only a few days of real use to judge it by.
- The switching test is small: two made-up conversations, two memos per cut, scored by Claude knowing which condition was which (I reviewed two of the 12 scores). It tests a Haiku memo, not the Chrome extension, which makes no memo and asks the new chat to search the old one. Its inputs and outputs are not in the repository.
- v7 has one run on tasks 1a, 2 and 3, and two on tasks 1b and 4. Its rules were written for these tasks.
- The extension reads claude.ai's own unofficial web API, so it can break when the site changes, and it only works in Chrome on a computer.
- Five task types from one person's usage.

## How to run
Requires Node.js and Claude Code logged in with a subscription.
```bash
node scripts/run_task.js tasks/task2-assignment-plan.json baseline
node scripts/run_task.js tasks/task2-assignment-plan.json v4   # or v1, v2, v3, v5, v6, v7
node scripts/compare.js baseline v4 v7   # token and cost totals for any versions
```
Task inputs live in `private/` (personal data, not in the repository). `scripts/chat_estimate.js` estimates tokens from a claude.ai export.

The test prompts in `tasks/`, the prompts and word patterns in `system/` and `scripts/`, the job-fit skill and the extension's interface are in Japanese because I use Claude in Japanese. They are kept exactly as they were run.
