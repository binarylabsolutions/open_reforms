// Open Reform Studio: one server for the API, the media files and (in development) the Vite UI.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import express from 'express';
import { marked } from 'marked';
import { aiCuts, getEdit, listTakes, processTake, rawTake, renderClean, saveEdit, saveTake } from './audio.mjs';
import { checkPassword, clearCookie, loggedIn, recordFailure, recordSuccess, sessionCookie, throttled } from './auth.mjs';
import { bridgeHealth } from './bridge.mjs';
import { fullPrompt, generateImage, imageName, imagePath, saveUpload } from './images.mjs';
import { getJob, startJob } from './jobs.mjs';
import { ensureSfx, listRenders, mediaFile, renderVideo, timeline, videoProps } from './render.mjs';
import { activateScript, currentScript, generateScript, getScript, listScripts, parseSlides, saveScript } from './script.mjs';
import { publicSettings, saveSettings } from './settings.mjs';
import { APP_DIR, getState, listReforms, parseFrontmatter, read, reformDir, setState } from './store.mjs';

const PORT = Number(process.env.PORT) || 4310;
const DEV = process.env.NODE_ENV !== 'production';
// The renderer fetches media from this server without a browser cookie; this per-process token lets it in.
const RENDER_TOKEN = randomBytes(16).toString('hex');
const RENDER_BASE = (folder) => `http://127.0.0.1:${PORT}/render-media/${RENDER_TOKEN}/${folder}`;
const PREVIEW_BASE = (folder) => `/api/media/${folder}`;

if (!process.env.STUDIO_PASSWORD) {
  console.error('Set STUDIO_PASSWORD (in .env at the repo root) before starting the studio.');
  process.exit(1);
}

const app = express();
const server = createHttpServer(app);
app.disable('x-powered-by');
const json = express.json({ limit: '2mb' });
const raw = express.raw({ type: () => true, limit: '200mb' });
const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => res.status(e.status || 500).json({ error: e.message }));
// Studio files live under .local/, which send() would refuse as a dotfile path.
const sendFile = (res, file) => res.sendFile(file, { dotfiles: 'allow' });
const job = (res, kind, fn) => res.json({ job: startJob(kind, fn).id });

// --- session ---
app.post('/api/login', json, (req, res) => {
  const ip = req.socket.remoteAddress || '';
  if (throttled(ip)) return res.status(429).json({ error: 'Too many attempts. Wait 30 seconds.' });
  if (!checkPassword(req.body?.password)) { recordFailure(ip); return res.status(401).json({ error: 'Wrong password' }); }
  recordSuccess(ip);
  res.setHeader('set-cookie', sessionCookie()).json({ ok: true });
});
app.post('/api/logout', (req, res) => res.setHeader('set-cookie', clearCookie).json({ ok: true }));
app.get('/api/me', (req, res) => res.json({ loggedIn: loggedIn(req) }));

// --- media for the renderer (token) ---
app.get('/render-media/:token/:folder/:kind/:name', (req, res) => {
  if (req.params.token !== RENDER_TOKEN) return res.status(403).end();
  const file = mediaFile(req.params.folder, req.params.kind, req.params.name);
  return file && fs.existsSync(file) ? sendFile(res, file) : res.status(404).end();
});

app.use('/api', (req, res, next) => (loggedIn(req) ? next() : res.status(401).json({ error: 'Log in first' })));

// --- reforms ---
app.get('/api/reforms', wrap((req, res) => res.json(listReforms())));
app.get('/api/reforms/:f', wrap((req, res) => {
  const f = req.params.f;
  const dir = reformDir(f);
  const { meta, body } = parseFrontmatter(read(path.join(dir, 'proposal.md')));
  const slides = parseSlides(currentScript(f));
  res.json({
    folder: f, meta, proposalHtml: marked.parse(body),
    script: currentScript(f), slides,
    images: slides.map((s) => ({ n: s.n, name: imageName(s.n), exists: fs.existsSync(imagePath(f, s.n)), prompt: s.imagePrompt, fullPrompt: s.imagePrompt ? fullPrompt(s.imagePrompt) : '' })),
    versions: listScripts(f), takes: listTakes(f), state: getState(f), renders: listRenders(f),
  });
}));

// --- scripts ---
app.get('/api/reforms/:f/scripts/:v', wrap((req, res) => res.json({ content: getScript(req.params.f, req.params.v) })));
app.post('/api/reforms/:f/scripts', json, wrap((req, res) => {
  const content = String(req.body?.content || '');
  if (!parseSlides(content).length) return res.status(400).json({ error: 'No slides found. Each slide starts with "## Slide N: Title".' });
  res.json({ version: saveScript(req.params.f, content, req.body?.note || 'Edited by hand') });
}));
app.post('/api/reforms/:f/scripts/:v/activate', wrap((req, res) => { activateScript(req.params.f, req.params.v); setState(req.params.f, { starts: null }); res.json({ ok: true }); }));
app.post('/api/reforms/:f/scripts/generate', json, wrap((req, res) => job(res, 'script', (u) => generateScript(req.params.f, req.body || {}, u))));

