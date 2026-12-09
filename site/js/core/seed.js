// Seed data (public promotions) — copied into the Google Sheet by backend setupSheets().
// After setup, the Sheet is the source of truth. See docs/superpowers/specs/*-seed-data.md
const OPEN = 999999999;

// [plan, term, deviceType, min, max, price]
const raw = [];
const band = (plan, term, type, rows) => rows.forEach(([min, max, price]) => raw.push([plan, term, type, min, max, price]));

band('Mobile Care+', 'Plus 1 ปี', '', [[0, 15000, 599], [15001, 30000, 799], [30001, 50000, 1099], [50001, OPEN, 1399]]);
band('Mobile Care+', 'Plus + ขยายประกันเครื่อง 3 ปี', '', [[0, 15000, 799], [15001, 30000, 999], [30001, 50000, 1299], [50001, OPEN, 1599]]);
band('Mobile Care+', 'ขยายประกันเครื่อง 3 ปี', '', [[0, 30000, 399], [30001, OPEN, 499]]);

band('Ultra', '2 ปี', '', [[0, 15000, 1490], [15001, 30000, 2490], [30001, 50000, 2999], [50001, OPEN, 3999]]);
band('Ultra', '3 ปี', '', [[0, 15000, 2390], [15001, 30000, 3990], [30001, 50000, 4790], [50001, OPEN, 6390]]);

const extra = [[2000, 6000, 649, 1298], [6001, 10000, 949, 1898], [10001, 15000, 1399, 2798], [15001, 22000, 1999, 3998], [22001, 26000, 2299, 4598], [26001, 36000, 2899, 5798], [36001, 80000, 3999, 7998], [80001, 100000, 6199, 12398]];
band('Extra', '1 ปี', '', extra.map(r => [r[0], r[1], r[2]]));
band('Extra', '2 ปี', '', extra.map(r => [r[0], r[1], r[3]]));

band('Plus (RocketBoost)', '12 เดือน', '', [[0, 15000, 1200], [15001, 22000, 1600], [22001, 25000, 2000], [25001, 36000, 2400], [36001, 40000, 2800], [40001, 50000, 3200], [50001, 60000, 3600], [60001, 80000, 4000], [80001, 100000, 4400], [100001, OPEN, 5000]]);

band('iPlus', '24 เดือน', '', [[29001, 42000, 3490], [42001, 50000, 4490], [50001, 60000, 5490], [60001, 80000, 6490], [80001, 100000, 7490], [100001, OPEN, 8490]]);

const max = {
  Watch: [[0, 9999, 699, 1199], [10000, OPEN, 999, 1699]],
  Mobile: [[2699, 5990, 559, 999], [5991, 12990, 769, 1299], [12991, 29990, 1199, 2099], [29991, 62900, 2599, 4299], [62901, 100000, 4139, 7009]],
  'Z Flip': [[39900, 45900, 3399, 5299]],
  'Z Fold': [[67900, 85900, 5299, 8899]],
  Tablet: [[5490, 5990, 619, 1099], [5991, 15990, 849, 1429], [15991, 27900, 1319, 2309], [27901, 59900, 2859, 4729]],
};
for (const [type, rows] of Object.entries(max)) {
  band('Care MAX', '1 ปี', type, rows.map(r => [r[0], r[1], r[2]]));
  band('Care MAX', '2 ปี', type, rows.map(r => [r[0], r[1], r[3]]));
}

band('SG Shield', '1 ปี', '', [[2000, 6000, 300], [6001, 8000, 350], [8001, 10000, 400], [10001, 12000, 500], [12001, 15000, 600], [15001, 18000, 750], [18001, 21000, 900], [21001, 22000, 1000], [22001, 23000, 1100], [23001, 25000, 1150], [25001, 27000, 1250], [27001, 30000, 1350], [30001, 33000, 1500], [33001, 50000, 1650], [50001, 60000, 2500], [60001, 100000, 3000]]);

const gadget = [[2000, 5000, 399], [5001, 15000, 699], [15001, 30000, 1499], [30001, 45000, 2499], [45001, 60000, 3499], [60001, 75000, 4499], [75001, 90000, 5499], [90001, 105000, 6499], [105001, 120000, 7499], [120001, 135000, 8499]];
band('Gadget Care', '12 เดือน', '', gadget);
band('Gadget Care', '24 เดือน', '', gadget.map(([a, b, p]) => [a, b, p * 2]));
band('Gadget Care', '36 เดือน', '', gadget.map(([a, b, p]) => [a, b, p * 3]));

