// Customer section (spec §6) — used by the customer page and by the promoter's "แก้ข้อมูลลูกค้า".
import { TITLES, COMPANY_TITLES, QUESTIONS, ANSWER_LABELS } from './core/labels.js';
import { validThaiId, validPhone, validEmail, validTaxId, digits } from './core/validate.js';
import { loadAddresses, searchAddress, rowToAddr, addrText } from './address.js';
import { countries } from './countries.js';
import { $, $$, esc } from './ui.js';

const DOMAINS = ['gmail.com', 'hotmail.com', 'outlook.com', 'outlook.co.th', 'icloud.com', 'yahoo.com'];
const seg = (name, opts, val) => `<div class="seg" data-seg="${name}">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${val === v ? 'checked' : ''}>${l}</label>`).join('')}</div>`;

function addressBlock(p, a = {}) {
  return `<label class="f">ที่อยู่ (บ้านเลขที่ / หมู่ / ซอย / ถนน)</label><input class="in" name="${p}Line" value="${esc(a.line)}" autocomplete="street-address">
  <label class="f">ตำบล / อำเภอ / จังหวัด / รหัสไปรษณีย์ — พิมพ์อย่างใดอย่างหนึ่งแล้วเลือก</label>
  <div class="dd addr" data-addr="${p}" data-val='${esc(JSON.stringify(a.tambon ? { tambon: a.tambon, amphoe: a.amphoe, province: a.province, zip: a.zip } : {}))}'>
    <input class="in" name="${p}Search" value="${esc(addrText(a))}" placeholder="เช่น 32000 หรือ ในเมือง" autocomplete="off" inputmode="search"><div class="ddlist hidden"></div></div>`;
}

export function customerFormHTML(c = {}, { questions = true } = {}) {
  const tax = c.tax || {}, jp = c.jpoint || {}, ans = c.answers || {};
  const nat = c.nationality || 'ไทย';
  return `
