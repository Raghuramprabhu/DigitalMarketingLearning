/* =====================================================================
   The stage: sky, sound and a board whose pieces are real, moving things.
   ===================================================================== */
export const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = ms => new Promise(r => setTimeout(r, CALM ? Math.min(ms, 60) : ms));

/* ---------- sky: flying forward through cloud, climbing as you go ---------- */
const STOPS = [[0, '#9cc4f2', '#ffdcc9', '#fff1da'], [.35, '#8cc3f6', '#def1ff', '#ffffff'], [.7, '#72b2f0', '#cde8fd', '#ffffff'], [1, '#92bff0', '#ffe0ad', '#fff3cf']];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
export const Sky = {
  t: 0, goal: 0, speed: 1, boost: 0, clouds: [], last: 0,
  init(cv) {
    this.cv = cv; this.c = cv.getContext('2d');
    this.puffs = [1, 2, 3].map(seed => {
      const s = document.createElement('canvas'); s.width = 320; s.height = 190; const g = s.getContext('2d'); let r = seed * 9301;
      const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 26; i++) {
        const x = 70 + rnd() * 180, y = 128 - Math.sin((x - 60) / 200 * Math.PI) * 62 * rnd(), R = 24 + rnd() * 36, d = g.createRadialGradient(x, y, 0, x, y, R);
        d.addColorStop(0, 'rgba(255,255,255,.5)'); d.addColorStop(.55, 'rgba(255,255,255,.24)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 320, 190);
      } return s;
    });
    for (let i = 0; i < 18; i++) this.clouds.push(this.spawn({}, .15 + Math.random() * .85));
    const fit = () => { const d = Math.min(1.5, devicePixelRatio || 1); this.w = innerWidth; this.h = innerHeight; cv.width = this.w * d; cv.height = this.h * d; this.c.setTransform(d, 0, 0, d, 0, 0); this.draw(0); };
    addEventListener('resize', fit); fit();
    const loop = n => { requestAnimationFrame(loop); if (document.hidden) return; const dt = Math.min(50, n - this.last); if (this.boost < .05 && Math.abs(this.t - this.goal) < .002 && dt < 30) return; this.last = n; this.draw(dt); };
    if (!CALM) requestAnimationFrame(loop);
  },
  spawn(o, z) { const a = Math.random() * Math.PI * 2; o.x = Math.cos(a) * (.35 + Math.random() * .8); o.y = Math.sin(a) * (.3 + Math.random() * .8); o.z = z || 1; o.p = Math.floor(Math.random() * 3); o.f = Math.random() < .5 ? -1 : 1; return o; },
  rush(n = 1) { this.boost = Math.max(this.boost, n); },
  climb(t) { this.goal = t; if (CALM) { this.t = t; this.draw(0); } },
  draw(dt) {
    const { c, w, h } = this, k = dt / 1000;
    this.t += (this.goal - this.t) * Math.min(1, k * 1.6); this.boost *= Math.pow(.18, k);
    let i = 0; while (i < STOPS.length - 2 && this.t > STOPS[i + 1][0]) i++;
    const A = STOPS[i], B = STOPS[i + 1], q = Math.max(0, Math.min(1, (this.t - A[0]) / (B[0] - A[0]))), col = n => `rgb(${mix(hex(A[n]), hex(B[n]), q)})`;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, col(1)); g.addColorStop(1, col(2)); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, 0, w, h);
    const sx = w * (.2 + this.t * .62), sy = h * (.62 - Math.sin(Math.PI * (.12 + this.t * .8)) * .5), s = c.createRadialGradient(sx, sy, 0, sx, sy, w * .75);
    s.addColorStop(0, 'rgba(255,252,238,.95)'); s.addColorStop(.12, 'rgba(255,248,222,.62)'); s.addColorStop(1, 'rgba(255,248,222,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h);
    const v = (.035 + this.boost * .95) * k; this.clouds.sort((a, b) => b.z - a.z);
    for (const o of this.clouds) {
      o.z -= v; if (o.z < .07) this.spawn(o);
      const p = .3 / o.z, x = w / 2 + o.x * w * p, y = h * .42 + o.y * h * .55 * p, W = 190 * p * (1 + this.boost * .5), H = 112 * p;
      if (x + W < 0 || x - W > w || y + H < 0 || y - H > h) { if (o.z < .5) this.spawn(o); continue; }
      c.globalAlpha = Math.min(1, (1 - o.z) * 3) * Math.min(1, (o.z - .06) * 7) * .92;
      c.save(); c.translate(x, y); c.scale(o.f, 1); c.drawImage(this.puffs[o.p], -W, -H, W * 2, H * 2); c.restore();
    }
    c.globalAlpha = 1;
  }
};

