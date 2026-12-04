import React, { useState } from 'react';
import { api } from '../api.js';
import { JobStatus, useJob } from '../job.jsx';

function ImageCard({ folder, image, title, onChanged }) {
  const [prompt, setPrompt] = useState(image.prompt);
  const [stamp, setStamp] = useState(Date.now());
  const [showFull, setShowFull] = useState(false);
  const done = async () => { setStamp(Date.now()); await onChanged(); };
  const [job, run, setError] = useJob(done);
  const generate = () => run('Generating', () => api(`/api/reforms/${folder}/images/${image.n}/generate`, { method: 'POST', body: { prompt } }));
  const upload = (file) => api(`/api/reforms/${folder}/images/${image.n}`, { method: 'POST', raw: file, type: file.type }).then(done).catch((e) => setError(e.message));

  return (
    <div className="card image-card">
      <div className="thumb">
        {image.exists ? <a href={`/api/media/${folder}/images/${image.name}?v=${stamp}`} target="_blank" rel="noreferrer"><img src={`/api/media/${folder}/images/${image.name}?v=${stamp}`} alt={title} /></a> : <div className="empty-thumb">No image</div>}
      </div>
      <div className="grow">
        <h3>{image.n}. {title}</h3>
        <textarea rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="What the image shows" />
        <div className="row">
          <button className="primary" disabled={!!job.busy} onClick={generate}>{image.exists ? 'Regenerate' : 'Generate'}</button>
          <label className="button">Upload<input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && upload(e.target.files[0])} /></label>
          <button className="link" onClick={() => setShowFull(!showFull)}>{showFull ? 'Hide' : 'Show'} full prompt</button>
        </div>
        {showFull ? <pre className="small">{image.fullPrompt}</pre> : null}
        <JobStatus state={job} />
      </div>
    </div>
  );
}

export function ImagesTab({ folder, data, reload }) {
  if (!data.slides.length) return <p className="muted">No active script yet. Each slide of the script gets one image.</p>;
  return (
    <>
      <p className="muted small">1080×1920, saved to the reform's <code>images/</code> folder. The style block from <code>.docs/image-style.md</code> is added to every prompt. Prompt edits here are not saved to the script.</p>
      {data.images.map((img, k) => <ImageCard key={img.n} folder={folder} image={img} title={data.slides[k].title} onChanged={reload} />)}
    </>
  );
}
