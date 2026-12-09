// Demo backend that runs entirely in this browser (localStorage). Same logic as the real server.
import { createServer } from './core/server.js';
import { createMemoryEnv } from './core/memoryEnv.js';
import { INSURANCE_ROWS, GIFT_ROWS, BRANDS } from './core/seed.js';

export const DEMO_PINS = { Apple: '1111', Vivo: '2222', Samsung: '3333', Infinix: '4444', Xiaomi: '5555', Realme: '6666', AIS: '7777', counter: '9999' };
const CONFIG = {
  branch: { code: '1480', name: '1480 โรบินสันสุรินทร์ ชั้น 2' },
  counterPin: DEMO_PINS.counter, retentionDays: 90, brands: BRANDS,
  promoters: BRANDS.map((b, i) => ({ id: 'demo' + i, name: 'โปรโมเตอร์ ' + b, brand: b, pin: DEMO_PINS[b], active: true })),
  sales: ['Sale ทดลอง 1', 'Sale ทดลอง 2'], insurance: INSURANCE_ROWS, gifts: GIFT_ROWS,
};
const KEY = 'jmb-mock-state';
export function handle(req) {
  const initial = JSON.parse(localStorage.getItem(KEY) || 'null') || undefined;
  const env = createMemoryEnv(CONFIG, { initial, persist: (st) => localStorage.setItem(KEY, JSON.stringify(st)) });
  return createServer(env).handle(req);
}
