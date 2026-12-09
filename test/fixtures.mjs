import { INSURANCE_ROWS, GIFT_ROWS, BRANDS } from '../site/js/core/seed.js';
export const CONFIG = {
  branch: { code: '1480', name: '1480 โรบินสันสุรินทร์ ชั้น 2' },
  counterPin: '9999', retentionDays: 90, brands: BRANDS,
  promoters: [
    { id: 'p1', name: 'ปิยะพร', brand: 'Samsung', pin: '1111', active: true },
    { id: 'p2', name: 'สุดา', brand: 'Samsung', pin: '2222', active: true },
    { id: 'p3', name: 'ก้อง', brand: 'Vivo', pin: '3333', active: true },
  ],
  sales: ['ธนวัฒน์', 'ศิริพร'], insurance: INSURANCE_ROWS, gifts: GIFT_ROWS,
};
export const CUSTOMER = {
  title: 'นาย', first: 'สมชาย', last: 'ใจดี', phone: '0812345678', email: 'somchai@gmail.com', noExtra: true,
  jpoint: { collect: true, phone: '0812345678' }, tax: { issue: false }, answers: { q1: 'yes', q2: 'yes', q3: 'no' }, pdpa: true,
};
export const SALE = {
  salesName: 'ธนวัฒน์', deviceBrand: 'Samsung', deviceType: 'Mobile', model: 'Galaxy S26', capacity: '256GB', color: 'Violet', price: 39900,
  insurance: { plan: 'Ultra', term: '3 ปี', payBy: 'cash' },
  ais: { type: 'mnp', promo: 'MOC Super KHUM', productPrice: 39900, pkg: '899', discount: 7000, advance: 1798 },
  finance: { code: 'KBJ', item: 'S26', itemPrice: 39900, down: 10000, sdc: 1000, monthly: 2490, months: 12 },
  accessories: [{ name: 'เคส', price: 590 }],
  gifts: { set: 3, codes: ['1050215010100011'] },
  payments: [{ method: 'qr', amount: 4000 }, { method: 'cc1', amount: 5668 }],
};
