// Counter page: live list, copy buttons on every value, print onto the original form.
import { api, session } from './api.js';
import { FINANCE, AIS_TYPES, PAY_LABEL, STATUS, QUESTIONS, ANSWER_LABELS, fullName, addressLine } from './core/labels.js';
import { formatPhone } from './customerForm.js';
import { printOrders } from './print.js';
import { header, toast, modal, esc, formatBaht as f, createPoller, hhmm, copyText, $ } from './ui.js';

const TABS = [['submitted', 'ส่งเคาน์เตอร์'], ['pending', 'รอโปรโมเตอร์'], ['printed', 'พิมพ์แล้ว'], ['all', 'ทั้งหมด']];

export async function mount(root, ctx) {
  let s = session.get('counter');
  if (!s) s = await login(root);
  app(root, ctx, s);
}

function login(root) {
  return new Promise((resolve) => {
    root.innerHTML = `${header('', 'เคาน์เตอร์')}<main class="wrap"><section class="sec" style="max-width:420px;margin:40px auto"><h3>เข้าสู่ระบบเคาน์เตอร์</h3><div class="body">
      <form id="lg"><label class="f">รหัส PIN</label><input class="in pin-in" name="pin" type="password" inputmode="numeric" maxlength="8">
      <p class="err" id="lgErr"></p><button class="btn pri block">เข้าสู่ระบบ</button></form></div></section></main>`;
    const form = $('#lg', root); form.pin.focus();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const r = await api('login', { role: 'counter', pin: form.pin.value.trim() });
      if (!r.ok) { $('#lgErr', root).textContent = r.error; form.pin.select(); return; }
      const sess = { token: r.token, user: r.user }; session.set('counter', sess); resolve(sess);
    };
  });
}

let audioCtx;
function beep() {
  try {
    audioCtx = audioCtx || new AudioContext();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = 880; g.gain.value = 0.08; o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.18);
  } catch { /* no audio */ }
}

