export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body, raw, type } = {}) {
  const init = { method, headers: {} };
  if (raw !== undefined) { init.body = raw; init.headers['content-type'] = type || 'application/octet-stream'; }
  else if (body !== undefined) { init.body = JSON.stringify(body); init.headers['content-type'] = 'application/json'; }
  const res = await fetch(path, init);
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login') window.dispatchEvent(new Event('logged-out'));
  if (!res.ok) throw new ApiError(data.error || `HTTP ${res.status}`, res.status);
  return data;
}

// Polls a server job until it ends; onUpdate gets each state.
export async function waitJob(id, onUpdate = () => {}) {
  for (;;) {
    const job = await api(`/api/jobs/${id}`);
    onUpdate(job);
    if (job.status === 'done') return job.result;
    if (job.status === 'failed') throw new ApiError(job.error, 500);
    await new Promise((r) => setTimeout(r, 1000));
  }
}

export const fmt = (s) => (s == null ? '–' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
