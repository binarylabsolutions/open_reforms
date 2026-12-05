#!/usr/bin/env node
// Runs research workers (Claude Code by default, or Google Antigravity `agy`) over the idea queue, then validates and reviews each dossier.
// Usage: run.mjs queue                      build .local/research/dossiers/queue.json from .local/ideas.md
//        run.mjs start [--only a,b] [--concurrency 2] [--worker claude|gemini] [--model sonnet] [--review-model opus]
//        run.mjs status
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

const toPath = (url) => new URL(url, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const repoRoot = toPath('../../');
const researchRoot = join(repoRoot, '.local/research');
const dossiersRoot = join(researchRoot, 'dossiers');
const queuePath = join(dossiersRoot, 'queue.json');
const statePath = join(dossiersRoot, 'state.json');

function slugify(title) {
  return title.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 6).join('-');
}

function priorResearchIndex() {
  const readme = readFileSync(join(researchRoot, 'README.md'), 'utf8');
  const rows = [];
  for (const line of readme.split(/\r?\n/)) {
    const cells = line.split('|').map((cell) => cell.trim());
    const file = cells[1]?.match(/\]\(([^)]+\.md)\)/)?.[1];
    if (file && cells[3]) rows.push({ file, ideas: cells[3].toLowerCase() });
  }
  return rows;
}

// Research files written for a group of ideas, which the README table names only by group.
const priorResearchByPrefix = [
  ['safe-peer-to-peer', ['digital-consumer-protection.md']],
  ['online-payment', ['digital-consumer-protection.md']],
  ['one-place-to-see', ['digital-consumer-protection.md']],
  ['rules-for-mobile-apps', ['digital-consumer-protection.md']],
  ['more-services-from-banks', ['bank-services.md']],
  ['frugal-medical', ['agriculture-machinery-diagnostics.md']],
  ['vertical-farms', ['agriculture-machinery-diagnostics.md']],
];

function buildQueue() {
  const ideas = readFileSync(join(researchRoot, '../ideas.md'), 'utf8').split(/\r?\n/);
  const inboxStart = ideas.findIndex((line) => line === '## Inbox');
  const inboxEnd = ideas.findIndex((line, index) => index > inboxStart && line.startsWith('## '));
  const priorIndex = priorResearchIndex();
  const queue = [];
  let current = null;
  for (const line of ideas.slice(inboxStart + 1, inboxEnd)) {
    const titleMatch = line.match(/^\*\*(.+?)\*\*/);
    if (titleMatch && !/^Research findings/i.test(titleMatch[1])) {
      current = { title: titleMatch[1].trim(), idea: [line] };
      queue.push(current);
    } else if (/^#{2,3} /.test(line)) {
      current = null;
    } else if (current) {
      current.idea.push(line);
    }
  }
  const items = queue.map(({ title, idea }) => {
    const baseTitle = title.replace(/\s*\(.*\)\s*$/, '').toLowerCase();
    const slug = slugify(title);
    const prior = [...new Set([
      ...priorIndex.filter((row) => row.ideas.includes(baseTitle)).map((row) => row.file),
      ...(priorResearchByPrefix.find(([prefix]) => slug.startsWith(prefix))?.[1] ?? []),
    ])];
    return { slug, title, idea: idea.join('\n').trim(), prior };
  });
  items.unshift({
    slug: 'rainwater-recharge',
    title: 'Groundwater recharge from rooftops and recharge wells',
    idea: [
      '**Groundwater recharge from rooftops and recharge wells** (Hassan, 2026-12-04)',
      'Pakistan pumps groundwater faster than rain refills it; Lahore and other Punjab cities lose metres of water table every few years.',
      'Make rooftop rainwater recharge of bores and recharge wells a rule and a programme: households, mosques, schools, offices and housing societies route roof water through a filter into the ground.',
      'Questions: how many active bores and tubewells Pakistan has; how much one recharge well returns a year; what the total would be if all were recharged; the yearly aquifer deficit in Punjab; how many years recovery would take; water quality safeguards; what India (Delhi, Chennai, Bengaluru) and others mandate.',
      'Citizen-level guide already drafted in citizen-solutions/001-rainwater-recharge (Teacher Usman method). This reform is the government side.',
    ].join('\n'),
    prior: ['rainwater-recharge.md'],
  });
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.slug)) throw new Error(`duplicate slug ${item.slug}: rename the idea title in ideas.md`);
    seen.add(item.slug);
  }
  mkdirSync(dossiersRoot, { recursive: true });
  writeFileSync(queuePath, JSON.stringify(items, null, 2));
  console.log(`${items.length} ideas queued, ${items.filter((item) => item.prior.length).length} with prior research`);
}

