// Shared API logic. Runs in three places with different storage adapters:
//   - Google Apps Script (backend/Shared.gs is a generated copy — run `npm run sync`)
//   - the browser mock API (?mock=1)
//   - Node tests
// Keep it dependency-free apart from the core modules concatenated before it.
import { computeTotals } from './calc.js';
import { insurancePrice, gadgetCarePrice, eligiblePlans } from './insurance.js';
import { paymentCheck, validPhone, validEmail } from './validate.js';

export const TOKEN_HOURS = 14;
const FAIL_LIMIT = 5, FAIL_WINDOW_MS = 10 * 60 * 1000;

function fail(error, code) { return { ok: false, error: error, code: code || 'INVALID' }; }

/** Visibility of an order to a logged-in user. */
export function canSee(user, order) {
  if (user.role === 'counter') return true;
  if (order.promoter && order.promoter.id === user.id) return true;
  return order.status === 'waiting' && !order.promoter && (!order.brandLink || order.brandLink === user.brand);
}

/** Business-day stamp in Asia/Bangkok (UTC+7, no DST). */
export function bangkokParts(ms) {
  const d = new Date(ms + 7 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return { ymd: '' + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()), date: p(d.getUTCDate()) + '/' + p(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear() };
}

/** Turn a saved sale into calculator input, pricing insurance/gadget care from the table. */
export function saleToCalc(sale, rows) {
  const s = sale || {};
  const fin = s.finance || { code: 'none' };
  const isFin = fin.code && fin.code !== 'none';
  const ais = s.ais && s.ais.type !== 'none' ? s.ais : null;
  let insurance = null;
  if (s.insurance) {
    const p = insurancePrice(s.insurance.plan, s.insurance.term, s.price, s.deviceType, rows);
    insurance = { price: p ? p.price : 0, payBy: s.insurance.payBy === 'installment' ? 'installment' : 'cash', valid: !!p };
  }
  const accessories = (s.accessories || []).map(function (a) {
    const gc = a && a.gadgetTerm ? gadgetCarePrice(a.gadgetTerm, Number(a.price) || 0, rows) : 0;
    return { price: Number(a && a.price) || 0, gadgetCare: gc || 0 };
  });
  return {
    price: Number(s.price) || 0,
    aisDiscount: ais ? Number(ais.discount) || 0 : 0,
    aisAdvance: ais ? Number(ais.advance) || 0 : 0,
    finance: isFin ? fin.code : 'none',
    down: isFin ? Number(fin.down) || 0 : 0,
    sdc: isFin ? Number(fin.sdc) || 0 : 0,
    accessories: accessories,
    insurance: insurance,
  };
}

/** Problems that block sending to the counter (spec §7–10). */
export function saleProblems(sale, rows) {
  const s = sale || {}, out = [];
  if (!s.salesName) out.push('เลือก Sale');
  if (!s.deviceBrand) out.push('เลือกยี่ห้อเครื่อง');
  if (!s.model) out.push('กรอกรุ่นที่ขาย');
  if (!s.color) out.push('กรอกสี');
  if (!(Number(s.price) > 0)) out.push('กรอกราคาเครื่อง');
  const input = saleToCalc(s, rows);
  if (s.insurance) {
    const ok = eligiblePlans({ brand: s.deviceBrand, deviceType: s.deviceType, finance: input.finance, price: input.price }, rows)
      .some(function (p) { return p.plan === s.insurance.plan && p.term === s.insurance.term; });
    if (!ok) out.push('แผนประกันไม่ตรงเงื่อนไข');
  }
  if (input.finance !== 'none' && !(Number(s.finance.down) >= 0 && String(s.finance.down) !== '')) out.push('กรอกเงินดาวน์');
  if (s.ais && s.ais.type && s.ais.type !== 'none' && s.ais.type !== 'bb' && !s.ais.promo) out.push('เลือกโปร AIS');
  const t = computeTotals(input);
  if (t.error) out.push(t.error);
  const pc = paymentCheck(s.payments || [], t.total);
  if (pc.diff !== 0) out.push(pc.diff > 0 ? 'ยอดชำระยังขาด ' + pc.diff.toLocaleString('en-US') + ' ฿' : 'ยอดชำระเกิน ' + (-pc.diff).toLocaleString('en-US') + ' ฿');
  return { problems: out, totals: t };
}

function customerProblems(c) {
  const out = [];
  if (!c || !c.title || !c.first) out.push('กรอกชื่อ');
  if (!c || !validPhone(c.phone)) out.push('เบอร์โทรไม่ถูกต้อง');
  if (!c || !validEmail(c.email)) out.push('อีเมลไม่ถูกต้อง');
  if (!c || !c.jpoint || typeof c.jpoint.collect !== 'boolean') out.push('เลือก J Point');
  if (!c || !c.tax || typeof c.tax.issue !== 'boolean') out.push('เลือกใบกำกับภาษี');
  if (!c || !c.answers || !c.answers.q1 || !c.answers.q2 || !c.answers.q3) out.push('ตอบคำถามให้ครบ');
  if (!c || c.pdpa !== true) out.push('ยินยอม PDPA');
  return out;
}

/**
 * env = { now(), lock(fn), props:{get(k),set(k,v),del(k),keys(prefix)}, orders:{all(),get(id),put(o),remove(id)},
 *         signatures:{get(id),put(id,d),remove(id)}, config(), uuid(), token() }
 */
export function createServer(env) {
  function bump() {
    const v = Number(env.props.get('version') || 0) + 1;
    env.props.set('version', String(v));
    return v;
  }
  function epoch() { return env.props.get('epoch') || '1'; }
  function auth(token) {
    if (!token) return null;
    const raw = env.props.get('tok:' + token);
    if (!raw) return null;
    const u = JSON.parse(raw);
    if (u.exp < env.now()) { env.props.del('tok:' + token); return null; }
    return u;
  }
  function publicOrder(o) {
    const c = Object.assign({}, o);
    delete c.signature;
    return c;
  }
  function mutate(id, version, user, fn) {
    return env.lock(function () {
      const o = env.orders.get(id);
      if (!o) return fail('ไม่พบออเดอร์นี้ (อาจถูกลบแล้ว)', 'NOTFOUND');
      if (!canSee(user, o)) return fail('ออเดอร์นี้มีคนรับแล้ว', 'CONFLICT');
      if (version != null && o.version !== version) return fail('ออเดอร์นี้มีการแก้ไขจากเครื่องอื่น กรุณาโหลดใหม่', 'CONFLICT');
      const res = fn(o);
      if (res && res.ok === false) return res;
      o.version = bump();
      o.updatedAt = env.now();
      env.orders.put(o);
      return { ok: true, order: publicOrder(o) };
    });
  }

  const actions = {
    getConfig: function () {
      const c = env.config();
      return { ok: true, branch: c.branch, sales: c.sales, insurance: c.insurance, gifts: c.gifts, brands: c.brands };
    },

    submitCustomer: function (req) {
      const c = req.customer;
      const p = customerProblems(c);
      if (p.length) return fail(p.join(', '));
      if (!req.signature || String(req.signature).indexOf('data:image/') !== 0) return fail('กรุณาเซ็นชื่อ');
      return env.lock(function () {
        const now = env.now(), day = bangkokParts(now);
        const seq = Number(env.props.get('seq:' + day.ymd) || 0) + 1;
        env.props.set('seq:' + day.ymd, String(seq));
        const cfg = env.config();
        const o = {
          id: env.uuid(), no: cfg.branch.code + '-' + day.ymd + '-' + String(seq).padStart(3, '0'),
          status: 'waiting', version: bump(), createdAt: now, updatedAt: now, dateText: day.date,
          brandLink: req.brandLink || '', promoter: null, customer: c, sale: null, totals: null, returnNote: '',
        };
        env.orders.put(o);
        env.signatures.put(o.id, req.signature);
        return { ok: true, id: o.id, no: o.no, version: o.version };
      });
    },

    login: function (req) {
      const key = 'fail:' + req.role;
      const f = JSON.parse(env.props.get(key) || '{"n":0,"t":0}');
      if (f.n >= FAIL_LIMIT && env.now() - f.t < FAIL_WINDOW_MS) return fail('ใส่รหัสผิดหลายครั้ง กรุณารอ 10 นาที', 'LOCKED');
      const cfg = env.config();
      let user = null;
      if (req.role === 'counter' && String(req.pin) === String(cfg.counterPin)) user = { role: 'counter', id: 'counter', name: 'เคาน์เตอร์', brand: '' };
      if (req.role === 'promoter') {
        const p = cfg.promoters.filter(function (x) { return x.active && String(x.pin) === String(req.pin); })[0];
        if (p) user = { role: 'promoter', id: p.id, name: p.name, brand: p.brand };
      }
      if (!user) {
        env.props.set(key, JSON.stringify({ n: (env.now() - f.t < FAIL_WINDOW_MS ? f.n : 0) + 1, t: env.now() }));
        return fail('รหัสไม่ถูกต้อง', 'AUTH');
      }
      env.props.del(key);
      const token = env.token();
      user.exp = env.now() + TOKEN_HOURS * 3600 * 1000;
      env.props.set('tok:' + token, JSON.stringify(user));
      return { ok: true, token: token, user: user };
    },

    poll: function (req, user) {
      const ver = Number(env.props.get('version') || 0), ep = epoch();
      const reset = String(req.epoch || '') !== ep;
      const since = reset ? 0 : Number(req.since) || 0;
      if (ver <= since) return { ok: true, version: ver, epoch: ep, reset: false, orders: [] };
      const out = [];
      env.orders.all().forEach(function (o) {
        if (o.version <= since) return;
        if (canSee(user, o)) out.push(publicOrder(o));
        else if (since) out.push({ id: o.id, gone: true });
      });
      return { ok: true, version: ver, epoch: ep, reset: reset, orders: out };
    },

    getSignature: function (req, user) {
      const o = env.orders.get(req.id);
      if (!o || !canSee(user, o)) return fail('ไม่พบออเดอร์', 'NOTFOUND');
      return { ok: true, id: o.id, signature: env.signatures.get(o.id) || '' };
    },

    claim: function (req, user) {
      if (user.role !== 'promoter') return fail('เฉพาะโปรโมเตอร์', 'AUTH');
      return mutate(req.id, req.version, user, function (o) {
        if (o.promoter && o.promoter.id !== user.id) return fail('ออเดอร์นี้มีคนรับแล้ว', 'CONFLICT');
        o.promoter = { id: user.id, name: user.name, brand: user.brand };
        if (o.status === 'waiting') o.status = 'filling';
      });
    },

    saveSale: function (req, user) {
      if (user.role !== 'promoter') return fail('เฉพาะโปรโมเตอร์', 'AUTH');
      return mutate(req.id, req.version, user, function (o) {
        if (!o.promoter || o.promoter.id !== user.id) return fail('กรุณารับออเดอร์ก่อน', 'CONFLICT');
        if (o.status !== 'filling') return fail('ออเดอร์นี้ส่งเคาน์เตอร์แล้ว', 'CONFLICT');
        const chk = saleProblems(req.sale, env.config().insurance);
        if (req.submit && chk.problems.length) return fail(chk.problems.join(', '));
        o.sale = req.sale;
        o.totals = chk.totals;
        if (req.submit) { o.status = 'submitted'; o.submittedAt = env.now(); o.returnNote = ''; }
      });
    },

    editCustomer: function (req, user) {
      return mutate(req.id, req.version, user, function (o) {
        if (user.role === 'promoter' && (!o.promoter || o.promoter.id !== user.id)) return fail('กรุณารับออเดอร์ก่อน', 'CONFLICT');
        const p = customerProblems(req.customer);
        if (p.length) return fail(p.join(', '));
        o.customer = req.customer;
      });
    },

    setStatus: function (req, user) {
      if (user.role !== 'counter') return fail('เฉพาะเคาน์เตอร์', 'AUTH');
      return mutate(req.id, req.version, user, function (o) {
        if (req.status === 'printed') {
          if (o.status !== 'submitted' && o.status !== 'printed') return fail('ออเดอร์ยังไม่ส่งเคาน์เตอร์');
          o.status = 'printed'; o.printedAt = env.now();
        } else if (req.status === 'returned') {
          if (!o.promoter) return fail('ยังไม่มีโปรโมเตอร์รับ');
          o.status = 'filling'; o.returnNote = String(req.note || '');
        } else return fail('สถานะไม่ถูกต้อง');
      });
    },
  };
  const PUBLIC = { getConfig: 1, submitCustomer: 1, login: 1 };

  function handle(req) {
    try {
      const fn = actions[req && req.action];
      if (!fn) return fail('unknown action');
      if (PUBLIC[req.action]) return fn(req);
      const user = auth(req.token);
      if (!user) return fail('กรุณาเข้าสู่ระบบใหม่', 'AUTH');
      return fn(req, user);
    } catch (e) {
      return fail('เกิดข้อผิดพลาด: ' + (e && e.message ? e.message : e), 'ERROR');
    }
  }

  /** Daily job: drop orders older than retention, expired tokens and old counters. */
  function cleanup() {
    return env.lock(function () {
      const days = Number(env.config().retentionDays || 90);
      const cutoff = env.now() - days * 86400000;
      let removed = 0;
      env.orders.all().forEach(function (o) {
        if (o.createdAt < cutoff) { env.orders.remove(o.id); env.signatures.remove(o.id); removed++; }
      });
      const today = bangkokParts(env.now()).ymd;
      env.props.keys('tok:').forEach(function (k) { const u = JSON.parse(env.props.get(k) || '{}'); if (!u.exp || u.exp < env.now()) env.props.del(k); });
      env.props.keys('seq:').forEach(function (k) { if (k.slice(4) < today) env.props.del(k); });
      if (removed) { env.props.set('epoch', String(Number(epoch()) + 1)); bump(); }
      return removed;
    });
  }

  return { handle: handle, cleanup: cleanup };
}
