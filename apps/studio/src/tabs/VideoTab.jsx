import { Player } from '@remotion/player';
import React, { useCallback, useEffect, useState } from 'react';
import { Short } from '../../remotion/Short.jsx';
import { api, fmt } from '../api.js';
import { JobStatus, useJob } from '../job.jsx';

export function VideoTab({ folder, data, reload }) {
  const [props, setProps] = useState(null);
  const [timeline, setTimeline] = useState(null);
  const [starts, setStarts] = useState([]);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const [p, t] = await Promise.all([api(`/api/reforms/${folder}/video-props`), api(`/api/reforms/${folder}/timeline`)]);
      setProps(p);
      setTimeline(t);
      setStarts(t.starts);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [folder]);
  useEffect(() => { load(); }, [load]);
  const [job, run] = useJob(reload);

  if (error) return <p className="error">{error}</p>;
  if (!props) return <p className="muted">Loading…</p>;

  const saveTiming = (value) => api(`/api/reforms/${folder}/timeline`, { method: 'PUT', body: { starts: value } }).then(load);
  const render = () => run('Rendering video', () => api(`/api/reforms/${folder}/render`, { method: 'POST' }));
  const missing = props.slides.filter((s) => !s.imageUrl).length;

  return (
    <div className="split">
      <div className="card player">
        <Player component={Short} inputProps={props} durationInFrames={props.durationInFrames} fps={props.fps} compositionWidth={1080} compositionHeight={1920} style={{ width: 324, height: 576 }} controls />
        <p className="muted small">Preview · {fmt(props.durationInFrames / props.fps)}</p>
      </div>
      <div className="grow">
        <div className="card">
          <h3>Checklist</h3>
          <ul className="checks">
            <li className={data.slides.length ? 'ok' : ''}>Script with {data.slides.length} slides</li>
            <li className={props.audioUrl ? 'ok' : ''}>{props.audioUrl ? `Voice: take ${timeline.take}, cleaned` : 'Voice: record and clean a take'}</li>
            <li className={missing ? '' : 'ok'}>{missing ? `${missing} slide images missing` : 'All images ready'}</li>
          </ul>
        </div>
        <div className="card">
          <div className="row between">
            <h3>Slide timing</h3>
            <span className="pill">{timeline.source === 'manual' ? 'set by hand' : timeline.source === 'auto' ? 'matched to your voice' : 'estimated, no voice yet'}</span>
          </div>
          <table className="table compact">
            <thead><tr><th>Slide</th><th>Starts at (s)</th></tr></thead>
            <tbody>
              {timeline.slides.map((s, k) => (
                <tr key={s.n}><td>{s.n}. {s.title}</td><td><input type="number" step="0.1" min="0" value={starts[k] ?? 0} disabled={k === 0} onChange={(e) => setStarts(starts.map((v, q) => (q === k ? Number(e.target.value) : v)))} /></td></tr>
              ))}
            </tbody>
          </table>
          <div className="row">
            <button onClick={() => saveTiming(starts)}>Save timing</button>
            <button className="link" onClick={() => saveTiming(null)}>Back to automatic</button>
          </div>
        </div>
        <div className="card">
          <h3>Render</h3>
          <p className="muted small">MP4, 1080×1920, 30 fps. Captions, on-screen text, whoosh between slides and the watermark follow Settings.</p>
          <button className="primary" disabled={!!job.busy || !props.audioUrl} onClick={render}>Render video</button>
          <JobStatus state={job} />
          {data.renders.map((r) => (
            <div key={r.file} className="render">
              <video controls preload="none" src={`/api/media/${folder}/renders/${r.file}`} width={180} />
              <div><b>{r.file}</b><div className="muted small">{(r.size / 1e6).toFixed(1)} MB</div><a href={`/api/media/${folder}/renders/${r.file}?download=1`}>Download</a></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
