import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchAddress } from '../site/js/address.js';
const rows = JSON.parse(readFileSync('site/data/th-address.json', 'utf8'));

test('zip code search', () => {
  const r = searchAddress('32000', rows);
  assert.ok(r.length > 0 && r.every(x => x[3] === '32000'));
  assert.ok(r.some(x => x[0] === 'ในเมือง' && x[1] === 'เมืองสุรินทร์' && x[2] === 'สุรินทร์'));
});
test('Bangkok 10200 returns Phra Nakhon area', () => {
  assert.ok(searchAddress('10200', rows).some(x => x[1] === 'พระนคร' && x[2] === 'กรุงเทพมหานคร'));
});
test('text search with prefix and multiple tokens', () => {
  assert.ok(searchAddress('ต.ในเมือง สุรินทร์', rows).some(x => x[2] === 'สุรินทร์' && x[0] === 'ในเมือง'));
  assert.equal(searchAddress('', rows).length, 0);
});
