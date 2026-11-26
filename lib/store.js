// Storage on Vercel Blob (private store) — no outside database.
// Files:
//   users/<id>.json   { salt, hash, fails, lockedUntil }   (id = sha256 of the phone number)
//   data/<id>.json    { chsl_*: "..." }                     the user's progress
//   config/secret.json  random key that signs login tokens (made on first use)
import crypto from 'node:crypto';
import { put, get } from '@vercel/blob';

const OPTS = { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60 };

export async function readJSON(path) {
  const r = await get(path, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  return JSON.parse(await new Response(r.stream).text());
}
export async function writeJSON(path, obj) {
  await put(path, JSON.stringify(obj), OPTS);
}

export const idFor = phone => crypto.createHash('sha256').update('chsl:' + phone).digest('hex').slice(0, 32);
export const hashPin = (pin, salt) => crypto.scryptSync(pin, salt, 32).toString('hex');

// ---- Signed, stateless login tokens: "<id>.<expiry>.<signature>" ----
export const SESSION_DAYS = 60;
let secret = null;
async function getSecret() {
  if (secret) return secret;
  if (process.env.SESSION_SECRET) return (secret = process.env.SESSION_SECRET);
  const s = await readJSON('config/secret.json');
  if (s && s.key) return (secret = s.key);
  const key = crypto.randomBytes(32).toString('hex');
  await writeJSON('config/secret.json', { key });
  // Read back so two first-time requests racing each other end up with the same key.
  const again = await readJSON('config/secret.json');
  return (secret = (again && again.key) || key);
}
const sign = async body => crypto.createHmac('sha256', await getSecret()).update(body).digest('hex');

export async function makeToken(id) {
  const body = id + '.' + (Date.now() + SESSION_DAYS * 86400e3);
  return body + '.' + (await sign(body));
}
export async function idFromRequest(req) {
  const h = req.headers.authorization || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  const m = /^([a-f0-9]{32})\.(\d{13})\.([a-f0-9]{64})$/.exec(t);
  if (!m || Number(m[2]) < Date.now()) return null;
  const want = Buffer.from(await sign(m[1] + '.' + m[2]), 'hex'), got = Buffer.from(m[3], 'hex');
  return crypto.timingSafeEqual(want, got) ? m[1] : null;
}

export function send(res, status, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}
