import { printItems, RIGHT_OFFSET } from './core/printmap.js';

const PT = 4 / 3; // px per pt

/** Render orders two per A4 sheet into container (must be attached to the DOM). */
export function renderSheets(orders, container, opts = {}) {
  container.innerHTML = '';
  for (let i = 0; i < orders.length; i += 2) {
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    [orders[i], orders[i + 1]].forEach((o, side) => o && drawOrder(sheet, o, side ? RIGHT_OFFSET : 0, opts));
    container.appendChild(sheet);
  }
  container.querySelectorAll('.pt[data-max]').forEach(fit);
}

function drawOrder(sheet, order, dx, opts) {
  const { texts, ticks, signature } = printItems(order, opts);
  for (const t of texts) {
    const e = document.createElement('div');
    e.className = 'pt';
    e.textContent = t.text;
    e.style.top = t.y + 'pt';
    e.style.fontSize = t.fs + 'pt';
    if (t.max) e.dataset.max = t.max;
    if (t.align === 'r') { e.style.right = (841.89 - t.x - dx) + 'pt'; }
    else if (t.align === 'c') { e.style.left = (t.x - t.max / 2 + dx) + 'pt'; e.style.width = t.max + 'pt'; e.style.textAlign = 'center'; }
    else e.style.left = (t.x + dx) + 'pt';
    sheet.appendChild(e);
  }
  for (const [x, y] of ticks) {
    const e = document.createElement('div');
    e.className = 'ptick'; e.textContent = '✓';
    e.style.left = (x + dx) + 'pt'; e.style.top = y + 'pt';
    sheet.appendChild(e);
  }
  if (order.signature) {
    const img = new Image();
    img.className = 'psig'; img.src = order.signature;
    Object.assign(img.style, { left: signature.x + dx + 'pt', top: signature.y + 'pt', width: signature.w + 'pt', height: signature.h + 'pt' });
    sheet.appendChild(img);
  }
}

function fit(e) {
  const max = Number(e.dataset.max) * PT;
  if (e.style.width) { e.style.whiteSpace = 'nowrap'; }
  let size = parseFloat(getComputedStyle(e).fontSize);
  const w = () => (e.style.width ? e.scrollWidth : e.offsetWidth);
  while (w() > max && size > 4) { size -= 0.25; e.style.fontSize = size + 'px'; }
}

/** Open the browser print dialog for the given orders. */
export async function printOrders(orders, opts = {}) {
  let area = document.getElementById('printArea');
  if (!area) { area = document.createElement('div'); area.id = 'printArea'; document.body.appendChild(area); }
  area.classList.add('show');
  renderSheets(orders, area, opts);
  await Promise.all([...area.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  await document.fonts?.ready;
  return new Promise((resolve) => {
    const done = () => { area.classList.remove('show'); window.removeEventListener('afterprint', done); resolve(); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(() => { if (area.classList.contains('show') && !matchMedia('print').matches) {/* dialog still open on some browsers */} }, 0);
  });
}
