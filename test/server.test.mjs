import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../site/js/core/server.js';
import { createMemoryEnv } from '../site/js/core/memoryEnv.js';
import { CONFIG, CUSTOMER, SALE } from './fixtures.mjs';

const SIG = 'data:image/png;base64,AAAA';
function setup(clock = { t: Date.UTC(2026, 11, 9, 3, 0) }) {
  const env = createMemoryEnv(CONFIG, { now: () => clock.t });
  const s = createServer(env);
  const call = (action, body = {}) => s.handle({ action, ...body });
  const login = (role, pin) => call('login', { role, pin }).token;
  return { s, call, login, clock };
}

test('submit creates a numbered waiting order', () => {
  const { call } = setup();
  const r = call('submitCustomer', { brandLink: 'Samsung', customer: CUSTOMER, signature: SIG });
  assert.equal(r.ok, true);
  assert.equal(r.no, '1480-20261209-001');
  assert.equal(call('submitCustomer', { customer: CUSTOMER, signature: SIG }).no, '1480-20261209-002');
});

test('customer validation', () => {
  const { call } = setup();
  const r = call('submitCustomer', { customer: { ...CUSTOMER, phone: '123' }, signature: SIG });
  assert.equal(r.ok, false); assert.match(r.error, /เบอร์โทร/);
  assert.equal(call('submitCustomer', { customer: CUSTOMER }).ok, false);
});

test('brand visibility and claim conflict between two promoters', () => {
  const { call, login } = setup();
  const { id } = call('submitCustomer', { brandLink: 'Samsung', customer: CUSTOMER, signature: SIG });
  const a = login('promoter', '1111'), b = login('promoter', '2222'), v = login('promoter', '3333');
  assert.equal(call('poll', { token: v, since: 0, epoch: '1' }).orders.length, 0);
  const pa = call('poll', { token: a, since: 0, epoch: '1' });
  const pb = call('poll', { token: b, since: 0, epoch: '1' });
  assert.equal(pa.orders.length, 1);
  const ver = pa.orders[0].version;
  assert.equal(call('claim', { token: a, id, version: ver }).ok, true);
  const second = call('claim', { token: b, id, version: ver });
  assert.equal(second.ok, false); assert.equal(second.code, 'CONFLICT');
  const later = call('poll', { token: b, since: pb.version, epoch: '1' });
  assert.deepEqual(later.orders, [{ id, gone: true }]);
});

test('poll returns nothing when unchanged', () => {
  const { call, login } = setup();
  const t = login('counter', '9999');
  const p = call('poll', { token: t, since: 0, epoch: '1' });
  assert.deepEqual(call('poll', { token: t, since: p.version, epoch: '1' }).orders, []);
});

test('sale submit requires balanced payment, then counter prints', () => {
  const { call, login } = setup();
  const { id } = call('submitCustomer', { brandLink: 'Samsung', customer: CUSTOMER, signature: SIG });
  const a = login('promoter', '1111');
  let o = call('claim', { token: a, id, version: 1 }).order;
  const bad = call('saveSale', { token: a, id, version: o.version, sale: { ...SALE, payments: [{ method: 'qr', amount: 100 }] }, submit: true });
  assert.equal(bad.ok, false); assert.match(bad.error, /ยอดชำระยังขาด 9,568/);
  const good = call('saveSale', { token: a, id, version: o.version, sale: SALE, submit: true });
  assert.equal(good.ok, true); assert.equal(good.order.status, 'submitted'); assert.equal(good.order.totals.total, 9668);
  const c = login('counter', '9999');
  const sig = call('getSignature', { token: c, id });
  assert.equal(sig.signature, SIG);
  const pr = call('setStatus', { token: c, id, version: good.order.version, status: 'printed' });
  assert.equal(pr.order.status, 'printed');
  const back = call('setStatus', { token: c, id, version: pr.order.version, status: 'returned', note: 'สีผิด' });
  assert.equal(back.order.status, 'filling'); assert.equal(back.order.returnNote, 'สีผิด');
});

test('server rejects insurance plan that does not qualify', () => {
  const { call, login } = setup();
  const { id } = call('submitCustomer', { customer: CUSTOMER, signature: SIG });
  const a = login('promoter', '1111');
  const o = call('claim', { token: a, id, version: 1 }).order;
  const r = call('saveSale', { token: a, id, version: o.version, sale: { ...SALE, insurance: { plan: 'SG Shield', term: '1 ปี', payBy: 'cash' } }, submit: true });
  assert.match(r.error, /แผนประกันไม่ตรงเงื่อนไข/);
});

test('lockout after 5 wrong PINs', () => {
  const { call } = setup();
  for (let i = 0; i < 5; i++) assert.equal(call('login', { role: 'promoter', pin: '0000' }).code, 'AUTH');
  assert.equal(call('login', { role: 'promoter', pin: '1111' }).code, 'LOCKED');
});

test('cleanup removes orders older than 90 days and bumps epoch', () => {
  const env = setup();
  env.call('submitCustomer', { customer: CUSTOMER, signature: SIG });
  env.clock.t += 91 * 86400000;
  assert.equal(env.s.cleanup(), 1);
  const t = env.login('counter', '9999');
  const p = env.call('poll', { token: t, since: 5, epoch: '1' });
  assert.equal(p.reset, true); assert.equal(p.epoch, '2'); assert.equal(p.orders.length, 0);
});

test('expired token', () => {
  const env = setup();
  const t = env.login('counter', '9999');
  env.clock.t += 15 * 3600000;
  assert.equal(env.call('poll', { token: t }).code, 'AUTH');
});
