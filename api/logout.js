// POST /api/logout — login tokens are signed and stateless, so logging out just
// means the browser forgets its token. Kept as an endpoint so the client flow stays simple.
import { send } from '../lib/store.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
  return send(res, 200, { ok: true });
}
