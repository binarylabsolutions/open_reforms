// The video: one set of props drives both the browser preview and the final Remotion render.
import fs from 'node:fs';
import path from 'node:path';
import { alignSlides } from './align.mjs';
import { cleanFile, cleanInfo, ffmpeg } from './audio.mjs';
import { imagePath } from './images.mjs';
import { currentScript, parseSlides } from './script.mjs';
import { getSettings } from './settings.mjs';
import { APP_DIR, STUDIO, getState, parseFrontmatter, read, reformDir, workDir } from './store.mjs';

const FPS = 30;
const WORDS_PER_SECOND = 2.6;
export const SFX = path.join(STUDIO, 'sfx', 'whoosh.wav');

// A soft whoosh made from filtered noise, so no third-party sound file is needed.
export async function ensureSfx() {
  if (fs.existsSync(SFX)) return;
  fs.mkdirSync(path.dirname(SFX), { recursive: true });
  await ffmpeg(['-f', 'lavfi', '-i', 'anoisesrc=d=0.7:c=pink:a=0.6', '-af', 'highpass=f=300,lowpass=f=4000,afade=t=in:d=0.3,afade=t=out:st=0.35:d=0.35', '-ar', '48000', SFX]);
}

export function timeline(folder) {
  const slides = parseSlides(currentScript(folder));
  if (!slides.length) throw Object.assign(new Error('This reform has no script yet. Write or activate one on the Script tab.'), { status: 409 });
  const state = getState(folder);
  const clean = state.activeTake ? cleanInfo(folder, state.activeTake) : null;
  const estimate = slides.reduce((t, s) => t + Math.max(2, (s.narration.match(/\S+/g) || []).length / WORDS_PER_SECOND), 0);
  const duration = clean ? clean.duration : estimate;
  let starts;
  let source;
  if (Array.isArray(state.starts) && state.starts.length === slides.length) { starts = state.starts; source = 'manual'; }
  else if (clean) { starts = alignSlides(slides, clean.words, duration); source = 'auto'; }
  else {
    let t = 0;
    starts = slides.map((s) => { const at = t; t += Math.max(2, (s.narration.match(/\S+/g) || []).length / WORDS_PER_SECOND); return +at.toFixed(2); });
    source = 'estimate';
  }
  return { slides, starts, duration, clean, source, take: clean ? state.activeTake : null };
}

export function videoProps(folder, base) {
  const { slides, starts, duration, clean, take } = timeline(folder);
  const settings = getSettings().video;
  const meta = parseFrontmatter(read(path.join(reformDir(folder), 'proposal.md'))).meta || {};
  const tail = 0.6;
  return {
    fps: FPS,
    durationInFrames: Math.ceil((duration + tail) * FPS),
    title: meta.title || folder,
    audioUrl: take ? `${base}/audio/clean-${take}.wav` : null,
    slides: slides.map((s, k) => {
      const file = imagePath(folder, s.n);
      const stamp = fs.existsSync(file) ? fs.statSync(file).mtimeMs.toFixed(0) : null;
      return { n: s.n, title: s.title, onScreen: s.onScreen, start: starts[k], end: k + 1 < starts.length ? starts[k + 1] : duration + tail, imageUrl: stamp ? `${base}/images/${path.basename(file)}?v=${stamp}` : null };
    }),
    words: clean ? clean.words : [],
    captions: settings.captions,
    sfxUrl: settings.sfx ? `${base}/sfx/whoosh.wav` : null,
    watermark: settings.watermark,
  };
}

// Files the media routes may serve for a reform, by public name.
export function mediaFile(folder, kind, name) {
  if (kind === 'images' && /^\d{2}\.png$/.test(name)) return path.join(reformDir(folder), 'images', name);
  if (kind === 'audio' && /^clean-\d+\.wav$/.test(name)) return cleanFile(folder, name.slice(6, -4));
  if (kind === 'sfx' && name === 'whoosh.wav') return SFX;
  if (kind === 'renders' && /^short-[\w-]+\.mp4$/.test(name)) return path.join(workDir(folder), 'renders', name);
  return null;
}

export function listRenders(folder) {
  const dir = path.join(workDir(folder), 'renders');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.mp4')).sort().reverse().map((f) => ({ file: f, size: fs.statSync(path.join(dir, f)).size }));
}

let bundled = null;

// Re-bundle the Remotion composition only when its source changed.
async function serveUrl() {
  const dir = path.join(APP_DIR, 'remotion');
  const stamp = fs.readdirSync(dir).map((f) => fs.statSync(path.join(dir, f)).mtimeMs).join(',');
  if (bundled?.stamp === stamp) return bundled.url;
  const { bundle } = await import('@remotion/bundler');
  const url = await bundle({ entryPoint: path.join(dir, 'index.jsx') });
  bundled = { stamp, url };
  return url;
}

export async function renderVideo(folder, base, update) {
  await ensureSfx();
  const inputProps = videoProps(folder, base);
  if (!inputProps.audioUrl) throw new Error('Record and clean a voice take first (Voice tab).');
  update({ message: 'Bundling the composition', progress: 0.02 });
  const url = await serveUrl();
  const { renderMedia, selectComposition } = await import('@remotion/renderer');
  const composition = await selectComposition({ serveUrl: url, id: 'Short', inputProps });
  const dir = path.join(workDir(folder), 'renders');
  fs.mkdirSync(dir, { recursive: true });
  const file = `short-${new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)}.mp4`;
  update({ message: 'Rendering', progress: 0.05 });
  await renderMedia({
    composition,
    serveUrl: url,
    codec: 'h264',
    outputLocation: path.join(dir, file),
    inputProps,
    concurrency: 2,
    onProgress: ({ progress }) => update({ progress: 0.05 + progress * 0.95, message: `Rendering ${Math.round(progress * 100)}%` }),
  });
  return { file };
}
