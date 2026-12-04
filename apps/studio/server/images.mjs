// Slide images: generated through an OpenAI-compatible images API, or uploaded. Saved as the reform's images/NN.png.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ffmpeg } from './audio.mjs';
import { getSettings } from './settings.mjs';
import { reformDir, styleBlock } from './store.mjs';

export const imageName = (n) => `${String(Number(n)).padStart(2, '0')}.png`;
export const imagePath = (folder, n) => path.join(reformDir(folder), 'images', imageName(n));

export const fullPrompt = (content) => `${content.trim()}\n\n${styleBlock()}`;

// Every image ends up 1080x1920: scaled to cover, then centre-cropped.
async function toVertical(input, output) {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  await ffmpeg(['-i', input, '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920', '-frames:v', '1', output]);
}

export async function saveUpload(folder, n, buffer) {
  const tmp = path.join(os.tmpdir(), `upload-${Date.now()}`);
  fs.writeFileSync(tmp, buffer);
  try {
    await toVertical(tmp, imagePath(folder, n));
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

export async function generateImage(folder, n, content, update) {
  const { baseUrl, apiKey, model, size, quality } = getSettings().images;
  if (!apiKey) throw new Error('Add an image API key in Settings first, or upload the image.');
  update?.({ message: 'Generating image' });
  const body = { model, prompt: fullPrompt(content), size, n: 1 };
  if (quality) body.quality = quality;
  const res = await fetch(`${baseUrl.replace(/\/$/, '')}/images/generations`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Image API (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()).data?.[0];
  let buffer;
  if (data?.b64_json) buffer = Buffer.from(data.b64_json, 'base64');
  else if (data?.url) buffer = Buffer.from(await (await fetch(data.url)).arrayBuffer());
  else throw new Error('The image API returned no image.');
  await saveUpload(folder, n, buffer);
  return { image: imageName(n) };
}