function app(root, { config }, sess) {
  const orders = new Map(), sigs = new Map(), selected = new Set();
  let tab = 'submitted', q = '', openId = null;
  const giftName = (code) => (config.gifts.find(g => g.code === code) || {}).name || code;

  root.innerHTML = `${header(`<span class="live" id="live"><span class="dot"></span>กำลังเชื่อมต่อ</span><button class="btn sm" id="logout">ออก</button>`, 'เคาน์เตอร์')}
  <div class="ctop"><div class="pills" id="tabs"></div><input class="in search" id="q" placeholder="ค้นหาชื่อ / เบอร์ / เลขที่" inputmode="search">
    <button class="btn pri" id="printSel" disabled>🖨 พิมพ์ที่เลือก</button></div>
  <div class="app" id="app"><aside class="side olist" id="list"></aside><main class="main" id="detail"><div class="empty" style="padding-top:60px">เลือกออเดอร์จากรายการ</div></main></div>`;
  const appEl = $('#app', root), list = $('#list', root), detail = $('#detail', root);
  $('#logout', root).onclick = () => { session.clear('counter'); location.reload(); };
  $('#q', root).addEventListener('input', (e) => { q = e.target.value.trim(); renderList(); });

  createPoller({
    api, token: () => sess.token, interval: 3000,
    onStatus: (st, at) => {
      const l = $('#live', root);
      if (st === 'auth') { session.clear('counter'); toast('กรุณาเข้าสู่ระบบใหม่', 'err'); setTimeout(() => location.reload(), 1200); return; }
      l.className = 'live' + (st === 'live' ? '' : ' off');
      l.innerHTML = st === 'live' ? `<span class="dot"></span>อัปเดตอัตโนมัติ ${hhmm(at)}` : '<span class="dot"></span>ออฟไลน์ — กำลังลองใหม่';
    },
    onChanges: ({ orders: changed, reset }) => {
      if (reset) orders.clear();
      const fresh = [];
      for (const o of changed) {
        if (o.gone) { orders.delete(o.id); continue; }
        const prev = orders.get(o.id);
        if (!reset && o.status === 'submitted' && (!prev || prev.status !== 'submitted')) fresh.push(o.id);
        orders.set(o.id, o);
      }
      if (fresh.length) beep();
      renderTabs(); renderList(fresh);
      if (openId && changed.some(o => o.id === openId)) renderDetail();
    },
  });

  const inTab = (o) => tab === 'all' || (tab === 'pending' ? (o.status === 'waiting' || o.status === 'filling') : o.status === tab);
  const matches = (o) => !q || [o.no, fullName(o.customer), o.customer.phone, o.promoter && o.promoter.name].join(' ').toLowerCase().includes(q.toLowerCase());

  function renderTabs() {
    const count = (k) => [...orders.values()].filter(o => k === 'all' || (k === 'pending' ? o.status === 'waiting' || o.status === 'filling' : o.status === k)).length;
    $('#tabs', root).innerHTML = TABS.map(([k, l]) => `<button class="pill ${tab === k ? 'on' : ''}" data-tab="${k}">${l} (${count(k)})</button>`).join('');
  }
  $('#tabs', root).addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; renderTabs(); renderList(); } });

  function renderList(flash = []) {
    const rows = [...orders.values()].filter(o => inTab(o) && matches(o)).sort((a, b) => (b.submittedAt || b.createdAt) - (a.submittedAt || a.createdAt));
    list.innerHTML = rows.map(o => `<div class="orow ${o.id === openId ? 'on' : ''} ${flash.includes(o.id) ? 'qitem flash' : ''}" data-id="${o.id}">
      <input type="checkbox" data-sel="${o.id}" ${selected.has(o.id) ? 'checked' : ''} ${o.status === 'submitted' || o.status === 'printed' ? '' : 'disabled'} aria-label="เลือกพิมพ์">
      <div><b>${esc(o.no.slice(-3))}</b> · ${esc(fullName(o.customer))}<div class="muted">${hhmm(o.submittedAt || o.createdAt)} · ${o.promoter ? esc(o.promoter.brand + ' · ' + o.promoter.name) : 'ยังไม่มีโปรโมเตอร์'}</div>
        <span class="chip ${o.status === 'printed' ? 'green' : o.status === 'submitted' ? 'blue' : 'gray'}">${STATUS[o.status]}</span></div>
      <div class="amt">${o.totals ? f(o.totals.total) : '-'}</div></div>`).join('') || '<div class="empty">ไม่มีออเดอร์</div>';
    const n = [...selected].filter(id => orders.has(id)).length;
    const btn = $('#printSel', root); btn.disabled = !n; btn.textContent = n ? `🖨 พิมพ์ที่เลือก (${n})` : '🖨 พิมพ์ที่เลือก';
  }
  list.addEventListener('click', (e) => {
    const cb = e.target.closest('[data-sel]');
    if (cb) { cb.checked ? selected.add(cb.dataset.sel) : selected.delete(cb.dataset.sel); renderList(); return; }
    const row = e.target.closest('[data-id]'); if (!row) return;
    openId = row.dataset.id; appEl.classList.add('detail-open'); renderList(); renderDetail();
  });
  $('#printSel', root).onclick = () => doPrint([...selected].map(id => orders.get(id)).filter(Boolean));

  async function signatureOf(id) {
    if (!sigs.has(id)) {
      const r = await api('getSignature', { token: sess.token, id });
      sigs.set(id, r.ok ? r.signature : '');
    }
    return sigs.get(id);
  }

  async function doPrint(list_) {
    if (!list_.length) return;
    toast('กำลังเตรียมพิมพ์…');
    const withSig = await Promise.all(list_.map(async o => ({ ...o, signature: await signatureOf(o.id) })));
    await printOrders(withSig, { giftName, branchCode: config.branch.code });
    const ok = await modal({ title: 'พิมพ์เรียบร้อยไหม?', html: `<p>${withSig.map(o => esc(o.no)).join('<br>')}</p>`, actions: [{ label: 'ยังไม่ได้พิมพ์', value: false }, { label: 'พิมพ์แล้ว', value: true, primary: true }] });
    if (!ok) return;
    for (const o of list_) {
      const cur = orders.get(o.id);
      if (!cur || cur.status === 'printed') continue;
      const r = await api('setStatus', { token: sess.token, id: o.id, version: cur.version, status: 'printed' });
      if (r.ok) orders.set(r.order.id, r.order); else toast(r.error, 'err');
    }
    selected.clear(); renderTabs(); renderList(); if (openId) renderDetail();
  }

  // ---------- detail ----------
  const kv = (k, v, copy = v) => (v === '' || v == null) ? '' : `<div class="kv"><div class="k">${esc(k)}</div><div>${esc(v)}</div><div><button class="cp" data-copy="${esc(copy)}" aria-label="คัดลอก ${esc(k)}">📋</button></div></div>`;
  const sec = (title, body) => body.trim() ? `<section class="sec"><h3>${title}</h3><div class="body" style="padding-top:2px">${body}</div></section>` : '';
  function addrRows(prefix, a) {
    if (!a) return '';
    return kv(prefix + 'ที่อยู่ (เต็ม)', addressLine(a)) + kv('บ้านเลขที่ / ถนน', a.line) + kv('ตำบล / แขวง', a.tambon) + kv('อำเภอ / เขต', a.amphoe) + kv('จังหวัด', a.province) + kv('รหัสไปรษณีย์', a.zip);
  }

  async function renderDetail() {
    const o = orders.get(openId);
    if (!o) { detail.innerHTML = '<div class="empty">ออเดอร์นี้ถูกลบแล้ว</div>'; return; }
    const c = o.customer, s = o.sale || {}, t = o.totals || {}, tax = c.tax || {};
    let key = '';
    if (tax.issue) {
      const other = tax.source === 'other';
      key += `<h4>🧾 ออกใบกำกับภาษี — ${other ? (tax.kind === 'company' ? 'นิติบุคคล' : 'บุคคลธรรมดา') : 'ใช้ข้อมูลลูกค้า'}</h4>`;
      key += other
        ? kv(tax.kind === 'company' ? 'ชื่อบริษัท' : 'ชื่อ-นามสกุล', tax.name) + kv('เลขผู้เสียภาษี', tax.taxId) + (tax.kind === 'company' ? kv('สาขา', tax.branchType === 'branch' ? 'สาขาที่ ' + tax.branchNo : 'สำนักงานใหญ่', tax.branchType === 'branch' ? tax.branchNo : 'สำนักงานใหญ่') : '') + addrRows('', tax.address)
        : kv('ชื่อ-นามสกุล', fullName(c)) + kv('เลขผู้เสียภาษี', c.idCard) + addrRows('', c.address);
    } else {
      key += '<h4>ไม่ออกใบกำกับภาษี — ข้อมูลลูกค้า</h4>' + kv('ชื่อ-นามสกุล', fullName(c)) + kv('เบอร์โทร', formatPhone(c.phone), c.phone) + kv('อีเมล', c.email) + (c.noExtra ? '' : addrRows('', c.address));
    }
    key += c.jpoint.collect ? `<h4>⭐ สะสม J Point</h4>${kv('เบอร์สะสม', formatPhone(c.jpoint.phone), c.jpoint.phone)}` : `<h4>ไม่สะสม J Point</h4>${kv('เบอร์ลูกค้า', formatPhone(c.phone), c.phone)}`;

    const fin = s.finance || { code: 'none' }, ais = s.ais || { type: 'none' };
    const pays = (s.payments || []).map(p => kv(PAY_LABEL[p.method] + (p.months ? ` (${p.months} เดือน)` : ''), f(p.amount), p.amount)).join('');
    const giftItems = s.gifts?.none ? kv('ของแถม', 'ไม่มีของแถม') : (s.gifts?.codes || []).map(cd => kv(`Set ${s.gifts.set}`, `${giftName(cd)} · ${cd}`, cd)).join('');
    detail.innerHTML = `
      <div class="dhead"><button class="btn sm back" data-back>← กลับ</button><span class="no">${esc(o.no)}</span><span class="chip ${o.status === 'printed' ? 'green' : o.status === 'submitted' ? 'blue' : 'gray'}">${STATUS[o.status]}</span>
        <span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">${o.status === 'submitted' || o.status === 'printed' ? '<button class="btn sm pri" data-print>🖨 พิมพ์ใบนี้</button>' : ''}${o.promoter && o.status !== 'filling' ? '<button class="btn sm" data-return>↩ ส่งกลับให้โปรโมเตอร์แก้</button>' : ''}</span></div>
      ${o.status === 'filling' && o.returnNote ? `<div class="notice">ส่งกลับให้แก้แล้ว: ${esc(o.returnNote)}</div>` : ''}
      <div class="keyblock">${key}</div>
      ${sec('ผู้ขาย', kv('Promoter', o.promoter ? `${o.promoter.brand} – ${o.promoter.name}` : '') + kv('Sale', s.salesName) + kv('วันที่', o.dateText))}
      ${sec('ข้อมูลลูกค้า', kv('ชื่อ-นามสกุล', fullName(c)) + kv('ชื่อ', c.first) + kv('นามสกุล', c.last) + kv('เบอร์โทร', formatPhone(c.phone), c.phone) + kv('อีเมล', c.email)
        + (c.noExtra ? kv('ข้อมูลเพิ่มเติม', 'ลูกค้าไม่ประสงค์ให้ข้อมูล') : kv('เลขบัตรประชาชน', c.idCard) + kv('วันเกิด', c.dob) + kv('สัญชาติ', c.nationality) + addrRows('', c.address))
        + `<div class="kv"><div class="k">ลายเซ็น</div><div><img class="sigimg" id="sigImg" alt="ลายเซ็นลูกค้า"></div><div></div></div>`)}
      ${o.sale ? sec('สินค้า / ประกัน', kv('สินค้า', [s.deviceBrand, s.model, s.capacity, s.color].filter(Boolean).join(' ')) + kv('ราคาเครื่อง', f(s.price), s.price)
        + (s.insurance ? kv('ประกัน', `${s.insurance.plan} ${s.insurance.term} · ${f(o.totals && saleInsPrice(o))} (${s.insurance.payBy === 'installment' ? 'ผ่อน' : 'เงินสด'})`) : kv('ประกัน', 'ไม่ซื้อ'))
        + (s.accessories || []).filter(a => a.name || a.price).map((a, i) => kv('Acc ' + (i + 1), `${a.name} · ${f(a.price)}${a.gadgetTerm ? ' + Gadget Care ' + a.gadgetTerm : ''}`)).join('')) : ''}
      ${o.sale ? sec('แพ็กเกจ AIS / สินเชื่อ', (ais.type !== 'none' ? kv('AIS', `${AIS_TYPES[ais.type]}${ais.promo && ais.type !== 'bb' ? ' – ' + ais.promo : ''}`) + kv('ราคาสินค้า', f(ais.productPrice), ais.productPrice) + kv('แพ็กเกจ', ais.pkg) + kv('ส่วนลด AIS', f(ais.discount), ais.discount) + kv('ล่วงหน้า AIS', f(ais.advance), ais.advance) : kv('AIS', 'ไม่มี'))
        + kv('สินเชื่อ', FINANCE[fin.code]) + (fin.code !== 'none' ? kv('รายการ', fin.item) + kv('ราคาสินค้า', f(fin.itemPrice), fin.itemPrice) + kv('เงินดาวน์', f(fin.down), fin.down) + kv('ผ่อน / เดือน', fin.monthly ? `${f(fin.monthly)} × ${fin.months || '-'} เดือน` : '') + kv('ภาษี AIS 7%', f(t.vat), t.vat) : '')) : ''}
      ${o.sale ? sec('ของแถม', giftItems + kv('Brand ของแถม', s.gifts?.brand) + kv('หมายเหตุ', s.gifts?.note)) : ''}
      ${o.sale ? sec('5. การชำระเงิน', pays + (t.isFinance ? kv('ช่วยดาวน์ SDC', f(fin.sdc), fin.sdc) + kv('ADP', f(t.adp), t.adp) + (t.adp1 ? kv('ADP1', f(t.adp1), t.adp1) : '') : '') + `<div class="kv" style="font-size:19px"><div class="k">ยอดชำระวันนี้</div><div><b>${f(t.total)} ฿</b></div><div><button class="cp" data-copy="${t.total}">📋</button></div></div>`) : '<div class="notice">โปรโมเตอร์ยังกรอกรายละเอียดสินค้าไม่เสร็จ</div>'}
      ${sec('6. คำถามตรวจสอบ', QUESTIONS.map((qq, i) => kv(`${i + 1}. ${qq}`, ANSWER_LABELS[i][c.answers['q' + (i + 1)] === 'yes' ? 0 : 1])).join(''))}`;
    signatureOf(o.id).then(src => { const img = $('#sigImg', detail); if (img && src) img.src = src; });
  }
  function saleInsPrice(o) {
    const s = o.sale, t = o.totals;
    if (!s.insurance) return 0;
    if (s.insurance.payBy !== 'installment') return t.insCash;
    const row = config.insurance.find(r => r.plan === s.insurance.plan && r.term === s.insurance.term && (s.insurance.plan !== 'Care MAX' || r.type === s.deviceType) && s.price >= r.min && s.price <= r.max);
    return row ? row.price : 0;
  }
  detail.addEventListener('click', async (e) => {
    const cp = e.target.closest('[data-copy]'); if (cp) return copyText(cp.dataset.copy, cp);
    if (e.target.closest('[data-back]')) { openId = null; appEl.classList.remove('detail-open'); renderList(); return; }
    const o = orders.get(openId); if (!o) return;
    if (e.target.closest('[data-print]')) return doPrint([o]);
    if (e.target.closest('[data-return]')) {
      const note = await modal({ title: 'ส่งกลับให้โปรโมเตอร์แก้', html: '<label class="f">บอกโปรโมเตอร์ว่าต้องแก้อะไร</label><textarea class="in" id="rn"></textarea>', actions: [{ label: 'ยกเลิก', value: null }, { label: 'ส่งกลับ', primary: true, handler: (w) => w.querySelector('#rn').value.trim() || false }] });
      if (!note) return;
      const r = await api('setStatus', { token: sess.token, id: o.id, version: o.version, status: 'returned', note });
      if (!r.ok) return toast(r.error, 'err');
      orders.set(r.order.id, r.order); toast('ส่งกลับแล้ว'); renderTabs(); renderList(); renderDetail();
    }
  });
}
