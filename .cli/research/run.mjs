#!/usr/bin/env node
// Runs research workers (Google Antigravity CLI, `agy`) over the idea queue, then validates each dossier.
// Usage: run.mjs queue                      build .local/research/dossiers/queue.json from .local/ideas.md
//        run.mjs start [--only a,b] [--concurrency 2] [--model gemini-4-neon-high] [--min-quota 20]
//        run.mjs status
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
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

function runWorker(item, model) {
  const dossierDir = prepareDossierFolder(item);
  const logPath = join(dossierDir, 'worker.log');
  updateState(item.slug, { status: 'running', model, startedAt: new Date().toISOString() });
  console.log(`start ${item.slug}`);
  return new Promise((resolve) => {
    const worker = spawn('agy', [
      '-p', 'Read TASK.md in the current directory and carry it out completely. Write only inside the current directory.',
      '--model', model, '--dangerously-skip-permissions', '--output-format', 'json', '--print-timeout', '90m',
    ], { cwd: dossierDir, stdio: ['ignore', 'pipe', 'pipe'], shell: false });
    worker.stdout.on('data', (chunk) => appendFileSync(logPath, chunk));
    worker.stderr.on('data', (chunk) => appendFileSync(logPath, chunk));
    worker.on('close', (code) => {
      let verdict = 'not validated';
      try {
        execFileSync('node', [join(repoRoot, '.cli/research/validate.mjs'), item.slug], { encoding: 'utf8' });
        verdict = 'pass/warn';
      } catch (error) {
        verdict = error.stdout?.split('\n')[0] ?? 'fail';
      }
      updateState(item.slug, { status: code === 0 ? 'done' : `exit ${code}`, finishedAt: new Date().toISOString(), verdict });
      console.log(`end   ${item.slug}: exit ${code}, ${verdict}`);
      resolve();
    });
  });
}

async function start(options) {
  const queue = JSON.parse(readFileSync(queuePath, 'utf8'));
  const state = readState();
  const only = options.only ? new Set(options.only.split(',')) : null;
  const pending = queue.filter((item) => (only ? only.has(item.slug) : state[item.slug]?.status !== 'done'));
  if (only && pending.length !== only.size) throw new Error(`unknown slug in --only; known: ${queue.map((item) => item.slug).join(', ')}`);
  const running = new Set();
  for (const item of pending) {
    while (running.size >= options.concurrency) await Promise.race(running);
    const remaining = geminiQuotaRemaining();
    if (remaining < options.minQuota) {
      console.log(`stop: Gemini quota at ${remaining}%, below ${options.minQuota}%`);
      break;
    }
    const job = runWorker(item, options.model).then(() => running.delete(job));
    running.add(job);
  }
  await Promise.all(running);
}

function status() {
  const queue = JSON.parse(readFileSync(queuePath, 'utf8'));
  const state = readState();
  for (const item of queue) console.log(`${(state[item.slug]?.status ?? 'queued').padEnd(8)} ${(state[item.slug]?.verdict ?? '').padEnd(12)} ${item.slug}`);
}

const [command, ...rest] = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = rest.indexOf(`--${name}`);
  return index === -1 ? fallback : rest[index + 1];
};
if (command === 'queue') buildQueue();
else if (command === 'start') await start({ only: flag('only'), concurrency: Number(flag('concurrency', 2)), model: flag('model', 'gemini-4-neon-high'), minQuota: Number(flag('min-quota', 20)) });
else if (command === 'status') status();
else throw new Error('usage: run.mjs queue | start [--only a,b] [--concurrency n] [--model m] [--min-quota pct] | status');
