// PreCompact hook: tell the compaction summary what must survive.
// Part of the Applied Agentic AI independent study (token reduction). Paired with
// CLAUDE_CODE_AUTO_COMPACT_WINDOW=150000 in ~/.claude/settings.json, so long sessions
// shrink automatically (~140k) instead of waiting for the user to start a new one.
// Stdout from a PreCompact hook is used as instructions for the summary.
let raw = '';
process.stdin.on('data', d => raw += d).on('end', () => {
  console.log([
    'When summarizing, keep these exactly (do not paraphrase names, numbers, paths, dates):',
    '1. Decisions the user actually made, and their stated preferences or corrections, with the reason if given. List ideas that were only suggested or planned separately, marked as proposed; never turn a suggestion into a decision or a current fact.',
    '2. Files created or changed (full paths), commits, drafts, IDs, and anything sent or submitted.',
    '3. Open items and the next step, including any question still waiting for the user\'s answer.',
    '4. Deadlines and dates (absolute, e.g. 2026-12-16).',
    '5. Caveats: what is unverified or a guess, and what the user still has to check.',
    'Drop: tool output already acted on, file contents that can be re-read, superseded plans.',
    'Write the summary in the language the user is using.'
  ].join('\n'));
});
