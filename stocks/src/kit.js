// Toy-making kit: paint, turned wood, tweens, text planes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { THREE };

export const C = { ivory: 0xfbf0d8, wood: 0xe8cd9c, sand: 0xf0dfba, grass: 0xa8cf74, leaf: 0x2f9a55, red: 0xd4342c, brick: 0xc4523a, yellow: 0xf5b41d, indigo: 0x2a4199, blue: 0x3f74d1, sky: 0x8cc9e6, teal: 0x16a096, pink: 0xe0608f, orange: 0xee7b2c, violet: 0x6a45b0, brown: 0x6b3f24, dark: 0x2b2130, gold: 0xe8b23a, grey: 0xb9bcc6, white: 0xffffff, skin: [0x9a5f3a, 0x7c4a2d, 0xb97a4c, 0x8a5433] };

/* ---------- materials ---------- */
function grain(m, amt, freq) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=transformed;\n#ifdef USE_INSTANCING\nvG=(instanceMatrix*vec4(transformed,1.)).xyz;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', `#include <color_fragment>\n{float q=vG.y*${freq.toFixed(1)}+sin(vG.x*2.3+vG.z*1.7)*2.2+sin(vG.z*5.1)*.6;float w=fwidth(q);diffuseColor.rgb*=1.+${amt.toFixed(3)}*sin(q)*smoothstep(2.4,.4,w);}`);
  };
  m.customProgramCacheKey = () => 'g' + amt + '_' + freq; return m;
}
export const lac = grain(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .55, clearcoatRoughness: .22 }), .03, 70);
export const mattewood = grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 }), .045, 26);
export const solid = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .4, clearcoat: .5, clearcoatRoughness: .25, ...o });

/* ---------- geometry ---------- */
const tmpC = new THREE.Color();
export function paint(g, c) {
  g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const p = g.attributes.position, a = new Float32Array(p.count * 3); const f = typeof c === 'function' ? c : null; if (!f) tmpC.set(c);
  for (let i = 0; i < p.count; i++) { if (f && i % 3 === 0) tmpC.set(f((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, g.attributes.normal, i)); a[i * 3] = tmpC.r; a[i * 3 + 1] = tmpC.g; a[i * 3 + 2] = tmpC.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export class Batch {
  constructor() { this.l = []; this.m = new THREE.Matrix4(); this.st = []; }
  at(x, y, z, ry, fn, s = 1) { this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(s, s, s))); fn(this); this.m = this.st.pop(); return this; }
  add(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const p = paint(g, c); p.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))); p.applyMatrix4(this.m); this.l.push(p); return this;
  }
  // boxes sit on y
  box(w, h, d, c, x = 0, y = 0, z = 0, r = .05, ry = 0) { return this.add(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, 0, ry); }
  cyl(rt, rb, h, c, x = 0, y = 0, z = 0, n = 20) { return this.add(new THREE.CylinderGeometry(rt, rb, h, n), c, x, y + h / 2, z); }
  sph(r, c, x, y, z, sx = 1, sy = sx, sz = sx) { return this.add(new THREE.SphereGeometry(r, 20, 14), c, x, y, z, 0, 0, 0, sx, sy, sz); }
  lathe(pts, c, x = 0, y = 0, z = 0, n = 24, s = 1) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), c, x, y, z, 0, 0, 0, s); }
  geo() { return mergeGeometries(this.l); }
  mesh(mat = lac, cast = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
}

