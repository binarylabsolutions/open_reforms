// Video scripts: the slide format of presentation.md, kept as numbered versions per reform.
import fs from 'node:fs';
import path from 'node:path';
import { complete } from './bridge.mjs';
import { nextNumber, parseFrontmatter, read, reformDir, workDir } from './store.mjs';

const FIELDS = { 'image prompt': 'imagePrompt', 'on screen': 'onScreen', narration: 'narration' };

// Slides are "## Slide N: Title" sections with **Image prompt:**, **On screen:** and **Narration:** fields.
export function parseSlides(markdown) {
  const parts = markdown.replace(/\r\n/g, '\n').split(/^## +Slide +\d+\s*:?\s*/im).slice(1);
  return parts.map((part, i) => {
    const lines = part.split('\n');
    const slide = { n: i + 1, title: lines[0].trim(), imagePrompt: '', onScreen: '', narration: '' };
    let field = null;
    for (const line of lines.slice(1)) {
      if (/^#{1,6}\s/.test(line)) break;
      const m = /^\*\*([^*:]+):\*\*\s*(.*)$/.exec(line.trim());
      if (m && FIELDS[m[1].trim().toLowerCase()]) {
        field = FIELDS[m[1].trim().toLowerCase()];
        slide[field] = m[2].trim();
      } else if (field && line.trim() && !/^!\[/.test(line.trim())) {
        slide[field] += (slide[field] ? ' ' : '') + line.trim();
      }
    }
    return slide;
  });
}

export const narrationWords = (slides) => slides.reduce((n, s) => n + (s.narration.match(/\S+/g) || []).length, 0);

const scriptsDir = (folder) => path.join(workDir(folder), 'scripts');

export function listScripts(folder) {
  const dir = scriptsDir(folder);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /^v\d+\.md$/.test(f)).map((f) => {
    const { meta, body } = parseFrontmatter(read(path.join(dir, f)));
    const slides = parseSlides(body);
    return { version: Number(f.slice(1, -3)), note: meta?.note || '', created: meta?.created || '', slides: slides.length, words: narrationWords(slides) };
  }).sort((a, b) => b.version - a.version);
}

export function getScript(folder, version) {
  const file = path.join(scriptsDir(folder), `v${Number(version)}.md`);
  if (!fs.existsSync(file)) throw Object.assign(new Error('no such version'), { status: 404 });
  return parseFrontmatter(read(file)).body;
}

export function saveScript(folder, content, note = '') {
  const dir = scriptsDir(folder);
  fs.mkdirSync(dir, { recursive: true });
  const version = nextNumber(dir, 'v', '.md');
  const head = `---\nnote: ${String(note).replace(/\n/g, ' ').slice(0, 200)}\ncreated: ${new Date().toISOString()}\n---\n\n`;
  fs.writeFileSync(path.join(dir, `v${version}.md`), head + content.trim() + '\n');
  return version;
}

// The chosen version becomes the reform's presentation.md, the script the video is built from.
export function activateScript(folder, version) {
  const body = getScript(folder, version);
  fs.writeFileSync(path.join(reformDir(folder), 'presentation.md'), body);
}

export const currentScript = (folder) => {
  const file = path.join(reformDir(folder), 'presentation.md');
  return fs.existsSync(file) ? read(file) : '';
};

const SYSTEM = `You write scripts for Open Reform: 60-second vertical videos (Instagram Reels, YouTube Shorts) that explain one structural reform for Pakistan. The channel is non-political, evidence-first and honest about trade-offs.

Output ONLY the script in this exact markdown format, nothing before or after:

# <Reform title>: presentation

## Slide 1: <short title>

![Slide 1](images/01.png)

**Image prompt:** <one or two sentences: the scene's content only. No style words, no text, no logos, no real people.>

**On screen:** <the few words shown as text over the image, at most 6 words, or leave empty>

**Narration:** <what is spoken while this image is on screen>

(continue for every slide, numbering images 01, 02, ...)

Rules:
- 6 to 8 slides. Total narration 130 to 160 words, so it fits about 60 seconds when spoken.
- Slide 1 is a hook that makes someone stop scrolling, in under 3 seconds of speech.
- Then: the problem in Pakistan, how others handled it (only if the proposal shows one), the proposal, the honest trade-off, the scorecard in one line, a call to action pointing to the open proposal on GitHub.
- Short spoken sentences. Plain words. No hype, no blame, no party politics.
- Use a number ONLY if it appears in the proposal with a citation like [1]. Copy it exactly. Never add a number of your own. If the proposal has no cited numbers, use none.
- On-screen text never shows a number that is not in the proposal.`;

export async function generateScript(folder, { instruction = '', base = null, language = 'English' }, update) {
  const proposal = parseFrontmatter(read(path.join(reformDir(folder), 'proposal.md'))).body;
  const previous = base ? getScript(folder, base) : '';
  const prompt = [
    `Narration language: ${language}. Slide titles, image prompts and the format stay in English.`,
    `<proposal>\n${proposal}\n</proposal>`,
    previous ? `<current_script>\n${previous}\n</current_script>\nRevise the current script.` : 'Write a first script.',
    instruction ? `Instructions from the author: ${instruction}` : '',
  ].filter(Boolean).join('\n\n');
  update?.({ message: 'Asking Claude through the bridge' });
  const out = await complete({ system: SYSTEM, prompt, purpose: 'script' });
  const text = out.text.trim().replace(/^```(?:markdown)?\n?|```$/g, '').trim();
  const slides = parseSlides(text);
  if (!slides.length) throw new Error('The answer was not a script in the slide format. Try again.');
  const note = previous ? `AI revision of v${base}${instruction ? `: ${instruction}` : ''}` : `AI first draft${instruction ? `: ${instruction}` : ''}`;
  return { version: saveScript(folder, text, note), slides: slides.length, words: narrationWords(slides) };
}
