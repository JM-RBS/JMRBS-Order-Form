// Promoter page: PIN login → live queue → sections 2–5 with automatic totals.
import { api, session } from './api.js';
import { computeTotals } from './core/calc.js';
import { eligiblePlans, PLAN_META, PLAN_ORDER, gadgetCarePrice } from './core/insurance.js';
import { saleToCalc, saleProblems } from './core/server.js';
import { paymentCheck } from './core/validate.js';
import { FINANCE, AIS_TYPES, AIS_PROMOS, PAY_METHODS, PAY_HAS_MONTHS, STATUS, fullName } from './core/labels.js';
import { DEVICE_BRANDS, DEVICE_TYPES } from './core/seed.js';
import { customerFormHTML, bindCustomerForm, formatPhone } from './customerForm.js';
import { header, toast, modal, esc, formatBaht as f, parseNum, createPoller, timeAgo, bindMoney, $, $$ } from './ui.js';

const GADGET_TERMS = ['12 เดือน', '24 เดือน', '36 เดือน'];
const emptySale = (user) => ({
  salesName: '', deviceBrand: user.brand !== 'AIS' && DEVICE_BRANDS.includes(user.brand) ? user.brand : '', deviceType: 'Mobile',
  model: '', capacity: '', color: '', price: '', insurance: null,
  ais: { type: 'none', promo: '', productPrice: '', pkg: '', discount: '', advance: '' },
  finance: { code: 'none', item: '', itemPrice: '', down: '', sdc: '', monthly: '', months: '' },
  accessories: [{ name: '', price: '', gadgetTerm: '' }, { name: '', price: '', gadgetTerm: '' }, { name: '', price: '', gadgetTerm: '' }],
  gifts: { set: 0, codes: [], none: false, brand: '', note: '' },
  payments: [],
});

export async function mount(root, ctx) {
  let s = session.get('promoter');
  if (!s) s = await loginScreen(root);
  app(root, ctx, s);
}

function loginScreen(root) {
  return new Promise((resolve) => {
    root.innerHTML = `${header('', 'โปรโมเตอร์')}<main class="wrap"><section class="sec" style="max-width:420px;margin:40px auto"><h3>เข้าสู่ระบบโปรโมเตอร์</h3><div class="body">
      <form id="lg"><label class="f">รหัส PIN</label><input class="in pin-in" name="pin" type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="8">
      <p class="err" id="lgErr"></p><button class="btn pri block">เข้าสู่ระบบ</button></form></div></section></main>`;
    const form = $('#lg', root);
    form.pin.focus();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const r = await api('login', { role: 'promoter', pin: form.pin.value.trim() });
      if (!r.ok) { $('#lgErr', root).textContent = r.error; form.pin.select(); return; }
      const sess = { token: r.token, user: r.user };
      session.set('promoter', sess); resolve(sess);
    };
  });
}

