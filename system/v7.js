// Token-saving system, version 7 (v4 + three rules for the weak spots grading v4 found, 2026-12-13; adopted 2026-12-15).
// Fix K (task 1b): interview prep left out case practice; cover every format the event is likely to use.
// Fix L (task 4): English checks missed grammar errors; check every sentence first, and treat clear errors as required fixes.
// Fix M (task 4): one answer opened with working notes; output only the finished answer.
// The rules were written after seeing v4's results on these tasks, so a better score here does not show they help elsewhere.
const v4 = require('./v4');

const QUALITY_RULES = [
  'When helping the user prepare for an interview, exam, or presentation, first work out which formats it is likely to include (for example behavioral questions, case questions, or practical exercises) and give practice for each one; do not leave a likely format out to save space.',
  'When checking or correcting writing, go through every sentence before answering and look for grammar errors, subjects that do not fit their verbs, repeated words, unnatural phrasing, and vague wording. Present clear errors as needed fixes, not as optional ones, and put every needed fix into the corrected version. Comment on dates and facts only after the language.',
  'Output only the finished answer, never your working notes.'
].join(' ');

function toolArgs(tools) {
  const args = v4.toolArgs(tools);
  const i = args.indexOf('--append-system-prompt') + 1;
  args[i] = JSON.stringify(`${JSON.parse(args[i])} ${QUALITY_RULES}`);
  return args;
}

module.exports = { ...v4, toolArgs };
