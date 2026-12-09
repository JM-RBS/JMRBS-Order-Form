import { formatBaht } from './validate.js';

/**
 * Totals for one order (spec §9). All inputs are numbers in baht.
 * o = {price, aisDiscount, aisAdvance, finance, down, sdc, accessories:[{price, gadgetCare}], insurance:{price,payBy}|null}
 */
export function computeTotals(o) {
  const n = (v) => Math.max(Number(v) || 0, 0);
  const isFinance = !!o.finance && o.finance !== 'none';
  const disc = n(o.aisDiscount), adv = n(o.aisAdvance);
  const acc = (o.accessories || []).reduce((a, x) => a + n(x.price), 0);
  const gadget = (o.accessories || []).reduce((a, x) => a + n(x.gadgetCare), 0);
  const ins = o.insurance ? n(o.insurance.price) : 0;
  const insCash = o.insurance && o.insurance.payBy === 'installment' ? 0 : ins;
  const r = { isFinance, vat: 0, afterSdc: 0, adp: 0, adp1: 0, downRemain: 0, accTotal: acc, accNet: acc, gadget, insCash, total: 0, error: null };
  if (!isFinance) {
    r.total = n(o.price) - disc + adv + acc + gadget + insCash;
    return r;
  }
  r.vat = Math.round(disc * 0.07);
  r.afterSdc = Math.max(n(o.down) - n(o.sdc), 0);
  r.adp = Math.min(disc, r.afterSdc);
  r.adp1 = disc - r.adp;
  r.downRemain = r.afterSdc - r.adp;
  if (r.adp1 > acc) r.error = `ต้องซื้ออุปกรณ์เสริมอย่างน้อย ${formatBaht(r.adp1)} ฿`;
  r.accNet = Math.max(acc - r.adp1, 0);
  r.total = r.downRemain + adv + r.vat + r.accNet + gadget + insCash;
  return r;
}
