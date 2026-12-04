// One password (STUDIO_PASSWORD) guards the whole studio; a signed cookie keeps the session.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { secret } from './store.mjs';

const COOKIE = 'studio_session';
const MAX_AGE_S = 30 * 24 * 3600;
const failures = new Map();

const sign = (value) => createHmac('sha256', secret()).update(value).digest('hex');
const equal = (a, b) => { const x = Buffer.from(a); const y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export function checkPassword(given) {
  const want = process.env.STUDIO_PASSWORD || '';
  return want.length > 0 && equal(sign(String(given || '')), sign(want));
}

export function sessionCookie() {
  const issued = String(Math.floor(Date.now() / 1000));
  return `${COOKIE}=${issued}.${sign(issued)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${MAX_AGE_S}`;
}
export const clearCookie = `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;

export function loggedIn(req) {
  const raw = (req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`));
  if (!raw) return false;
  const [issued, mac] = raw.slice(COOKIE.length + 1).split('.');
  if (!issued || !mac || !equal(mac, sign(issued))) return false;
  return Date.now() / 1000 - Number(issued) < MAX_AGE_S;
}

// Slows password guessing: after 5 misses from one address, one try per 30 s.
export function throttled(ip) {
  const f = failures.get(ip);
  return f && f.count >= 5 && Date.now() - f.last < 30_000;
}
export function recordFailure(ip) {
  const f = failures.get(ip) || { count: 0, last: 0 };
  failures.set(ip, { count: f.count + 1, last: Date.now() });
}
export const recordSuccess = (ip) => failures.delete(ip);
