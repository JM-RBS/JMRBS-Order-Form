/**
 * JMB Order Form — API (Google Apps Script web app bound to the Google Sheet).
 * Logic lives in Shared.gs (generated from site/js/core/*.js — do not edit by hand).
 */
var SHEETS = {
  Orders: ['id', 'no', 'status', 'version', 'createdAt', 'updatedAt', 'brandLink', 'promoter', 'customerName', 'phone', 'total', 'data'],
  Signatures: ['id', 'data'],
  Promoters: ['id', 'name', 'brand', 'pin', 'active'],
  Sales: ['name', 'active'],
  Insurance: ['plan', 'term', 'type', 'min', 'max', 'price', 'note'],
  GiftSets: ['set', 'code', 'name', 'samsungOnly'],
  Settings: ['key', 'value'],
};

function doGet() {
  return ContentService.createTextOutput('JMB Order API OK');
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { req = {}; }
  var res = getServer_().handle(req);
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

var server__ = null;
function getServer_() {
  if (!server__) server__ = createServer(sheetEnv_());
  return server__;
}

function sheet_(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('ไม่พบแท็บ ' + name + ' — รัน setupSheets() ก่อน');
  return sh;
}

function rows_(name) {
  var sh = sheet_(name);
  var n = sh.getLastRow();
  if (n < 2) return [];
  var head = SHEETS[name];
  return sh.getRange(2, 1, n - 1, head.length).getValues().map(function (r) {
    var o = {};
    head.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  });
}

function truthy_(v) { return v === true || /^(y|yes|true|1|ใช่)$/i.test(String(v).trim()); }

function rowIndex_(sh, id) {
  var f = sh.getRange('A:A').createTextFinder(String(id)).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}

function sheetEnv_() {
  var props = PropertiesService.getScriptProperties();
  var cache = CacheService.getScriptCache();
  var ordersCache = null;
  return {
    now: function () { return Date.now(); },
    lock: function (fn) {
      var lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try { ordersCache = null; return fn(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
    },
    props: {
      get: function (k) { return props.getProperty(k); },
      set: function (k, v) { props.setProperty(k, String(v)); },
      del: function (k) { props.deleteProperty(k); },
      keys: function (p) { return props.getKeys().filter(function (k) { return k.indexOf(p) === 0; }); },
    },
    orders: {
      all: function () {
        if (!ordersCache) ordersCache = rows_('Orders').filter(function (r) { return r.id; }).map(function (r) { return JSON.parse(r.data); });
        return ordersCache.map(function (o) { return JSON.parse(JSON.stringify(o)); });
      },
      get: function (id) {
        var sh = sheet_('Orders'), r = rowIndex_(sh, id);
        return r ? JSON.parse(sh.getRange(r, 12).getValue()) : null;
      },
      put: function (o) {
        var sh = sheet_('Orders'), r = rowIndex_(sh, o.id);
        var row = [o.id, o.no, o.status, o.version, new Date(o.createdAt), new Date(o.updatedAt), o.brandLink,
          o.promoter ? o.promoter.brand + ' – ' + o.promoter.name : '',
          [o.customer.title, o.customer.first, o.customer.last].join(' '), "'" + o.customer.phone,
          o.totals ? o.totals.total : '', JSON.stringify(o)];
        if (r) sh.getRange(r, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
        ordersCache = null;
      },
      remove: function (id) { var sh = sheet_('Orders'), r = rowIndex_(sh, id); if (r) sh.deleteRow(r); ordersCache = null; },
    },
    signatures: {
      get: function (id) { var sh = sheet_('Signatures'), r = rowIndex_(sh, id); return r ? sh.getRange(r, 2).getValue() : ''; },
      put: function (id, d) { if (String(d).length > 49000) throw new Error('ลายเซ็นใหญ่เกินไป'); sheet_('Signatures').appendRow([id, d]); },
      remove: function (id) { var sh = sheet_('Signatures'), r = rowIndex_(sh, id); if (r) sh.deleteRow(r); },
    },
    config: function () {
      var hit = cache.get('config');
      if (hit) return JSON.parse(hit);
      var s = {};
      rows_('Settings').forEach(function (r) { s[r.key] = String(r.value); });
      var cfg = {
        branch: { code: s.branchCode || '1480', name: s.branchName || '' },
        counterPin: s.counterPin, retentionDays: Number(s.retentionDays || 90),
        brands: ['Apple', 'Vivo', 'Samsung', 'Infinix', 'Xiaomi', 'Realme', 'AIS'],
        promoters: rows_('Promoters').filter(function (r) { return r.id && r.pin; }).map(function (r) {
          return { id: String(r.id), name: String(r.name), brand: String(r.brand), pin: String(r.pin), active: truthy_(r.active) };
        }),
        sales: rows_('Sales').filter(function (r) { return r.name && truthy_(r.active); }).map(function (r) { return String(r.name); }),
        insurance: rows_('Insurance').filter(function (r) { return r.plan; }).map(function (r) {
          return { plan: String(r.plan), term: String(r.term), type: String(r.type || ''), min: Number(r.min), max: Number(r.max), price: Number(r.price) };
        }),
        gifts: rows_('GiftSets').filter(function (r) { return r.code; }).map(function (r) {
          return { set: Number(r.set), code: String(r.code), name: String(r.name), samsungOnly: truthy_(r.samsungOnly) };
        }),
      };
      cache.put('config', JSON.stringify(cfg), 60);
      return cfg;
    },
    uuid: function () { return Utilities.getUuid(); },
    token: function () { return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); },
  };
}
