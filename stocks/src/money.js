// The sums behind the sliders. Rates checked 31 Dec 2026 (see Notes in the page).
export const inr = (n, d = 0) => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const r2 = x => Math.round(x * 100) / 100;
// PhonePe Invest, NSE delivery: buy once and sell once at the same price
export function roundTrip(v) {
  const b = 2 * Math.min(20, Math.max(2, v * .001)), locker = v > 300 ? 18.5 : 3.5, stt = v * .001 * 2, stamp = v * .00015, exch = v * 2 * .0000307, sebi = v * 2 * .000001, gst = .18 * (b + locker + exch + sebi);
  const tax = stt + stamp + gst + exch + sebi; return { broker: r2(b), locker, tax: r2(tax), total: r2(b + locker + tax), pct: (b + locker + tax) / v * 100 };
}
export const tcs = (sent, already = 0) => Math.max(0, sent + already - 1e6 - Math.max(0, already - 1e6)) * .2;
export const taxIndia = (gain, months) => months > 12 ? Math.max(0, gain - 125000) * .125 : gain * .2;
const erf = x => { const t = 1 / (1 + .3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
// model: log growth averages 9% a year with a 19% spread
export const behind = y => Math.round(50 * (1 + erf(-(.09 * y) / (.19 * Math.sqrt(y)) / Math.SQRT2)));
export const gauss = (R = Math.random) => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.28318 * R());
export function sailYear(R = Math.random) { const m = .11 + .18 * gauss(R); return Array.from({ length: 50 }, () => Math.max(-.95, m + .38 * gauss(R))); }
export const weights = (() => { const w = Array.from({ length: 50 }, (_, i) => Math.pow(.923, i)), s = w.reduce((a, b) => a + b); return w.map(x => x / s); })();
export const hhmm = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), q = m % 60; return ((h + 11) % 12 + 1) + ':' + String(q).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); };
