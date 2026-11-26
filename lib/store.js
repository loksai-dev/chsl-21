// Tiny Upstash Redis REST client (no dependencies).
// Vercel's Upstash integration injects KV_REST_API_URL / KV_REST_API_TOKEN;
// a direct Upstash database gives UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.
import crypto from 'node:crypto';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export async function redis(...cmd) {
  if (!URL_ || !TOKEN) throw new Error('Database is not connected');
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd.map(String)),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

export const SESSION_DAYS = 60;

export function hashPin(pin, salt) {
  return crypto.scryptSync(pin, salt, 32).toString('hex');
}

export function newToken() {
  return crypto.randomBytes(32).toString('hex');
}

export async function phoneFromRequest(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return redis('GET', 'sess:' + token);
}

export function send(res, status, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}
