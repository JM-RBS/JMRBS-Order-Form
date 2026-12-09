/** Run once from the Apps Script editor: creates the tabs and fills the seed data. Safe to re-run. */
function setupSheets() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(SHEETS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(SHEETS[name]);
      sh.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold').setBackground('#E2231A').setFontColor('#ffffff');
      sh.setFrozenRows(1);
    }
  });
  sheet_('Promoters').getRange('D:D').setNumberFormat('@');
  sheet_('Orders').getRange('J:J').setNumberFormat('@');
  seedIfEmpty_('Insurance', SEED_INSURANCE.map(function (r) { return [r.plan, r.term, r.type, r.min, r.max, r.price, '']; }));
  seedIfEmpty_('GiftSets', SEED_GIFTS.map(function (r) { return [r.set, "'" + r.code, r.name, r.samsungOnly ? 'Y' : '']; }));
  seedIfEmpty_('Settings', [['branchCode', '1480'], ['branchName', '1480 โรบินสันสุรินทร์ ชั้น 2'], ['counterPin', "'" + randomPin_()], ['retentionDays', 90]]);
  seedIfEmpty_('Promoters', [['p1', 'ตัวอย่าง (แก้ชื่อ)', 'Samsung', "'" + randomPin_(), 'N']]);
  seedIfEmpty_('Sales', [['ตัวอย่าง (แก้ชื่อ)', 'N']]);
  CacheService.getScriptCache().remove('config');
  SpreadsheetApp.getUi().alert('สร้างแท็บเรียบร้อย\n\n1) ใส่รายชื่อโปรโมเตอร์ / Sale (active = Y)\n2) ดู PIN เคาน์เตอร์ในแท็บ Settings\n3) รัน installTriggers() หนึ่งครั้ง\n4) Deploy → New deployment → Web app');
}

function seedIfEmpty_(name, rows) {
  var sh = sheet_(name);
  if (sh.getLastRow() > 1 || !rows.length) return;
  sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
}

function randomPin_() { return String(Math.floor(1000 + Math.random() * 9000)); }

/** Run once: daily cleanup at ~03:00 (Asia/Bangkok). */
function installTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dailyCleanup') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('dailyCleanup').timeBased().everyDays(1).atHour(3).create();
}

/** Deletes orders + signatures older than retentionDays (Settings, default 90). */
function dailyCleanup() {
  var n = getServer_().cleanup();
  console.log('removed ' + n + ' orders');
}
