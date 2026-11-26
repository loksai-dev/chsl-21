// Phone + PIN login and cloud sync for CHSL 21-Day Sprint (Vercel functions + Upstash Redis).
// Progress lives in localStorage under "chsl_*" keys; when logged in, the same keys are
// saved to the account through /api/data, so they follow the user to any device.
const $ = id => document.getElementById(id);
const msg = t => { $('acctMsg').textContent = t; };
const PREFIX = 'chsl_', TOKEN = 'chslauth_token', PHONE = 'chslauth_phone';
const ls = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
  del: k => { try { localStorage.removeItem(k); } catch (e) {} },
};

function readLocal() {
  const out = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) out[k] = localStorage.getItem(k);
    }
  } catch (e) {}
  return out;
}
function writeLocal(data) {
  try {
    Object.keys(readLocal()).forEach(k => localStorage.removeItem(k));
    for (const [k, v] of Object.entries(data || {})) if (k.startsWith(PREFIX)) localStorage.setItem(k, String(v));
  } catch (e) {}
}
const same = (a, b) => {
  const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]);
};

async function api(path, method = 'GET', body) {
  const headers = { 'Content-Type': 'application/json' };
  const t = ls.get(TOKEN);
  if (t) headers.Authorization = 'Bearer ' + t;
  const r = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let j = {};
  try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && path !== '/api/login') { forget(); showOut(); }
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.');
  return j;
}

function forget() { ls.del(TOKEN); ls.del(PHONE); window.chslSync = null; }
function showOut() { $('lo').hidden = false; $('li').hidden = true; $('loginBtn').hidden = false; $('ph').hidden = true; $('pinNote').hidden = true; }
function showIn() { $('lo').hidden = true; $('li').hidden = false; $('who').textContent = 'Logged in as +91 ' + (ls.get(PHONE) || ''); }

let timer = null;
async function push() {
  try { await api('/api/data', 'PUT', { data: readLocal() }); msg('Progress saved to your account.'); }
  catch (e) { msg('Could not save to your account right now. Your progress is still saved on this device.'); }
}

async function syncAfterLogin(fresh) {
  showIn();
  window.chslSync = () => { clearTimeout(timer); timer = setTimeout(push, 1500); };
  try {
    const { data } = await api('/api/data');
    if (data && Object.keys(data).length) {
      // The account copy wins: load it onto this device once per session, then reload to show it.
      if (!same(data, readLocal()) && !sessionStorage.getItem('chsl_loaded')) {
        sessionStorage.setItem('chsl_loaded', '1');
        writeLocal(data);
        location.reload();
        return;
      }
      msg('Your progress is synced to your account.');
    } else {
      await push(); // new account: upload what's already on this device
      if (fresh) msg('Account created. Your progress now saves to your number.');
    }
    sessionStorage.setItem('chsl_loaded', '1');
  } catch (e) { msg(e.message); }
}

function main() {
  $('acct').hidden = false;
  $('loginBtn').onclick = () => { $('loginBtn').hidden = true; $('ph').hidden = false; $('pinNote').hidden = false; $('phn').focus(); msg(''); };

  $('ph').onsubmit = async e => {
    e.preventDefault();
    const phone = $('phn').value.replace(/\D/g, ''), pin = $('pin').value.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(phone)) { msg('Enter a valid 10-digit Indian mobile number.'); return; }
    if (!/^\d{4,6}$/.test(pin)) { msg('PIN must be 4 to 6 digits.'); return; }
    $('go').disabled = true; msg('Logging in…');
    try {
      const j = await api('/api/login', 'POST', { phone, pin });
      ls.set(TOKEN, j.token); ls.set(PHONE, j.phone);
      $('pin').value = '';
      await syncAfterLogin(j.created);
    } catch (err) { msg(err.message); }
    finally { $('go').disabled = false; }
  };

  $('logout').onclick = async () => {
    clearTimeout(timer);
    await push();
    try { await api('/api/logout', 'POST'); } catch (e) {}
    forget();
    writeLocal({});
    sessionStorage.removeItem('chsl_loaded');
    location.reload();
  };

  if (ls.get(TOKEN)) syncAfterLogin(false); else showOut();
}

// Only runs where the /api functions exist (the Vercel site), not in a static preview.
if (location.protocol.startsWith('http')) {
  try { main(); } catch (e) {}
}
