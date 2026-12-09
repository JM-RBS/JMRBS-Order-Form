import { loadConfig, isMock } from './api.js';
import { esc } from './ui.js';

const params = new URLSearchParams(location.search);
const view = params.get('view') || 'customer';
const root = document.getElementById('app');

(async () => {
  try {
    const config = await loadConfig();
    if (isMock) {
      const { DEMO_PINS } = await import('./mockApi.js');
      document.body.insertAdjacentHTML('afterbegin', `<div class="demo-bar">โหมดทดลอง — ข้อมูลอยู่ในเครื่องนี้เท่านั้น · PIN: ${Object.entries(DEMO_PINS).map(([k, v]) => `${k === 'counter' ? 'เคาน์เตอร์' : k} ${v}`).join(' · ')}</div>`);
    }
    const mod = await import(view === 'promoter' ? './promoter.js' : view === 'counter' ? './counter.js' : './customer.js');
    await mod.mount(root, { config, params });
  } catch (e) {
    root.innerHTML = `<div class="boot err">โหลดไม่สำเร็จ: ${esc(e.message)}<br><button class="btn" onclick="location.reload()">ลองใหม่</button></div>`;
    console.error(e);
  }
})();
