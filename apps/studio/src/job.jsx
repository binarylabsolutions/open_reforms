import React, { useCallback, useState } from 'react';
import { waitJob } from './api.js';

// Runs a server job and exposes its progress; `busy` is the label of what is running.
export function useJob(onDone) {
  const [state, setState] = useState({ busy: '', progress: 0, message: '', error: '' });
  const run = useCallback(async (label, start) => {
    setState({ busy: label, progress: 0, message: '', error: '' });
    try {
      const { job } = await start();
      const result = await waitJob(job, (j) => setState((s) => ({ ...s, progress: j.progress, message: j.message })));
      setState({ busy: '', progress: 1, message: '', error: '' });
      await onDone?.(result);
      return result;
    } catch (e) {
      setState({ busy: '', progress: 0, message: '', error: e.message });
      return null;
    }
  }, [onDone]);
  return [state, run, (error) => setState((s) => ({ ...s, error }))];
}

export function JobStatus({ state }) {
  if (state.error) return <p className="error">{state.error}</p>;
  if (!state.busy) return null;
  return (
    <div className="job">
      <div className="bar"><div style={{ width: `${Math.round((state.progress || 0.02) * 100)}%` }} /></div>
      <span className="muted small">{state.busy}{state.message ? ` · ${state.message}` : ''}</span>
    </div>
  );
}