/* ---------- dolls: turned and lacquered, like Channapatna toys ---------- */
const cache = {};
export function dollGeo({ body, band, top, skin = C.skin[0], hair = 0x241a1c, bun = false, cap = 0, tash = false }) {
  const k = [body, band, top, skin, hair, bun, cap, tash].join(); if (cache[k]) return cache[k];
  const b = new Batch();
  b.lathe([[0, 0], [.27, 0], [.31, .025], [.318, .07], [.306, .13], [.302, .155], [.27, .29], [.236, .4], [.222, .46], [.218, .5], [.222, .535], [.235, .59], [.228, .65], [.2, .705], [.15, .745], [.08, .768], [0, .775]], (x, y) => y < .13 && y > .07 ? band : y < .46 ? body : y < .535 ? band : top, 0, 0, 0, 26);
  b.sph(.2, skin, 0, .92, 0, 1, 1.04, 1);
  if (cap) { b.add(new THREE.SphereGeometry(.212, 22, 10, 0, 7, 0, 1.35), cap, 0, .94, -.005); b.cyl(.23, .23, .035, band, 0, .97, 0, 24); }
  else { b.add(new THREE.SphereGeometry(.214, 22, 12, 0, 7, 0, 1.45), hair, 0, .935, -.03, -.42); if (bun) b.sph(.1, hair, 0, .93, -.22); }
  for (const s of [-1, 1]) b.sph(.024, 0x1a1210, s * .07, .93, .187);
  b.sph(.05, tmpC.set(skin).lerp(new THREE.Color(0xe06a50), .35).getHex(), 0, .885, .19, .5, .42, .35);
  if (bun) b.sph(.017, C.red, 0, 1.0, .183);
  if (tash) b.box(.13, .03, .03, hair, 0, .848, .188, .012);
  return cache[k] = b.geo();
}
export const YOU = { body: C.yellow, band: C.red, top: C.yellow, skin: C.skin[2] };
export const BUYER = [{ body: C.indigo, band: C.sky, top: C.blue }, { body: C.blue, band: C.ivory, top: C.indigo, skin: C.skin[1], bun: true }, { body: C.indigo, band: C.gold, top: C.indigo, skin: C.skin[3], tash: true }];
export const SELLER = [{ body: C.red, band: C.ivory, top: C.brick, skin: C.skin[2] }, { body: C.brick, band: C.gold, top: C.red, skin: C.skin[0], bun: true }, { body: C.red, band: C.orange, top: C.red, skin: C.skin[1], tash: true }];
export const FOLK = [{ body: C.leaf, band: C.gold, top: C.pink, bun: true }, { body: C.ivory, band: C.teal, top: C.sky, tash: true, skin: C.skin[1] }, { body: C.pink, band: C.gold, top: C.violet, bun: true, skin: C.skin[2] }, { body: C.teal, band: C.ivory, top: C.ivory, skin: C.skin[3] }, { body: C.violet, band: C.gold, top: C.leaf, bun: true, skin: C.skin[1] }];
export function doll(spec, s = 1) { const m = new THREE.Mesh(dollGeo(spec), lac); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); g.scale.setScalar(s); g.userData = { m, s }; return g; }

/* ---------- town furniture ---------- */
export function palm(b, x, z, h = 3.4, lean = .5, a = 0) {
  b.at(x, 0, z, a, () => {
    const n = 9; for (let i = 0; i < n; i++) { const t = i / n; b.cyl(.1 - t * .03, .13 - t * .03, h / n + .03, i % 2 ? 0xb98a55 : 0xa87843, lean * t * t, h * t, 0, 12); }
    for (let i = 0; i < 8; i++) { const an = i / 8 * 6.283; for (let j = 0; j < 3; j++) { const r = .28 + j * .36, y = h + .12 - j * j * .15; b.add(new THREE.SphereGeometry(.26, 10, 8), j ? C.leaf : 0x3fae62, lean + Math.cos(an) * r, y, Math.sin(an) * r, 0, -an, -.25 - j * .35, 1, .16, .42); } }
    for (let i = 0; i < 3; i++) b.sph(.1, 0x7a4a26, lean + Math.cos(i * 2.1) * .14, h - .05, Math.sin(i * 2.1) * .14);
  });
}
export function tree(b, x, z, s = 1, c = C.leaf) { b.at(x, 0, z, x, () => { b.cyl(.09, .13, .7, C.brown, 0, 0, 0, 12); b.lathe([[0, .55], [.42, .62], [.6, .95], [.5, 1.35], [.24, 1.68], [0, 1.78]], (X, y) => (y * 9 | 0) % 4 ? c : 0x57b974); }, s); }
export function house(b, x, z, ry, { w = 3, h = 2.4, d = 2.6, wall, trim, door, roof, up }, s = 1) {
  b.at(x, 0, z, ry, () => {
    const f = d / 2; b.box(w + .5, .18, d + 1, C.wood, 0, 0, .3, .05); b.box(w, h, d, wall, 0, .16, 0, .07); b.box(w + .06, .5, d + .06, trim, 0, .16, 0, .05);
    b.box(.86, 1.46, .1, trim, 0, .16, f, .03); b.box(.62, 1.28, .12, door, 0, .16, f + .02, .03); b.sph(.045, C.gold, .2, .8, f + .1);
    for (const sx of [-1, 1]) { const X = sx * w * .33; b.box(.62, .72, .1, C.ivory, X, 1.0, f, .03); b.box(.44, .54, .12, door, X, 1.09, f + .02, .02); b.box(.04, .54, .14, C.ivory, X, 1.09, f + .025, 0); }
    for (const sx of [-1, 1]) b.lathe([[0, 0], [.13, 0], [.13, .1], [.08, .16], [.075, 1.4], [.13, 1.5], [.13, 1.6], [0, 1.6]], (X, y) => y < .5 ? trim : y > 1.38 ? trim : C.ivory, sx * w * .46, .18, f + .55, 16);
    const n = Math.round(w / .24); for (let i = 0; i < n; i++) b.add(new THREE.CylinderGeometry(.125, .125, 1.12, 10, 1), i % 2 ? roof : tmpC.set(roof).multiplyScalar(.9).getHex(), -w / 2 + (i + .5) * w / n, 2.02, f + .34, 1.18);
    b.box(w + .2, .16, d + .16, trim, 0, h + .12, 0, .05); b.box(w * .66, .34, .16, wall, 0, h + .26, f - .02, .05); b.box(w * .36, .3, .16, trim, 0, h + .58, f - .02, .05); b.add(new THREE.CylinderGeometry(.13, .13, .1, 20), up || C.gold, 0, h + .44, f + .06, 1.571);
  }, s);
}
export function ribbon(pts, w, c, y = .03) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], y, p[1]))), n = pts.length * 14, P = [], N = [], I = []; const t = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { cv.getPoint(i / n, q); cv.getTangent(i / n, t); for (const s of [-1, 1]) { P.push(q.x - t.z * s * w / 2, y, q.z + t.x * s * w / 2); N.push(0, 1, 0); } if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return paint(g, c);
}
export function board(pts, h, top, side, bev = .25) { // a slab of land with a turned edge
  const sh = new THREE.Shape(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], -p[1]))).getPoints(pts.length * 12)); const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 4, curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, -h - bev, 0);
  const m = new THREE.Mesh(paint(g, (x, y, z, n, i) => n.getY(i) > .8 ? top : side), mattewood); m.receiveShadow = true; return m;
}
export function text(str, { h = .4, color = '#fff', font = '700 90px "Baloo 2"', bg = null, pad = 10 } = {}) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'); x.font = font; const w = Math.ceil(x.measureText(str).width) + pad * 2, H = 112; cv.width = w; cv.height = H; x.font = font; if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, w, H, 20); x.fill(); } x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(str, pad, H * .55);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(h * w / H, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false })); m.userData.w = h * w / H; return m;
}

