import { formatBaht, parseNum } from './core/validate.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { formatBaht, parseNum };

let toastTimer;
export function toast(msg, type = '') {
  const t = $('#toast');
  t.textContent = msg; t.className = 'on ' + type;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, type === 'err' ? 4000 : 2000);
}

export async function copyText(text, btn) {
  const s = String(text ?? '');
  try { await navigator.clipboard.writeText(s); }
  catch { const ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  if (btn) { btn.classList.add('done'); btn.textContent = '✓'; setTimeout(() => { btn.classList.remove('done'); btn.textContent = '📋'; }, 1200); }
  toast('คัดลอกแล้ว: ' + (s.length > 40 ? s.slice(0, 40) + '…' : s));
}

/** Simple modal. actions: [{label, value, primary}] → resolves with value (or null when closed). */
export function modal({ title = '', html = '', actions = [{ label: 'ตกลง', value: true, primary: true }], onOpen, dismissable = true }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-bg';
    wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${title ? `<h3>${title}</h3>` : ''}<div class="modal-body">${html}</div>
      <div class="modal-actions">${actions.map((a, i) => `<button class="btn ${a.primary ? 'pri' : ''} ${a.cls || ''}" data-i="${i}" type="button">${a.label}</button>`).join('')}</div></div>`;
    const close = (v) => { wrap.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape' && dismissable) close(null); };
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap && dismissable) return close(null);
      const b = e.target.closest('[data-i]');
      if (!b) return;
      const a = actions[b.dataset.i];
      if (a.handler) { Promise.resolve(a.handler(wrap)).then(v => { if (v !== undefined && v !== false) close(v); }); }
      else close(a.value);
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    onOpen && onOpen(wrap, close);
    const f = wrap.querySelector('input,select,textarea'); f && setTimeout(() => f.focus(), 30);
  });
}

/** Format money inputs with thousands separators on blur. */
export function bindMoney(root) {
  root.addEventListener('focusout', (e) => {
    const el = e.target;
    if (el.matches?.('input.money') && el.value !== '') el.value = formatBaht(parseNum(el.value));
  });
}

/** PIN entry modal → returns pin string or null. */
export function askPin(title, sub = '', extra = []) {
  return modal({
    title,
    html: `${sub ? `<p class="muted">${sub}</p>` : ''}<input class="in pin-in" type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="••••" aria-label="รหัส"><p class="err pin-err"></p>`,
    actions: [...extra, { label: 'ยืนยันรหัส', primary: true, handler: (w) => w.querySelector('.pin-in').value.trim() || false }],
    onOpen: (w, close) => w.querySelector('.pin-in').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.value.trim()) close(e.target.value.trim()); }),
  });
}

/**
 * Live updates: polls `poll` every `interval` ms, only when the tab is visible.
 * onChanges({orders, reset}) receives changed orders (or {id, gone:true}).
 */
export function createPoller({ api, token, onChanges, onStatus, interval = 3000 }) {
  let since = 0, epoch = '', timer = null, stopped = false, fails = 0, busy = false;
  async function tick() {
    if (stopped || busy) return;
    if (document.hidden) { schedule(interval); return; }
    busy = true;
    try {
      const r = await api('poll', { token: token(), since, epoch });
      if (!r.ok) throw Object.assign(new Error(r.error), { code: r.code });
      fails = 0; onStatus && onStatus('live', Date.now());
      if (r.reset || r.orders.length) onChanges({ orders: r.orders, reset: r.reset || !since });
      since = r.version; epoch = r.epoch;
    } catch (e) {
      fails++; onStatus && onStatus(e.code === 'AUTH' ? 'auth' : 'offline', Date.now());
      if (e.code === 'AUTH') { stopped = true; busy = false; return; }
    }
    busy = false;
    schedule(fails ? Math.min(interval * 2 ** fails, 30000) : interval);
  }
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(tick, ms); }
  const onVis = () => { if (!document.hidden) schedule(0); };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('online', onVis);
  tick();
  return {
    now: () => schedule(0),
    stop: () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); },
  };
}

export function timeAgo(ms) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'เมื่อสักครู่';
  if (s < 3600) return Math.floor(s / 60) + ' นาทีที่แล้ว';
  const d = new Date(ms);
  return d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }) + ' น.';
}
export const hhmm = (ms) => new Date(ms).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });

export function header(right = '', title = '') {
  return `<header class="brandbar"><div class="bb-l"><img src="assets/logo.png" alt="Jaymart" class="logo">${title ? `<b class="bb-title">${title}</b>` : ''}</div><div class="bb-r">${right}</div></header>`;
}
