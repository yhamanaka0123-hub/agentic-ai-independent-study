# Midpoint update — draft (12/9 updated; Gmail draft is a reply to "Independent Study (MBA 293)")

---

Subject: Re: Independent Study (MBA 293)

Hi Alex,

Here is my midpoint update.

**Baseline.** I measured where my tokens go in two ways. From a claude.ai export of 1,552 chat conversations, about 98% of estimated tokens are Claude re-reading earlier conversation, and conversations with 51+ turns (8% of all) account for about 90% of tokens. In Claude Code, I built five scripted test tasks from my recurring work (applying to a job, interview prep weeks later, planning a course assignment, resuming a long discussion, and a short control task) and measured exact token usage.

**What I built.** A small task-agnostic layer around Claude Code with three rules: load only the tools a request needs, answer in chat instead of saving extra files, and compress long pasted history into a short handoff memo.

**Results so far.** With the second version, tokens fell 86% across the five tasks (3.22M to 0.47M) and API-equivalent cost fell 64%. I then scored the outputs myself on a 25-point rubric. Three tasks kept their quality, but two lost too much: the job-application answer dropped the list of points to check before applying, and the handoff memo turned suggestions from the old discussion into facts (22 to 19 points in both). I fixed both in two more versions: one restores the check list and tells the memo not to turn suggestions into decisions, and the latest one puts all the checks at the end of the answer and keeps people and their roles exactly as the original conversation wrote them. On reruns of those two tasks, the latest version uses 86% and 90% fewer tokens than the baseline, and both problems I found are gone. On my rubric (Claude scored them provisionally and I checked the scores), the latest version scored 22/25 on the job-application task (same as the baseline) and 21/25 on the handoff task (baseline 22), so both now meet my quality bar.

**Everyday use.** I applied the same rules to my everyday Claude Code setup and, on Nov 25, to my claude.ai chat preferences. Comparing my chat export before and after Nov 25 (aggregate numbers only), each reply became lighter (about 69k to 53k estimated tokens), but long conversations did not shrink: the share of replies past turn 51 went from 30% to 36%, because I keep continuing the same chat. To address that, I built a small Chrome extension for myself that offers a new chat after 20 turns and carries the context over by asking Claude to search the earlier chat; I confirmed on Dec 9 that it works in my own chats. Claude Code does not switch to a new session; there, the same problem is handled by compacting earlier and telling the summary what it must keep. I also counted which questions I ask again and again; job-fit questions take the most back-and-forth (a median of 12 turns), so I turned my best answer format for them into a reusable skill.

**Next.** Use the extension and the skill in daily work from Dec 10 to 14, export my chats again on Dec 15 to compare the three periods, and finish the README and delivery note. I will share the repository with my final submission.

Could you confirm that submitting by December 18 works?

Best,
Yuka

---

## 日本語の要約（確認用）
- ベースライン：chatの会話1,552件では、トークンの約98%が会話の読み直し。51往復以上の会話（全体の8%）が約90%を使っていた。Claude Codeでは、よくやる作業から5つのテスト用タスクを作って正確に測った
- 作ったもの：必要な道具だけ読み込む、答えはチャットに書く、長い会話は短い引き継ぎメモにする、の3つのルール
- ここまでの結果：v2でトークンは86%減、料金換算で64%減。ゆかの採点では5つのうち3つは品質を保てたが、task1a（応募前の確認点が消えた）とtask3（メモが提案を事実にした）は22→19点で基準を下回った。v3とv4で直し、再実行ではv4のトークンは改善前より86%減（task1a）と90%減（task3）。見つけた2つの問題は出なくなった。この2本はClaudeが仮採点し、ゆかが確認：task1aは22点（改善前と同じ）、task3は21点（改善前22）で、2本とも品質の基準を満たした
- ふだんの使用：11/25前後で、1返信は約69k→53kに軽くなったが、同じチャットを続けるので長い会話は減らなかった（51往復目以降の返信が30%→36%）。20往復で新しいチャットを勧めるChrome拡張を作り、12/9に自分のチャットで動くことを確かめた。Claude Codeは切り替えず、早めの自動compactと「まとめで残すこと」の指示で対応している。よく聞く質問を数え、往復が一番多い「求人が合っているか」をスキルにした
- 次にやること：12/10〜14に拡張とスキルを使う、12/15に再エクスポートして3期間を比べる、READMEと説明メモの仕上げ
- 12/18までの提出でよいか、Alexに確認
