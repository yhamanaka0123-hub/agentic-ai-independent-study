# Midpoint update — draft (12/9 updated; Gmail draft is a reply to "Independent Study (MBA 293)")

Kept as written on Dec 9. Cost figures were corrected on Dec 11 (v2: -61%, not -64%); see the README for the final numbers.

---

Subject: Re: Independent Study (MBA 293)

Hi Alex,

Here is my midpoint update. In short: in my tests, tokens fell about 86% while quality passed the same check. In everyday chat, each reply got lighter, but long conversations barely shrank, and I am testing a fix for that now.

### 1. Baseline

- From a claude.ai export of 1,552 chat conversations, about 98% of estimated tokens are Claude re-reading earlier conversation.
- Conversations with 51+ turns are 8% of all conversations but use about 90% of tokens.
- In Claude Code, I built five scripted test tasks from my recurring work (applying to a job, interview prep weeks later, planning a course assignment, resuming a long discussion, and a short control task) and measured exact token usage.

### 2. What I built

A small task-agnostic layer around Claude Code with three rules:

- Load only the tools a request needs.
- Answer in chat instead of saving extra files.
- Compress long pasted history into a short handoff memo.

### 3. Results

With the second version, tokens fell 86% across all five tasks (3.22M to 0.47M) and API-equivalent cost fell 64%. Two tasks lost too much quality (the job-application answer dropped the checks to do before applying; the handoff memo turned suggestions into facts), so I fixed them in two more versions.

| Task | Quality (baseline → v2 → latest, out of 25) | Tokens, latest vs. baseline |
|---|---|---|
| Job application | 22 → 19 → 22 | −86% |
| Handoff memo | 22 → 19 → 21 | −86% |

Claude scored the latest version provisionally and I checked the scores. Both tasks now pass the quality check.

### 4. Everyday use

I applied the same rules to my everyday Claude Code setup and, on Nov 25, to my claude.ai chat preferences. Chat export before vs. after Nov 25 (aggregate numbers only):

| | Before Nov 25 | After Nov 25 |
|---|---|---|
| Estimated tokens per reply | ~69k | ~53k |
| Share of replies past turn 51 | 38% | 36% |

- Replies got lighter, but long conversations barely shrank, because I keep continuing the same chat.
- To address that, I built a small Chrome extension for myself that offers a new chat after 20 turns and carries the context over. I confirmed on Dec 9 that it works.
- In Claude Code, the same problem is handled by compacting earlier and telling the summary what it must keep.
- Job-fit questions take the most back-and-forth (a median of 12 turns), so I turned my best answer format for them into a reusable skill.

### Next steps

| When | What |
|---|---|
| Dec 10–14 | Use the extension and the skill in daily work |
| Dec 15 | Export my chats again and compare three periods (before Nov 25, Nov 25–Dec 8, from Dec 9) |
| Final submission | Finish the README and delivery note, and share the repository |

Could you confirm that submitting by December 18 works?

Best,
Yuka

