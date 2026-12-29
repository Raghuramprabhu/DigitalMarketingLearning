// Geometry helpers and machine parts. Units are roughly metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const PITCH = (2 * Math.PI * 0.17) / 30;          // tooth spacing shared by every gear and rack
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));

// Project UVs from the dominant normal so textures keep one physical scale everywhere.
export function boxUV(geo, k = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let j = i; j < i + 3; j++) {
      const x = p.getX(j), y = p.getY(j), z = p.getZ(j);
      let u, v; if (ny >= nx && ny >= nz) { u = x; v = z; } else if (nx >= nz) { u = z; v = y; } else { u = x; v = y; }
      uv[j * 2] = u * k; uv[j * 2 + 1] = v * k;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
  return g;
}

export class Buckets {
  constructor() { this.b = {}; }
  add(mat, geo, m, k = 1) { const g = geo.clone(); if (m) g.applyMatrix4(m); (this.b[mat] ||= []).push(boxUV(g, k)); return this; }
  build(mats, parent, opt = {}) {
    for (const [name, list] of Object.entries(this.b)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mats[name]);
      mesh.castShadow = opt.cast !== false; mesh.receiveShadow = true; mesh.name = name; parent.add(mesh);
    }
  }
}
export const box = (w, h, d, r = 0.008) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
export const cyl = (r1, r2, h, s = 20) => new THREE.CylinderGeometry(r1, r2, h, s);
export const lathe = (pts, s = 40) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), s); return creased(g); };
function creased(g) { const n = g.toNonIndexed(); n.computeVertexNormals(); return smoothAround(n); }
// Smooth normals around the axis but keep hard edges between profile steps.
function smoothAround(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i += 3) {
    let nr = 0, ny = 0; 
    for (let j = i; j < i + 3; j++) { const r = Math.hypot(p.getX(j), p.getZ(j)) || 1e-6; nr += (n.getX(j) * p.getX(j) + n.getZ(j) * p.getZ(j)) / r; ny += n.getY(j); }
    const L = Math.hypot(nr, ny) || 1; nr /= L; ny /= L;
    for (let j = i; j < i + 3; j++) { const r = Math.hypot(p.getX(j), p.getZ(j)); if (r < 1e-5) n.setXYZ(j, 0, ny, 0); else n.setXYZ(j, nr * p.getX(j) / r, ny, nr * p.getZ(j) / r); }
  }
  return g;
}

export function gear({ n, r = n * PITCH / (2 * Math.PI), t = 0.026, bore = 0.02, spokes = 0, rim = 0.03, hub = 0.05, holes = 0, bevel = 0.0016 }) {
  const m = PITCH / Math.PI, ro = r + m * 0.92, ri = r - m * 1.15, s = new THREE.Shape(), da = 2 * Math.PI / n;
  for (let i = 0; i < n; i++) {
    const a = i * da, P = (rr, aa) => [Math.cos(aa) * rr, Math.sin(aa) * rr];
    const pts = [P(ri, a - da * .36), P(r, a - da * .25), P(ro, a - da * .12), P(ro, a + da * .12), P(r, a + da * .25), P(ri, a + da * .36)];
    pts.forEach((q, k) => (i === 0 && k === 0) ? s.moveTo(...q) : s.lineTo(...q));
  }
  s.closePath();
  const h = new THREE.Path(); h.absarc(0, 0, bore, 0, Math.PI * 2, true); s.holes.push(h);
  if (spokes) {
    const r1 = hub, r2 = ri - rim;
    for (let i = 0; i < spokes; i++) {
      const a0 = i / spokes * Math.PI * 2, w = Math.PI * 2 / spokes, g1 = .016 / r1 + .05, g2 = .016 / r2 + .02, q = new THREE.Path();
      q.absarc(0, 0, r2, a0 + g2, a0 + w - g2, false); q.absarc(0, 0, r1, a0 + w - g1, a0 + g1, true); q.closePath(); s.holes.push(q);
    }
  }
  for (let i = 0; i < holes; i++) { const a = i / holes * Math.PI * 2, q = new THREE.Path(), rr = (hub + ri) / 2; q.absarc(Math.cos(a) * rr, Math.sin(a) * rr, (ri - hub) * .26, 0, Math.PI * 2, true); s.holes.push(q); }
  const g = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: n > 40 ? 10 : 7 });
  g.translate(0, 0, -t / 2 + bevel); g.rotateX(-Math.PI / 2); return g;
}

export function rack(len, t = 0.022) {
  const n = Math.round(len / PITCH), m = PITCH / Math.PI, w = 0.036, s = new THREE.Shape(), o = w + m * .85, i = w - m * 1.1, x0 = -n * PITCH / 2;
  const side = (sg, rev) => { const a = []; for (let k = 0; k < n; k++) { const x = x0 + k * PITCH; a.push([x + PITCH * .14, i * sg], [x + PITCH * .36, o * sg], [x + PITCH * .64, o * sg], [x + PITCH * .86, i * sg]); } return rev ? a.reverse() : a; };
  [...side(-1), ...side(1, true)].forEach((p, k) => k ? s.lineTo(...p) : s.moveTo(...p)); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); g.rotateX(-Math.PI / 2); return g;
}

export function turnedLeg(h, r) {
  const k = h; return lathe([[0, 0], [r * 1.9, 0], [r * 1.9, k * .05], [r * 1.35, k * .08], [r * 1.5, k * .12], [r * 1.05, k * .16], [r * .8, k * .3], [r * .72, k * .55], [r * .86, k * .78], [r * 1.2, k * .84], [r * 1.0, k * .87], [r * 1.5, k * .93], [r * 1.7, k * .96], [r * 1.7, k], [0, k]], 24);
}
export { mergeGeometries, RoundedBoxGeometry };