export const INSURANCE_ROWS = raw.map(([plan, term, type, min, max, price]) => ({ plan, term, type, min, max, price }));

// Gift catalogue: [code, name, samsungOnly, sets]
const GIFT = [
  ['1050064315815417', 'USB to Type-C Cable (Commy)', 0, [1, 5, 6]],
  ['1050064315815418', 'Type-C USB Cable (Commy)', 0, [1, 5, 6]],
  ['1050064315815419', 'Micro USB Cable (Commy)', 0, [1, 5, 6]],
  ['1050215010100014', 'Premium Gift set 5 in 1', 0, [1, 5, 6]],
  ['1050000010100041', 'หน้ากาก (Premium)', 0, [1, 5, 6]],
  ['1050904510100007', 'ซองกันน้ำ (Special)', 0, [1, 2, 3, 4, 5, 6]],
  ['1050582810100004', 'Charging Cable 3 in 1 (Special)', 0, [1, 2, 3, 4, 5, 6]],
  ['1050215010100035', 'พัดลมขนาดเล็ก (Special)', 0, [2, 3, 4, 5, 6]],
  ['1050754610100005', 'Wireless Speaker Mini (Special)', 0, [2, 3, 4, 5, 6]],
  ['1050676200000004', 'แก้วน้ำ Jaybird (Special)', 0, [2, 3, 4, 5, 6]],
  ['1050215010100003', 'True Wireless (Special)', 0, [2, 3, 4, 5, 6]],
  ['1050676210100020', 'Adapter Fast Charge 20W Type-C+USB-A (Special)', 1, [2, 3, 4, 5, 6]],
  ['1050582810100002', 'Adapter 25W (Special)', 1, [2, 3, 4]],
  ['1050215010100011', 'Power Bank Jaybird 10000 mAh', 0, [3, 4, 5, 6]],
  ['1050676210100002', 'Body Scale (Special)', 0, [3, 4, 5, 6]],
  ['1050064315815420', 'Charger and Car Charger with 3-in-1 USB Cable (Commy)', 0, [3, 4, 5, 6]],
  ['1056679310100001', 'ผ้าห่ม (Special)', 0, [3, 4, 5, 6]],
  ['1050582800000001', 'Lamp (Special)', 0, [4, 5, 6]],
  ['1050215010100025', 'Wireless Speaker (Special)', 0, [4, 5, 6]],
  ['1050582810100001', 'หม้อเอนกประสงค์ (Special)', 0, [4, 5, 6]],
  ['1057040110100001', 'กระเป๋าเดินทาง (Special)', 0, [4, 5, 6]],
  ['1050676212900001', 'เครื่องดูดฝุ่น (Special)', 0, [5, 6]],
  ['1050215010100023', 'Wireless Speaker Jumbo', 0, [5, 6]],
  ['1050582810100003', 'Adapter 45W (Special)', 1, [5, 6]],
  ['1050904110100003', 'Premium Pando Camera 360 (FAN)', 0, [6]],
  ['1050904110100005', 'Pando Smart Camera', 0, [6]],
  ['1050029610100010', 'TP-LINK TAPO Home Security Wi-Fi Camera', 0, [6]],
  ['1050676210100018', 'พัดลมขนาดใหญ่ (Special)', 0, [6]],
  ['1050904510100004', 'BOOSTER Pokket Mini X Massage Gun (FULL) 2990', 0, [6]],
];
// One row per (set, item) so the Sheet can be edited per set.
export const GIFT_ROWS = [];
for (let s = 1; s <= 6; s++) for (const [code, name, so, sets] of GIFT) if (sets.includes(s)) GIFT_ROWS.push({ set: s, code, name, samsungOnly: !!so });

export const BRANDS = ['Apple', 'Vivo', 'Samsung', 'Infinix', 'Xiaomi', 'Realme', 'AIS'];
export const DEVICE_BRANDS = ['Apple', 'Samsung', 'Vivo', 'Infinix', 'Xiaomi', 'Realme', 'OPPO', 'HONOR', 'อื่นๆ'];
export const DEVICE_TYPES = ['Mobile', 'Z Flip', 'Z Fold', 'Tablet', 'Watch'];
