// Token-saving system, version 6 (experiment: v4 + a goal-first, shorter handoff memo, 2026-12-12).
// Fix H (task 3): v4 summaries were long and buried the goal and next steps. Start from the goal, give the reason
//    for each decision, put next steps in priority order, and keep only the checks that affect those steps.
// Fix I (task 3): the same shape applies when the user asks for a summary in the chat.
// Everything else is the same as v4 (v5's model routing is not included).
const v4 = require('./v4');

const MEMO_PROMPT = `以下は、以前の会話の記録です。この話を新しい会話で再開するための、短い引き継ぎメモを作ってください。
次の順番で、見出しごとに書く：
1. 目標：何のための話か、期限はいつか（1〜2行）
2. 前提：この人の状況のうち、これからの判断に必要な事実だけ
3. 決まったこと：理由も短く添える。見送ったものは1行にまとめる
4. 次にやること：大事な順に。期限があれば書く
5. まだ決まっていないこと：大きなものから。提案は「提案」と書く
6. 確認が必要なこと：次にやることや、まだ決まっていないことに関わるものだけ
提出・送信した文面があり、続きに必要なら、最後に原文のまま付ける。

守ること：
- 全体で800語（日本語なら約2000字）以内。付ける原文は数えない。長くなるときは、細かい経過や終わった話から削る。目標、決定の理由、大きな未決定は削らない
- 数字、固有名詞、日付は正確に残す。時期や予定を動かさない
- 「決まったこと」と「提案・予定」は分ける。提案や予定を、決まったことや現状として書かない
- 会話で「推測」「要確認」とされていた点は、残すならその扱いのまま書く
- 人の名前と役割は会話に書かれたとおりに書く。別々に書かれた人や窓口を1人にまとめたり、会話にない肩書きや関係を足したりしない
- 会話にない推測は書かない
- メモだけを出力する`;

const SUMMARY_RULE = 'When the user asks for a summary of where things stand, start with the goal in one or two lines, then what is decided and why, the next steps in priority order, and what is still open. Keep it short: include only the checks that affect the next steps, and never present a suggestion as a decision.';

function toolArgs(tools) {
  const args = v4.toolArgs(tools);
  const i = args.indexOf('--append-system-prompt') + 1;
  args[i] = JSON.stringify(`${JSON.parse(args[i])} ${SUMMARY_RULE}`);
  return args;
}

module.exports = { ...v4, MEMO_PROMPT, toolArgs };
