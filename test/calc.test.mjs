import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeTotals } from '../site/js/core/calc.js';

const fin = (o) => computeTotals({ price: 0, aisDiscount: 0, aisAdvance: 0, finance: 'KBJ', down: 0, sdc: 0, accessories: [], insurance: null, ...o });

test('example A: finance, discount within down payment', () => {
  const r = fin({ down: 10000, sdc: 1000, aisDiscount: 7000, aisAdvance: 1798, accessories: [{ price: 590 }], insurance: { price: 1650, payBy: 'cash' } });
  assert.equal(r.vat, 490); assert.equal(r.adp, 7000); assert.equal(r.adp1, 0);
  assert.equal(r.downRemain, 2000); assert.equal(r.total, 6528); assert.equal(r.error, null);
});

test('example B: discount exceeds down payment -> ADP1 taken from accessories', () => {
  const r = fin({ down: 3000, aisDiscount: 7000, aisAdvance: 1798, accessories: [{ price: 5000 }], insurance: { price: 1650, payBy: 'cash' } });
  assert.equal(r.adp, 3000); assert.equal(r.adp1, 4000); assert.equal(r.accNet, 1000); assert.equal(r.total, 4938);
});

test('ADP1 larger than accessories is an error', () => {
  const r = fin({ down: 3000, aisDiscount: 7000, accessories: [{ price: 500 }] });
  assert.equal(r.error, 'ต้องซื้ออุปกรณ์เสริมอย่างน้อย 4,000 ฿');
});

test('SDC larger than down payment does not go negative', () => {
  const r = fin({ down: 1000, sdc: 3000, aisDiscount: 0 });
  assert.equal(r.afterSdc, 0); assert.equal(r.total, 0);
});

test('insurance paid by installment is excluded from today', () => {
  const r = fin({ down: 5000, insurance: { price: 750, payBy: 'installment' } });
  assert.equal(r.insCash, 0); assert.equal(r.total, 5000);
});

test('gadget care is cash and not counted against ADP1', () => {
  const r = fin({ down: 0, aisDiscount: 1000, accessories: [{ price: 1000, gadgetCare: 399 }] });
  assert.equal(r.adp1, 1000); assert.equal(r.accNet, 0); assert.equal(r.total, 70 + 399);
});

test('cash sale: no VAT, no ADP', () => {
  const r = computeTotals({ price: 39900, aisDiscount: 5000, aisAdvance: 1798, finance: 'none', accessories: [{ price: 590 }], insurance: { price: 4790, payBy: 'cash' } });
  assert.equal(r.vat, 0); assert.equal(r.adp, 0); assert.equal(r.total, 42078);
});