// --- voice takes ---
app.post('/api/reforms/:f/takes', raw, wrap((req, res) => {
  if (!req.body?.length) return res.status(400).json({ error: 'Empty recording' });
  reformDir(req.params.f);
  res.json({ take: saveTake(req.params.f, req.body, req.headers['content-type']) });
}));
app.get('/api/reforms/:f/takes/:n/raw', wrap((req, res) => sendFile(res, rawTake(req.params.f, req.params.n))));
app.get('/api/reforms/:f/takes/:n/edit', wrap((req, res) => res.json(getEdit(req.params.f, req.params.n))));
app.post('/api/reforms/:f/takes/:n/process', wrap((req, res) => job(res, 'process-take', (u) => processTake(req.params.f, req.params.n, u))));
app.put('/api/reforms/:f/takes/:n/edit', json, wrap((req, res) => {
  saveEdit(req.params.f, req.params.n, { removed: req.body?.removed || [], pacing: req.body?.pacing });
  job(res, 'clean', (u) => renderClean(req.params.f, req.params.n, u));
}));
app.post('/api/reforms/:f/takes/:n/ai-cuts', wrap((req, res) => job(res, 'ai-cuts', async (u) => {
  const out = await aiCuts(req.params.f, req.params.n, u);
  await renderClean(req.params.f, req.params.n, u);
  return out;
})));
app.post('/api/reforms/:f/takes/:n/activate', wrap((req, res) => res.json(setState(req.params.f, { activeTake: Number(req.params.n), starts: null }))));

// --- images ---
app.post('/api/reforms/:f/images/:n/generate', json, wrap((req, res) => {
  const prompt = String(req.body?.prompt || '').trim();
  if (!prompt) return res.status(400).json({ error: 'Write an image prompt first' });
  job(res, 'image', (u) => generateImage(req.params.f, req.params.n, prompt, u));
}));
app.post('/api/reforms/:f/images/:n', raw, wrap(async (req, res) => {
  if (!req.body?.length) return res.status(400).json({ error: 'Empty file' });
  await saveUpload(req.params.f, req.params.n, req.body);
  res.json({ ok: true });
}));

// --- timing and video ---
app.get('/api/reforms/:f/timeline', wrap((req, res) => {
  const t = timeline(req.params.f);
  res.json({ starts: t.starts, duration: t.duration, source: t.source, take: t.take, slides: t.slides.map((s) => ({ n: s.n, title: s.title })) });
}));
app.put('/api/reforms/:f/timeline', json, wrap((req, res) => {
  const starts = Array.isArray(req.body?.starts) ? req.body.starts.map(Number) : null;
  res.json(setState(req.params.f, { starts }));
}));
app.get('/api/reforms/:f/video-props', wrap(async (req, res) => { await ensureSfx(); res.json(videoProps(req.params.f, PREVIEW_BASE(req.params.f))); }));
app.post('/api/reforms/:f/render', wrap((req, res) => job(res, 'render', (u) => renderVideo(req.params.f, RENDER_BASE(req.params.f), u))));
app.get('/api/media/:f/:kind/:name', wrap((req, res) => {
  const file = mediaFile(req.params.f, req.params.kind, req.params.name);
  if (!file || !fs.existsSync(file)) return res.status(404).end();
  if (req.query.download) res.attachment(req.params.name);
  sendFile(res, file);
}));

// --- settings and jobs ---
app.get('/api/settings', wrap(async (req, res) => res.json({ settings: publicSettings(), bridge: await bridgeHealth() })));
app.put('/api/settings', json, wrap((req, res) => res.json({ settings: saveSettings(req.body) })));
app.get('/api/jobs/:id', (req, res) => { const j = getJob(req.params.id); return j ? res.json(j) : res.status(404).json({ error: 'unknown job' }); });

// --- UI ---
if (DEV) {
  const { createServer } = await import('vite');
  // Hot reload rides on this server's own port, so only one port needs publishing.
  const vite = await createServer({ root: APP_DIR, server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.join(APP_DIR, 'dist')));
  app.get('/{*any}', (req, res) => res.sendFile(path.join(APP_DIR, 'dist', 'index.html')));
}

server.listen(PORT, '0.0.0.0', () => console.log(`Open Reform Studio on http://localhost:${PORT}`));
