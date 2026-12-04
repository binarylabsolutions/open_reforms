#!/usr/bin/env node
// Checks a research dossier mechanically: saved sources, exact quotes, cited figures,
// citation integrity and required sections. Usage: validate.mjs <slug|all> [--online]
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const dossiersRoot = new URL('../../.local/research/dossiers/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const requiredSections = [
  'At a glance', 'The problem in Pakistan', 'What Pakistan has today', 'How other countries do it',
  'The proposal', 'Implementation guide', 'Impact model', 'Cost and financing', 'Risks and caveats',
  'Pilot', 'Monitoring', 'Stakeholders', 'Legal draft outline', 'Scorecard', 'References', 'To verify',
];
const sectionsWhereNumbersNeedCitations = ['At a glance', 'The problem in Pakistan', 'What Pakistan has today', 'How other countries do it'];

function normalise(text) {
  return text
    .toLowerCase()
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/ /g, ' ')
    .replace(/-\s*\n\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function digitsOnly(text) {
  return normalise(text).replace(/(\d),(\d)/g, '$1$2');
}

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"');
}

function readSourceText(dossierDir, reference) {
  const base = join(dossierDir, 'sources', String(reference.n));
  if (existsSync(`${base}.txt`)) return readFileSync(`${base}.txt`, 'utf8');
  if (existsSync(`${base}.html`)) return htmlToText(readFileSync(`${base}.html`, 'utf8'));
  if (existsSync(`${base}.pdf`)) return execFileSync('pdftotext', ['-layout', `${base}.pdf`, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return null;
}

function splitSections(markdown) {
  const sections = new Map();
  let current = null;
  for (const line of markdown.split(/\r?\n/)) {
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) { current = heading[1]; sections.set(current, []); continue; }
    if (current) sections.get(current).push(line);
  }
  return sections;
}

function citedNumbers(markdown) {
  const cited = new Set();
  for (const match of markdown.matchAll(/\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g)) {
    for (const part of match[1].split(',')) {
      const range = part.trim().split(/[–-]/).map(Number);
      if (range.length === 2) for (let n = range[0]; n <= range[1]; n++) cited.add(n);
      else cited.add(range[0]);
    }
  }
  return cited;
}

async function urlStatus(url) {
  try {
    const response = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
    return response.status;
  } catch (error) {
    return `error: ${error.cause?.code ?? error.message}`;
  }
}

async function validateDossier(slug, checkOnline) {
  const dossierDir = join(dossiersRoot, slug);
  const errors = [];
  const warnings = [];
  const referenceResults = [];

  const dossierPath = join(dossierDir, 'dossier.md');
  const refsPath = join(dossierDir, 'refs.json');
  if (!existsSync(dossierPath)) errors.push('dossier.md missing');
  if (!existsSync(refsPath)) errors.push('refs.json missing');
  if (errors.length) return { slug, verdict: 'fail', errors, warnings, references: referenceResults };

  const markdown = readFileSync(dossierPath, 'utf8');
  let references;
  try {
    references = JSON.parse(readFileSync(refsPath, 'utf8'));
    if (!Array.isArray(references)) throw new Error('not an array');
  } catch (error) {
    errors.push(`refs.json unreadable: ${error.message}`);
    return { slug, verdict: 'fail', errors, warnings, references: referenceResults };
  }

  const sections = splitSections(markdown);
  for (const name of requiredSections) if (!sections.has(name)) errors.push(`section missing: ## ${name}`);

  const referenceNumbers = new Set(references.map((reference) => reference.n));
  const cited = citedNumbers(markdown);
  for (const n of cited) if (!referenceNumbers.has(n)) errors.push(`[${n}] cited but not in refs.json`);
  for (const n of referenceNumbers) if (!cited.has(n)) warnings.push(`ref ${n} never cited`);

  for (const sectionName of sectionsWhereNumbersNeedCitations) {
    for (const line of sections.get(sectionName) ?? []) {
      const hasFigure = /\d/.test(line.replace(/\[\d[^\]]*\]/g, '').replace(/^\s*(\d+\.|#+)\s/, ''));
      if (hasFigure && !/\[\d/.test(line) && !/derived/i.test(line) && !/^\s*\|?\s*-+/.test(line)) {
        warnings.push(`uncited figure in "${sectionName}": ${line.trim().slice(0, 120)}`);
      }
    }
  }

  for (const reference of references) {
    const result = { n: reference.n, url: reference.url, source: 'missing', quote: 'unchecked', figures: [], urlStatus: null };
    const sourceText = readSourceText(dossierDir, reference);
    if (sourceText === null) {
      errors.push(`ref ${reference.n}: no saved source`);
    } else if (sourceText.trim().length < 200) {
      result.source = 'empty';
      errors.push(`ref ${reference.n}: saved source is empty or too short`);
    } else {
      result.source = 'ok';
      const normalisedSource = normalise(sourceText);
      const quote = normalise(reference.quote ?? '');
      if (!quote) {
        result.quote = 'missing';
        errors.push(`ref ${reference.n}: no quote`);
      } else if (normalisedSource.includes(quote)) {
        result.quote = 'exact';
      } else if (normalisedSource.includes(quote.slice(0, 60))) {
        result.quote = 'partial';
        warnings.push(`ref ${reference.n}: quote matches only its first 60 characters`);
      } else {
        result.quote = 'not found';
        errors.push(`ref ${reference.n}: quote not in source`);
      }
      const sourceDigits = digitsOnly(sourceText);
      for (const figure of reference.figures ?? []) {
        const found = sourceDigits.includes(digitsOnly(String(figure)));
        result.figures.push({ figure, found });
        if (!found) errors.push(`ref ${reference.n}: figure "${figure}" not in source`);
      }
    }
    if (checkOnline && reference.url) {
      result.urlStatus = await urlStatus(reference.url);
      if (result.urlStatus !== 200) warnings.push(`ref ${reference.n}: URL answered ${result.urlStatus}`);
    }
    referenceResults.push(result);
  }

  for (const required of ['charts.json', 'media.md']) {
    if (!existsSync(join(dossierDir, required))) warnings.push(`${required} missing`);
  }
  if (existsSync(join(dossierDir, 'charts.json'))) {
    const charts = JSON.parse(readFileSync(join(dossierDir, 'charts.json'), 'utf8'));
    for (const chart of charts) if (!existsSync(join(dossierDir, chart.csv))) errors.push(`chart ${chart.id}: ${chart.csv} missing`);
  }

  const verdict = errors.length ? 'fail' : warnings.length ? 'warn' : 'pass';
  const report = { slug, checkedAt: new Date().toISOString(), verdict, references: references.length, errors, warnings, referenceResults };
  writeFileSync(join(dossierDir, 'validation.json'), JSON.stringify(report, null, 2));
  return report;
}

const [target, ...flags] = process.argv.slice(2);
if (!target) throw new Error('usage: validate.mjs <slug|all> [--online]');
const slugs = target === 'all'
  ? readdirSync(dossiersRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  : [target];

let failed = false;
for (const slug of slugs) {
  const report = await validateDossier(slug, flags.includes('--online'));
  const exact = (report.referenceResults ?? []).filter((result) => result.quote === 'exact').length;
  console.log(`${report.verdict.padEnd(4)} ${slug}: ${report.references ?? 0} refs, ${exact} exact quotes, ${report.errors.length} errors, ${report.warnings.length} warnings`);
  if (slugs.length === 1) {
    for (const error of report.errors) console.log(`  error: ${error}`);
    for (const warning of report.warnings.slice(0, 30)) console.log(`  warn:  ${warning}`);
  }
  if (report.verdict === 'fail') failed = true;
}
process.exitCode = failed ? 1 : 0;
