// POST /api/login  { phone: "9876543210", pin: "1234" }
// First time a number is used it creates the account; after that the PIN must match.
// 5 wrong PINs lock the number for 15 minutes.
import crypto from 'node:crypto';
import { redis, hashPin, newToken, send, SESSION_DAYS } from '../lib/store.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
  const { phone = '', pin = '' } = req.body || {};
  const p = String(phone).replace(/\D/g, '').slice(-10);
  const k = String(pin);
  if (!/^[6-9]\d{9}$/.test(p)) return send(res, 400, { error: 'Enter a valid 10-digit Indian mobile number.' });
  if (!/^\d{4,6}$/.test(k)) return send(res, 400, { error: 'PIN must be 4 to 6 digits.' });

  try {
    const lockKey = 'fail:' + p;
    const fails = Number(await redis('GET', lockKey)) || 0;
    if (fails >= 5) return send(res, 429, { error: 'Too many wrong PINs. Try again in 15 minutes.' });

    const raw = await redis('GET', 'user:' + p);
    let created = false;
    if (!raw) {
      const salt = crypto.randomBytes(16).toString('hex');
      // NX: if two sign-ups race, only the first one wins.
      const ok = await redis('SET', 'user:' + p, JSON.stringify({ salt, hash: hashPin(k, salt), at: Date.now() }), 'NX');
      if (!ok) return send(res, 409, { error: 'Please try again.' });
      created = true;
    } else {
      const u = JSON.parse(raw);
      const a = Buffer.from(hashPin(k, u.salt), 'hex'), b = Buffer.from(u.hash, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        await redis('INCR', lockKey);
        await redis('EXPIRE', lockKey, 15 * 60);
        return send(res, 401, { error: `Wrong PIN. ${4 - fails} tries left before a 15-minute lock.` });
      }
      await redis('DEL', lockKey);
    }

    const token = newToken();
    await redis('SET', 'sess:' + token, p, 'EX', SESSION_DAYS * 86400);
    return send(res, 200, { token, phone: p, created });
  } catch (e) {
    return send(res, 500, { error: 'Server error. Is the database connected?' });
  }
}
