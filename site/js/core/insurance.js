// Insurance plan rules (spec §7). Prices come from rows (Sheet tab "Insurance").
// brands: 'all' | 'Apple' | 'Samsung' | 'other' (not Apple/Samsung); finance: required finance code.
// printSlot: which box of the original form ('1' = MBC 1 ปี, '3' = MBC 3 ปี, 'X' = MBC Extra)
export const PLAN_META = {
  'Mobile Care+': { brands: 'all', payChoice: false, short: 'Care+' },
  'Ultra': { brands: 'all', payChoice: false, short: 'Ultra' },
  'Extra': { brands: 'all', payChoice: false, short: 'Extra' },
  'Plus (RocketBoost)': { brands: 'Apple', finance: 'RB', payChoice: true, short: 'Plus RB' },
  'iPlus': { brands: 'Apple', payChoice: false, short: 'iPlus' },
  'Care MAX': { brands: 'Samsung', payChoice: false, short: 'MAX', byType: true },
  'SG Shield': { brands: 'other', finance: 'SG', payChoice: true, short: 'SG Shield' },
};
export const PLAN_ORDER = Object.keys(PLAN_META);

export function printSlot(plan, term) {
  if (/3 ปี/.test(term)) return '3';
  if (/^(1 ปี|12 เดือน)$/.test(term) || /1 ปี/.test(term)) return '1';
  return 'X';
}

const findRow = (rows, plan, term, price, type) =>
  rows.find(r => r.plan === plan && r.term === term && (!PLAN_META[plan]?.byType || r.type === type) && price >= r.min && price <= r.max) || null;

export function insurancePrice(plan, term, price, deviceType, rows) {
  const r = findRow(rows, plan, term, Number(price) || 0, deviceType);
  return r ? { price: r.price, min: r.min, max: r.max } : null;
}

export function termsOf(plan, rows) {
  return [...new Set(rows.filter(r => r.plan === plan).map(r => r.term))];
}

function brandOk(meta, brand) {
  if (meta.brands === 'all') return true;
  if (meta.brands === 'other') return brand !== 'Apple' && brand !== 'Samsung';
  return meta.brands === brand;
}

/** Plans (with each term and its price) the device qualifies for. */
export function eligiblePlans({ brand, deviceType = 'Mobile', finance = 'none', price }, rows) {
  const out = [];
  for (const plan of PLAN_ORDER) {
    const m = PLAN_META[plan];
    if (!brandOk(m, brand) || (m.finance && m.finance !== finance)) continue;
    for (const term of termsOf(plan, rows)) {
      const p = insurancePrice(plan, term, price, deviceType, rows);
      if (p) out.push({ plan, term, ...p });
    }
  }
  return out;
}

export function gadgetCarePrice(term, accPrice, rows) {
  const p = insurancePrice('Gadget Care', term, accPrice, '', rows);
  return p ? p.price : null;
}
