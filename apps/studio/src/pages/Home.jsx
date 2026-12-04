import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export function Home() {
  const [reforms, setReforms] = useState(null);
  const [q, setQ] = useState('');
  const [show, setShow] = useState('all');
  const [error, setError] = useState('');
  useEffect(() => { api('/api/reforms').then(setReforms).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="error">{error}</p>;
  if (!reforms) return <p className="muted">Loading…</p>;

  const rows = reforms.filter((r) => (show === 'all' || (show === 'drafts' ? r.draft : !r.draft)) && (r.title + r.summary + r.sector).toLowerCase().includes(q.toLowerCase()));
  return (
    <section>
      <div className="row between">
        <h2>Reforms</h2>
        <div className="row">
          <input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={show} onChange={(e) => setShow(e.target.value)}>
            <option value="all">All</option>
            <option value="published">In the repo</option>
            <option value="drafts">Private drafts</option>
          </select>
        </div>
      </div>
      {!rows.length ? <p className="muted">No reforms. Add a folder under <code>reforms/</code> or <code>.local/drafts/</code>.</p> : (
        <table className="table">
          <thead><tr><th>#</th><th>Reform</th><th>Sector</th><th>Status</th><th>Score</th><th>Where</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.folder} onClick={() => (location.hash = `#/r/${r.folder}/proposal`)}>
                <td className="muted">{r.folder.slice(0, 3)}</td>
                <td><b>{r.title}</b><div className="muted small">{r.summary}</div></td>
                <td><span className="pill">{r.sector}</span></td>
                <td><span className="pill">{r.status}</span></td>
                <td><b>{r.score}</b></td>
                <td>{r.draft ? <span className="pill amber">draft</span> : <span className="pill green">repo</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
