// Everything printed, engraved or inked is drawn here on canvases.
import * as THREE from 'three';
const F = 'Besley, Georgia, serif';
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true, an = 8) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; return t; };
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

export function digitBand() {
  const w = 2560, h = 192, [c, g] = cv(w, h), [b, q] = cv(w, h);
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); q.fillStyle = '#c8c8c8'; q.fillRect(0, 0, w, h);
  const rnd = seeded(7); for (let i = 0; i < 260; i++) { const y = rnd() * h; q.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '90,90,90'},.10)`; q.fillRect(0, y, w, 1); }
  for (let i = 0; i < 260; i++) { const y = rnd() * h; g.fillStyle = `rgba(80,55,20,${rnd() * .06})`; g.fillRect(rnd() * w, y, w * .4 * rnd(), 1.4); }
  for (const [ctx, ink] of [[g, '#0b0a08'], [q, '#101010']]) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink; ctx.font = `700 150px ${F}`;
    for (let d = 0; d <= 10; d++) ctx.fillText(d % 10, d * 256, h * .53);
    for (let d = 0; d < 10; d++) { ctx.fillRect(d * 256 + 126, h * .30, 4, h * .4); }
    ctx.fillRect(0, 7, w, 3); ctx.fillRect(0, h - 10, w, 3);
  }
  const t = tex(c), u = tex(b, false); t.wrapS = u.wrapS = THREE.RepeatWrapping; return [t, u];
}

export function plate(n) {
  const [c, g] = cv(192, 128); g.clearRect(0, 0, 192, 128);
  const e = (rx, ry, f) => { g.beginPath(); g.ellipse(96, 64, rx, ry, 0, 0, 7); g.fillStyle = f; g.fill(); };
  e(92, 60, '#a8873f'); e(86, 54, '#5c4517'); e(83, 51, '#f7f5ea');
  g.fillStyle = '#14283a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 74px ${F}`; g.fillText(n, 96, 69);
  g.fillStyle = 'rgba(80,60,20,.55)'; for (const x of [18, 174]) { g.beginPath(); g.arc(x, 64, 5, 0, 7); g.fill(); } return tex(c);
}

export const cardBits = (word, num) => { const code = { FETCH: 0b0011, PUT: 0b0101, ADD: 0b1001, MULTIPLY: 0b1110, NEXT: 0b1111 }[word] || 0; return [...Array(4)].map((_, i) => code >> (3 - i) & 1).concat([...Array(5)].map((_, i) => (num || 0) >> (4 - i) & 1)); };
// Card: returns [colour, alpha]. Holes are really cut out (alpha test).
export function card(img, word, num, seed = 1) {
  const w = 1024, h = 440, [c, g] = cv(w, h), [a, q] = cv(w, h);
  g.drawImage(img, 0, 0, w, h); g.strokeStyle = 'rgba(90,60,25,.35)'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
  q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); q.fillStyle = '#000';
  const cut = (x, y, r) => { q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.fillStyle = 'rgba(70,45,20,.55)'; g.fill(); };
  const mark = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = 'rgba(70,45,20,.22)'; g.lineWidth = 3; g.stroke(); };
  for (const x of [44, w - 44]) { cut(x, 60, 17); cut(x, h - 60, 17); }           // lacing holes
  cut(44, h / 2, 26); cut(w - 44, h / 2, 26);                                      // peg holes
  const bits = cardBits(word, num);
  bits.forEach((b, i) => { const x = 130 + i * 95.5, y = h - 92; b ? cut(x, y, 27) : mark(x, y, 27); });
  g.fillStyle = '#17324a'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `800 ${word.length > 6 ? 128 : 150}px ${F}`;
  const label = word[0] + word.slice(1).toLowerCase(); const W = g.measureText(label).width;
  if (num != null) { g.font = `800 190px ${F}`; const N = g.measureText(num).width, tot = W + 44 + N; g.font = `800 150px ${F}`; g.fillText(label, w / 2 - tot / 2, 160); g.font = `800 190px ${F}`; g.fillStyle = '#9c2f23'; g.fillText(num, w / 2 - tot / 2 + W + 44, 158); }
  else g.fillText(label, w / 2 - W / 2, 160);
  return [tex(c), tex(a, false)];
}

