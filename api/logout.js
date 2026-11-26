// POST /api/logout → ends this device's session
import { redis, send } from '../lib/store.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  try {
    if (/^[a-f0-9]{64}$/.test(token)) await redis('DEL', 'sess:' + token);
  } catch (e) {}
  return send(res, 200, { ok: true });
}
