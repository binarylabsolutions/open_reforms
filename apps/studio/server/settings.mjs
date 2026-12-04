// Studio settings, API keys included. Stored only in .local/studio/settings.json; keys never go back to the browser.
import path from 'node:path';
import { STUDIO, readJson, writeJson } from './store.mjs';

const FILE = path.join(STUDIO, 'settings.json');
const SECRET_KEYS = ['bridge.token', 'transcription.apiKey', 'images.apiKey'];

export const DEFAULTS = {
  bridge: { url: process.env.BRIDGE_URL || 'http://host.docker.internal:7788', token: 'local-bridge-token', model: 'opus' },
  transcription: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'whisper-1', language: 'en' },
  images: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-image-1', size: '1024x1536', quality: 'high' },
  audio: { maxPause: 0.45, keepPause: 0.22, sentencePause: 0.4 },
  video: { captions: true, sfx: true, watermark: 'OPEN REFORM' },
};

export function getSettings() {
  const saved = readJson(FILE, {});
  return Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, { ...v, ...(saved[k] || {}) }]));
}

const mask = (v) => (v ? `••••${String(v).slice(-4)}` : '');

export function publicSettings() {
  const s = structuredClone(getSettings());
  for (const key of SECRET_KEYS) {
    const [group, field] = key.split('.');
    s[group][field] = mask(s[group][field]);
  }
  return s;
}

// A masked or empty secret means "unchanged"; "-" clears it.
export function saveSettings(patch) {
  const current = getSettings();
  for (const [group, values] of Object.entries(patch || {})) {
    if (!current[group]) continue;
    for (const [field, value] of Object.entries(values || {})) {
      if (!(field in DEFAULTS[group])) continue;
      if (SECRET_KEYS.includes(`${group}.${field}`)) {
        if (value === '-') current[group][field] = '';
        else if (value && !String(value).startsWith('••••')) current[group][field] = String(value).trim();
      } else {
        const def = DEFAULTS[group][field];
        current[group][field] = typeof def === 'number' ? Number(value) : typeof def === 'boolean' ? Boolean(value) : String(value);
      }
    }
  }
  writeJson(FILE, current);
  return publicSettings();
}
