// Thai address lookup: type ตำบล / อำเภอ / จังหวัด / รหัสไปรษณีย์ → pick one row.
// Data: site/data/th-address.json [[tambon, amphoe, province, zip], …] from jquery.Thailand.js (MIT).
let data = null;
export async function loadAddresses() {
  if (!data) data = fetch('data/th-address.json').then(r => r.json());
  return data;
}

export function searchAddress(q, rows, limit = 8) {
  const s = String(q || '').trim().replace(/^(ต\.|อ\.|จ\.|ตำบล|อำเภอ|จังหวัด|แขวง|เขต)\s*/g, '');
  if (!s) return [];
  if (/^\d+$/.test(s)) return rows.filter(r => r[3].startsWith(s)).slice(0, s.length === 5 ? 40 : limit);
  const toks = s.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const r of rows) {
    const hay = r[0] + ' ' + r[1] + ' ' + r[2];
    if (!toks.every(t => hay.includes(t))) continue;
    const score = r[0].startsWith(toks[0]) ? 0 : r[1].startsWith(toks[0]) ? 1 : r[2].startsWith(toks[0]) ? 2 : 3;
    scored.push([score, r]);
    if (scored.length > 400) break;
  }
  return scored.sort((a, b) => a[0] - b[0]).slice(0, limit).map(x => x[1]);
}

export const rowToAddr = (r) => ({ tambon: r[0], amphoe: r[1], province: r[2], zip: r[3] });
export const addrText = (a) => (a && a.tambon ? `${a.tambon} › ${a.amphoe} › ${a.province} ${a.zip}` : '');
