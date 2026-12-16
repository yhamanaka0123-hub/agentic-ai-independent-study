# v2 results and baseline variance (2026-11-25)

Table from `node scripts/compare.js` (mean over runs; n and range shown where a task has more than one run).

| Task | Baseline (n) | v1 | v2 | v1 change | v2 change | Quality (base / v1 / v2) |
|---|---|---|---|---|---|---|
| task1a-apply | 617k (1) | 99k | 70k | -84% | -89% | 22 / 21 / 22 |
| task1b-interview | 1,070k (1) | 231k | 202k | -78% | -81% | 23 / 23 / 23 |
| task2-assignment-plan | 500k (2; 338k–662k) | 60k | 56k | -88% | -89% | 23 / 23 / 23 |
| task3-continue-discussion | 951k (1) | 126k | 128k | -87% | -87% | 22 / 21 / 22 |
| task4-quick-check | 82k (2; 81k–84k) | 12k | 10k | -86% | -88% | 23 / 23 / 23 |
| **Total** | 3,221k | 528k | 466k | -84% (cost -57%) | **-86% (cost -61%)** | |

Cost figures corrected 2026-12-11 (the script had added up a running total; tokens were not affected).

Quality scores in this table are the provisional ones (Claude, `tasks/rubric.md`, max 25). **Update (after my review):** the final v2 scores are 19 / 22 / 23 / 19 / 23 (`results/quality.csv`). v2 lost quality on tasks 1a and 3, which v4 fixed (v4 run 1: 22 and 20).

## What changed from v1 (`system/v2.js`)
- **Memo keeps background facts.** The handoff prompt now starts with a "Background" section (year, graduation, goals, deadlines). v1's task-3 memo dropped that spring 2027 is the final semester; v2's memo keeps the class year, and v2 no longer asks whether the user will still be enrolled.
- **No placeholders.** The appended instruction says to keep the original wording instead of leaving `[tools]`-style blanks. v1 left two; v2 left none.
- Router pattern slightly broader (adds the Japanese for "about the company", and "search").

Tokens fell a little further. The provisional scores suggested both v1 quality drops were gone, but my review found new drops on tasks 1a and 3 (see the update above).

## Baseline variance
The same scripted task can vary a lot between runs: task 2's baseline was 662k in one run and 338k in another (about 2x), while task 4 was stable (81k–84k). The difference comes from how many tool calls Claude decides to make. Even at the low end, v1/v2 are far below baseline, so the conclusion holds, but single-run percentages should be read as approximate.

## Measurement issues found and fixed
1. **Global rules leaking into tests.** After adding token-saving rules to `~/.claude/CLAUDE.md` and a hook for daily use, test runs would have picked them up. Test runs now pass `scripts/test-settings.json` (exclude user CLAUDE.md, disable hooks, disable auto-memory).
2. **Project memory leaking into tests.** After `git init`, Claude Code attached this project's memory to runs inside the repo; one v2 run then added a made-up "Independent Study: Token Reduction" bullet to the resume. All affected runs were deleted and re-run with work directories outside the repo. This is also a real-world lesson: saved memories can leak into unrelated tasks.
