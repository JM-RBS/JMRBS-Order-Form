import { test } from 'node:test';
import assert from 'node:assert/strict';
import { insurancePrice, eligiblePlans, gadgetCarePrice, PLAN_META } from '../site/js/core/insurance.js';
import { INSURANCE_ROWS as R } from '../site/js/core/seed.js';

test('Ultra 3 ปี at 39,900 = 4,790', () => {
  assert.equal(insurancePrice('Ultra', '3 ปี', 39900, '', R).price, 4790);
});
test('band edges', () => {
  assert.equal(insurancePrice('Mobile Care+', 'Plus 1 ปี', 15000, '', R).price, 599);
  assert.equal(insurancePrice('Mobile Care+', 'Plus 1 ปี', 15001, '', R).price, 799);
  assert.equal(insurancePrice('Care MAX', '1 ปี', 29990, 'Mobile', R).price, 1199);
  assert.equal(insurancePrice('Care MAX', '1 ปี', 29991, 'Mobile', R).price, 2599);
});
test('MAX uses device type', () => {
  assert.equal(insurancePrice('Care MAX', '1 ปี', 42900, 'Z Flip', R).price, 3399);
  assert.equal(insurancePrice('Care MAX', '1 ปี', 42900, 'Watch', R).price, 999);
});
test('outside all bands -> null', () => {
  assert.equal(insurancePrice('iPlus', '24 เดือน', 28000, '', R), null);
  assert.equal(insurancePrice('Extra', '1 ปี', 150000, '', R), null);
});
const names = (ctx) => [...new Set(eligiblePlans(ctx, R).map(p => p.plan))];
test('eligibility by brand and finance', () => {
  assert.deepEqual(names({ brand: 'Samsung', deviceType: 'Mobile', finance: 'none', price: 39900 }), ['Mobile Care+', 'Ultra', 'Extra', 'Care MAX']);
  assert.deepEqual(names({ brand: 'Apple', finance: 'RB', price: 39900 }), ['Mobile Care+', 'Ultra', 'Extra', 'Plus (RocketBoost)', 'iPlus']);
  assert.deepEqual(names({ brand: 'Apple', finance: 'none', price: 25000 }), ['Mobile Care+', 'Ultra', 'Extra']);
  assert.deepEqual(names({ brand: 'Vivo', finance: 'SG', price: 16999 }), ['Mobile Care+', 'Ultra', 'Extra', 'SG Shield']);
  assert.deepEqual(names({ brand: 'Vivo', finance: 'KBJ', price: 16999 }), ['Mobile Care+', 'Ultra', 'Extra']);
});
test('pay choice only for SG Shield and RocketBoost', () => {
  assert.equal(PLAN_META['SG Shield'].payChoice, true);
  assert.equal(PLAN_META['Plus (RocketBoost)'].payChoice, true);
  assert.equal(PLAN_META['Ultra'].payChoice, false);
});
test('gadget care', () => {
  assert.equal(gadgetCarePrice('24 เดือน', 5000, R), 798);
  assert.equal(gadgetCarePrice('12 เดือน', 1500, R), null);
});