/* ---------- sound: tiny synth, off until asked for ---------- */
export const Sound = {
  on: false, ac: null,
  wake() { if (!this.on) return; try { this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)(); this.ac.resume(); } catch (e) { } },
  tone(f, d = .12, type = 'sine', v = .12, at = 0) { if (!this.on || !this.ac) return; const a = this.ac, t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d); },
  yes(n = 0) { this.tone(520 * Math.pow(1.122, n), .16, 'sine', .14); }, no() { this.tone(120, .2, 'triangle', .22); }, knock() { this.tone(210, .06, 'triangle', .25); this.tone(90, .08, 'sine', .25); },
  clear() { [523, 659, 784].forEach((f, i) => this.tone(f, .3, 'sine', .1, i * .08)); },
  rush() { if (!this.on || !this.ac) return; const a = this.ac, n = a.sampleRate * 1.1, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n); const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.setValueAtTime(250, a.currentTime); f.frequency.linearRampToValueAtTime(1300, a.currentTime + .5); f.frequency.linearRampToValueAtTime(300, a.currentTime + 1.1); g.gain.value = .22; s.connect(f).connect(g).connect(a.destination); s.start(); }
};

/* ---------- board ---------- */
const FL = 'abcdefgh';
export function parse(fen) { const m = {}; fen.split(' ')[0].split('/').forEach((row, i) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += +c; else m[FL[f++] + (8 - i)] = (c < 'a' ? 'w' : 'b') + c.toUpperCase(); } }); return m; }
export class Board {
  constructor(el) {
    this.el = el; this.side = 'w'; this.map = {}; this.pcs = {}; this.marks = {}; this.legal = null; this.sel = null; this.onTap = null; this.onMove = null;
    el.innerHTML = '<div class="hls"></div><div class="crds"></div><div class="pcl"></div><svg viewBox="0 0 8 8" aria-hidden="true"></svg><div class="clip"><div class="sweep"></div></div>';
    [this.hls, this.crds, this.pcl, this.svg, this.clip] = el.children;
    el.addEventListener('pointerdown', e => this.down(e)); el.addEventListener('pointermove', e => this.drag(e));
    el.addEventListener('pointerup', e => this.up(e)); el.addEventListener('pointercancel', () => this.drop());
  }
  xy(sq) { const f = FL.indexOf(sq[0]), r = +sq[1] - 1; return this.side === 'w' ? [f, 7 - r] : [7 - f, r]; }
  tr(sq) { const [x, y] = this.xy(sq); return `translate(${x * 100}%, ${y * 100}%)`; }
  sqAt(e) { const r = this.el.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return x < 0 || y < 0 || x > 7 || y > 7 ? null : this.side === 'w' ? FL[x] + (8 - y) : FL[7 - x] + (y + 1); }
  make(code, sq) { const d = document.createElement('div'); d.className = 'pc'; d.innerHTML = `<img src="pieces/${code}.svg" alt="" draggable="false">`; d.style.transform = this.tr(sq); d.code = code; this.pcl.appendChild(d); return d; }
  /* fresh position: pieces land one after another */
  load(fen, side, land = true) {
    this.side = side; this.pcl.innerHTML = ''; this.pcs = {}; this.map = parse(fen); this.clear(); this.last = null; this.paint();
    this.crds.innerHTML = [...Array(8)].map((_, i) => `<span class="crd" style="left:2px;top:${i * 12.5 + .4}%">${side === 'w' ? 8 - i : i + 1}</span><span class="crd" style="right:${(7 - i) * 12.5 + .5}%;bottom:0">${side === 'w' ? FL[i] : FL[7 - i]}</span>`).join('');
    Object.keys(this.map).forEach(sq => { const p = this.pcs[sq] = this.make(this.map[sq], sq), [x, y] = this.xy(sq); if (land && !CALM) p.firstChild.animate([{ transform: 'translateY(-190%) scale(1.7)', opacity: 0 }, { transform: 'translateY(6%) scale(.96)', opacity: 1, offset: .75 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: (7 - y) * 38 + x * 16, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'backwards' }); });
  }
  /* glide from whatever is shown now to this position */
  to(fen, last) {
    const next = parse(fen), old = this.pcs, now = {}, left = [], need = [];
    for (const s in old) { if (next[s] === old[s].code) now[s] = old[s]; else left.push(s); }
    for (const s in next) if (!now[s]) need.push(s);
    need.forEach(s => { const i = left.findIndex(o => old[o].code === next[s]); if (i >= 0) { const p = old[left.splice(i, 1)[0]]; p.classList.add('up'); p.style.transform = this.tr(s); setTimeout(() => p.classList.remove('up'), CALM ? 0 : 230); now[s] = p; } else { now[s] = this.make(next[s], s); this.anim(now[s], [{ transform: 'scale(0)' }, { transform: 'none' }], 260); } });
    left.forEach(s => { const p = old[s]; if (next[s]) { setTimeout(() => { this.burst(s, '#dd3840', 9); Sound.knock(); }, CALM ? 0 : 200); this.bump(); } p.style.zIndex = 1; const a = p.firstChild.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.35) rotate(18deg)', opacity: 0 }], { duration: CALM ? 1 : 240, delay: CALM ? 0 : 190, fill: 'both' }); a.onfinish = () => p.remove(); });
    if (need.length && !left.some(s => next[s])) setTimeout(() => Sound.knock(), 190);
    this.pcs = now; this.map = next; this.last = last || null; this.paint();
  }
  anim(p, k, d, o) { return CALM ? null : p.firstChild.animate(k, Object.assign({ duration: d, easing: 'cubic-bezier(.3,1.3,.5,1)' }, o)); }
  hop(sq) { const p = this.pcs[sq]; if (p) this.anim(p, [{ transform: 'none' }, { transform: 'translateY(-26%) scale(1.16)' }, { transform: 'none' }], 380); }
  shake(sq) { const p = this.pcs[sq]; if (p) this.anim(p, [0, -9, 8, -6, 4, 0].map(x => ({ transform: `translateX(${x}%)` })), 340, { easing: 'linear' }); }
  bump() { if (!CALM) this.el.animate([{ transform: 'none' }, { transform: 'scale(.985) rotate(.5deg)' }, { transform: 'none' }], { duration: 260, delay: 190 }); }
  quake() { if (!CALM) this.el.animate([0, -11, 10, -8, 7, -4, 2, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? 5 : -4}px) rotate(${x / 7}deg)` })), { duration: 560 }); }
  lean(sq) { if (CALM) return; const [x, y] = this.xy(sq); this.el.animate([{ transform: 'none' }, { transform: `rotateX(${(3.5 - y) * 1.3}deg) rotateY(${(x - 3.5) * 1.3}deg)` }, { transform: 'none' }], { duration: 320, easing: 'ease-out' }); }
  fx(sq, cls) { const d = document.createElement('div'); d.className = 'fx ' + cls; const [x, y] = this.xy(sq); d.style.left = x * 12.5 + '%'; d.style.top = y * 12.5 + '%'; this.el.appendChild(d); return d; }
  ring(sq, color) { if (CALM) return; const d = this.fx(sq, 'ring'); d.style.borderColor = color; d.animate([{ transform: 'scale(.5)', opacity: 1 }, { transform: 'scale(2.5)', opacity: 0 }], { duration: 560, easing: 'ease-out' }).onfinish = () => d.remove(); }
  burst(sq, color, n = 8) {
    if (CALM) return; const u = this.el.clientWidth / 8;
    for (let i = 0; i < n; i++) { const d = this.fx(sq, 'bit'), a = i / n * 6.28 + Math.random() * .5, r = u * (.7 + Math.random() * .7); d.style.background = i % 3 ? color : '#fff'; d.style.margin = `${u / 2 - 4}px 0 0 ${u / 2 - 4}px`; d.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px) scale(.2)`, opacity: 0 }], { duration: 480 + Math.random() * 220, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => d.remove(); }
  }
  /* a light passes over the board and shows what you missed as it goes */
  async sweep(missed) {
    const s = this.clip.firstChild; if (!CALM) s.animate([{ transform: 'translateY(-100%)', opacity: 1 }, { transform: 'translateY(400%)', opacity: 1 }], { duration: 720, easing: 'linear' });
    missed.forEach(q => setTimeout(() => { this.marks[q] = 'miss'; this.paint(); this.hop(q); }, CALM ? 0 : 150 + this.xy(q)[1] * 70)); await wait(740);
  }
  paint() {
    const h = [], add = (sq, c) => h.push([sq, c]);
    (this.last || []).forEach(s => add(s, 'last')); for (const s in this.marks) add(s, this.marks[s]);
    if (this.sel) { add(this.sel, 'sel'); this.legal.filter(u => u.slice(0, 2) === this.sel).forEach(u => add(u.slice(2, 4), this.map[u.slice(2, 4)] ? 'cap' : 'dot')); }
    const want = new Set(h.map(x => x.join())); [...this.hls.children].forEach(d => { if (!want.has(d.k)) d.remove(); else want.delete(d.k); });
    h.forEach(([sq, c]) => { const k = sq + ',' + c; if (!want.has(k)) return; want.delete(k); const d = document.createElement('div'); d.className = 'hl ' + c; d.k = k; d.style.transform = this.tr(sq); d.innerHTML = '<i></i>'; this.hls.appendChild(d); });
  }
  arrows(list) {
    this.svg.innerHTML = (list || []).map(({ u, k }) => {
      const a = this.xy(u.slice(0, 2)), b = this.xy(u.slice(2, 4)), x1 = a[0] + .5, y1 = a[1] + .5, x = b[0] + .5, y = b[1] + .5, L = Math.hypot(x - x1, y - y1), dx = (x - x1) / L, dy = (y - y1) / L, tx = x - dx * .12, ty = y - dy * .12, bx = tx - dx * .38, by = ty - dy * .38, w = .23;
      return `<g class="arw k-${k}"><line pathLength="1" x1="${x1 + dx * .25}" y1="${y1 + dy * .25}" x2="${bx}" y2="${by}"/><polygon stroke="none" points="${tx},${ty} ${bx - dy * w},${by + dx * w} ${bx + dy * w},${by - dx * w}"/></g>`;
    }).join('');
  }
  ghost(u) {
    if (this.gh) { this.gh.remove(); this.gh = null; } if (!u || CALM) return; const a = u.slice(0, 2), b = u.slice(2, 4), g = this.gh = this.make(this.map[a], a); g.classList.add('ghost', 'fast');
    g.animate([{ transform: this.tr(a), opacity: 0 }, { transform: this.tr(a), opacity: .75, offset: .15 }, { transform: this.tr(b), opacity: .75, offset: .6 }, { transform: this.tr(b), opacity: .75, offset: .85 }, { transform: this.tr(b), opacity: 0 }], { duration: 1700, iterations: Infinity, easing: 'ease-in-out' });
  }
  clear() { this.marks = {}; this.sel = null; this.ghost(null); this.arrows([]); this.paint(); }
  idle() { this.onTap = this.onMove = null; this.legal = null; this.sel = null; this.drop(); this.paint(); }
  enable(legal, cb) { this.legal = legal; this.onMove = cb; this.sel = null; this.paint(); }
  /* tap-tap or drag, both work */
  down(e) {
    const sq = this.sqAt(e); if (!sq) return;
    if (this.onTap) { this.lean(sq); this.onTap(sq); return; }
    if (!this.legal) return;
    if (this.sel && this.legal.includes(this.sel + sq)) { const u = this.sel + sq; this.sel = null; this.paint(); this.onMove(u); return; }
    const own = this.legal.some(u => u.startsWith(sq)); this.was = this.sel === sq; this.sel = own ? sq : null; this.paint();
    if (own) { this.g = { sq, x: e.clientX, y: e.clientY, on: false }; try { this.el.setPointerCapture(e.pointerId); } catch (x) { } }
  }
  drag(e) {
    const g = this.g; if (!g) return; if (!g.on && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 7) return;
    const p = this.pcs[g.sq]; if (!g.on) { g.on = true; p.classList.add('fast', 'up'); }
    const r = this.el.getBoundingClientRect(), u = r.width / 8; p.style.transform = `translate(${e.clientX - r.left - u / 2}px, ${e.clientY - r.top - u / 2}px)`;
  }
  up(e) {
    const g = this.g; if (!g) return; this.drop(); if (!g.on) { if (this.was) { this.sel = null; this.paint(); } return; }
    const u = g.sq + this.sqAt(e); this.sel = null; this.paint(); if (this.legal && this.legal.includes(u)) this.onMove(u);
  }
  drop() { const g = this.g; this.g = null; if (g && this.pcs[g.sq]) { const p = this.pcs[g.sq]; p.classList.remove('fast', 'up'); p.style.transform = this.tr(g.sq); } }
}
