// Builds site/data/th-address.json from jquery.Thailand.js raw_database.json (MIT, github.com/earthchie/jquery.Thailand.js)
// usage: node scripts/build-address.mjs /path/to/raw_database.json
import { readFileSync, writeFileSync } from 'node:fs';
const raw = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const rows = raw.map(r => [String(r.district).trim(), String(r.amphoe).trim(), String(r.province).trim(), String(r.zipcode)]);
rows.sort((a, b) => a[2].localeCompare(b[2], 'th') || a[1].localeCompare(b[1], 'th') || a[0].localeCompare(b[0], 'th'));
writeFileSync(new URL('../site/data/th-address.json', import.meta.url), JSON.stringify(rows));
console.log(rows.length, 'rows');
