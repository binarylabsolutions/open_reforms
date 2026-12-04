// Long work (transcribing, rendering, AI calls) runs as a job the browser polls.
import { randomUUID } from 'node:crypto';

const jobs = new Map();

export function startJob(kind, fn) {
  const job = { id: randomUUID(), kind, status: 'running', progress: 0, message: '', result: null, error: null, started: Date.now() };
  jobs.set(job.id, job);
  const update = (patch) => Object.assign(job, patch);
  fn(update)
    .then((result) => update({ status: 'done', progress: 1, result }))
    .catch((e) => update({ status: 'failed', error: e?.message || String(e) }));
  // Forget finished jobs after an hour.
  setTimeout(() => jobs.delete(job.id), 3600_000).unref();
  return job;
}

export const getJob = (id) => jobs.get(id) || null;
export const runningJobs = () => [...jobs.values()].filter((j) => j.status === 'running');