export const ROWS = [[39, 1521], [40, 1600], [41, 1681], [42, 1764], [43, 1849], [44, 1963], [45, 2025], [46, 2116], [47, 2209], [48, 2304]];
export function pages(img, hot = -1) {
  const w = 1024, h = 1400, out = [];
  for (const side of [0, 1]) {
    const [c, g] = cv(w, h); g.drawImage(img, 0, 0, w, h); g.fillStyle = 'rgba(255,253,244,.62)'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(side ? 0 : w, 0, side ? 190 : w - 190, 0); gr.addColorStop(0, 'rgba(60,40,20,.42)'); gr.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#241d15'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (side) {
      g.font = `600 62px ${F}`; g.fillText('Table of squares', w / 2, 120); g.fillRect(130, 180, w - 260, 3); g.fillRect(130, 188, w - 260, 1.5);
      g.font = `italic 500 42px ${F}`; g.fillText('Number', 320, 234); g.fillText('Square', 700, 234); g.fillRect(130, 268, w - 260, 2); g.fillRect(508, 188, 2, 1100);
      ROWS.forEach(([n, s], i) => { const y = 330 + i * 100; if (i === hot) { g.fillStyle = 'rgba(176,44,30,.16)'; g.fillRect(130, y - 46, w - 260, 92); } g.fillStyle = i === hot ? '#a5281b' : '#241d15'; g.font = `600 68px ${F}`; g.fillText(n, 320, y); g.fillText(s.toLocaleString('en-GB'), 700, y); });
      if (hot >= 0) { g.strokeStyle = '#a5281b'; g.lineWidth = 6; g.beginPath(); g.ellipse(700, 330 + hot * 100, 150, 52, -.05, .3, 6.7); g.stroke(); }
    } else {
      g.font = `600 44px ${F}`; g.fillText('Squares of numbers', w / 2, 110); g.fillRect(110, 160, w - 220, 2); const r = seeded(11); g.font = `500 27px ${F}`;
      for (let k = 0; k < 4; k++) for (let i = 0; i < 38; i++) { const n = 1 + k * 38 + i; g.fillText(n, 170 + k * 205, 200 + i * 29.5); g.fillText((n * n).toLocaleString('en-GB'), 255 + k * 205, 200 + i * 29.5); } 
    }
    out.push(tex(c));
  } return out;
}

export function planDrawing(img) {                                  // the engine seen from above
  const w = 2048, h = 1180, [c, g] = cv(w, h); g.drawImage(img, 0, 0, w, h); g.fillStyle = 'rgba(252,250,240,.5)'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#12395a'; g.lineWidth = 5; g.strokeRect(40, 40, w - 80, h - 80); g.lineWidth = 1.4; g.strokeRect(54, 54, w - 108, h - 108);
  const ring = (x, y, r, l = 2, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = l * 2; if (f) { g.fillStyle = f; g.fill(); } g.stroke(); };
  const gearRing = (x, y, r, n) => { ring(x, y, r, 1.6, 'rgba(212,160,70,.45)'); ring(x, y, r * .86, 1); for (let i = 0; i < n; i++) { const a = i / n * 6.2832; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r + 8), y + Math.sin(a) * (r + 8)); g.stroke(); } };
  const cx = 520, cy = 640; ring(cx, cy, 330, 3); ring(cx, cy, 318, 1); gearRing(cx, cy, 170, 70); ring(cx, cy, 44, 2); ring(cx, cy, 14, 2);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; g.beginPath(); g.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44); g.lineTo(cx + Math.cos(a) * 146, cy + Math.sin(a) * 146); g.stroke(); }
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.2832 + .1; gearRing(cx + Math.cos(a) * 246, cy + Math.sin(a) * 246, 52, 24); ring(cx + Math.cos(a) * 246, cy + Math.sin(a) * 246, 10); }
  g.strokeRect(700, cy - 11, 1220, 22); for (let i = 0; i < 120; i++) { g.beginPath(); g.moveTo(700 + i * 10.1, cy - 18); g.lineTo(700 + i * 10.1, cy - 11); g.moveTo(700 + i * 10.1, cy + 11); g.lineTo(700 + i * 10.1, cy + 18); g.stroke(); }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { gearRing(905 + i * 118, cy + s * 92, 50, 24); ring(905 + i * 118, cy + s * 92, 9); }
  g.fillStyle = '#17324a'; g.textAlign = 'center'; g.font = `600 60px ${F}`; g.fillText('General plan of the engine', w / 2, 150); g.font = `italic 500 46px ${F}`; g.fillText('The Mill', cx, 1050); g.fillText('The Store', 1380, 900);
  g.setLineDash([16, 8, 3, 8]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(120, cy); g.lineTo(1960, cy); g.moveTo(cx, 260); g.lineTo(cx, 1000); g.stroke(); return tex(c);
}

