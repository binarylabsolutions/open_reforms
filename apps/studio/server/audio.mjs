// Voice takes: record, transcribe with word timings, cut fillers and long pauses, clean up the sound.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { complete } from './bridge.mjs';
import { getSettings } from './settings.mjs';
import { getState, readJson, setState, workDir, writeJson } from './store.mjs';

export const takesDir = (folder) => path.join(workDir(folder), 'takes');
const takeFile = (folder, n, suffix) => path.join(takesDir(folder), `take-${Number(n)}${suffix}`);
const FILLERS = /^(u+h+m*|u+m+|h?m{2,}|e+r+m*|a+h+|o+h+|hmm+)$/i;
const EXTS = { 'audio/webm': '.webm', 'audio/ogg': '.ogg', 'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/mpeg': '.mp3', 'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a' };

export function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', ['-hide_banner', '-y', ...args]);
    let err = '';
    child.stderr.on('data', (d) => (err = (err + d).slice(-3000)));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg failed: ${err.split('\n').slice(-4).join(' ')}`))));
  });
}

export function saveTake(folder, buffer, contentType) {
  const dir = takesDir(folder);
  fs.mkdirSync(dir, { recursive: true });
  const ext = EXTS[contentType?.split(';')[0]] || '.webm';
  // Number by every take file, whatever its extension, so takes never collide.
  const all = fs.readdirSync(dir).map((f) => /^take-(\d+)\./.exec(f)).filter(Boolean).map((m) => Number(m[1]));
  const num = Math.max(0, ...all) + 1;
  fs.writeFileSync(takeFile(folder, num, ext), buffer);
  if (!getState(folder).activeTake) setState(folder, { activeTake: num });
  return num;
}

export function rawTake(folder, n) {
  const f = fs.readdirSync(takesDir(folder)).find((x) => new RegExp(`^take-${Number(n)}\\.[a-z0-9]+$`).test(x));
  if (!f) throw Object.assign(new Error('no such take'), { status: 404 });
  return path.join(takesDir(folder), f);
}

export function listTakes(folder) {
  const dir = takesDir(folder);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).map((f) => /^take-(\d+)\.[a-z0-9]+$/.exec(f)).filter(Boolean).map((m) => {
    const n = Number(m[1]);
    const t = readJson(takeFile(folder, n, '.transcript.json'), null);
    const c = readJson(takeFile(folder, n, '.clean.json'), null);
    return { n, file: m[0], transcribed: !!t, rawDuration: t?.duration ?? null, cleaned: !!c, cleanDuration: c?.duration ?? null };
  }).sort((a, b) => b.n - a.n);
}

async function transcribe(file) {
  const { baseUrl, apiKey, model, language } = getSettings().transcription;
  if (!apiKey) throw new Error('Add a transcription API key in Settings first.');
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(file)], { type: 'audio/mpeg' }), 'take.mp3');
  form.append('model', model);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  form.append('timestamp_granularities[]', 'segment');
  if (language) form.append('language', language);
  // Whisper tends to drop fillers; a prompt full of them makes it write them down.
  form.append('prompt', 'Umm, so, uh, I mean, like, hmm... Okay. Uh, let me, um, explain.');
  const res = await fetch(`${baseUrl.replace(/\/$/, '')}/audio/transcriptions`, { method: 'POST', headers: { authorization: `Bearer ${apiKey}` }, body: form });
  if (!res.ok) throw new Error(`Transcription failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return {
    duration: data.duration,
    text: data.text,
    words: (data.words || []).map((w, i) => ({ i, word: w.word.trim(), start: w.start, end: w.end })),
    segments: (data.segments || []).map((s) => ({ start: s.start, end: s.end, text: s.text.trim() })),
  };
}

export const autoRemoved = (words) => words.filter((w) => FILLERS.test(w.word.replace(/[^\p{L}]/gu, ''))).map((w) => w.i);

// Which stretches of the raw take to keep: kept words, with long pauses and removed words cut out.
export function keepSegments(transcript, removed, { maxPause, keepPause, sentencePause }) {
  const gone = new Set(removed);
  const words = transcript.words;
  const kept = words.filter((w) => !gone.has(w.i));
  if (!kept.length) return [];
  const segEnds = transcript.segments.map((s) => s.end);
  const endsSentence = (w) => /[.?!]$/.test(w.word) || segEnds.some((e) => Math.abs(e - w.end) < 0.06);
  const segments = [];
  let start = Math.max(0, kept[0].start - 0.08);
  for (let k = 0; k + 1 < kept.length; k++) {
    const a = kept[k];
    const b = kept[k + 1];
    const between = words.slice(a.i + 1, b.i);
    const gap = b.start - a.end;
    if (!between.length && gap <= maxPause) continue;
    const keep = Math.min(endsSentence(a) ? sentencePause : keepPause, Math.max(0, gap));
    let cutFrom = a.end + keep / 2;
    let cutTo = b.start - keep / 2;
    if (between.length) {
      cutFrom = Math.min(cutFrom, between[0].start);
      cutTo = Math.max(cutTo, between.at(-1).end);
    }
    if (cutTo - cutFrom < 0.03) continue;
    segments.push([start, cutFrom]);
    start = cutTo;
  }
  segments.push([start, Math.min(transcript.duration, kept.at(-1).end + 0.25)]);
  return segments.filter(([s, e]) => e - s > 0.02);
}

