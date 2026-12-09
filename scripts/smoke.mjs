// Browser smoke test in demo mode: every page at phone / tablet / PC width,
// no horizontal scroll and no console errors. Usage: npm run smoke
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('../site/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(ROOT, path.endsWith('/') ? path + 'index.html' : path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html; charset=utf-8' }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}/`;

const PAGES = [['ลูกค้า (QR กลาง)', '?mock=1'], ['ลูกค้า (QR Samsung)', '?mock=1&brand=Samsung'], ['โปรโมเตอร์', '?mock=1&view=promoter'], ['เคาน์เตอร์', '?mock=1&view=counter']];
const WIDTHS = [360, 768, 1280];
const browser = await chromium.launch();
let failed = 0;
for (const w of WIDTHS) {
  for (const [name, q] of PAGES) {
    const page = await browser.newPage({ viewport: { width: w, height: 800 } });
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    page.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await page.goto(base + q); await page.waitForTimeout(700);
    const hscroll = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    const ok = !hscroll && !errs.length;
    if (!ok) failed++;
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${w}px ${name}${hscroll ? ' — เลื่อนแนวนอนได้' : ''}${errs.length ? ' — ' + errs.join(' | ') : ''}`);
    await page.close();
  }
}
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
