// GET  /api/data  → { data: { "chsl_done": "...", ... } | null }
// PUT  /api/data  { data: {...} } → saves the user's progress
// Both need "Authorization: Bearer <token>" from /api/login.
import { redis, phoneFromRequest, send } from '../lib/store.js';

const MAX_BYTES = 300 * 1024;

export default async function handler(req, res) {
  try {
    const phone = await phoneFromRequest(req);
    if (!phone) return send(res, 401, { error: 'Please log in again.' });

    if (req.method === 'GET') {
      const raw = await redis('GET', 'data:' + phone);
      return send(res, 200, { data: raw ? JSON.parse(raw) : null });
    }

    if (req.method === 'PUT') {
      const data = (req.body || {}).data;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return send(res, 400, { error: 'Bad data' });
      const clean = {};
      for (const [k, v] of Object.entries(data)) {
        if (/^chsl_[\w-]{1,40}$/.test(k) && typeof v === 'string') clean[k] = v;
      }
      const json = JSON.stringify(clean);
      if (json.length > MAX_BYTES) return send(res, 413, { error: 'Too much data' });
      await redis('SET', 'data:' + phone, json);
      return send(res, 200, { ok: true, savedAt: Date.now() });
    }

    return send(res, 405, { error: 'Use GET or PUT' });
  } catch (e) {
    return send(res, 500, { error: 'Server error' });
  }
}
