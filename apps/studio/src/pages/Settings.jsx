import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const GROUPS = [
  ['bridge', 'Claude bridge', 'Script writing and AI clean-up go through the shared bridge on the host (D:/projects/.bridge).', [
    ['url', 'URL'], ['token', 'Token', 'secret'], ['model', 'Model (opus, sonnet, haiku)'],
  ]],
  ['transcription', 'Transcription', 'Any OpenAI-compatible speech-to-text API with word timestamps: OpenAI (whisper-1) or Groq (https://api.groq.com/openai/v1, whisper-large-v3).', [
    ['baseUrl', 'Base URL'], ['apiKey', 'API key', 'secret'], ['model', 'Model'], ['language', 'Language code (en, ur)'],
  ]],
  ['images', 'Image generation', 'Any OpenAI-compatible images API. Portrait size, then cropped to 1080×1920.', [
    ['baseUrl', 'Base URL'], ['apiKey', 'API key', 'secret'], ['model', 'Model'], ['size', 'Size'], ['quality', 'Quality (blank for none)'],
  ]],
  ['audio', 'Voice pacing defaults', 'Seconds. Each take can override these.', [
    ['maxPause', 'Max pause', 'number'], ['keepPause', 'Pause kept', 'number'], ['sentencePause', 'Pause at sentence end', 'number'],
  ]],
  ['video', 'Video', '', [
    ['captions', 'Word-by-word captions', 'bool'], ['sfx', 'Whoosh between slides', 'bool'], ['watermark', 'Watermark text (blank for none)'],
  ]],
];

export function Settings() {
  const [s, setS] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [note, setNote] = useState('');
  const load = () => api('/api/settings').then((r) => { setS(r.settings); setBridge(r.bridge); });
  useEffect(() => { load(); }, []);
  if (!s) return <p className="muted">Loading…</p>;

  const set = (g, f, v) => setS({ ...s, [g]: { ...s[g], [f]: v } });
  const save = (e) => {
    e.preventDefault();
    api('/api/settings', { method: 'PUT', body: s }).then((r) => { setS(r.settings); setNote('Saved'); load(); setTimeout(() => setNote(''), 2000); }).catch((err) => setNote(err.message));
  };

  return (
    <form onSubmit={save}>
      <h2>Settings</h2>
      <p className="muted small">Stored in <code>.local/studio/settings.json</code>, never committed. Keys show only their last 4 characters; type a new one to replace it, or "-" to clear it.</p>
      {GROUPS.map(([g, title, help, fields]) => (
        <div key={g} className="card">
          <div className="row between">
            <h3>{title}</h3>
            {g === 'bridge' ? <span className={`pill ${bridge?.ok ? 'green' : 'red'}`}>{bridge?.ok ? 'bridge answering' : 'bridge not answering'}</span> : null}
          </div>
          {help ? <p className="muted small">{help}</p> : null}
          <div className="fields">
            {fields.map(([f, label, kind]) => (
              <label key={f} className={kind === 'bool' ? 'inline' : ''}>
                {label}
                {kind === 'bool'
                  ? <input type="checkbox" checked={!!s[g][f]} onChange={(e) => set(g, f, e.target.checked)} />
                  : <input type={kind === 'number' ? 'number' : 'text'} step="0.05" autoComplete="off" value={s[g][f] ?? ''} onChange={(e) => set(g, f, e.target.value)} />}
              </label>
            ))}
          </div>
        </div>
      ))}
      <div className="row"><button className="primary">Save settings</button><span className="muted">{note}</span></div>
    </form>
  );
}
