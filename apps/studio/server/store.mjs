// Where everything lives. Reforms are read from the repo; studio work goes to .local/studio (git-ignored).
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO = path.resolve(process.env.REPO_DIR || path.join(APP_DIR, '../..'));
export const STUDIO = path.join(REPO, '.local', 'studio');
const SOURCES = [
  { dir: path.join(REPO, 'reforms'), draft: false },
  { dir: path.join(REPO, '.local', 'drafts'), draft: true },
];
const FOLDER_RE = /^\d{3}-[a-z0-9-]+$/;

const cli = await import(pathToFileURL(path.join(REPO, '.cli', 'reforms.mjs')).href);
export const { parseFrontmatter, score, METRICS } = cli;

export const read = (file) => fs.readFileSync(file, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
export const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } };
export const writeJson = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data, null, 2)); };

export function listReforms() {
  const out = [];
  for (const { dir, draft } of SOURCES) {
    if (!fs.existsSync(dir)) continue;
    for (const folder of fs.readdirSync(dir).sort()) {
      const file = path.join(dir, folder, 'proposal.md');
      if (!FOLDER_RE.test(folder) || !fs.existsSync(file)) continue;
      const { meta } = parseFrontmatter(read(file));
      if (!meta) continue;
      out.push({ folder, draft, title: meta.title || folder, summary: meta.summary || '', status: meta.status || '', sector: meta.sector || '', score: score(meta), ...Object.fromEntries(METRICS.map((m) => [m.key, meta[m.key] || ''])) });
    }
  }
  return out;
}

// Resolves a folder name to its directory; rejects anything that is not a known reform.
export function reformDir(folder) {
  if (!FOLDER_RE.test(folder)) throw Object.assign(new Error('unknown reform'), { status: 404 });
  for (const { dir } of SOURCES) {
    const d = path.join(dir, folder);
    if (fs.existsSync(path.join(d, 'proposal.md'))) return d;
  }
  throw Object.assign(new Error('unknown reform'), { status: 404 });
}

export const workDir = (folder) => path.join(STUDIO, folder);
export const stateFile = (folder) => path.join(workDir(folder), 'state.json');
export const getState = (folder) => readJson(stateFile(folder), { activeTake: null, starts: null });
export const setState = (folder, patch) => { const s = { ...getState(folder), ...patch }; writeJson(stateFile(folder), s); return s; };

export function nextNumber(dir, prefix, ext) {
  if (!fs.existsSync(dir)) return 1;
  const nums = fs.readdirSync(dir).map((f) => new RegExp(`^${prefix}(\\d+)${ext.replace('.', '\\.')}$`).exec(f)).filter(Boolean).map((m) => Number(m[1]));
  return Math.max(0, ...nums) + 1;
}

// Secret for session cookies, kept with the other private studio files.
export function secret() {
  const file = path.join(STUDIO, 'secret');
  if (!fs.existsSync(file)) { fs.mkdirSync(STUDIO, { recursive: true }); fs.writeFileSync(file, randomBytes(32).toString('hex')); }
  return fs.readFileSync(file, 'utf8').trim();
}

// The style block from .docs/image-style.md, appended to every image prompt.
export function styleBlock() {
  const doc = read(path.join(REPO, '.docs', 'image-style.md'));
  const m = /## Style block[\s\S]*?```\n([\s\S]*?)```/.exec(doc);
  return m ? m[1].trim() : '';
}
