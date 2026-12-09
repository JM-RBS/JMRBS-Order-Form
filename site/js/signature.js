// Finger/mouse signature pad. toDataURL() returns a trimmed, downscaled PNG (< 45,000 chars).
export function createSignaturePad(box) {
  box.innerHTML = '<canvas></canvas><span class="ph">เซ็นชื่อในกรอบนี้</span>';
  const c = box.querySelector('canvas'), ph = box.querySelector('.ph');
  const ctx = c.getContext('2d');
  let drawing = false, empty = true, last = null, ratio = 1;
  const strokes = [];
  function fit() {
    const r = c.getBoundingClientRect();
    ratio = window.devicePixelRatio || 1;
    c.width = Math.max(1, r.width * ratio); c.height = Math.max(1, r.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b2a8a';
    for (const s of strokes) { ctx.beginPath(); s.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); }
  }
  const pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.addEventListener('pointerdown', (e) => { drawing = true; c.setPointerCapture(e.pointerId); last = pos(e); strokes.push([last]); ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(last[0] + .1, last[1] + .1); ctx.stroke(); e.preventDefault(); });
  c.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const p = pos(e); strokes[strokes.length - 1].push(p);
    ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...p); ctx.stroke(); last = p;
    if (empty) { empty = false; ph.style.display = 'none'; box.classList.remove('bad'); box.dispatchEvent(new Event('signed')); }
  });
  const end = () => { drawing = false; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  new ResizeObserver(fit).observe(box);
  return {
    isEmpty: () => empty,
    clear() { strokes.length = 0; empty = true; ph.style.display = ''; ctx.clearRect(0, 0, c.width, c.height); },
    toDataURL() {
      if (empty) return '';
      const pts = strokes.flat();
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const pad = 6, x0 = Math.max(0, Math.min(...xs) - pad), y0 = Math.max(0, Math.min(...ys) - pad);
      const w = Math.max(...xs) + pad - x0, h = Math.max(...ys) + pad - y0;
      for (const maxW of [480, 360, 260, 180]) {
        const scale = Math.min(1, maxW / w), out = document.createElement('canvas');
        out.width = Math.ceil(w * scale); out.height = Math.ceil(h * scale);
        const o = out.getContext('2d');
        o.lineWidth = Math.max(1.6, 2.4 * scale); o.lineCap = 'round'; o.lineJoin = 'round'; o.strokeStyle = '#0b2a8a';
        for (const s of strokes) { o.beginPath(); s.forEach((p, i) => { const q = [(p[0] - x0) * scale, (p[1] - y0) * scale]; i ? o.lineTo(...q) : o.moveTo(...q); }); o.stroke(); }
        const url = out.toDataURL('image/png');
        if (url.length < 45000) return url;
      }
      return '';
    },
  };
}
