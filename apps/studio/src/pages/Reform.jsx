import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { ImagesTab } from '../tabs/ImagesTab.jsx';
import { ScriptTab } from '../tabs/ScriptTab.jsx';
import { VideoTab } from '../tabs/VideoTab.jsx';
import { VoiceTab } from '../tabs/VoiceTab.jsx';

const TABS = [['proposal', 'Proposal'], ['script', 'Script'], ['voice', 'Voice'], ['images', 'Images'], ['video', 'Video']];

export function Reform({ folder, tab }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => api(`/api/reforms/${folder}`).then(setData).catch((e) => setError(e.message)), [folder]);
  useEffect(() => { reload(); }, [reload]);
  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  const props = { folder, data, reload };
  return (
    <section>
      <a href="#/" className="muted small">← Reforms</a>
      <h2>{data.meta.title}</h2>
      <p className="muted">{data.meta.summary}</p>
      <nav className="tabs">
        {TABS.map(([key, label]) => <a key={key} className={tab === key ? 'on' : ''} href={`#/r/${folder}/${key}`}>{label}</a>)}
      </nav>
      {tab === 'proposal' ? <div className="card md" dangerouslySetInnerHTML={{ __html: data.proposalHtml }} /> : null}
      {tab === 'script' ? <ScriptTab {...props} /> : null}
      {tab === 'voice' ? <VoiceTab {...props} /> : null}
      {tab === 'images' ? <ImagesTab {...props} /> : null}
      {tab === 'video' ? <VideoTab {...props} /> : null}
    </section>
  );
}
