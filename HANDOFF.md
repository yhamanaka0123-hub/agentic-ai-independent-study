# 引き継ぎメモ（2026-11-25 終了時点）

新しいセッションでは、このファイルを読んでから始める。

## 前提
- Applied Agentic AI Independent Study（Haas MBA、Fall B 2026、1単位、45時間）。指導はAlex。
- テーマ：自分のClaudeのトークン使用量を減らす仕組みを作り、品質を落とさずに減ったことを示す。
- 最終提出期限はAlexに確認中（返事待ち）。中間報告は期限の1週間前に送る。
- 作業時間ログ：Google Sheets「Applied Agentic AI Independent Study - Hours Log」。11/25時点で合計5時間。

## 終わったこと
- ベースライン：chat 1,552件（推定）とClaude Code（正確）を分析。長い会話の8%がトークンの90%。
- テスト用タスク5つ（1a応募、1b面接準備、2課題、3長い相談、4短い質問）と評価基準。
- v1・v2を作って測定。v2で合計86%減（料金換算64%減）、品質は同じ（仮採点）。
- ふだん用：`~/.claude/CLAUDE.md` のルールと、長いセッションで知らせるフック（`~/.claude/hooks/long-session-nudge.js`）。コピーは `daily-use/`。
- README下書き、中間報告の下書き（`notes/midpoint-update-draft.md`、未送信）。
- gitでローカルに記録（GitHubにはまだ上げていない）。

## 残っていること
1. 仮採点の確認（ゆか）：`results/quality.csv` の点数はClaudeの仮採点。
2. chatの個人設定に `notes/chat-preferences.md` の文章を貼る（ゆか）。
3. GitHubに置くか決める（非公開でも可）。`private/` は入らない設定済み。
4. Alexから期限の返事が来たら、中間報告の日付を決めて送る。
5. 毎週 `node scripts/cc_usage.js --since 2026-11-26` でふだんの使用量を確認。
6. 余裕があれば：ベースラインのくり返し測定（タスク2は338k〜662kとばらつきが大きい）。

## 注意
- テストは `scripts/run_task.js` で動かす。作業フォルダはリポジトリの外（一時フォルダ）。全体ルール・フック・メモリは `scripts/test-settings.json` で無効にしている。これを外すと比較が不公平になる。
- `private/` には個人データ（chatのエクスポート、レジュメ、テストの答え）がある。外に出さない。
