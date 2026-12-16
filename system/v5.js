// Token-saving system, version 5 (v4 + model routing by task type, 2026-12-10). Design: notes/v5-design.md.
// New rule 4: fixed-procedure turns (summarize what is already in the chat, list, tabulate,
// reformat, hand back the full corrected text) go to a light model; everything else keeps the
// default (strong) model. Simple pattern rule first, like the tool router; an orchestrator only
// if the rule proves too weak.
// Risk to measure: switching model on a resumed session cannot reuse the other model's cache,
// so the light model writes the whole context to its cache once.
const v4 = require('./v4');

const LIGHT_MODEL = 'haiku';
// Fixed procedure: the content is already decided; the turn only reshapes it.
const LIGHT_PATTERN = /まとめて|リストにして|一覧|表にして|整形|書式|直した版|全部ちょうだい|summari[sz]e|list (all|them)|reformat|as a table/i;
// Judgment words win over the light pattern (e.g. "compare ... and make a table" needs thinking first).
const HEAVY_PATTERN = /比べ|書き直|考え|判断|調べ|確認して|矛盾|理由|優先|絞って|なぜ|compare|rewrite|decide|why/i;

function routeModel(text) {
  if (HEAVY_PATTERN.test(text)) return null; // default model
  return LIGHT_PATTERN.test(text) ? LIGHT_MODEL : null;
}

module.exports = { ...v4, LIGHT_MODEL, routeModel };
