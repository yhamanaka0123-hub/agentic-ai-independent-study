// Run one scripted test task through Claude Code (headless) and record exact token usage.
// Usage: node scripts/run_task.js tasks/task2-assignment-plan.json [baseline|v1|v2|v3|v4|v5|v6|v7]
// - Turn 1 gets the task's input files inlined; later turns continue the same session.
// - baseline: Claude Code as I normally use it. v1: the rules in system/v1.js.
// - Outputs (may contain private content) go to private/runs/<run-id>/.
// - Token numbers only are appended to results/runs.csv (safe to commit).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { spawnSync } = require('child_process');
const systems = { v1: require('../system/v1'), v2: require('../system/v2'), v3: require('../system/v3'), v4: require('../system/v4'), v5: require('../system/v5'), v6: require('../system/v6'), v7: require('../system/v7') };
const sys = systems[process.argv[3]];

const [taskFile, condition = 'baseline'] = process.argv.slice(2);
if (!taskFile) { console.error('usage: node scripts/run_task.js <task.json> [baseline|v1|v2|v3|v4|v5|v6|v7]'); process.exit(1); }
const root = path.resolve(__dirname, '..');
const task = JSON.parse(fs.readFileSync(path.resolve(root, taskFile), 'utf8'));

const missing = (task.inputs || []).filter(f => !fs.existsSync(path.resolve(root, f)));
if (missing.length) { console.error('missing input files:\n  ' + missing.join('\n  ')); process.exit(1); }

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const runId = `${task.id}-${condition}-${stamp}`;
const runDir = path.join(root, 'private', 'runs', runId);
// Empty work dir outside this git repo, so runs see no project files, git status, or project memory.
const workDir = path.join(require('os').tmpdir(), 'token-study-runs', runId);
fs.mkdirSync(workDir, { recursive: true });
fs.mkdirSync(runDir, { recursive: true });

const csv = path.join(root, 'results', 'runs.csv');
fs.mkdirSync(path.dirname(csv), { recursive: true });
if (!fs.existsSync(csv)) fs.writeFileSync(csv, 'run_id,task,condition,turn,model_calls,input,cache_write,cache_read,output,total,cost_usd,seconds\n');
const totals = { input: 0, cache_write: 0, cache_read: 0, output: 0, memoCost: 0, chatCost: 0 };

function callClaude(args, input, turnLabel, turnText, model) {
  const t0 = Date.now();
  // test-settings.json keeps runs comparable: no global CLAUDE.md, no hooks (added to daily use on 2026-11-25).
  const isolate = ['--settings', JSON.stringify(path.join(__dirname, 'test-settings.json').replace(/\\/g, '/'))];
  const r = spawnSync('claude', ['-p', '--output-format', 'json', ...isolate, ...args], { cwd: workDir, input, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024 });
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  let j; try { j = JSON.parse(r.stdout); } catch { console.error(`turn ${turnLabel} failed:\n${r.stderr || r.stdout}`); process.exit(1); }
  if (j.is_error) { console.error(`turn ${turnLabel} failed: ${j.result}`); process.exit(1); }
  const u = j.usage || {};
  const row = { input: u.input_tokens || 0, cache_write: u.cache_creation_input_tokens || 0, cache_read: u.cache_read_input_tokens || 0, output: u.output_tokens || 0 };
  const total = row.input + row.cache_write + row.cache_read + row.output;
  Object.keys(row).forEach(k => totals[k] += row[k]);
  // total_cost_usd is the running total of the session: keep the latest value; the memo (turn 0) is its own session.
  totals[turnLabel === 0 ? 'memoCost' : 'chatCost'] = j.total_cost_usd || 0;
  fs.writeFileSync(path.join(runDir, `turn${turnLabel}.md`), `${model ? `## Model\n\n${model}\n\n` : ''}## Prompt\n\n${turnText}\n\n## Response\n\n${j.result || ''}\n`);
  fs.appendFileSync(csv, [runId, task.id, condition, turnLabel, j.num_turns || '', row.input, row.cache_write, row.cache_read, row.output, total, (j.total_cost_usd || 0).toFixed(4), secs].join(',') + '\n');
  console.log(`turn ${turnLabel}: ${total.toLocaleString()} tokens (${secs}s)${model ? ` [${model}]` : ''}`);
  return j.result || '';
}

// Previous conversation: pasted files marked as history, or the latest earlier run of another task.
let history = (task.historyInputs || []).map(f => fs.readFileSync(path.resolve(root, f), 'utf8')).join('\n\n');
if (task.historyFrom) {
  const runsDir = path.join(root, 'private', 'runs');
  const prev = fs.readdirSync(runsDir).filter(d => d.startsWith(`${task.historyFrom}-${condition}-`)).sort().pop();
  if (!prev) { console.error(`no earlier run of ${task.historyFrom} (${condition}); run it first`); process.exit(1); }
  const turns = fs.readdirSync(path.join(runsDir, prev)).filter(f => /^turn[1-9]\d*\.md$/.test(f))
    .sort((a, b) => parseInt(a.slice(4)) - parseInt(b.slice(4)));
  history += turns.map(f => fs.readFileSync(path.join(runsDir, prev, f), 'utf8')
    .replace(/^## Model\n\n.*\n\n/, '').replace('## Prompt', '**わたし:**').replace('## Response', '**Claude:**')).join('\n\n---\n\n');
  console.log(`history from ${prev}`);
}

// v1 rule 3: compress long history into a handoff memo once, with a light model (counted as turn 0).
if (sys && history && sys.estimateTokens(history) > sys.COMPRESS_THRESHOLD) {
  history = callClaude(['--model', sys.MEMO_MODEL, ...sys.toolArgs([])], `${sys.MEMO_PROMPT}\n\n<conversation>\n${history}\n</conversation>`, 0, '(handoff memo of the previous conversation)');
}

let inputsText = (task.inputs || []).map(f =>
  `<file name="${path.basename(f)}">\n${fs.readFileSync(path.resolve(root, f), 'utf8')}\n</file>`).join('\n\n');
if (history) inputsText = `<previous_conversation>\n${history}\n</previous_conversation>\n\n${inputsText}`;

const sessionId = crypto.randomUUID();
task.turns.forEach((turnText, i) => {
  const prompt = i === 0 && inputsText ? `${inputsText}\n\n${turnText}` : turnText;
  const args = [];
  if (sys) args.push(...sys.toolArgs(sys.routeTools(turnText)));
  else if ((task.allowedTools || []).length) args.push('--allowedTools', task.allowedTools.join(','));
  // v5 rule 4: fixed-procedure turns go to a light model (other systems keep the default model).
  const model = sys && sys.routeModel ? sys.routeModel(turnText) : null;
  if (model) args.push('--model', model);
  args.push(...(i === 0 ? ['--session-id', sessionId] : ['--resume', sessionId]));
  callClaude(args, prompt, i + 1, turnText, model);
});

// Remove the Claude Code log folder this run created (numbers are already in results/runs.csv).
const os = require('os');
const logDir = path.join(os.homedir(), '.claude', 'projects', workDir.replace(/[^A-Za-z0-9]/g, '-'));
if (fs.existsSync(logDir)) fs.rmSync(logDir, { recursive: true, force: true });

const grand = totals.input + totals.cache_write + totals.cache_read + totals.output;
console.log(`\n${runId}: ${grand.toLocaleString()} tokens total, cache_read ${(100 * totals.cache_read / grand).toFixed(0)}%, ~$${(totals.memoCost + totals.chatCost).toFixed(2)} API-equivalent`);
console.log(`responses: private/runs/${runId}/`);