<section class="sec"><h3>1. ข้อมูลลูกค้า</h3><div class="body">
  <div class="grid">
    <div><label class="f">คำนำหน้า <span class="req">*</span></label>
      <select class="in" name="title">${TITLES.map(t => `<option ${c.title === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="${c.title === 'อื่นๆ' ? '' : 'hidden'}" data-show="titleOther"><label class="f">ระบุคำนำหน้า</label><input class="in" name="titleOther" value="${esc(c.titleOther)}"></div>
  </div>
  <div class="grid">
    <div><label class="f" data-lbl="first">ชื่อ <span class="req">*</span></label><input class="in" name="first" value="${esc(c.first)}" autocomplete="given-name"></div>
    <div><label class="f">นามสกุล <span class="req" data-req="last">*</span></label><input class="in" name="last" value="${esc(c.last)}" autocomplete="family-name"></div>
  </div>
  <label class="f">เบอร์โทร <span class="req">*</span></label><input class="in" name="phone" value="${esc(c.phone)}" inputmode="tel" autocomplete="tel" placeholder="08x-xxx-xxxx">
  <label class="f">อีเมล <span class="req">*</span></label>
  <div class="dd" data-email><input class="in" name="email" value="${esc(c.email)}" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false"><div class="ddlist hidden"></div></div>

  <label class="chk" style="margin-top:10px;background:#f6f7f9;border-radius:10px;padding:10px"><input type="checkbox" name="noExtra" ${c.noExtra ? 'checked' : ''}> ไม่ประสงค์ให้ข้อมูลเพิ่มเติม (วันเกิด / สัญชาติ / เลขบัตร / ที่อยู่)</label>
  <div data-show="extra" class="${c.noExtra ? 'hidden' : ''}">
    <div class="grid">
      <div><label class="f">วันเกิด (วว/ดด/ปปปป ค.ศ.)</label>
        <div style="display:flex;gap:6px"><input class="in" name="dob" value="${esc(c.dob)}" inputmode="numeric" placeholder="14/05/1990" maxlength="10">
        <button type="button" class="btn sm" data-cal aria-label="เลือกจากปฏิทิน" style="min-width:46px">📅</button>
        <input type="date" name="dobPick" tabindex="-1" aria-hidden="true" style="position:absolute;opacity:0;width:1px;height:1px;pointer-events:none"></div></div>
      <div><label class="f">สัญชาติ</label><select class="in" name="nationality">${countries().map(x => `<option ${x.name === nat ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
    </div>
    <label class="f" data-lbl="idCard">เลขบัตรประชาชน</label><input class="in" name="idCard" value="${esc(c.idCard)}" inputmode="numeric" maxlength="17"><div class="hint" data-hint="idCard"></div>
    ${addressBlock('addr', c.address)}
  </div>
</div></section>

<section class="sec"><h3>J Point / ใบกำกับภาษี</h3><div class="body">
  <label class="f">สะสมคะแนน J Point <span class="req">*</span></label>
  ${seg('jp', [['yes', 'สะสม'], ['no', 'ไม่สะสม']], jp.collect === true ? 'yes' : jp.collect === false ? 'no' : '')}
  <div class="subbox ${jp.collect ? '' : 'hidden'}" data-show="jpBox">
    ยืนยันเบอร์สะสม <b data-jpphone></b> ?
    <div style="margin-top:6px">${seg('jpc', [['same', 'ใช่'], ['other', 'ใช้เบอร์อื่น']], jp.phone && jp.phone !== c.phone ? 'other' : 'same')}</div>
    <div data-show="jpOther" class="${jp.phone && jp.phone !== c.phone ? '' : 'hidden'}"><label class="f">เบอร์สะสม J Point</label><input class="in" name="jpPhone" value="${esc(jp.phone !== c.phone ? jp.phone : '')}" inputmode="tel"></div>
  </div>
  <label class="f">ออกใบกำกับภาษี <span class="req">*</span></label>
  ${seg('tax', [['no', 'ไม่ออก'], ['yes', 'ออก']], tax.issue === true ? 'yes' : tax.issue === false ? 'no' : '')}
  <div class="subbox ${tax.issue ? '' : 'hidden'}" data-show="taxBox">
    ${seg('taxSrc', [['same', 'ใช้ข้อมูลข้างบน'], ['other', 'ใช้ข้อมูลอื่น']], tax.source || 'same')}
    <div data-show="taxOther" class="${tax.source === 'other' ? '' : 'hidden'}">
      <div style="margin-top:8px">${seg('taxKind', [['person', 'บุคคลธรรมดา'], ['company', 'นิติบุคคล']], tax.kind || 'person')}</div>
      <label class="f" data-lbl="taxName">${tax.kind === 'company' ? 'ชื่อบริษัท / ห้างร้าน' : 'ชื่อ-นามสกุล'} <span class="req">*</span></label><input class="in" name="taxName" value="${esc(tax.name)}">
      <label class="f">เลขประจำตัวผู้เสียภาษี (13 หลัก) <span class="req">*</span></label><input class="in" name="taxId" value="${esc(tax.taxId)}" inputmode="numeric" maxlength="17">
      <div data-show="taxBranch" class="${tax.kind === 'company' ? '' : 'hidden'}">
        <label class="f">สำนักงาน <span class="req">*</span></label>
        <div class="grid"><div>${seg('branchType', [['hq', 'สำนักงานใหญ่'], ['branch', 'สาขาที่']], tax.branchType || 'hq')}</div>
        <div><input class="in" name="branchNo" value="${esc(tax.branchNo)}" inputmode="numeric" maxlength="5" placeholder="00001" ${tax.branchType === 'branch' ? '' : 'disabled'}></div></div>
      </div>
      ${addressBlock('taddr', tax.address)}
    </div>
    <div class="hint" data-show="taxSameHint">ใบกำกับเต็มรูปต้องมีเลขบัตรประชาชนและที่อยู่ในส่วนข้อมูลลูกค้า</div>
  </div>
</div></section>
${questions ? `
<section class="sec"><h3>คำถามตรวจสอบ</h3><div class="body">
  ${QUESTIONS.map((q, i) => `<div class="q"><p>${i + 1}. ${q.replace('ลูกค้า', 'ท่าน')}</p>${seg('q' + (i + 1), [['yes', ANSWER_LABELS[i][0]], ['no', ANSWER_LABELS[i][1]]], ans['q' + (i + 1)])}</div>`).join('')}
</div></section>` : ''}`;
}

/** Wire behaviours. Returns { collect() → {ok, customer, firstBad} }. */
export function bindCustomerForm(root, base = {}) {
  const v = (n) => root.querySelector(`[name="${n}"]`);
  const radio = (n) => (root.querySelector(`[name="${n}"]:checked`) || {}).value || '';
  const show = (k, on) => root.querySelector(`[data-show="${k}"]`)?.classList.toggle('hidden', !on);

  function refresh() {
    const title = v('title').value, company = COMPANY_TITLES.has(title);
    show('titleOther', title === 'อื่นๆ');
    root.querySelector('[data-lbl="first"]').innerHTML = (company ? 'ชื่อบริษัท / ห้างร้าน' : 'ชื่อ') + ' <span class="req">*</span>';
    root.querySelector('[data-req="last"]').classList.toggle('hidden', company);
    show('extra', !v('noExtra').checked);
    show('jpBox', radio('jp') === 'yes');
    show('jpOther', radio('jpc') === 'other');
    root.querySelector('[data-jpphone]').textContent = formatPhone(v('phone').value) || '-';
    show('taxBox', radio('tax') === 'yes');
    show('taxOther', radio('taxSrc') === 'other');
    show('taxSameHint', radio('taxSrc') === 'same');
    show('taxBranch', radio('taxKind') === 'company');
    root.querySelector('[data-lbl="taxName"]').innerHTML = (radio('taxKind') === 'company' ? 'ชื่อบริษัท / ห้างร้าน' : 'ชื่อ-นามสกุล') + ' <span class="req">*</span>';
    v('branchNo').disabled = radio('branchType') !== 'branch';
    const id = digits(v('idCard').value), hint = root.querySelector('[data-hint="idCard"]');
    const thai = v('nationality').value === 'ไทย';
    hint.className = 'hint'; hint.textContent = '';
    if (thai && id.length === 13) { const ok = validThaiId(id); hint.className = ok ? 'hint good' : 'hint err'; hint.textContent = ok ? '✓ เลขบัตรถูกต้อง' : 'เลขบัตรไม่ถูกต้อง'; }
    root.querySelector('[data-lbl="idCard"]').textContent = thai ? 'เลขบัตรประชาชน' : 'เลขบัตรประชาชน / Passport';
  }
  root.addEventListener('change', refresh);
  root.addEventListener('input', (e) => { e.target.classList.remove('bad'); e.target.closest('.seg')?.classList.remove('bad'); if (e.target.name === 'phone' || e.target.name === 'idCard') refresh(); });
  root.addEventListener('change', (e) => e.target.closest('.seg')?.classList.remove('bad'));

  // date of birth: mask + calendar
  v('dob').addEventListener('input', (e) => {
    let d = digits(e.target.value).slice(0, 8);
    e.target.value = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  });
  root.querySelector('[data-cal]').addEventListener('click', () => {
    const p = v('dobPick'), m = v('dob').value.match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
    p.value = m ? `${m[3]}-${m[2]}-${m[1]}` : '1990-01-01';
    try { p.showPicker(); } catch { p.click(); }
  });
  v('dobPick').addEventListener('change', (e) => { const [y, m, d] = e.target.value.split('-'); if (y) v('dob').value = `${d}/${m}/${y}`; });

  // email suggestions
  const emailDd = root.querySelector('[data-email]'), emailList = emailDd.querySelector('.ddlist');
  const emailIn = v('email');
  function emailSuggest() {
    const s = emailIn.value.trim();
    const [user, dom = null] = s.split('@');
    if (!user || (dom !== null && DOMAINS.includes(dom))) { emailList.classList.add('hidden'); return; }
    const list = DOMAINS.filter(d => dom === null || d.startsWith(dom)).map(d => `${user}@${d}`);
    emailList.innerHTML = list.map(x => `<button type="button" data-v="${esc(x)}">${esc(x)}</button>`).join('');
    emailList.classList.toggle('hidden', !list.length);
  }
  emailIn.addEventListener('input', emailSuggest);
  emailIn.addEventListener('focus', emailSuggest);
  emailIn.addEventListener('blur', () => setTimeout(() => emailList.classList.add('hidden'), 150));
  emailList.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-v]'); if (b) { e.preventDefault(); emailIn.value = b.dataset.v; emailList.classList.add('hidden'); emailIn.classList.remove('bad'); } });

  // address pickers
  $$('[data-addr]', root).forEach((dd) => {
    const input = dd.querySelector('input'), list = dd.querySelector('.ddlist');
    let rows = null, t;
    input.addEventListener('focus', async () => { rows = await loadAddresses(); });
    input.addEventListener('input', () => {
      dd.dataset.val = '{}';
      clearTimeout(t);
      t = setTimeout(async () => {
        rows = rows || await loadAddresses();
        const found = searchAddress(input.value, rows);
        list.innerHTML = found.map((r, i) => `<button type="button" data-i="${i}">ต.${esc(r[0])} › อ.${esc(r[1])} › จ.${esc(r[2])} <small>${r[3]}</small></button>`).join('') || '<div class="muted" style="padding:10px">ไม่พบ ลองพิมพ์รหัสไปรษณีย์</div>';
        list._rows = found;
        list.classList.toggle('hidden', !input.value.trim());
      }, 120);
    });
    input.addEventListener('blur', () => setTimeout(() => list.classList.add('hidden'), 150));
    list.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      e.preventDefault();
      const a = rowToAddr(list._rows[b.dataset.i]);
      dd.dataset.val = JSON.stringify(a); input.value = addrText(a); input.classList.remove('bad');
      list.classList.add('hidden');
    });
  });
  refresh();

  function getAddr(p) {
    const a = JSON.parse(root.querySelector(`[data-addr="${p}"]`).dataset.val || '{}');
    return { line: v(p + 'Line').value.trim(), tambon: a.tambon || '', amphoe: a.amphoe || '', province: a.province || '', zip: a.zip || '' };
  }

  function collect({ questions = true } = {}) {
    $$('.bad', root).forEach(e => e.classList.remove('bad'));
    const bad = [];
    const mark = (el, msg) => { if (el) { el.classList.add('bad'); bad.push([el, msg]); } };
    const segEl = (n) => root.querySelector(`[data-seg="${n}"]`);
    const title = v('title').value, company = COMPANY_TITLES.has(title);
    const c = {
      ...base,
      title, titleOther: title === 'อื่นๆ' ? v('titleOther').value.trim() : '',
      first: v('first').value.trim(), last: v('last').value.trim(),
      phone: digits(v('phone').value), email: v('email').value.trim().toLowerCase(),
      noExtra: v('noExtra').checked,
    };
    if (!c.first) mark(v('first'), 'กรอกชื่อ');
    if (!company && !c.last) mark(v('last'), 'กรอกนามสกุล');
    if (title === 'อื่นๆ' && !c.titleOther) mark(v('titleOther'), 'ระบุคำนำหน้า');
    if (!validPhone(c.phone)) mark(v('phone'), 'เบอร์โทร 10 หลัก');
    if (!validEmail(c.email)) mark(v('email'), 'อีเมลไม่ถูกต้อง');
    if (!c.noExtra) {
      c.dob = v('dob').value.trim(); c.nationality = v('nationality').value; c.idCard = digits(v('idCard').value) || (v('nationality').value !== 'ไทย' ? v('idCard').value.trim() : '');
      c.address = getAddr('addr');
      if (c.dob && !/^\d\d\/\d\d\/\d{4}$/.test(c.dob)) mark(v('dob'), 'วันเกิด วว/ดด/ปปปป');
      if (c.idCard && c.nationality === 'ไทย' && !validThaiId(c.idCard)) mark(v('idCard'), 'เลขบัตรไม่ถูกต้อง');
      if (v('addrSearch').value.trim() && !c.address.tambon) mark(v('addrSearch'), 'เลือกตำบลจากรายการ');
    } else { c.dob = ''; c.nationality = ''; c.idCard = ''; c.address = null; }
    const jp = radio('jp');
    if (!jp) mark(segEl('jp'), 'เลือก J Point');
    c.jpoint = { collect: jp === 'yes', phone: jp === 'yes' ? (radio('jpc') === 'other' ? digits(v('jpPhone').value) : c.phone) : '' };
    if (jp === 'yes' && radio('jpc') === 'other' && !validPhone(c.jpoint.phone)) mark(v('jpPhone'), 'เบอร์สะสมไม่ถูกต้อง');
    if (!jp) c.jpoint.collect = undefined;
    const tx = radio('tax');
    if (!tx) mark(segEl('tax'), 'เลือกใบกำกับภาษี');
    c.tax = { issue: tx === 'yes' };
    if (!tx) c.tax.issue = undefined;
    if (tx === 'yes') {
      c.tax.source = radio('taxSrc') || 'same';
      if (c.tax.source === 'same') {
        if (c.noExtra || !c.idCard) mark(c.noExtra ? v('noExtra').closest('label') : v('idCard'), 'ออกใบกำกับต้องมีเลขบัตร');
        if (!c.noExtra && !(c.address && c.address.line && c.address.tambon)) mark(v('addrLine').value ? v('addrSearch') : v('addrLine'), 'ออกใบกำกับต้องมีที่อยู่');
      } else {
        Object.assign(c.tax, { kind: radio('taxKind') || 'person', name: v('taxName').value.trim(), taxId: digits(v('taxId').value), address: getAddr('taddr') });
        if (c.tax.kind === 'company') { c.tax.branchType = radio('branchType') || 'hq'; c.tax.branchNo = c.tax.branchType === 'branch' ? digits(v('branchNo').value).padStart(5, '0') : ''; }
        if (!c.tax.name) mark(v('taxName'), 'กรอกชื่อ');
        if (!validTaxId(c.tax.taxId)) mark(v('taxId'), 'เลขผู้เสียภาษี 13 หลัก');
        if (c.tax.branchType === 'branch' && !digits(v('branchNo').value)) mark(v('branchNo'), 'ระบุเลขสาขา');
        if (!c.tax.address.line) mark(v('taddrLine'), 'กรอกที่อยู่');
        if (!c.tax.address.tambon) mark(v('taddrSearch'), 'เลือกตำบลจากรายการ');
      }
    }
    if (questions) {
      c.answers = {};
      ['q1', 'q2', 'q3'].forEach(q => { c.answers[q] = radio(q); if (!c.answers[q]) mark(segEl(q), 'ตอบคำถาม'); });
    }
    return { ok: !bad.length, customer: c, firstBad: bad[0] };
  }
  return { collect, refresh };
}

export function formatPhone(s) {
  const d = digits(s);
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d;
}