export function skyline() {
  const w = 1024, h = 768, [c, g] = cv(w, h), s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#bcd6ea'); s.addColorStop(.6, '#e9f1f3'); s.addColorStop(1, '#f6efe0'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  const r = seeded(29); g.filter = 'blur(26px)'; for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(255,255,255,${.35 + r() * .4})`; g.beginPath(); g.ellipse(r() * w, r() * h * .55, 90 + r() * 120, 20 + r() * 36, 0, 0, 7); g.fill(); }
  g.filter = 'blur(3px)';
  for (const [y, col, k] of [[560, '#b9c3c9', 1], [625, '#9ba5aa', 1.5]]) { let x = -20; while (x < w) { const bw = (50 + r() * 70) * k, bh = 20 + r() * 70; g.fillStyle = col; g.fillRect(x, y - bh, bw, h); g.beginPath(); g.moveTo(x, y - bh); g.lineTo(x + bw / 2, y - bh - 26 * k); g.lineTo(x + bw, y - bh); g.fill(); for (let i = 0; i < 3; i++) g.fillRect(x + bw * (.15 + i * .3), y - bh - 34 * k, 9 * k, 40); x += bw; } }
  g.filter = 'none'; return tex(c);
}
export function shaft() { const [c, g] = cv(128, 256); const a = g.createLinearGradient(0, 0, 128, 0); a.addColorStop(0, 'rgba(255,255,255,0)'); a.addColorStop(.25, 'rgba(255,255,255,1)'); a.addColorStop(.75, 'rgba(255,255,255,1)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 256); g.globalCompositeOperation = 'destination-in'; const b = g.createLinearGradient(0, 0, 0, 256); b.addColorStop(0, 'rgba(0,0,0,.9)'); b.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = b; g.fillRect(0, 0, 128, 256); return tex(c); }
export function mote() { const [c, g] = cv(32, 32); const a = g.createRadialGradient(16, 16, 0, 16, 16, 16); a.addColorStop(0, 'rgba(255,250,235,1)'); a.addColorStop(1, 'rgba(255,250,235,0)'); g.fillStyle = a; g.fillRect(0, 0, 32, 32); return tex(c); }

export function cardSheet(img, n) { const w = 408, h = 156, [c, g] = cv(w * 5, h * 13); for (let i = 0; i < n; i++) { const x = (i % 5) * w, y = Math.floor(i / 5) * h; g.drawImage(img, x, y, w, h); g.strokeStyle = 'rgba(90,60,25,.4)'; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, w - 4, h - 4); g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillStyle = '#17324a'; g.font = `800 60px ${F}`; g.fillText('Fetch', x + 232, y + 56); g.textAlign = 'left'; g.fillStyle = '#9c2f23'; g.font = `800 74px ${F}`; g.fillText(i + 1, x + 252, y + 55); cardBits('FETCH', (i + 1) % 32).forEach((b, k) => { g.beginPath(); g.arc(x + 56 + k * 37, y + 122, 10, 0, 7); g.fillStyle = b ? '#4a3520' : 'rgba(70,45,20,.12)'; g.fill(); }); } return tex(c); }