/* ---------- time ---------- */
export const io = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out = t => 1 - Math.pow(1 - t, 3), back = t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2), lin = t => t;
let now = 0; const L = new Set(), W = new Set(); export const ticks = new Set(); export const clock = { get t() { return now; }, k: 1 };
export function tw(o, to, dur = 600, ease = io, delay = 0) {
  for (const T of L) if (T.o === o) for (const k in to) delete T.to[k];
  return new Promise(res => { const T = { o, to: { ...to }, f: null, t0: now + delay, dur: Math.max(1, dur), ease, res }; L.add(T); });
}
export const wait = ms => new Promise(res => W.add({ t: now + ms, res }));
export function stopAll() { for (const w of W) w.res(); W.clear(); }
export function step(dt) {
  now += dt * clock.k;
  for (const w of W) if (now >= w.t) { W.delete(w); w.res(); }
  for (const T of L) { if (now < T.t0) continue; if (!T.f) { T.f = {}; for (const k in T.to) T.f[k] = T.o[k]; } const u = Math.min(1, (now - T.t0) / T.dur), e = T.ease(u); let any = false; for (const k in T.to) { any = true; T.o[k] = T.f[k] + (T.to[k] - T.f[k]) * e; } if (u >= 1 || !any) { L.delete(T); T.res(); } }
  for (const f of ticks) f(now / 1000, dt / 1000);
}
export async function hop(g, x, y, z, dur = 520, h = .5) { // dolls travel by hopping
  const o = { u: 0 }, a = g.position.clone(); g.userData.hop = (g.userData.hop || 0) + 1; const id = g.userData.hop; const d = Math.hypot(x - a.x, z - a.z); const n = Math.max(1, Math.round(d / 1.6));
  const f = () => { if (g.userData.hop !== id) { ticks.delete(f); return; } const u = o.u, ph = (u * n) % 1; g.position.set(a.x + (x - a.x) * u, a.y + (y - a.y) * u + (u < 1 ? Math.sin(ph * Math.PI) * h : 0), a.z + (z - a.z) * u); };
  ticks.add(f); await tw(o, { u: 1 }, dur, n > 1 ? lin : io); f(); ticks.delete(f);
}
export const show = (g, on, d = 350) => { const s = g.userData.s || 1; if (on) { g.visible = true; tw(g.scale, { x: s, y: s, z: s }, d, back); } else tw(g.scale, { x: .001, y: .001, z: .001 }, d * .7, io).then(() => { if (g.scale.x < .01) g.visible = false; }); };
export const rnd = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
