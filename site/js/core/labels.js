export const FINANCE = { none: 'ไม่ผ่อน', KBJ: 'Samsung Finance+_KBJ', LNV: 'Samsung Finance+_LNV', SG: 'SG Finance+', RB: 'RocketBoost' };
export const AIS_TYPES = { none: 'ไม่มี', new: 'เปิดเบอร์ใหม่', p2p: 'P2P (เติมเงินเป็นรายเดือน)', mnp: 'ย้ายค่ายเบอร์เดิม', bb: 'Best Buy' };
export const AIS_PROMOS = { new: ['AIS Handset Discount', 'Hot Deal'], p2p: ['AIS Handset Discount', 'Hot Deal'], mnp: ['MOC Super KHUM', 'MOC SharePlan'], bb: [], none: [] };
export const PAY_METHODS = [
  ['cash', 'เงินสด'], ['qr', 'QR Code'],
  ['cc1', 'บัตรเครดิต ใบที่ 1'], ['cc2', 'บัตรเครดิต ใบที่ 2'], ['cc3', 'บัตรเครดิต ใบที่ 3'],
  ['zcc1', '0% บัตรเครดิต ใบที่ 1'], ['zcc2', '0% บัตรเครดิต ใบที่ 2'],
  ['zsup', '0% Sup'], ['zais', '0% AIS'],
  ['jwallet', 'JWallet'], ['spay', 'sPay'], ['zspay', '0% sPay'], ['pne', 'Pay Next Extra'], ['zpne', '0% Pay Next Extra'],
];
export const PAY_LABEL = Object.fromEntries(PAY_METHODS);
export const PAY_HAS_MONTHS = new Set(['zcc1', 'zcc2']);
export const TITLES = ['นาย', 'นาง', 'นางสาว', 'เด็กชาย', 'เด็กหญิง', 'บริษัท…จำกัด', 'บริษัท…จำกัด (มหาชน)', 'ห้างหุ้นส่วนจำกัด', 'ห้างหุ้นส่วนสามัญ', 'Mr.', 'Mrs.', 'Ms.', 'Miss', 'อื่นๆ'];
export const COMPANY_TITLES = new Set(['บริษัท…จำกัด', 'บริษัท…จำกัด (มหาชน)', 'ห้างหุ้นส่วนจำกัด', 'ห้างหุ้นส่วนสามัญ']);
export const QUESTIONS = [
  'พนักงานนำเสนอเปิดเบอร์ / ย้ายค่าย ลูกค้าสนใจหรือไม่',
  'พนักงานแจ้งให้ตรวจสอบสินค้า สี รุ่น ความจุ ลูกค้าได้ตรวจสอบหรือไม่',
  'พนักงานนำเสนอประกัน Mobile Care ลูกค้าสนใจหรือไม่',
];
export const ANSWER_LABELS = [['สนใจ', 'ไม่สนใจ'], ['ตรวจสอบ', 'ไม่ได้ตรวจสอบ'], ['สนใจ', 'ไม่สนใจ']];
export const STATUS = { waiting: 'รอโปรโมเตอร์', filling: 'โปรโมเตอร์กำลังกรอก', submitted: 'ส่งเคาน์เตอร์', printed: 'พิมพ์แล้ว' };

/** Full display name: company titles wrap the first name. */
export function fullName(c) {
  if (!c) return '';
  if (c.title === 'บริษัท…จำกัด') return `บริษัท ${c.first} จำกัด`;
  if (c.title === 'บริษัท…จำกัด (มหาชน)') return `บริษัท ${c.first} จำกัด (มหาชน)`;
  if (c.title === 'ห้างหุ้นส่วนจำกัด') return `ห้างหุ้นส่วนจำกัด ${c.first}`;
  if (c.title === 'ห้างหุ้นส่วนสามัญ') return `ห้างหุ้นส่วนสามัญ ${c.first}`;
  const t = c.title === 'อื่นๆ' ? (c.titleOther || '') : c.title;
  return [t, c.first, c.last].filter(Boolean).join(' ').replace(/^(นาย|นาง|นางสาว|เด็กชาย|เด็กหญิง) /, '$1 ');
}
export function addressLine(a) {
  if (!a) return '';
  const bkk = a.province === 'กรุงเทพมหานคร';
  return [a.line, a.tambon && (bkk ? 'แขวง' : 'ต.') + a.tambon, a.amphoe && (bkk ? 'เขต' : 'อ.') + a.amphoe, a.province && (bkk ? a.province : 'จ.' + a.province), a.zip].filter(Boolean).join(' ');
}