// Word timings on the cleaned audio, by shifting each kept word with its segment.
export function mapWords(transcript, removed, segments) {
  const gone = new Set(removed);
  const out = [];
  let offset = 0;
  for (const [s, e] of segments) {
    for (const w of transcript.words) {
      if (gone.has(w.i) || w.end <= s || w.start >= e) continue;
      out.push({ word: w.word, start: +(offset + Math.max(0, w.start - s)).toFixed(3), end: +(offset + Math.min(e, w.end) - s).toFixed(3) });
    }
    offset += e - s;
  }
  return { words: out, duration: +offset.toFixed(3) };
}

export async function renderClean(folder, n, update) {
  const transcript = readJson(takeFile(folder, n, '.transcript.json'), null);
  if (!transcript) throw new Error('Transcribe the take first.');
  const edit = readJson(takeFile(folder, n, '.edit.json'), { removed: autoRemoved(transcript.words) });
  const pacing = { ...getSettings().audio, ...edit.pacing };
  const segments = keepSegments(transcript, edit.removed, pacing);
  if (!segments.length) throw new Error('Nothing left to keep.');
  update?.({ message: `Cutting ${segments.length} pieces and cleaning the sound` });
  const fade = 0.012;
  const parts = segments.map(([s, e], i) => `[0:a]atrim=start=${s.toFixed(3)}:end=${e.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${fade},afade=t=out:st=${Math.max(0, e - s - fade).toFixed(3)}:d=${fade}[s${i}]`);
  const graph = `${parts.join(';\n')};\n${segments.map((_, i) => `[s${i}]`).join('')}concat=n=${segments.length}:v=0:a=1,highpass=f=80,afftdn=nf=-25,loudnorm=I=-16:TP=-1.5:LRA=11[out]`;
  const script = takeFile(folder, n, '.filter.txt');
  fs.writeFileSync(script, graph);
  await ffmpeg(['-i', rawTake(folder, n), '-filter_complex_script', script, '-map', '[out]', '-ar', '48000', '-ac', '1', takeFile(folder, n, '.clean.wav')]);
  const mapped = mapWords(transcript, edit.removed, segments);
  writeJson(takeFile(folder, n, '.clean.json'), { ...mapped, segments, rawDuration: transcript.duration });
  return { duration: mapped.duration, rawDuration: transcript.duration, cuts: segments.length - 1 };
}

export async function processTake(folder, n, update) {
  update({ message: 'Preparing audio', progress: 0.05 });
  const mp3 = takeFile(folder, n, '.upload.mp3');
  await ffmpeg(['-i', rawTake(folder, n), '-ac', '1', '-ar', '16000', '-b:a', '48k', mp3]);
  update({ message: 'Transcribing', progress: 0.2 });
  const transcript = await transcribe(mp3);
  fs.rmSync(mp3, { force: true });
  writeJson(takeFile(folder, n, '.transcript.json'), transcript);
  writeJson(takeFile(folder, n, '.edit.json'), { removed: autoRemoved(transcript.words) });
  update({ progress: 0.6 });
  return renderClean(folder, n, update);
}

export function getEdit(folder, n) {
  const transcript = readJson(takeFile(folder, n, '.transcript.json'), null);
  if (!transcript) return null;
  const edit = readJson(takeFile(folder, n, '.edit.json'), { removed: autoRemoved(transcript.words) });
  return { transcript, edit, clean: readJson(takeFile(folder, n, '.clean.json'), null) };
}

export function saveEdit(folder, n, { removed, pacing }) {
  writeJson(takeFile(folder, n, '.edit.json'), { removed: [...new Set(removed.map(Number))].sort((a, b) => a - b), pacing });
}

// Claude marks false starts, repeated phrases and fillers; the author can undo any of it.
export async function aiCuts(folder, n, update) {
  const { transcript, edit } = getEdit(folder, n) || {};
  if (!transcript) throw new Error('Transcribe the take first.');
  update({ message: 'Asking Claude which words to cut' });
  const listing = transcript.words.map((w, k) => {
    const gap = k ? w.start - transcript.words[k - 1].end : 0;
    return `${gap > 0.6 ? `[pause ${gap.toFixed(1)}s] ` : ''}${w.i}:${w.word}`;
  }).join(' ');
  const out = await complete({
    purpose: 'audio-cuts',
    system: 'You edit voice-over recordings. Given numbered words, mark ranges to delete: filler words, false starts, stutters, and a phrase that is immediately repeated (keep the last, best take). Never delete content that is said only once. Return ranges of word numbers, inclusive.',
    prompt: listing,
    schema: { type: 'object', properties: { remove: { type: 'array', items: { type: 'object', properties: { from: { type: 'integer' }, to: { type: 'integer' }, reason: { type: 'string' } }, required: ['from', 'to'] } } }, required: ['remove'] },
  });
  const ranges = out.structured?.remove || [];
  const removed = new Set(edit.removed);
  for (const r of ranges) for (let i = r.from; i <= r.to; i++) if (transcript.words[i]) removed.add(i);
  saveEdit(folder, n, { removed: [...removed], pacing: edit.pacing });
  return { ranges };
}

export const cleanFile = (folder, n) => takeFile(folder, n, '.clean.wav');
export const cleanInfo = (folder, n) => readJson(takeFile(folder, n, '.clean.json'), null);
