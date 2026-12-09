// Maps an order onto the original A5 form (spec §12). Coordinates are PDF points
// for the LEFT copy of the A4 page; the right copy adds RIGHT_OFFSET.
import { formatBaht as f } from './validate.js';
import { FINANCE, fullName } from './labels.js';
import { PLAN_META, printSlot } from './insurance.js';

export const RIGHT_OFFSET = 420.94;
const AIS_Y = [223, 236.8, 250.4, 264, 277.6, 291.2];
const GIFT_POS = {
  jumbo: [236, 332.8], long: [324, 332.8], mini: [236, 345], fan: [324, 345], pb: [236, 357.2], cup: [324, 357.2],
  vac: [236, 369.4], scale: [324, 369.4], tw: [236, 381.6], lamp: [324, 381.6], set5: [236, 393.8], none: [324, 393.8],
};
const GIFT_CODE = {
  '1050215010100023': 'jumbo', '1050215010100025': 'long', '1050754610100005': 'mini', '1050215010100035': 'fan',
  '1050215010100011': 'pb', '1050676200000004': 'cup', '1050676212900001': 'vac', '1050676210100002': 'scale',
  '1050215010100003': 'tw', '1050582800000001': 'lamp', '1050215010100014': 'set5',
};
const PAY_POS = { cash: [17, 50, 62], qr: [116.5, 140, 72], jmb: [216, 258, 62], sub: [316, 355, 54] };
const NOTE_NAME = { cc1: 'บัตรเครดิต1', cc2: 'บัตรเครดิต2', cc3: 'บัตรเครดิต3', jwallet: 'JWallet', spay: 'sPay', pne: 'Pay Next Extra' };
const JMB_NAME = { zcc1: '0% บัตร1', zcc2: '0% บัตร2', zais: '0% AIS', zspay: '0% sPay', zpne: '0% Pay Next' };

const shortGift = (name) => String(name || '').replace(/\s*\((Special|Premium|Commy|FAN|FULL)\)/g, '').trim();

export function aisRow(ais) {
  if (!ais || ais.type === 'none' || !ais.type) return -1;
  if (ais.type === 'bb') return 5;
  if (ais.type === 'mnp') return ais.promo === 'MOC SharePlan' ? 3 : 2;
  if (ais.promo === 'Hot Deal') return 0;
  return ais.type === 'p2p' ? 4 : 1;
}

export function giftTicks(gifts, nameOf) {
  const ticks = [], left = [];
  if (gifts?.none) return { ticks: ['none'], note: '' };
  for (const c of gifts?.codes || []) GIFT_CODE[c] ? ticks.push(GIFT_CODE[c]) : left.push(shortGift(nameOf(c)));
  return { ticks, note: left.length ? `Set ${gifts.set}: ${left.join(', ')}` : '' };
}

export function paymentPrint(payments, totals, sdc) {
  const boxes = {}, note = [], jmb = [];
  for (const p of payments || []) {
    const amt = Number(p.amount) || 0;
    if (!amt) continue;
    if (p.method === 'cash') boxes.cash = f(amt);
    else if (p.method === 'qr') boxes.qr = f(amt);
    else if (p.method === 'zsup') boxes.sub = f(amt);
    else if (JMB_NAME[p.method]) jmb.push(`${JMB_NAME[p.method]}${p.months ? ' ' + p.months + 'ด.' : ''} ${f(amt)}`);
    else note.push(`${NOTE_NAME[p.method] || p.method} ${f(amt)}`);
  }
  if (jmb.length) boxes.jmb = jmb.join(' · ');
  if (totals?.adp) note.push(`ADP ${f(totals.adp)}`);
  if (totals?.adp1) note.push(`ADP1 ${f(totals.adp1)}`);
  if (sdc) note.push(`SDC ${f(sdc)}`);
  return { boxes, note: note.join(' · ') };
}

/**
 * @returns {{texts:{key,x,y,text,align,max,fs}[], ticks:[number,number][], signature:{x,y,w,h}}}
 */
