import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validThaiId, validPhone, validEmail, paymentCheck, formatBaht, parseNum } from '../site/js/core/validate.js';

test('thai id checksum', () => {
  assert.equal(validThaiId('1101700207030'), true);
  assert.equal(validThaiId('1-1017-00207-03-0'), true);
  assert.equal(validThaiId('1101700207031'), false);
  assert.equal(validThaiId('12345'), false);
});
test('phone / email', () => {
  assert.equal(validPhone('081-234-5678'), true);
  assert.equal(validPhone('81234567'), false);
  assert.equal(validEmail('a@gmail.com'), true);
  assert.equal(validEmail('a@'), false);
});
test('payment check', () => {
  assert.deepEqual(paymentCheck([{ amount: 4000 }, { amount: 5668 }], 9668), { paid: 9668, diff: 0 });
  assert.equal(paymentCheck([{ amount: 100 }], 300).diff, 200);
});
test('format / parse', () => {
  assert.equal(formatBaht(9668), '9,668');
  assert.equal(parseNum('39,900'), 39900);
  assert.equal(parseNum(''), 0);
});
