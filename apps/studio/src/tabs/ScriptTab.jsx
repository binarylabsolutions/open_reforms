import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { JobStatus, useJob } from '../job.jsx';

const countWords = (text) => (text.match(/\*\*Narration:\*\*([^]*?)(?=\n\*\*|\n## |$)/g) || []).join(' ').replace(/\*\*Narration:\*\*/g, '').split(/\s+/).filter(Boolean).length;

export function ScriptTab({ folder, data, reload }) {
  const [selected, setSelected] = useState('active');
  const [text, setText] = useState(data.script);
  const [instruction, setInstruction] = useState('');
  const [language, setLanguage] = useState('English');
  const [job, run, setError] = useJob(async (r) => { await reload(); if (r?.version) setSelected(r.version); });

  useEffect(() => {
    if (selected === 'active') setText(data.script);
    else api(`/api/reforms/${folder}/scripts/${selected}`).then((r) => setText(r.content)).catch((e) => setError(e.message));
  }, [selected, folder, data.script, setError]);

  const save = () => api(`/api/reforms/${folder}/scripts`, { method: 'POST', body: { content: text, note: 'Edited by hand' } })
    .then(async (r) => { await reload(); setSelected(r.version); }).catch((e) => setError(e.message));
  const activate = (v) => api(`/api/reforms/${folder}/scripts/${v}/activate`, { method: 'POST' }).then(reload).catch((e) => setError(e.message));
  const generate = () => run('Writing script', () => api(`/api/reforms/${folder}/scripts/generate`, { method: 'POST', body: { instruction, language, base: selected === 'active' ? null : selected } }));
  const words = countWords(text);

  return (
    <div className="split">
      <aside className="card">
        <h3>Versions</h3>
        <button className={`version ${selected === 'active' ? 'on' : ''}`} onClick={() => setSelected('active')}>
          <b>Active script</b><span className="muted small">presentation.md, used for the video</span>
        </button>
        {data.versions.map((v) => (
          <button key={v.version} className={`version ${selected === v.version ? 'on' : ''}`} onClick={() => setSelected(v.version)}>
            <b>v{v.version}</b> <span className="muted small">{v.slides} slides · {v.words} words</span>
            <span className="muted small">{v.note}</span>
          </button>
        ))}
        {!data.versions.length ? <p className="muted small">No versions yet. Generate a first draft.</p> : null}
      </aside>
      <div className="card grow">
        <div className="row between">
          <h3>{selected === 'active' ? 'Active script' : `Version ${selected}`}</h3>
          <span className={`pill ${words > 170 ? 'amber' : ''}`}>{words} words · about {Math.round(words / 2.6)} s</span>
        </div>
        <textarea className="editor" value={text} onChange={(e) => setText(e.target.value)} spellCheck />
        <div className="row">
          <button onClick={save}>Save as new version</button>
          {selected !== 'active' ? <button className="primary" onClick={() => activate(selected)}>Use this version for the video</button> : null}
        </div>
        <h3>Ask Claude</h3>
        <p className="muted small">{selected === 'active' ? 'Writes a new draft from the proposal.' : `Revises version ${selected}.`} Numbers come only from the cited proposal.</p>
        <textarea rows={3} placeholder="Instructions, e.g. stronger hook, less jargon, end with a question" value={instruction} onChange={(e) => setInstruction(e.target.value)} />
        <div className="row">
          <select value={language} onChange={(e) => setLanguage(e.target.value)}><option>English</option><option>Urdu</option></select>
          <button className="primary" disabled={!!job.busy} onClick={generate}>{selected === 'active' ? 'Write new draft' : `Revise v${selected}`}</button>
        </div>
        <JobStatus state={job} />
      </div>
    </div>
  );
}
