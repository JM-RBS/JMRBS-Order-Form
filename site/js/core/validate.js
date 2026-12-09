export const parseNum = (s) => {
  const n = Number(String(s ?? '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
export const formatBaht = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
export const digits = (s) => String(s ?? '').replace(/\D/g, '');

export function validThaiId(s) {
  const d = digits(s);
  if (d.length !== 13) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(d[i]) * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(d[12]);
}
export const validPhone = (s) => /^0\d{9}$/.test(digits(s));
export const validEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s ?? '').trim());
export const validTaxId = (s) => digits(s).length === 13;

export function paymentCheck(payments, total) {
  const paid = payments.reduce((a, p) => a + (Number(p.amount) || 0), 0);
  return { paid, diff: total - paid };
}