function app(root, { config, params }, sess) {
  const user = sess.user;
  const orders = new Map();
  let openId = params.get('order') || null, sale = null, dirty = false, saving = false;

  root.innerHTML = `${header(`<span class="chip">${esc(user.brand)} · ${esc(user.name)}</span><span class="live" id="live"><span class="dot"></span>กำลังเชื่อมต่อ</span><button class="btn sm" id="logout">ออก</button>`, 'โปรโมเตอร์')}
  <div class="app" id="app"><aside class="side" id="side"></aside><main class="main" id="main"></main></div>`;
  const appEl = $('#app', root), side = $('#side', root), main = $('#main', root);
  $('#logout', root).onclick = () => { session.clear('promoter'); location.href = location.pathname + location.search.replace(/([?&])order=[^&]*/, '$1'); };

  // ---------- live queue ----------
  const poller = createPoller({
    api, token: () => sess.token, interval: 3000,
    onStatus: (st) => {
      const l = $('#live', root);
      if (st === 'auth') { session.clear('promoter'); toast('กรุณาเข้าสู่ระบบใหม่', 'err'); setTimeout(() => location.reload(), 1200); return; }
      l.className = 'live' + (st === 'live' ? '' : ' off');
      l.innerHTML = st === 'live' ? '<span class="dot"></span>อัปเดตอัตโนมัติ' : '<span class="dot"></span>ออฟไลน์ — กำลังลองใหม่';
    },
    onChanges: ({ orders: changed, reset }) => {
      if (reset) orders.clear();
      const fresh = [];
      for (const o of changed) {
        if (o.gone) { orders.delete(o.id); if (o.id === openId) { toast('ออเดอร์นี้มีโปรโมเตอร์คนอื่นรับแล้ว', 'err'); closeOrder(); } continue; }
        const prev = orders.get(o.id);
        if (!prev && !reset && o.status === 'waiting') fresh.push(o.id);
        orders.set(o.id, o);
        if (o.id === openId && prev && prev.version !== o.version && !saving) onOpenOrderChanged(prev, o);
      }
      renderSide(fresh);
      if (openId && !sale && orders.has(openId)) openOrder(openId);
    },
  });

  function bucket(o) {
    if (o.status === 'waiting') return 'wait';
    if (o.status === 'filling') return 'mine';
    return 'sent';
  }
  function renderSide(flashIds = []) {
    const list = [...orders.values()].sort((a, b) => b.createdAt - a.createdAt);
    const g = { wait: [], mine: [], sent: [] };
    list.forEach(o => g[bucket(o)].push(o));
    const item = (o) => `<button class="qitem ${o.id === openId ? 'on' : ''} ${flashIds.includes(o.id) ? 'flash' : ''}" data-id="${o.id}">
      <div class="t">${esc(fullName(o.customer))}</div>
      <div class="s">${esc(o.no)} · ${o.brandLink ? 'ลิงก์ ' + esc(o.brandLink) : 'QR กลาง'} · ${timeAgo(o.createdAt)}</div>
      <div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap">${o.status === 'waiting' ? '<span class="chip gray">รอรับ — กดเพื่อรับ</span>' : o.status === 'filling' ? `<span class="chip amber">${o.returnNote ? 'ส่งกลับให้แก้' : 'กำลังกรอก'}</span>` : `<span class="chip ${o.status === 'printed' ? 'green' : 'blue'}">${STATUS[o.status]}</span>`}${o.totals ? `<span class="chip gray">${f(o.totals.total)} ฿</span>` : ''}</div></button>`;
    side.innerHTML = `
      <h4>คิวรอรับ (${g.wait.length})</h4>${g.wait.map(item).join('') || '<div class="empty">ยังไม่มีลูกค้าใหม่</div>'}
      <h4>กำลังกรอก (${g.mine.length})</h4>${g.mine.map(item).join('') || '<div class="empty">-</div>'}
      <h4>ส่งเคาน์เตอร์แล้ว (${g.sent.length})</h4>${g.sent.slice(0, 30).map(item).join('') || '<div class="empty">-</div>'}`;
    if (flashIds.length && 'vibrate' in navigator) navigator.vibrate(120);
  }
  side.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    const o = orders.get(b.dataset.id);
    if (!o) return;
    if (dirty && openId && openId !== o.id) await saveDraft(false);
    if (o.status === 'waiting') {
      const ok = await modal({ title: 'รับออเดอร์นี้?', html: `<p><b>${esc(fullName(o.customer))}</b><br>${esc(o.no)} · โทร ${esc(formatPhone(o.customer.phone))}</p>`, actions: [{ label: 'ยกเลิก', value: false }, { label: 'รับออเดอร์', value: true, primary: true }] });
      if (!ok) return;
      const r = await api('claim', { token: sess.token, id: o.id, version: o.version });
      if (!r.ok) { toast(r.error, 'err'); poller.now(); return; }
      orders.set(r.order.id, r.order); renderSide();
    }
    openOrder(o.id);
  });

  // ---------- order form ----------
  function closeOrder() {
    openId = null; sale = null; dirty = false;
    appEl.classList.remove('detail-open');
    main.innerHTML = '<div class="empty" style="padding-top:60px">เลือกออเดอร์จากรายการด้านซ้าย</div>';
    renderSide();
    history.replaceState(null, '', location.search.replace(/([?&])order=[^&]*&?/, '$1').replace(/[?&]$/, '') || location.pathname);
  }
  function onOpenOrderChanged(prev, o) {
    if (o.status === 'filling' && o.returnNote && o.returnNote !== prev.returnNote) {
      toast('เคาน์เตอร์ส่งกลับให้แก้: ' + o.returnNote, 'err');
      openOrder(o.id);
    } else if (prev.status !== o.status && o.status !== 'filling') {
      openOrder(o.id);
    }
  }

  function openOrder(id) {
    const o = orders.get(id);
    openId = id;
    appEl.classList.add('detail-open');
    renderSide();
    if (!o) { main.innerHTML = '<div class="empty">กำลังโหลด…</div>'; return; }
    const draft = JSON.parse(localStorage.getItem('jmb-draft-' + id) || 'null');
    sale = (draft && draft.v === o.version) ? draft.sale : structuredClone(o.sale || emptySale(user));
    dirty = false;
    const readOnly = o.status !== 'filling' || !o.promoter || o.promoter.id !== user.id;
    renderForm(o, readOnly);
  }

  function custCard(o) {
    const c = o.customer, a = c.answers || {};
    return `<div class="custcard"><button class="btn sm back" data-back>← กลับ</button>
      <div><b>เลขที่</b>${esc(o.no)}</div><div><b>ลูกค้า</b>${esc(fullName(c))}</div><div><b>โทร</b>${esc(formatPhone(c.phone))}</div>
      <div><b>J Point</b>${c.jpoint.collect ? 'สะสม ' + esc(formatPhone(c.jpoint.phone)) : 'ไม่สะสม'}</div>
      <div><b>ใบกำกับ</b>${c.tax.issue ? 'ออก' + (c.tax.source === 'other' ? (c.tax.kind === 'company' ? ' (นิติบุคคล)' : ' (บุคคล)') : '') : 'ไม่ออก'}</div>
      <div><b>คำตอบลูกค้า</b>${a.q1 === 'yes' ? 'สนใจเบอร์' : 'ไม่สนใจเบอร์'} · ${a.q2 === 'yes' ? 'ตรวจสินค้าแล้ว' : 'ยังไม่ตรวจ'} · ${a.q3 === 'yes' ? 'สนใจประกัน' : 'ไม่สนใจประกัน'}</div>
      ${o.status === 'filling' ? '<div style="margin-left:auto"><button class="btn sm" data-editcust>แก้ข้อมูลลูกค้า</button></div>' : ''}</div>
      ${o.returnNote && o.status === 'filling' ? `<div class="notice">เคาน์เตอร์ส่งกลับให้แก้: ${esc(o.returnNote)}</div>` : ''}`;
  }

  const pills = (name, opts, val, dis = () => false) => `<div class="pills" data-pills="${name}">${opts.map(([v, l]) => `<button type="button" class="pill ${String(val) === String(v) ? 'on' : ''}" data-v="${esc(v)}" ${dis(v) ? 'disabled' : ''}>${esc(l)}</button>`).join('')}</div>`;
  const inp = (k, val, o = {}) => `<input class="in ${o.money ? 'money' : ''}" data-k="${k}" value="${esc(o.money && val !== '' && val != null ? f(val) : val ?? '')}" ${o.money || o.num ? 'inputmode="numeric"' : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''}>`;

  function renderForm(o, readOnly) {
    const S = sale;
    main.innerHTML = `${custCard(o)}
    ${readOnly ? `<div class="notice">${o.status === 'waiting' ? 'ยังไม่ได้รับออเดอร์นี้' : 'ส่งเคาน์เตอร์แล้ว — ดูอย่างเดียว (ถ้าต้องแก้ ให้เคาน์เตอร์กด "ส่งกลับ")'}</div>` : ''}
    <fieldset id="saleForm" ${readOnly ? 'disabled' : ''} style="border:0;padding:0;margin:0;min-width:0">
    <section class="sec"><h3>2. รายละเอียดสินค้า</h3><div class="body">
      <div class="grid c4">
        <div><label class="f">Sale <span class="req">*</span></label><select class="in" data-k="salesName"><option value="">เลือก</option>${config.sales.map(n => `<option ${S.salesName === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        <div><label class="f">ยี่ห้อเครื่อง <span class="req">*</span></label><select class="in" data-k="deviceBrand"><option value="">เลือก</option>${DEVICE_BRANDS.map(b => `<option ${S.deviceBrand === b ? 'selected' : ''}>${b}</option>`).join('')}</select></div>
        <div data-vis="type"><label class="f">ประเภทเครื่อง</label><select class="in" data-k="deviceType">${DEVICE_TYPES.map(t => `<option ${S.deviceType === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div><label class="f">ราคาเครื่อง (เต็ม) <span class="req">*</span></label>${inp('price', S.price, { money: 1 })}</div>
      </div>
      <div class="grid c3">
        <div><label class="f">รุ่นที่ขาย <span class="req">*</span></label>${inp('model', S.model)}</div>
        <div><label class="f">ความจุ</label>${inp('capacity', S.capacity, { ph: '256GB' })}</div>
        <div><label class="f">สี <span class="req">*</span></label>${inp('color', S.color)}</div>
      </div>
      <label class="f">ประกัน (เลือกได้ 1 แผน)</label><div id="ins"></div>
    </div></section>

    <section class="sec"><h3>3. แพ็กเกจ AIS</h3><div class="body">
      ${pills('ais.type', Object.entries(AIS_TYPES), S.ais.type)}
      <div id="aisPro" style="margin-top:8px"></div>
      <div class="grid c4" data-vis="aisNums">
        <div><label class="f">ราคาสินค้า</label>${inp('ais.productPrice', S.ais.productPrice, { money: 1 })}</div>
        <div><label class="f">แพ็กเกจ</label>${inp('ais.pkg', S.ais.pkg, { ph: '899' })}</div>
        <div><label class="f">ส่วนลด AIS</label>${inp('ais.discount', S.ais.discount, { money: 1 })}</div>
        <div><label class="f">ล่วงหน้า AIS</label>${inp('ais.advance', S.ais.advance, { money: 1 })}</div>
      </div>
    </div></section>

    <section class="sec"><h3>4. สินเชื่อ / อุปกรณ์เสริม / ของแถม</h3><div class="body">
      <label class="f">สินเชื่อ</label>${pills('finance.code', Object.entries(FINANCE), S.finance.code)}
      <div data-vis="fin">
        <div class="grid c3">
          <div><label class="f">รายการ</label>${inp('finance.item', S.finance.item, { ph: 'รุ่น / ความจุ' })}</div>
          <div><label class="f">ราคาสินค้า</label>${inp('finance.itemPrice', S.finance.itemPrice, { money: 1 })}</div>
          <div><label class="f">เงินดาวน์ <span class="req">*</span></label>${inp('finance.down', S.finance.down, { money: 1 })}</div>
          <div><label class="f">ช่วยดาวน์ SDC</label>${inp('finance.sdc', S.finance.sdc, { money: 1 })}</div>
          <div><label class="f">ผ่อน / เดือน (บาท)</label>${inp('finance.monthly', S.finance.monthly, { money: 1 })}</div>
          <div><label class="f">จำนวนเดือน</label>${inp('finance.months', S.finance.months, { num: 1 })}</div>
        </div>
      </div>
      <label class="f" style="margin-top:14px">อุปกรณ์เสริม</label>
      ${S.accessories.map((a, i) => `<div class="acc-row"><div class="acc-name">${inp(`accessories.${i}.name`, a.name, { ph: 'Acc ' + (i + 1) })}</div><div>${inp(`accessories.${i}.price`, a.price, { money: 1, ph: 'ราคา' })}</div><div><select class="in" data-k="accessories.${i}.gadgetTerm" data-gc="${i}"></select></div></div>`).join('')}
      <label class="f" style="margin-top:14px">ของแถม — เลือก Set แล้วติ๊กของ</label>
      <div id="giftSets"></div><div class="gifts" id="giftList"></div>
      <div class="grid"><div><label class="f">Brand ของแถม</label>${inp('gifts.brand', S.gifts.brand)}</div><div><label class="f">หมายเหตุเพิ่มเติม</label>${inp('gifts.note', S.gifts.note)}</div></div>
    </div></section>

    <section class="sec"><h3>สรุปยอด / 5. การชำระเงิน</h3><div class="body"><div class="two">
      <table class="calc" id="calc"></table>
      <div><div class="pay" id="pay">${PAY_METHODS.map(([k, l]) => `<label class="lbl"><input type="checkbox" data-pay="${k}">${esc(l)}${PAY_HAS_MONTHS.has(k) ? ` <input class="in months" data-months="${k}" inputmode="numeric" placeholder="เดือน">` : ''}</label><input class="in money" data-amt="${k}" inputmode="numeric">`).join('')}
        <span class="lbl muted">ช่วยดาวน์ SDC</span><input class="in" id="pSDC" readonly>
        <span class="lbl muted">ADP</span><input class="in" id="pADP" readonly>
        <span class="lbl muted">ADP1</span><input class="in" id="pADP1" readonly></div></div>
    </div></div></section>
    </fieldset>
    ${readOnly ? '' : `<div class="sticky in-app"><div class="tot"><small>ยอดชำระวันนี้</small><span id="tot">0</span> ฿</div><div class="msg" id="msg"></div><div class="acts" style="display:flex;gap:8px"><button class="btn" id="draft">บันทึกร่าง</button><button class="btn pri" id="send">ส่งเคาน์เตอร์</button></div></div>`}`;

    // restore payments
    for (const p of S.payments) {
      const cb = main.querySelector(`[data-pay="${p.method}"]`); if (!cb) continue;
      cb.checked = true; main.querySelector(`[data-amt="${p.method}"]`).value = p.amount ? f(p.amount) : '';
      if (p.months) main.querySelector(`[data-months="${p.method}"]`).value = p.months;
    }
    bindMoney(main);
    main.querySelector('[data-back]').onclick = () => closeOrder();
    const ec = main.querySelector('[data-editcust]'); if (ec) ec.onclick = () => editCustomer(o);
    if (!readOnly) {
      $('#draft', main).onclick = () => saveDraft(true);
      $('#send', main).onclick = () => send();
    }
    update();
  }

  // ---------- state binding ----------
  function setPath(obj, path, val) { const ks = path.split('.'); let t = obj; ks.slice(0, -1).forEach(k => { t = t[k]; }); t[ks.at(-1)] = val; }
  const MONEY = /^(price|ais\.(productPrice|discount|advance)|finance\.(itemPrice|down|sdc|monthly)|accessories\.\d\.price)$/;
  main.addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (k) { setPath(sale, k, MONEY.test(k) ? (e.target.value === '' ? '' : parseNum(e.target.value)) : e.target.value); }
    if (e.target.dataset.amt || e.target.dataset.months) {
      const m = e.target.dataset.amt || e.target.dataset.months;
      const cb = main.querySelector(`[data-pay="${m}"]`); if (e.target.value && !cb.checked) cb.checked = true;
    }
    touched();
  });
  main.addEventListener('change', (e) => {
    const k = e.target.dataset.k;
    if (k && e.target.tagName === 'SELECT') setPath(sale, k, e.target.value);
    if (e.target.dataset.pay) {
      const amt = main.querySelector(`[data-amt="${e.target.dataset.pay}"]`);
      if (e.target.checked && !amt.value) { const t = totals(); const pc = paymentCheck(readPayments(), t.total); if (pc.diff > 0) amt.value = f(pc.diff); }
      if (!e.target.checked) amt.value = '';
    }
    if (e.target.dataset.gift) {
      const c = e.target.dataset.gift;
      sale.gifts.codes = e.target.checked ? [...new Set([...sale.gifts.codes, c])] : sale.gifts.codes.filter(x => x !== c);
      if (e.target.checked) sale.gifts.none = false;
    }
    touched();
  });
  main.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pills] .pill'); if (!b || b.disabled) return;
    const name = b.parentElement.dataset.pills, v = b.dataset.v;
    if (name === 'plan') sale.insurance = v ? { plan: v, term: '', payBy: PLAN_META[v].payChoice ? 'installment' : 'cash' } : null;
    else if (name === 'term') sale.insurance.term = v;
    else if (name === 'payBy') sale.insurance.payBy = v;
    else if (name === 'giftSet') { if (v === 'none') { sale.gifts = { ...sale.gifts, none: !sale.gifts.none, codes: [] }; } else { sale.gifts.set = Number(v); sale.gifts.none = false; } }
    else setPath(sale, name, v);
    b.parentElement.querySelectorAll('.pill').forEach(x => x.classList.toggle('on', x === b));
    touched();
  });

  let draftTimer;
  function touched() {
    dirty = true; update();
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => { const o = orders.get(openId); if (o && sale) localStorage.setItem('jmb-draft-' + openId, JSON.stringify({ v: o.version, sale })); }, 400);
  }
  function readPayments() {
    return PAY_METHODS.map(([k]) => k).filter(k => main.querySelector(`[data-pay="${k}"]`)?.checked).map(k => ({
      method: k, amount: parseNum(main.querySelector(`[data-amt="${k}"]`).value), ...(PAY_HAS_MONTHS.has(k) ? { months: main.querySelector(`[data-months="${k}"]`).value.trim() } : {}),
    }));
  }
  const totals = () => computeTotals(saleToCalc(sale, config.insurance));

  function update() {
    if (!sale) return;
    const S = sale;
    const vis = (k, on) => main.querySelector(`[data-vis="${k}"]`)?.classList.toggle('hidden', !on);
    vis('type', S.deviceBrand === 'Samsung');
    vis('fin', S.finance.code !== 'none');
    vis('aisNums', S.ais.type !== 'none');
    if (S.ais.type === 'none' || S.ais.type === 'bb') S.ais.promo = S.ais.type === 'bb' ? 'Best Buy' : '';
    const promos = AIS_PROMOS[S.ais.type] || [];
    if (promos.length && !promos.includes(S.ais.promo)) S.ais.promo = '';
    $('#aisPro', main).innerHTML = promos.length ? pills('ais.promo', promos.map(p => [p, p]), S.ais.promo) : '';

    // insurance
    const fin = S.finance.code;
    const elig = eligiblePlans({ brand: S.deviceBrand, deviceType: S.deviceType, finance: fin, price: Number(S.price) || 0 }, config.insurance);
    const plans = PLAN_ORDER.filter(p => elig.some(e => e.plan === p) || (S.insurance && S.insurance.plan === p));
    let insHtml = pills('plan', [['', 'ไม่ซื้อ'], ...plans.map(p => [p, p])], S.insurance ? S.insurance.plan : '');
    if (!S.price) insHtml += '<div class="hint">ใส่ราคาเครื่องก่อน เพื่อแสดงแผนประกันและราคา</div>';
    if (S.insurance) {
      const terms = elig.filter(e => e.plan === S.insurance.plan);
      if (terms.length && !terms.some(t => t.term === S.insurance.term)) S.insurance.term = terms[0].term;
      if (!terms.length) insHtml += '<div class="ins-price bad"><span class="err">แผนนี้ใช้ไม่ได้กับยี่ห้อ / ราคา / สินเชื่อที่เลือก — เลือกแผนใหม่หรือ "ไม่ซื้อ"</span></div>';
      insHtml += `<div style="margin-top:8px">${pills('term', terms.map(t => [t.term, `${t.term} · ${f(t.price)}`]), S.insurance.term)}</div>`;
      if (PLAN_META[S.insurance.plan].payChoice) insHtml += `<div style="margin-top:8px">${pills('payBy', [['installment', 'ผ่อนรวมกับเครื่อง'], ['cash', 'จ่ายเงินสด']], S.insurance.payBy)}</div>`;
      const sel = terms.find(t => t.term === S.insurance.term);
      insHtml += sel ? `<div class="ins-price"><span>${esc(S.insurance.plan)} ${esc(sel.term)} · ช่วงราคาเครื่อง ${f(sel.min)}–${sel.max >= 1e8 ? 'ขึ้นไป' : f(sel.max)}</span><b>${f(sel.price)} ฿</b></div>` : '';
    }
    $('#ins', main).innerHTML = insHtml;

    // gadget care selects (labels depend on accessory price)
    S.accessories.forEach((a, i) => {
      const sel = main.querySelector(`[data-gc="${i}"]`); const price = Number(a.price) || 0;
      const opts = GADGET_TERMS.map(t => [t, gadgetCarePrice(t, price, config.insurance)]).filter(x => x[1]);
      if (a.gadgetTerm && !opts.some(o => o[0] === a.gadgetTerm)) a.gadgetTerm = '';
      sel.innerHTML = `<option value="">ไม่มี Gadget Care</option>${opts.map(([t, p]) => `<option value="${t}" ${a.gadgetTerm === t ? 'selected' : ''}>Gadget Care ${t} · ${f(p)}</option>`).join('')}`;
      sel.disabled = !opts.length;
    });

    // gifts
    $('#giftSets', main).innerHTML = pills('giftSet', [...[1, 2, 3, 4, 5, 6].map(n => [n, 'Set ' + n]), ['none', 'ไม่มีของแถม']], S.gifts.none ? 'none' : S.gifts.set);
    const items = S.gifts.set && !S.gifts.none ? config.gifts.filter(g => g.set === S.gifts.set && (!g.samsungOnly || S.deviceBrand === 'Samsung')) : [];
    const allowed = new Set(items.map(g => g.code));
    S.gifts.codes = S.gifts.codes.filter(c => allowed.has(c));
    $('#giftList', main).innerHTML = items.map(g => `<label class="chk"><input type="checkbox" data-gift="${g.code}" ${S.gifts.codes.includes(g.code) ? 'checked' : ''}><span>${esc(g.name)}${g.samsungOnly ? ' <span class="chip" style="font-size:11px">Samsung</span>' : ''}<br><code>${g.code}</code></span></label>`).join('');

    // totals
    S.payments = readPayments();
    const input = saleToCalc(S, config.insurance), t = computeTotals(input);
    const rows = t.isFinance
      ? [['เงินดาวน์', input.down], ['ช่วยดาวน์ SDC', -input.sdc, 'minus'], ['ส่วนลด AIS → ADP', -t.adp, 'minus'], ['ดาวน์คงเหลือ', t.downRemain], ['ล่วงหน้า AIS', input.aisAdvance], ['ภาษี AIS 7%', t.vat, 'auto'], ['อุปกรณ์เสริม' + (t.adp1 ? ` (หัก ADP1 ${f(t.adp1)})` : ''), t.accNet], ['Gadget Care', t.gadget], ['ประกัน' + (S.insurance && t.insCash === 0 ? ' (ผ่อน)' : ''), t.insCash]]
      : [['ราคาเครื่อง', input.price], ['ส่วนลด AIS', -input.aisDiscount, 'minus'], ['ล่วงหน้า AIS', input.aisAdvance], ['อุปกรณ์เสริม', t.accTotal], ['Gadget Care', t.gadget], ['ประกัน', t.insCash]];
    $('#calc', main).innerHTML = rows.filter(r => r[1] || ['เงินดาวน์', 'ราคาเครื่อง'].includes(r[0])).map(r => `<tr class="${r[2] || ''}"><td>${r[0]}</td><td>${r[1] < 0 ? '−' + f(-r[1]) : f(r[1])}</td></tr>`).join('') + `<tr class="total"><td>รวมยอดชำระวันนี้</td><td>${f(t.total)} ฿</td></tr>`;
    $('#pSDC', main).value = t.isFinance ? f(input.sdc) : '—';
    $('#pADP', main).value = t.isFinance ? f(t.adp) : '—';
    $('#pADP1', main).value = t.adp1 ? f(t.adp1) : '—';
    const tot = $('#tot', main);
    if (tot) {
      tot.textContent = f(t.total);
      const { problems } = saleProblems(S, config.insurance);
      const pc = paymentCheck(S.payments, t.total);
      $('#msg', main).innerHTML = !problems.length ? `<span class="good">✓ พร้อมส่ง — ชำระครบ ${f(pc.paid)} ฿</span>` : `<span class="err">⚠ ${esc(problems[0])}</span>${problems.length > 1 ? ` <span class="muted">(+${problems.length - 1})</span>` : ''}`;
      $('#send', main).disabled = !!problems.length;
    }
  }

  // ---------- save ----------
  async function saveDraft(showToast) {
    const o = orders.get(openId); if (!o || !sale || o.status !== 'filling') return;
    saving = true;
    const r = await api('saveSale', { token: sess.token, id: o.id, version: o.version, sale, submit: false });
    saving = false;
    if (!r.ok) { toast(r.error, 'err'); return; }
    orders.set(r.order.id, r.order); dirty = false;
    localStorage.removeItem('jmb-draft-' + o.id);
    if (showToast) toast('บันทึกร่างแล้ว');
  }
  async function send() {
    const o = orders.get(openId); if (!o) return;
    const btn = $('#send', main); btn.disabled = true; btn.textContent = 'กำลังส่ง…';
    saving = true;
    const r = await api('saveSale', { token: sess.token, id: o.id, version: o.version, sale, submit: true });
    saving = false;
    btn.textContent = 'ส่งเคาน์เตอร์';
    if (!r.ok) { toast(r.error, 'err'); btn.disabled = false; return; }
    orders.set(r.order.id, r.order);
    localStorage.removeItem('jmb-draft-' + o.id);
    dirty = false;
    await modal({ html: `<div class="ok-ico">✓</div><h3 style="text-align:center">ส่งเคาน์เตอร์แล้ว</h3><div class="big-no">${esc(r.order.no)}</div><p style="text-align:center">ยอดชำระ <b>${f(r.order.totals.total)} ฿</b></p>`, actions: [{ label: 'กลับไปที่คิว', value: 1, primary: true }] });
    closeOrder();
  }

  async function editCustomer(o) {
    let form;
    const res = await modal({
      title: 'แก้ข้อมูลลูกค้า',
      html: `<div id="ecf">${customerFormHTML(o.customer, { questions: false })}</div>`,
      onOpen: (w) => { w.querySelector('.modal').style.width = 'min(720px,100%)'; form = bindCustomerForm(w.querySelector('#ecf'), { answers: o.customer.answers, pdpa: true }); },
      actions: [{ label: 'ยกเลิก', value: null }, { label: 'บันทึก', primary: true, handler: () => { const r = form.collect({ questions: false }); if (!r.ok) { toast(r.firstBad[1], 'err'); return false; } return r.customer; } }],
    });
    if (!res) return;
    const r = await api('editCustomer', { token: sess.token, id: o.id, version: o.version, customer: res });
    if (!r.ok) { toast(r.error, 'err'); return; }
    orders.set(r.order.id, r.order); toast('แก้ข้อมูลลูกค้าแล้ว');
    const keep = sale; openOrder(o.id); sale = keep; renderForm(orders.get(o.id), false);
  }

  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); } });
  if (openId) openOrder(openId); else closeOrder();
}
