// Text generation through the shared Claude bridge on the host (D:/projects/.bridge).
import { getSettings } from './settings.mjs';

export async function complete({ system, prompt, schema, purpose = 'general', model }) {
  const { url, token, model: defaultModel } = getSettings().bridge;
  let res;
  try {
    res = await fetch(`${url.replace(/\/$/, '')}/v1/complete`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ system, prompt, schema, model: model || defaultModel, project: 'open-reform', purpose }),
      signal: AbortSignal.timeout(20 * 60_000),
    });
  } catch (e) {
    throw new Error(`The Claude bridge at ${url} is not answering. Start it with D:/projects/.bridge/start.cmd. (${e.message})`);
  }
  const body = JSON.parse((await res.text()).trim() || '{}');
  if (!res.ok || body.error) throw new Error(`Bridge: ${body.error || res.status}`);
  return body;
}

export async function bridgeHealth() {
  const { url } = getSettings().bridge;
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/healthz`, { signal: AbortSignal.timeout(3000) });
    return { ok: res.ok, ...(await res.json()) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
