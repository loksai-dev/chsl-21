// POST /api/login  { phone: "9876543210", pin: "1234" }
// First time a number is used it creates the account; after that the PIN must match.
// 5 wrong PINs lock the number for 15 minutes.
import crypto from 'node:crypto';
import { readJSON, writeJSON, idFor, hashPin, makeToken, send } from '../lib/store.js';

const LOCK_MS = 15 * 60 * 1000, MAX_FAILS = 5;

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
  const { phone = '', pin = '' } = req.body || {};
  const p = String(phone).replace(/\D/g, '').slice(-10);
  const k = String(pin);
  if (!/^[6-9]\d{9}$/.test(p)) return send(res, 400, { error: 'Enter a valid 10-digit Indian mobile number.' });
  if (!/^\d{4,6}$/.test(k)) return send(res, 400, { error: 'PIN must be 4 to 6 digits.' });

  try {
    const id = idFor(p), path = 'users/' + id + '.json';
    const u = await readJSON(path);
    let created = false;

    if (!u) {
      const salt = crypto.randomBytes(16).toString('hex');
      await writeJSON(path, { salt, hash: hashPin(k, salt), fails: 0, lockedUntil: 0, at: Date.now() });
      created = true;
    } else {
      if (u.lockedUntil > Date.now()) {
        const mins = Math.ceil((u.lockedUntil - Date.now()) / 60000);
        return send(res, 429, { error: `Too many wrong PINs. Try again in ${mins} minute${mins > 1 ? 's' : ''}.` });
      }
      const a = Buffer.from(hashPin(k, u.salt), 'hex'), b = Buffer.from(u.hash, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        const fails = (u.lockedUntil && u.lockedUntil <= Date.now() ? 0 : u.fails || 0) + 1;
        const locked = fails >= MAX_FAILS;
        await writeJSON(path, { ...u, fails: locked ? 0 : fails, lockedUntil: locked ? Date.now() + LOCK_MS : 0 });
        return send(res, 401, { error: locked ? 'Too many wrong PINs. Locked for 15 minutes.' : `Wrong PIN. ${MAX_FAILS - fails} tries left before a 15-minute lock.` });
      }
      if (u.fails || u.lockedUntil) await writeJSON(path, { ...u, fails: 0, lockedUntil: 0 });
    }

    return send(res, 200, { token: await makeToken(id), phone: p, created });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: 'Server error. Is the Blob store connected?' });
  }
}
