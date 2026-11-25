# Midpoint update — draft (not sent)

Send one week before the final deadline (deadline still to be confirmed by Alex). Update numbers if anything is re-run.

---

Subject: Independent study midpoint update — baseline and first results

Hi Alex,

Here is my midpoint update.

**Baseline.** I measured where my tokens go in two ways. From a claude.ai export of 1,552 chat conversations, about 98% of estimated tokens are Claude re-reading earlier conversation, and conversations with 51+ turns (8% of all) account for about 90% of tokens. In Claude Code, I built five scripted test tasks from my recurring work (applying to a job, interview prep weeks later, planning a course assignment, resuming a long discussion, and a short control task) and measured exact token usage.

**First version.** I built a small task-agnostic layer around Claude Code with three rules: load only the tools a request needs, answer in chat instead of saving extra files, and compress long pasted history into a short handoff memo.

**First results.** Across the five tasks, tokens fell 86% with the second version (3.22M to 0.47M) and API-equivalent cost fell 64%. Quality matched baseline on a 25-point rubric. The first version lost some background when compressing history; the second version fixed that. I also applied the same rules to my everyday Claude Code setup and am tracking real usage weekly.

**Next.** Repeat runs to check variance, make the handoff memo part of the normal workflow, and finish the README and delivery note.

The repository has the scripts, task definitions, and results: [link]

Best,
Yuka

---

## 日本語の要約（確認用）
- ベースライン：chatの会話1,552件では、トークンの約98%が会話の読み直し。51往復以上の会話（全体の8%）が約90%を使っていた。Claude Codeでは、よくやる作業から5つのテスト用タスクを作って正確に測った
- 最初のバージョン：必要な道具だけ読み込む、答えはチャットに書く、長い会話は短い引き継ぎメモにする、の3つのルール
- 最初の結果：v2でトークンは86%減、料金換算では64%減。品質は25点満点で改善前と同じ。v1では要約で前提が抜けたが、v2で直した。ふだんのClaude Codeにも同じルールを入れ、実際の使用量を毎週測っている
- 次にやること：くり返し測ってばらつきを確認、引き継ぎメモをふだんの流れに組み込む、READMEと説明メモを仕上げる