const readState = () => (existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {});
function updateState(slug, patch) {
  const state = readState();
  state[slug] = { ...state[slug], ...patch };
  writeFileSync(statePath, JSON.stringify(state, null, 2));
}

function geminiQuotaRemaining() {
  const usage = execFileSync('agy', ['usage'], { encoding: 'utf8', timeout: 60000 });
  const percentages = usage.split(/\r?\n/)
    .filter((line) => line.startsWith('Gemini Models'))
    .map((line) => Number(line.match(/(\d+)%/)?.[1]));
  if (!percentages.length || percentages.some(Number.isNaN)) throw new Error(`cannot read agy usage:\n${usage}`);
  return Math.min(...percentages);
}

function prepareDossierFolder(item) {
  const dossierDir = join(dossiersRoot, item.slug);
  mkdirSync(join(dossierDir, 'context'), { recursive: true });
  mkdirSync(join(dossierDir, 'sources'), { recursive: true });
  mkdirSync(join(dossierDir, 'data'), { recursive: true });
  copyFileSync(join(repoRoot, '.docs/metrics.md'), join(dossierDir, 'context/metrics.md'));
  copyFileSync(join(repoRoot, '.docs/dossier.md'), join(dossierDir, 'context/dossier.md'));
  if (item.prior.length) {
    const prior = item.prior.map((file) => `<!-- ${file} -->\n${readFileSync(join(researchRoot, file), 'utf8')}`).join('\n\n');
    writeFileSync(join(dossierDir, 'context/prior-research.md'), prior);
  }
  const template = readFileSync(join(repoRoot, '.cli/research/worker-prompt.md'), 'utf8');
  writeFileSync(join(dossierDir, 'TASK.md'), template.replace('{{IDEA}}', item.idea));
  return dossierDir;
}

function runLogged(command, args, cwd, logPath) {
  appendFileSync(logPath, `\n=== ${new Date().toISOString()} ${command} ${args[0]} ${args[1].slice(0, 60)}\n`);
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], shell: false });
    child.stdout.on('data', (chunk) => appendFileSync(logPath, chunk));
    child.stderr.on('data', (chunk) => appendFileSync(logPath, chunk));
    child.on('close', (code) => resolve(code));
    child.on('error', (error) => { appendFileSync(logPath, `spawn error: ${error.message}\n`); resolve(-1); });
  });
}

function validate(slug) {
  try {
    return execFileSync('node', [join(repoRoot, '.cli/research/validate.mjs'), slug], { encoding: 'utf8' }).split('\n')[0];
  } catch (error) {
    return error.stdout?.split('\n')[0] || `validator crashed: ${error.message}`;
  }
}

// npm installs `claude` as a .cmd shim on Windows, which spawn cannot run without a shell.
function claudeExecutable() {
  if (process.platform !== 'win32') return 'claude';
  const shimPath = execFileSync('where', ['claude.cmd'], { encoding: 'utf8' }).split(/\r?\n/)[0];
  const executable = join(dirname(shimPath), 'node_modules/@anthropic-ai/claude-code/bin/claude.exe');
  if (!existsSync(executable)) throw new Error(`claude.exe not found at ${executable}`);
  return executable;
}

const researchTools = 'WebSearch,WebFetch,Read,Write,Edit,Glob,Grep,Bash(curl:*),Bash(pdftotext:*),Bash(python:*),Bash(ls:*),Bash(wc:*),Bash(mkdir:*)';

// One worker run, either Claude Code or Google Antigravity, confined to the dossier folder.
function workerCommand(worker, model, prompt, tools) {
  if (worker === 'gemini') {
    return ['agy', ['-p', prompt, '--model', model, '--dangerously-skip-permissions', '--output-format', 'json', '--print-timeout', '90m']];
  }
  if (worker === 'claude') {
    return [claudeExecutable(), ['-p', prompt, '--model', model, '--permission-mode', 'acceptEdits', '--allowedTools', tools, '--output-format', 'json']];
  }
  throw new Error(`unknown worker "${worker}": use claude or gemini`);
}

function reviewVerdict(dossierDir) {
  const reviewPath = join(dossierDir, 'review.md');
  if (!existsSync(reviewPath)) return 'no review';
  return readFileSync(reviewPath, 'utf8').match(/verdict:\s*(ready|needs-fix)/)?.[1] ?? 'unreadable review';
}

