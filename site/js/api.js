// API client: real Apps Script backend, or an in-browser demo backend when no URL is configured / ?mock=1.
const params = new URLSearchParams(location.search);
const URL_ = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || '';
export const isMock = params.has('mock') || !URL_;

let mockHandle = null;
async function mock(req) {
  if (!mockHandle) mockHandle = (await import('./mockApi.js')).handle;
  await new Promise(r => setTimeout(r, 120 + Math.random() * 180));
  return mockHandle(JSON.parse(JSON.stringify(req)));
}

export async function api(action, body = {}) {
  const req = { action, ...body };
  if (isMock) return mock(req);
  let lastErr;
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const text = await r.text();
      try { return JSON.parse(text); } catch {
        // Apps Script answered with an HTML page: script error, or the deployment is not open to "Anyone".
        const title = (text.match(/<title>([^<]*)/i) || [])[1] || text.replace(/<[^>]+>/g, ' ').trim().slice(0, 120);
        return { ok: false, error: 'หลังบ้านตอบกลับไม่ถูกต้อง: ' + title, code: 'BAD_RESPONSE' };
      }
    } catch (e) { lastErr = e; await new Promise(r => setTimeout(r, 600)); }
  }
  return { ok: false, error: navigator.onLine === false ? 'ไม่มีอินเทอร์เน็ต' : 'เชื่อมต่อหลังบ้านไม่ได้ (ตรวจว่า Deploy เว็บแอปตั้ง "ผู้มีสิทธิ์เข้าถึง: ทุกคน")', code: 'NETWORK', detail: String(lastErr) };
}

/** Config (sales, insurance, gifts…), cached so screens draw instantly. */
export async function loadConfig() {
  const key = 'jmb-config' + (isMock ? '-mock' : '');
  const cached = localStorage.getItem(key);
  const fresh = api('getConfig').then(r => { if (r.ok) localStorage.setItem(key, JSON.stringify(r)); return r; });
  if (cached) { fresh.catch(() => {}); return JSON.parse(cached); }
  const r = await fresh;
  if (!r.ok) throw new Error(r.error);
  return r;
}

export const session = {
  get: (role) => { try { const s = JSON.parse(localStorage.getItem('jmb-session-' + role) || 'null'); return s && s.user.exp > Date.now() ? s : null; } catch { return null; } },
  set: (role, s) => localStorage.setItem('jmb-session-' + role, JSON.stringify(s)),
  clear: (role) => localStorage.removeItem('jmb-session-' + role),
};
