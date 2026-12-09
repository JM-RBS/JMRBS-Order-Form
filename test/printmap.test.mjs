import { test } from 'node:test';
import assert from 'node:assert/strict';
import { printItems, aisRow, giftTicks, paymentPrint } from '../site/js/core/printmap.js';

test('AIS row mapping (spec §12)', () => {
  assert.equal(aisRow({ type: 'new', promo: 'Hot Deal' }), 0);
  assert.equal(aisRow({ type: 'p2p', promo: 'Hot Deal' }), 0);
  assert.equal(aisRow({ type: 'new', promo: 'AIS Handset Discount' }), 1);
  assert.equal(aisRow({ type: 'mnp', promo: 'MOC Super KHUM' }), 2);
  assert.equal(aisRow({ type: 'mnp', promo: 'MOC SharePlan' }), 3);
  assert.equal(aisRow({ type: 'p2p', promo: 'AIS Handset Discount' }), 4);
  assert.equal(aisRow({ type: 'bb' }), 5);
  assert.equal(aisRow({ type: 'none' }), -1);
});

test('gift ticks and leftovers go to note', () => {
  const g = giftTicks({ set: 4, codes: ['1050215010100011', '1056679310100001', '1050582810100001'] }, x => ({ '1056679310100001': 'ผ้าห่ม (Special)', '1050582810100001': 'หม้อเอนกประสงค์ (Special)' })[x]);
  assert.deepEqual(g.ticks, ['pb']);
  assert.equal(g.note, 'Set 4: ผ้าห่ม, หม้อเอนกประสงค์');
});

test('payments: 0% AIS -> JMB, 0% Sup -> Sub, card -> note', () => {
  const p = paymentPrint([{ method: 'qr', amount: 4000 }, { method: 'zais', amount: 1000 }, { method: 'zsup', amount: 500 }, { method: 'cc1', amount: 5668 }], { adp: 7000, adp1: 0 }, 1000);
  assert.equal(p.boxes.qr, '4,000');
  assert.equal(p.boxes.jmb, '0% AIS 1,000');
  assert.equal(p.boxes.sub, '500');
  assert.equal(p.note, 'บัตรเครดิต1 5,668 · ADP 7,000 · SDC 1,000');
});

test('insurance goes to the box matching its term', () => {
  const base = { customer: { title: 'นาย', first: 'ก', last: 'ข', jpoint: { collect: true }, tax: { issue: false }, answers: {} }, sale: { finance: { code: 'none' }, ais: { type: 'none' }, accessories: [], gifts: { codes: [] }, payments: [] }, totals: { total: 0 } };
  const txt = (o) => printItems(o).texts.map(t => t.text);
  assert.ok(txt({ ...base, sale: { ...base.sale, insurance: { plan: 'Ultra', term: '3 ปี', price: 4790, payBy: 'cash' } } }).includes('Ultra 4,790'));
  const items = printItems({ ...base, sale: { ...base.sale, insurance: { plan: 'iPlus', term: '24 เดือน', price: 3490, payBy: 'cash' } } });
  assert.equal(items.texts.find(t => t.text === 'iPlus 3,490').key, 'mbcX');
});