// research → validate → review (Claude) → one fix pass → validate. Each stage is skipped if already done.
// Returns false when the research stage failed, so the caller can stop on repeated failures (quota, auth).
async function runPipeline(item, options) {
  const dossierDir = prepareDossierFolder(item);
  const logPath = join(dossierDir, 'worker.log');
  updateState(item.slug, { status: 'research', worker: options.worker, model: options.model, startedAt: new Date().toISOString() });
  console.log(`start ${item.slug}`);

  if (!existsSync(join(dossierDir, 'dossier.md'))) {
    const [executable, args] = workerCommand(options.worker, options.model,
      'Read TASK.md in the current directory and carry it out completely. Write only inside the current directory.', researchTools);
    const code = await runLogged(executable, args, dossierDir, logPath);
    if (code !== 0 || !existsSync(join(dossierDir, 'dossier.md'))) {
      updateState(item.slug, { status: `research failed (exit ${code})`, finishedAt: new Date().toISOString() });
      console.log(`fail  ${item.slug}: research exit ${code}`);
      return false;
    }
  }
  updateState(item.slug, { status: 'review', validation: validate(item.slug) });

  if (!existsSync(join(dossierDir, 'review.md'))) {
    copyFileSync(join(repoRoot, '.cli/research/review-prompt.md'), join(dossierDir, 'REVIEW-TASK.md'));
    const [executable, args] = workerCommand('claude', options.reviewModel,
      'Read REVIEW-TASK.md in the current directory and carry it out. Write only review.md.', 'Read,Grep,Glob,Write');
    await runLogged(executable, args, dossierDir, logPath);
  }
  let verdict = reviewVerdict(dossierDir);

  if (verdict === 'needs-fix' && !existsSync(join(dossierDir, 'fixed.flag'))) {
    updateState(item.slug, { status: 'fix' });
    const [executable, args] = workerCommand(options.worker, options.model,
      'Read review.md (findings from a reviewer) and TASK.md in the current directory. Apply every "Must fix" and "Should fix" item to the dossier files, following every sourcing rule in TASK.md, and re-check citations. Write only inside the current directory.', researchTools);
    const code = await runLogged(executable, args, dossierDir, logPath);
    writeFileSync(join(dossierDir, 'fixed.flag'), `fix pass exit ${code} at ${new Date().toISOString()}\n`);
    verdict = 'fixed once';
  }

  const validation = validate(item.slug);
  updateState(item.slug, { status: 'done', finishedAt: new Date().toISOString(), review: verdict, validation });
  console.log(`end   ${item.slug}: review ${verdict}; ${validation}`);
  return true;
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForGeminiQuota(minQuota) {
  for (;;) {
    const remaining = geminiQuotaRemaining();
    if (remaining >= minQuota) return;
    console.log(`${new Date().toISOString()} Gemini quota at ${remaining}%, below ${minQuota}%: waiting 30 min`);
    await sleep(30 * 60 * 1000);
  }
}

async function start(options) {
  const queue = JSON.parse(readFileSync(queuePath, 'utf8'));
  const state = readState();
  const only = options.only ? new Set(options.only.split(',')) : null;
  const pending = queue
    .filter((item) => (only ? only.has(item.slug) : state[item.slug]?.status !== 'done'))
    .sort((first, second) => second.prior.length - first.prior.length);
  if (only && pending.length !== only.size) throw new Error(`unknown slug in --only; known: ${queue.map((item) => item.slug).join(', ')}`);
  const running = new Set();
  let consecutiveFailures = 0;
  for (const item of pending) {
    while (running.size >= options.concurrency) await Promise.race(running);
    if (consecutiveFailures >= 2) {
      console.log('stop: two research runs failed in a row (quota or sign-in); see the last worker.log');
      break;
    }
    if (options.worker === 'gemini') await waitForGeminiQuota(options.minQuota);
    const job = runPipeline(item, options).then((succeeded) => {
      consecutiveFailures = succeeded ? 0 : consecutiveFailures + 1;
      running.delete(job);
    });
    running.add(job);
  }
  await Promise.all(running);
}

function status() {
  const queue = JSON.parse(readFileSync(queuePath, 'utf8'));
  const state = readState();
  for (const item of queue) {
    const entry = state[item.slug] ?? {};
    console.log(`${(entry.status ?? 'queued').padEnd(10)} ${(entry.review ?? '').padEnd(11)} ${item.slug.padEnd(52)} ${entry.validation ?? ''}`);
  }
}

const defaultModels = { claude: 'sonnet', gemini: 'gemini-4-neon-high' };
const [command, ...rest] = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = rest.indexOf(`--${name}`);
  return index === -1 ? fallback : rest[index + 1];
};
if (command === 'queue') buildQueue();
else if (command === 'start') {
  const worker = flag('worker', 'claude');
  await start({
    only: flag('only'),
    concurrency: Number(flag('concurrency', 2)),
    worker,
    model: flag('model', defaultModels[worker]),
    reviewModel: flag('review-model', 'opus'),
    minQuota: Number(flag('min-quota', 20)),
  });
} else if (command === 'status') status();
else throw new Error('usage: run.mjs queue | start [--only a,b] [--concurrency n] [--worker claude|gemini] [--model m] [--review-model m] [--min-quota pct] | status');
