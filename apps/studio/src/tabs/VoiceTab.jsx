import React, { useEffect, useRef, useState } from 'react';
import { api, fmt } from '../api.js';
import { JobStatus, useJob } from '../job.jsx';

function Recorder({ folder, slides, onSaved }) {
  const [rec, setRec] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const chunks = useRef([]);

  useEffect(() => {
    if (!rec) return undefined;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [rec]);

  const upload = (blob) => api(`/api/reforms/${folder}/takes`, { method: 'POST', raw: blob, type: blob.type || 'audio/webm' }).then(onSaved).catch((e) => setError(e.message));

  const start = async () => {
    setError('');
    try {
      // Browser clean-up off: the studio does its own, and these filters can clip speech.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
      const r = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '' });
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); upload(new Blob(chunks.current, { type: 'audio/webm' })); };
      r.start(1000);
      setSeconds(0);
      setRec(r);
    } catch (e) {
      setError(window.isSecureContext ? e.message : 'The microphone needs https or localhost.');
    }
  };
  const stop = () => { rec?.stop(); setRec(null); };

  return (
    <div className="card">
      <div className="row between">
        <h3>Record</h3>
        <div className="row">
          {rec ? <span className="pill red">● {fmt(seconds)}</span> : null}
          {rec ? <button className="primary" onClick={stop}>Stop and save</button> : <button className="primary" onClick={start}>Start recording</button>}
          <label className="button">Upload audio<input type="file" accept="audio/*" hidden onChange={(e) => e.target.files[0] && upload(e.target.files[0])} /></label>
        </div>
      </div>
      {error ? <p className="error">{error}</p> : null}
      <div className={`prompter ${rec ? 'live' : ''}`}>
        {slides.length ? slides.map((s) => <p key={s.n}><span className="muted small">{s.n}</span> {s.narration}</p>) : <p className="muted">No active script yet. Write one on the Script tab; it shows here while you record.</p>}
      </div>
    </div>
  );
}

function Editor({ folder, take, onChanged }) {
  const [edit, setEdit] = useState(null);
  const [removed, setRemoved] = useState(new Set());
  const [pacing, setPacing] = useState({ maxPause: 0.45, keepPause: 0.22, sentencePause: 0.4 });
  const load = () => api(`/api/reforms/${folder}/takes/${take}/edit`).then((r) => {
    setEdit(r);
    if (r) { setRemoved(new Set(r.edit.removed)); if (r.edit.pacing) setPacing(r.edit.pacing); }
  });
  const [job, run] = useJob(async () => { await load(); await onChanged(); });
  useEffect(() => { load(); }, [take]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!edit) return <p className="muted">Process this take to see its transcript.</p>;
  const toggle = (i) => setRemoved((s) => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const apply = () => run('Re-cutting audio', () => api(`/api/reforms/${folder}/takes/${take}/edit`, { method: 'PUT', body: { removed: [...removed], pacing } }));
  const ai = () => run('AI clean-up', () => api(`/api/reforms/${folder}/takes/${take}/ai-cuts`, { method: 'POST' }));
  const words = edit.transcript.words;

  return (
    <div>
      <p className="muted small">Click a word to cut it or bring it back. Struck words are removed. Pauses longer than "max pause" are shortened.</p>
      <div className="transcript">
        {words.map((w, k) => {
          const gap = k ? w.start - words[k - 1].end : 0;
          return (
            <React.Fragment key={w.i}>
              {gap > pacing.maxPause ? <span className="gap">{gap.toFixed(1)}s</span> : null}
              <span className={`word ${removed.has(w.i) ? 'cut' : ''}`} onClick={() => toggle(w.i)}>{w.word}</span>{' '}
            </React.Fragment>
          );
        })}
      </div>
      <div className="row wrap">
        {[['maxPause', 'Max pause'], ['keepPause', 'Pause kept'], ['sentencePause', 'Pause at sentence end']].map(([k, label]) => (
          <label key={k} className="inline">{label} <input type="number" step="0.05" min="0" max="2" value={pacing[k]} onChange={(e) => setPacing({ ...pacing, [k]: Number(e.target.value) })} /> s</label>
        ))}
      </div>
      <div className="row">
        <button onClick={ai} disabled={!!job.busy}>AI clean-up (false starts, repeats)</button>
        <button className="primary" onClick={apply} disabled={!!job.busy}>Apply cuts</button>
      </div>
      <JobStatus state={job} />
    </div>
  );
}

export function VoiceTab({ folder, data, reload }) {
  const [open, setOpen] = useState(data.state.activeTake);
  const [job, run] = useJob(reload);
  const activate = (n) => api(`/api/reforms/${folder}/takes/${n}/activate`, { method: 'POST' }).then(reload);
  const process = (n) => { setOpen(n); run(`Processing take ${n}`, () => api(`/api/reforms/${folder}/takes/${n}/process`, { method: 'POST' })); };
  const media = `/api/media/${folder}/audio`;

  return (
    <>
      <Recorder folder={folder} slides={data.slides} onSaved={(r) => { reload(); process(r.take); }} />
      <div className="card">
        <h3>Takes</h3>
        <JobStatus state={job} />
        {!data.takes.length ? <p className="muted">No takes yet.</p> : null}
        {data.takes.map((t) => (
          <div key={t.n} className={`take ${open === t.n ? 'on' : ''}`}>
            <div className="row between wrap">
              <div className="row">
                <b>Take {t.n}</b>
                {data.state.activeTake === t.n ? <span className="pill green">used for video</span> : <button className="link" onClick={() => activate(t.n)}>Use for video</button>}
              </div>
              <div className="row">
                <span className="muted small">raw {fmt(t.rawDuration)} → clean {fmt(t.cleanDuration)}</span>
                {!t.transcribed ? <button onClick={() => process(t.n)} disabled={!!job.busy}>Transcribe and clean</button> : null}
                <button className="link" onClick={() => setOpen(open === t.n ? null : t.n)}>{open === t.n ? 'Close' : 'Edit cuts'}</button>
              </div>
            </div>
            <div className="row wrap players">
              <label className="small muted">Raw <audio controls preload="none" src={`/api/reforms/${folder}/takes/${t.n}/raw`} /></label>
              {t.cleaned ? <label className="small muted">Clean <audio controls preload="none" src={`${media}/clean-${t.n}.wav?v=${t.cleanDuration}`} /></label> : null}
            </div>
            {open === t.n && t.transcribed ? <Editor folder={folder} take={t.n} onChanged={reload} /> : null}
          </div>
        ))}
      </div>
    </>
  );
}