export function printItems(order, opts = {}) {
  const c = order.customer || {}, s = order.sale || {}, t = order.totals || {};
  const nameOf = opts.giftName || (() => '');
  const texts = [], ticks = [];
  const T = (key, x, y, text, o = {}) => { if (text !== '' && text != null) texts.push({ key, x, y, text: String(text), align: o.align || 'l', max: o.max || 0, fs: o.fs || 8 }); };
  const money = (v) => (Number(v) ? f(v) : '');

  T('branch', 372, 26, opts.branchCode || '1480', { fs: 9 });
  T('promoter', 66, 45.5, order.promoter ? `${order.promoter.brand} – ${order.promoter.name}` : '', { max: 76 });
  T('sale', 200, 45.5, s.salesName, { max: 76 });
  T('date', 345, 45.5, order.dateText || '', { max: 64 });
  T('name', 113, 82, fullName(c), { max: 145 });
  T('tel', 322, 82, c.phone, { max: 86 });
  T('email', 86, 100.5, c.email, { max: 322 });
  ticks.push(c.jpoint?.collect ? [124, 116] : [172, 116]);
  ticks.push(c.tax?.issue ? [299, 116] : [351, 116]);

  T('model', 66, 155.5, s.model, { max: 74 });
  T('cap', 176, 155.5, s.capacity, { max: 44 });
  T('color', 254, 155.5, s.color, { max: 40 });
  T('price', 403, 155.5, money(s.price), { align: 'r', max: 60 });
  if (s.insurance) {
    const slot = printSlot(s.insurance.plan, s.insurance.term);
    const short = s.insurance.term === 'ขยายประกันเครื่อง 3 ปี' ? 'ขยายประกัน' : (PLAN_META[s.insurance.plan]?.short || s.insurance.plan);
    const label = `${short} ${f(s.insurance.price)}`;
    const pos = { 1: [66, 76], 3: [200, 76], X: [343, 64] }[slot];
    T('mbc' + slot, pos[0], 174, label, { max: pos[1] });
  }

  const row = aisRow(s.ais);
  if (row >= 0) {
    const y = AIS_Y[row];
    T('aisPrice', 193, y, money(s.ais.productPrice), { align: 'r', max: 60 });
    T('aisPkg', 264, y, s.ais.pkg, { align: 'r', max: 66 });
    T('aisDisc', 327, y, money(s.ais.discount), { align: 'r', max: 58 });
    T('aisAdv', 406, y, money(s.ais.advance), { align: 'r', max: 72 });
  }

  const fin = s.finance || { code: 'none' };
  const isFin = fin.code && fin.code !== 'none';
  T('fin', 91, 324, isFin ? FINANCE[fin.code] : 'ไม่ผ่อน', { max: 136 });
  if (isFin) {
    T('item', 91, 337, fin.item, { fs: 7, max: 44 });
    T('itemPrice', 226, 337, money(fin.itemPrice), { align: 'r', max: 52 });
    T('down', 226, 349.6, money(fin.down), { align: 'r', max: 130 });
    T('inst', 226, 362.4, fin.monthly ? `${f(fin.monthly)}${fin.months ? ' × ' + fin.months + ' ด.' : ''}` : '', { align: 'r', max: 130 });
  }
  T('disc', 226, 375.1, row >= 0 ? money(s.ais.discount) : '', { align: 'r', max: 130 });
  T('adv', 226, 387.9, row >= 0 ? money(s.ais.advance) : '', { align: 'r', max: 130 });
  T('vat', 226, 400.6, money(t.vat), { align: 'r', max: 130 });
  (s.accessories || []).slice(0, 3).forEach((a, i) => {
    const y = [413.4, 426.1, 438.9][i];
    if (!a || !(a.name || Number(a.price))) return;
    const gc = a.gadgetPrice ? ` +GC ${f(a.gadgetPrice)}` : '';
    T('acc' + (i + 1) + 'n', 91, y, (a.name || '') + gc, { fs: 7, max: 92 });
    T('acc' + (i + 1), 226, y, money(a.price), { align: 'r', max: 40 });
  });
  if (s.insurance) T('mbc', 226, 450.6, s.insurance.payBy === 'installment' ? '0 (ผ่อน)' : f(s.insurance.price), { align: 'r', max: 130 });
  T('total', 144, 460, f(t.total || 0), { align: 'c', max: 48, fs: 11 });

  const g = giftTicks(s.gifts, nameOf);
  g.ticks.forEach(k => ticks.push(GIFT_POS[k]));
  T('giftBrand', 297, 410.5, s.gifts?.brand, { max: 112 });
  const pay = paymentPrint(s.payments, t, fin.code !== 'none' ? Number(fin.sdc) || 0 : 0);
  for (const [k, v] of Object.entries(pay.boxes)) {
    const [tx, ax, mw] = PAY_POS[k];
    ticks.push([tx, 497]);
    T('pay_' + k, ax, 499, v, { max: mw });
  }
  T('note', 297, 425, [g.note, s.gifts?.note, pay.note].filter(Boolean).join(' · '), { max: 112, fs: 7 });

  const a = c.answers || {};
  ['q1', 'q2', 'q3'].forEach((q, i) => { if (a[q]) ticks.push([a[q] === 'yes' ? 325.5 : 365, 529.6 + i * 15.3]); });
  T('staff', 300, 574, order.promoter?.name || '', { fs: 8.5, max: 100 });
  return { texts, ticks, signature: { x: 70, y: 562, w: 90, h: 24 } };
}
