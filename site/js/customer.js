// Customer page: ?brand=Samsung (brand QR) or no brand (general QR at the store front).
import { api, session } from './api.js';
import { customerFormHTML, bindCustomerForm } from './customerForm.js';
import { createSignaturePad } from './signature.js';
import { header, modal, askPin, toast, esc } from './ui.js';

export async function mount(root, { config, params }) {
  const brandParam = params.get('brand') || '';
  const brand = config.brands.find(b => b.toLowerCase() === brandParam.toLowerCase()) || '';
  const today = new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Bangkok' });
  root.innerHTML = `${header(brand ? `<span class="chip">${esc(brand)}</span>` : '')}
  <main class="wrap" id="cust">
    <div class="title-row"><h1>ใบรายการสินค้า</h1><div class="muted">สาขา ${esc(config.branch.name || config.branch.code)} · ${today}</div></div>
    <form novalidate autocomplete="on">
      ${customerFormHTML({}, { questions: true })}
      <section class="sec"><h3>ลงชื่อลูกค้า</h3><div class="body">
        <label class="chk"><input type="checkbox" name="pdpa"> <span>ข้าพเจ้ายินยอมให้เก็บข้อมูลเพื่อการขายและออกเอกสาร ข้อมูลจะถูกลบภายใน 90 วัน <span class="req">*</span></span></label>
        <div class="sig" id="sig"></div>
        <div style="display:flex;justify-content:flex-end;margin-top:6px"><button type="button" class="btn sm" id="sigClear">ล้างลายเซ็น</button></div>
        <p class="err" id="formErr" role="alert"></p>
        <button type="submit" class="btn pri block" id="send">ส่งข้อมูล</button>
      </div></section>
    </form>
  </main>`;
  const form = root.querySelector('form');
  const cf = bindCustomerForm(form);
  const pad = createSignaturePad(root.querySelector('#sig'));
  root.querySelector('#sigClear').onclick = () => pad.clear();
  form.addEventListener('change', (e) => { if (e.target.name === 'pdpa') e.target.closest('label').classList.remove('bad'); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = root.querySelector('#formErr');
    const r = cf.collect();
    const pdpa = form.querySelector('[name=pdpa]');
    const problems = [];
    if (!r.ok) problems.push(r.firstBad[1]);
    if (!pdpa.checked) { pdpa.closest('label').classList.add('bad'); problems.push('กรุณาติ๊กยินยอม'); }
    if (pad.isEmpty()) { root.querySelector('#sig').classList.add('bad'); problems.push('กรุณาเซ็นชื่อ'); }
    if (problems.length) {
      errEl.textContent = 'กรุณาตรวจสอบ: ' + problems.join(', ');
      const first = r.firstBad ? r.firstBad[0] : !pdpa.checked ? pdpa : root.querySelector('#sig');
      first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    errEl.textContent = '';
    const btn = root.querySelector('#send');
    btn.disabled = true; btn.textContent = 'กำลังส่ง…';
    const res = await api('submitCustomer', { brandLink: brand, customer: { ...r.customer, pdpa: true }, signature: pad.toDataURL() });
    btn.disabled = false; btn.textContent = 'ส่งข้อมูล';
    if (!res.ok) { errEl.textContent = res.error; toast(res.error, 'err'); return; }
    if (brand) await handoffToPromoter(res, brand, params);
    else await done(res.no);
  });
}

async function done(no) {
  await modal({
    html: `<div class="ok-ico">✓</div><h3 style="text-align:center">บันทึกสำเร็จ</h3><p style="text-align:center">รบกวนตรวจสอบข้อมูลกับทางหน้าสาขาอีกครั้ง</p><p class="muted" style="text-align:center">เลขที่</p><div class="big-no">${esc(no)}</div>`,
    actions: [{ label: 'ปิด', value: true, primary: true }], dismissable: false,
  });
  location.reload();
}

/** Brand link: the promoter enters their PIN on this device and continues with sections 2–5. */
async function handoffToPromoter(res, brand, params) {
  for (;;) {
    const pin = await askPin('ส่งข้อมูลเรียบร้อย', `เลขที่ ${res.no}<br>ให้โปรโมเตอร์ ${esc(brand)} ใส่รหัสเพื่อกรอกรายละเอียดสินค้าต่อ`,
      [{ label: 'ให้โปรโมเตอร์รับภายหลัง', value: 'later', cls: 'ghost' }]);
    if (pin === 'later' || pin === null) return done(res.no);
    const lg = await api('login', { role: 'promoter', pin });
    if (!lg.ok) { toast(lg.error, 'err'); continue; }
    session.set('promoter', { token: lg.token, user: lg.user });
    const cl = await api('claim', { token: lg.token, id: res.id, version: res.version });
    if (!cl.ok) { toast(cl.error, 'err'); return done(res.no); }
    const q = new URLSearchParams({ view: 'promoter', order: res.id });
    if (params.has('mock')) q.set('mock', '1');
    location.href = '?' + q.toString();
    return;
  }
}
