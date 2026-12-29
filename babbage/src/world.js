// The workshop and the engine: builds every object, and exposes the moving parts.
import * as THREE from 'three';
import { PITCH, M, Buckets, box, cyl, lathe, gear, rack, turnedLeg, boxUV, mergeGeometries } from './parts.js';
import * as art from './art.js';

export const LEVELS = 8, NC = 24, LV = .2, BASE = .92, R = .17;
export const colX = i => .8 + (i % 12) * .46, colZ = i => i < 12 ? .342 : -.342;
export const lvY = l => BASE + l * LV;
export const AX = { a: { i: 24, x: -.95, z: .342 }, b: { i: 25, x: -1.55, z: .342 }, out: { i: 26, x: -2.15, z: .342 } };
export const MC = { x: -1.7, z: -.72 };                      // centre of the mill
export const STEP = PITCH * 3;                                // rack travel for one digit

export async function loadTextures(base, onp) {
  const names = ['floor', 'floor_h', 'floor_r', 'mahogany', 'metal_r', 'metal_t', 'cast_h', 'plaster', 'plaster_h', 'card'], L = new THREE.TextureLoader(), T = {}; let n = 0;
  await Promise.all(names.map(async k => { const t = T[k] = await L.loadAsync(`${base}tex/${k}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (['floor', 'mahogany', 'metal_t', 'plaster', 'card'].includes(k)) t.colorSpace = THREE.SRGBColorSpace; onp(++n / names.length); }));
  return T;
}

export function buildWorld(scene, T, hi) {
  const W = { engine: new THREE.Group(), room: new THREE.Group(), proxies: [], clip: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 60), ghostClip: new THREE.Plane(new THREE.Vector3(1, 0, 0), -60) };
  scene.add(W.engine, W.room);
  const cp = [W.clip], S = (o) => new THREE.MeshStandardMaterial(o);
  const metal = (color, rough, extra = {}) => S({ color, metalness: 1, roughness: rough, roughnessMap: T.metal_r, map: T.metal_t, clippingPlanes: cp, ...extra });
  const mats = W.mats = {
    brass: metal(0xe0b768, .66), bronze: metal(0xc08a58, .8), steel: metal(0x9ba5ac, .62), dark: metal(0x6b7278, .9),
    iron: S({ color: 0x2a4a40, roughness: .5, metalness: .12, bumpMap: T.cast_h, bumpScale: 1.1, clippingPlanes: cp }),
    ironR: S({ color: 0x33434a, roughness: .62, metalness: .2, bumpMap: T.cast_h, bumpScale: 1 }),
    wood: S({ map: T.mahogany, roughness: .42, clippingPlanes: cp }), bench: S({ map: T.mahogany, color: 0xf2dcc4, roughness: .5 }),
    plaster: S({ map: T.plaster, bumpMap: T.plaster_h, bumpScale: 1.4, roughness: .94 }), dado: S({ color: 0x9db4b8, roughness: .56, bumpMap: T.plaster_h, bumpScale: .5 }),
    beam: S({ map: T.floor, roughnessMap: T.floor_r, color: 0xd9c3a4, roughness: 1 }), frame: S({ color: 0xe6eae8, roughness: .5 }), paper: S({ map: T.card, roughness: .9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .04, transmission: 0, transparent: true, opacity: .16, metalness: 0, clearcoat: 1 }), black: S({ color: 0x15181a, roughness: .35 }), leather: S({ color: 0x5a2b22, roughness: .62, bumpMap: T.cast_h, bumpScale: .6 }), wax: S({ color: 0xf4ecd6, roughness: .5 })
  };
  W.cl = m => { const c = m.clone(); c.clippingPlanes = cp; c.clipShadows = true; return c; }; for (const k of ['brass', 'bronze', 'steel', 'dark', 'iron', 'wood']) mats[k].clipShadows = true;
  room(W, T, mats, hi); engine(W, T, mats, hi); desk(W, T, mats); ghost(W); proxies(W, scene);
  return W;
}

function room(W, T, mats, hi) {
  const g = W.room, X0 = -7, X1 = 9, Z0 = -4.6, Z1 = 7, H = 5.1, cx = (X0 + X1) / 2;
  const fl = T.floor, rep = (t) => { t.repeat.set(1 / 3.6, 1 / 1.7); }; 
  const f = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0); f.rotateX(-Math.PI / 2); const fg = boxUV(f, 1);
  const ft = [T.floor, T.floor_h, T.floor_r].map(t => { const c = t.clone(); rep(c); return c; });
  const floor = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: ft[0], bumpMap: ft[1], bumpScale: 2.2, roughnessMap: ft[2], roughness: .92 })); floor.position.set(cx, 0, (Z0 + Z1) / 2); floor.receiveShadow = true; g.add(floor);
  const B = new Buckets(), NB = new Buckets(), winB = new Buckets();
  // walls with real window openings
  const wall = (len, wins, m, cast = true) => {
    const s = new THREE.Shape(); s.moveTo(-len / 2, 1.05); s.lineTo(len / 2, 1.05); s.lineTo(len / 2, H); s.lineTo(-len / 2, H); s.closePath();
    for (const x of wins) { const w = .95, y0 = 1.25, y1 = 3.75, p = new THREE.Path(); p.moveTo(x - w, y0); p.lineTo(x + w, y0); p.lineTo(x + w, y1); p.absellipse(x, y1, w, .5, 0, Math.PI, false); p.closePath(); s.holes.push(p); }
    const e = new THREE.ExtrudeGeometry(s, { depth: .34, bevelEnabled: false, curveSegments: 18 }); e.translate(0, 0, -.34); (cast ? B : NB).add('plaster', e, m, .42);
    const panel = (x, w) => { (cast ? B : NB).add('dado', box(w - .1, .74, .02, .008), m.clone().multiply(M(x, .55, .012)), .8); };
    (cast ? B : NB).add('dado', box(len, 1.05, .3, .002), m.clone().multiply(M(0, .525, -.15)), .8);
    (cast ? B : NB).add('dado', box(len, .06, .09), m.clone().multiply(M(0, 1.06, .02)), .8); (cast ? B : NB).add('dado', box(len, .17, .05), m.clone().multiply(M(0, .085, .02)), .8);
    const np = Math.round(len / .8); for (let i = 0; i < np; i++) panel(-len / 2 + (i + .5) * len / np, len / np);
    for (const x of wins) {
      const mm = (a, b, c) => m.clone().multiply(M(x + a, b, c)); const w = .95, y0 = 1.25, y1 = 3.75;
      winB.add('frame', box(w * 2 + .16, .07, .46), mm(0, y0 - .02, -.1), 1);
      for (const a of [-w + .03, w - .03]) winB.add('frame', box(.06, y1 - y0, .09), mm(a, (y0 + y1) / 2, -.2), 1);
      for (const a of [-w / 3, w / 3]) winB.add('frame', box(.032, y1 - y0 + .42, .05), mm(a, (y0 + y1) / 2 + .21, -.2), 1);
      for (let k = 0; k <= 5; k++) winB.add('frame', box(w * 2, k === 0 || k === 5 ? .055 : .03, .05), mm(0, y0 + .02 + k * (y1 - y0 - .02) / 5, -.2), 1);
      const arc = new THREE.TorusGeometry(1, .035, 8, 24, Math.PI); winB.add('frame', arc, m.clone().multiply(M(x, y1, -.2, 0, 0, 0, [w - .03, .47, 1])), 1);
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 4.2), W.skyMat ||= new THREE.MeshBasicMaterial({ map: art.skyline(), color: new THREE.Color(2.7, 2.7, 2.75) })); sky.applyMatrix4(mm(0, 2.55, -1.15)); sky.userData.sky = true; g.add(sky);
    }
  };
  W.wins = [-4.6, -1.25, 2.1, 5.45]; wall(X1 - X0, W.wins.map(x => x - cx), M(cx, 0, Z0));
  wall(Z1 - Z0, [-.9 , 2.6], M(X0, 0, (Z0 + Z1) / 2, 0, Math.PI / 2), true);
  wall(Z1 - Z0, [], M(X1, 0, (Z0 + Z1) / 2, 0, -Math.PI / 2), false); wall(X1 - X0, [-5, -1.6, 1.8, 5.2], M(cx, 0, Z1, 0, Math.PI), false);
  // ceiling
  const c = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0); c.rotateX(Math.PI / 2); NB.add('plaster', c, M(cx, H, (Z0 + Z1) / 2), .4);
  for (let i = 0; i < 6; i++) NB.add('beam', box(.26, .3, Z1 - Z0, .012), M(X0 + 1.2 + i * 2.75, H - .15, (Z0 + Z1) / 2), .3); NB.add('beam', box(X1 - X0, .22, .24, .012), M(cx, H - .4, -.4), .3);
  B.build(mats, g); winB.build(mats, g); NB.build(mats, g, { cast: false });
  // plan pinned between two windows
  const pd = new THREE.Mesh(new THREE.PlaneGeometry(1.24, .715), new THREE.MeshStandardMaterial({ map: art.planDrawing(T.card.image), roughness: .92 })); pd.position.set(.42, 2.35, Z0 + .035); pd.castShadow = pd.receiveShadow = true; g.add(pd); W.plan = pd;
  const fr = new Buckets(); for (const y of [-.385, .385]) fr.add('wood', box(1.36, .055, .045), M(.42, 2.35 + y, Z0 + .03), 1.4); for (const x of [-.655, .655]) fr.add('wood', box(.055, .82, .045), M(.42 + x, 2.35, Z0 + .03), 1.4); fr.build({ wood: mats.bench }, g);
  // light shafts and dust
  W.shafts = new THREE.Group(); const sm = W.shaftMat = new THREE.MeshBasicMaterial({ map: art.shaft(), color: 0xfff2d6, transparent: true, opacity: .028, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (const x of W.wins) for (let k = 0; k < 3; k++) { const q = new THREE.PlaneGeometry(.62, 5.4); q.translate(0, -2.7, 0); const m = new THREE.Mesh(q, sm); m.position.set(x - .62 + k * .62, 3.5, Z0 + .1); m.rotation.set(-.98, 0, .0); m.userData.nohit = true; W.shafts.add(m); } g.add(W.shafts);
  const n = hi ? 420 : 180, p = new Float32Array(n * 3); W.moteSeed = []; for (let i = 0; i < n; i++) { p[i * 3] = -6 + Math.random() * 14; p[i * 3 + 1] = .4 + Math.random() * 3.6; p[i * 3 + 2] = -4 + Math.random() * 8; W.moteSeed.push(Math.random() * 6.28); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(p, 3)); W.motes = new THREE.Points(pg, new THREE.PointsMaterial({ map: art.mote(), size: .016, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); g.add(W.motes);
}

function engine(W, T, mats, hi) {
  const g = W.engine, B = new Buckets(), k = 2.4, top = lvY(LEVELS - 1) + .16;
  // --- bed plates and legs
  const bedY = .7, bx0 = .42, bx1 = 6.28, bcx = (bx0 + bx1) / 2, bl = bx1 - bx0;
  B.add('iron', box(bl, .07, 1.32, .014), M(bcx, bedY, 0), k).add('iron', box(bl - .08, .06, 1.22, .01), M(bcx, bedY + .055, 0), k).add('iron', box(bl - .16, .12, 1.12, .01), M(bcx, bedY - .09, 0), k);
  for (const z of [-.52, .52]) for (let i = 0; i < 5; i++) B.add('iron', turnedLeg(.62, .05), M(bx0 + .26 + i * (bl - .52) / 4, 0, z), k);
  for (const z of [-.52, .52]) B.add('iron', box(bl - .6, .035, .05), M(bcx, .19, z), k);
  const ringPts = (r0, r1, y0, y1) => lathe([[r0, y0], [r1 - .03, y0], [r1, y0 + .025], [r1, y1 - .02], [r1 - .02, y1], [r0, y1], [r0, y0]], 72);
  const mx = MC.x, mz = MC.z + .1, mr = 1.56; W.mr = mr; W.mz = mz;
  B.add('iron', ringPts(0.01, mr, bedY - .035, bedY + .035), M(mx, 0, mz), k).add('iron', ringPts(.01, mr - .06, bedY + .03, bedY + .085), M(mx, 0, mz), k).add('iron', ringPts(.5, mr - .12, bedY - .15, bedY - .03), M(mx, 0, mz), k);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + .22; B.add('iron', turnedLeg(.56, .06), M(mx + Math.cos(a) * (mr - .22), 0, mz + Math.sin(a) * (mr - .22)), k); }
  B.add('iron', box(.6, .07, .5, .014), M(.12, bedY, 0), k);
  // --- pillars, top rails, bolts
  const pillar = lathe([[0, 0], [.052, 0], [.052, .03], [.036, .045], [.03, .09], [.024, .2], [.022, 1.4], [.03, 1.53], [.042, 1.56], [.042, 1.6], [0, 1.6]], 20), ph = (top - bedY - .08) / 1.6;
  const nut = mergeGeometries([cyl(.026, .026, .022, 6), cyl(.011, .011, .05, 12)].map(q => { const n = q.toNonIndexed(); n.computeVertexNormals(); return n; }));
  for (const z of [-.6, .6]) {
    B.add('iron', box(bl, .045, .1), M(bcx, top + .02, z * .57), k); B.add('brass', box(bl, .012, .03, .003), M(bcx, top + .049, z * .57), k);
    for (let i = 0; i < 5; i++) { const x = bx0 + .13 + i * 5.52 / 4 + (i ? 0 : 0); B.add('steel', pillar, M(x, bedY + .08, z * .93, 0, 0, 0, [1, ph, 1]), k); B.add('iron', box(.06, .04, .24), M(x, top + .02, z * .75), k); B.add('steel', nut, M(x, top + .06, z * .93), 6); }
  }
  for (let i = 0; i < 5; i++) B.add('iron', box(.06, .04, .7), M(bx0 + .13 + i * 5.52 / 4, top + .02, 0), k);
  const tr = ringPts(mr - .3, mr - .14, top + .0, top + .045); B.add('iron', tr, M(mx, 0, mz), k); B.add('brass', ringPts(mr - .235, mr - .205, top + .043, top + .056), M(mx, 0, mz), k);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; const px = mx + Math.cos(a) * (mr - .22), pz = mz + Math.sin(a) * (mr - .22); if (pz > .3 && px > -2.75 && px < -.6) continue; B.add('steel', pillar, M(px, bedY + .08, pz, 0, 0, 0, [1.25, ph, 1.25]), k); B.add('steel', nut, M(px, top + .065, pz), 6); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .1, L = mr - .3; B.add('iron', box(L, .035, .06), M(mx + Math.cos(a) * L / 2, top + .02, mz + Math.sin(a) * L / 2, 0, -a, 0), k); } B.add('iron', lathe([[0, 0], [.13, 0], [.13, .05], [.07, .07], [.05, .11], [0, .11]], 32), M(mx, top, mz), k);
  B.add('iron', box(1.75, .04, .1), M(-1.55, top + .02, .342), k); B.add('brass', box(1.75, .012, .03, .003), M(-1.55, top + .046, .342), k); for (const x of [-2.4, -.7]) B.add('iron', box(.07, .04, .5), M(x, top + .02, .16), k);
  // --- axles, collars and finials for each figure column
  const finial = lathe([[0, 0], [.03, 0], [.03, .02], [.018, .03], [.026, .05], [.02, .072], [0, .082]], 20), collar = lathe([[.012, 0], [.06, 0], [.06, .02], [.036, .03], [.036, .055], [.012, .055]], 24);
  const cols = [...Array(NC).keys()].map(i => [colX(i), colZ(i)]).concat([[AX.a.x, AX.a.z], [AX.b.x, AX.b.z], [AX.out.x, AX.out.z]]); W.cols = cols;
  for (const [x, z] of cols) { B.add('steel', cyl(.0145, .0145, top - bedY, 14), M(x, (top + bedY) / 2 + .02, z), 4).add('brass', finial, M(x, top + .045, z), k).add('brass', collar, M(x, bedY + .083, z), k); const sz = Math.sign(z) * (.342 - .104); B.add('steel', cyl(.009, .009, top - bedY, 10), M(x, (top + bedY) / 2, sz), 4); }
  // --- rack guides
  for (const x of [.44, 6.24]) { B.add('steel', box(.03, 1.72, .012, .002), M(x, BASE + .72, .052), k); B.add('steel', box(.03, 1.72, .012, .002), M(x, BASE + .72, -.052), k); }
  // --- card reader
  const rx = W.rx = -4.05, rz = .55, py = W.py = 1.58; W.rz = rz;
  for (const s of [-1, 1]) { const x = rx + s * .44; const sh = new THREE.Shape(); sh.moveTo(-.42, 0); sh.quadraticCurveTo(-.12, .5, -.085, 1.3); sh.lineTo(-.085, 1.72); sh.absarc(0, 1.72, .085, Math.PI, 0, true); sh.lineTo(.085, 1.3); sh.quadraticCurveTo(.12, .5, .42, 0); sh.lineTo(.3, 0); sh.quadraticCurveTo(.0, .62, -.3, 0); sh.closePath(); const h1 = new THREE.Path(); h1.absellipse(0, .86, .04, .22, 0, 6.283, true); sh.holes.push(h1); const e = new THREE.ExtrudeGeometry(sh, { depth: .045, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2, curveSegments: 16 }); e.translate(0, 0, -.0225); e.rotateY(Math.PI / 2); B.add('iron', e, M(x, .02, rz), k); B.add('brass', lathe([[0, 0], [.055, 0], [.055, .02], [.03, .035], [0, .035]], 24), M(x + s * .03, py, rz, 0, 0, -s * Math.PI / 2), k); }
  B.add('steel', cyl(.016, .016, .94, 14), M(rx, .62, rz, 0, 0, Math.PI / 2), 4).add('steel', cyl(.013, .013, .94, 14), M(rx, 1.2, rz - .02, 0, 0, Math.PI / 2), 4).add('wood', box(1.2, .04, .5), M(rx, .1, rz + .95), 1.4).add('wood', box(1.2, .2, .025), M(rx, .2, rz + 1.2), 1.4).add('wood', box(1.2, .2, .025), M(rx, .2, rz + .7), 1.4);
  for (const s of [-1, 1]) B.add('wood', box(.025, .2, .5), M(rx + s * .6, .2, rz + .95), 1.4); B.add('steel', cyl(.02, .02, 1.7, 16), M(rx + 1.2, .5, rz - .4, 0, 0, Math.PI / 2), 4);
  // --- flywheel and crank
  const fx = 6.75, fy = 1.0, fz = .32; W.fly = new THREE.Group(); W.fly.position.set(fx, fy, fz); const FB = new Buckets(); const rimT = new THREE.TorusGeometry(.56, .035, 16, 72); FB.add('iron', rimT, M(), k).add('iron', cyl(.08, .08, .13, 28), M(0, 0, 0, Math.PI / 2), k).add('brass', cyl(.035, .035, .19, 24), M(0, 0, .01, Math.PI / 2), k);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const sp = lathe([[0, 0], [.03, 0], [.02, .1], [.017, .3], [.024, .46], [0, .46]], 14); FB.add('iron', sp, M(Math.cos(a) * .07, Math.sin(a) * .07, 0, 0, 0, a - Math.PI / 2), k); }
  FB.add('steel', cyl(.017, .017, .2, 16), M(.42, 0, .1, Math.PI / 2), 4).add('wood', lathe([[0, 0], [.024, 0], [.032, .05], [.026, .13], [.03, .16], [0, .17]], 20), M(.42, 0, .11, Math.PI / 2), 2); FB.build(mats, W.fly); g.add(W.fly);
  B.add('steel', cyl(.025, .025, .9, 18), M(fx, fy, fz - .38, Math.PI / 2), 4); for (const z of [fz - .16, fz - .74]) { const s = new THREE.Shape(); s.moveTo(-.2, 0); s.lineTo(-.06, .95); s.absarc(0, .98, .07, Math.PI, 0, true); s.lineTo(.2, 0); s.lineTo(.12, 0); s.lineTo(0, .7); s.lineTo(-.12, 0); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2 }); B.add('iron', e, M(fx, 0, z - .025), k); }
  // --- barrels
  W.barrels = []; for (const [x, z] of [[-3.0, -1.35], [-2.62, -1.75]]) { const q = new THREE.Group(); q.position.set(x, 0, z); const BB = new Buckets(); BB.add('dark', lathe([[0, .82], [.19, .82], [.19, .86], [.165, .87], [.165, 2.2], [.19, 2.21], [.19, 2.25], [0, 2.25]], 40), M(), k); const st = []; let r = 91; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) for (let j = 0; j < 14; j++) if (rnd() > .55) { const a = j / 14 * 6.283, c = cyl(.0085, .01, .022, 8); c.rotateX(Math.PI / 2); c.applyMatrix4(M(Math.sin(a) * .174, .9 + i * .05, Math.cos(a) * .174, 0, a, 0)); st.push(c); } BB.add('brass', mergeGeometries(st), M(), 4); BB.build(mats, q); g.add(q); W.barrels.push(q); }
  B.build(mats, g);
  // --- number plates
  const pm = i => new THREE.MeshStandardMaterial({ map: art.plate(i + 1), roughness: .28, metalness: .05, alphaTest: .5, clippingPlanes: [W.clip] }); W.plates = []; const pg = new THREE.PlaneGeometry(.17, .113);
  for (let i = 0; i < NC; i++) { const m = pm(i), z = colZ(i), s = Math.sign(z); const a = new THREE.Mesh(pg, m); a.position.set(colX(i), top + .115, i < 12 ? z + .02 : z); a.rotation.x = -.18; g.add(a); const b = new THREE.Mesh(pg, m); b.position.set(colX(i), bedY + .0, s * .664); if (s < 0) b.rotation.y = Math.PI; b.scale.setScalar(.8); g.add(b); W.plates.push(a); a.castShadow = true; }
  const bk = new Buckets(); for (let i = 0; i < NC; i++) bk.add('brass', cyl(.006, .006, .1, 8), M(colX(i), top + .07, (i < 12 ? colZ(i) + .015 : colZ(i)) - .008), 4); bk.build(mats, g);

  // --- figure wheels (instanced)
  const N = cols.length * LEVELS, [dt, db] = art.digitBand();
  const rimG = new THREE.CylinderGeometry(.1705, .1705, .086, hi ? 60 : 44, 1, true);
  const drum = lathe([[.016, -.047], [.166, -.047], [.17, -.043], [.17, .043], [.166, .047], [.148, .047], [.138, .031], [.06, .036], [.048, .05], [.018, .05]], hi ? 48 : 36);
  const gg = gear({ n: 30, t: .026, bore: .016, hub: .05 }); gg.translate(0, -.068, 0); const body = mergeGeometries([boxUV(drum, 3), boxUV(gg, 3)]);
  const rimMat = W.rimMat = new THREE.MeshStandardMaterial({ map: dt, bumpMap: db, bumpScale: -1.1, color: 0xefc879, metalness: .92, roughness: .36, clippingPlanes: cpOf(W) });
  W.rims = new THREE.InstancedMesh(rimG, rimMat, N); W.body = new THREE.InstancedMesh(body, mats.brass, N); W.body.instanceMatrix = W.rims.instanceMatrix;
  for (const m of [W.rims, W.body]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); g.add(m); } W.rims.castShadow = false;
  W.v = new Float32Array(N); W.tint = Array.from({ length: N }, () => 1); W.vDirty = true; W.hide = new Uint8Array(cols.length);
  // --- pinions (one set per column, engages by dropping into mesh)
  const pn = gear({ n: 12, t: .05, bore: .009, hub: .02, bevel: .001 }); W.pin = new THREE.InstancedMesh(boxUV(pn, 4), mats.bronze, N); W.pin.castShadow = W.pin.receiveShadow = true; W.pin.frustumCulled = false; W.pin.setColorAt(0, new THREE.Color(1, 1, 1)); g.add(W.pin); W.eng = new Float32Array(cols.length); W.pinRot = new Float32Array(N);
  // --- racks
  const rk = boxUV(rack(9.3), 3); W.racks = []; for (let l = 0; l < LEVELS; l++) { const m = new THREE.Mesh(rk, mats.steelRack ||= W.cl(mats.steel)); m.position.set(1.72, lvY(l) - .068, 0); m.castShadow = m.receiveShadow = true; g.add(m); W.racks.push(m); } W.rk = new Float32Array(LEVELS);
  // --- reading frames in front of the front digits
  const fs = new THREE.Shape(); fs.moveTo(-.062, -.05); fs.lineTo(.062, -.05); fs.lineTo(.062, .05); fs.lineTo(-.062, .05); fs.closePath(); const fh = new THREE.Path(); fh.moveTo(-.051, -.0415); fh.lineTo(-.051, .0415); fh.lineTo(.051, .0415); fh.lineTo(.051, -.0415); fh.closePath(); fs.holes.push(fh); const fe = new THREE.ExtrudeGeometry(fs, { depth: .006, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 1 });
  const front = cols.map((c, i) => [c, i]).filter(([c]) => c[1] > 0); W.frames = new THREE.InstancedMesh(boxUV(fe, 4), mats.steel, front.length * LEVELS); let q = 0; for (const [[x, z]] of front) for (let l = 0; l < LEVELS; l++) W.frames.setMatrixAt(q++, M(x, lvY(l), z + .176)); W.cut = list => { W.hide.fill(0); for (const c of list) W.hide[c] = 1; front.forEach(([[x, z], c], k) => { for (let l = 0; l < LEVELS; l++) W.frames.setMatrixAt(k * LEVELS + l, W.hide[c] ? M(0, -9, 0) : M(x, lvY(l), z + .176)); }); W.frames.instanceMatrix.needsUpdate = true; W.vDirty = true; }; W.frames.castShadow = true; g.add(W.frames);
  const FB2 = new Buckets(); for (const [[x, z]] of front) for (const s of [-.066, .066]) FB2.add('steel', cyl(.0045, .0045, 1.66, 8), M(x + s, BASE + .72, z + .179), 4); FB2.build(mats, g);
  // --- mill: great central wheels and the ring of working axes
  const cg = boxUV(gear({ n: 104, t: .03, bore: .03, spokes: 8, rim: .05, hub: .09, bevel: .002 }), 2.2); W.central = new THREE.InstancedMesh(cg, mats.brass, LEVELS); W.central.castShadow = W.central.receiveShadow = true; W.central.frustumCulled = false; g.add(W.central); W.cr = 104 * PITCH / 6.2832; W.ccz = -(W.cr + .036); W.cRot = 0;
  const cb = new Buckets(); cb.add('steel', cyl(.032, .032, top - bedY + .1, 20), M(mx, (top + bedY) / 2 + .02, W.ccz), 4); 
  const sat = []; for (let i = 0; i < 9; i++) { const a = -Math.PI * (.02 + i * .12) ; const rr = W.cr + .17; const x = mx + Math.cos(a) * rr, z = W.ccz + Math.sin(a) * rr; sat.push([x, z]); cb.add('steel', cyl(.014, .014, top - bedY, 12), M(x, (top + bedY) / 2, z), 4).add('brass', finial, M(x, top + .02, z), k); } cb.build(mats, g);
  W.sat = sat; const sg = boxUV(gear({ n: 30, t: .03, bore: .014, spokes: 5, rim: .022, hub: .04 }), 3); W.sats = new THREE.InstancedMesh(sg, mats.bronze, sat.length * LEVELS); W.sats.castShadow = W.sats.receiveShadow = true; W.sats.frustumCulled = false; g.add(W.sats);
  // --- carrying levers and the chain of wires beside the result axis
  W.cx = AX.out.x + .245; W.cz = .43; const lv = new Buckets(); const arm = new THREE.Shape(); arm.moveTo(-.012, -.016); arm.lineTo(-.105, -.008); arm.lineTo(-.118, .012); arm.lineTo(-.1, .014); arm.lineTo(-.012, .016); arm.absarc(0, 0, .022, 2.4, -2.4, true); arm.closePath(); const ae = new THREE.ExtrudeGeometry(arm, { depth: .022, bevelEnabled: true, bevelSize: .0015, bevelThickness: .0015, bevelSegments: 1 }); ae.rotateX(-Math.PI / 2);
  W.arms = []; W.wires = []; for (let l = 0; l < LEVELS; l++) { const m = new THREE.Mesh(boxUV(ae, 4), W.cl(mats.arm ||= W.cl(mats.steel))); m.position.set(W.cx, lvY(l) - .06, W.cz); m.castShadow = true; g.add(m); W.arms.push(m); const w = new THREE.Mesh(boxUV(cyl(.0135, .0135, LV - .012, 14), 4), W.cl(mats.arm)); w.position.set(W.cx + .05, lvY(l) - .02, W.cz); w.castShadow = true; g.add(w); W.wires.push(w); }
  const c2 = new Buckets(); c2.add('steel', cyl(.01, .01, top - bedY, 12), M(W.cx, (top + bedY) / 2, W.cz), 4); c2.build(mats, g); W.lift = new THREE.Mesh(boxUV(lathe([[0, 0], [.035, 0], [.035, .018], [.012, .03], [.012, .06], [0, .06]], 20), 4), mats.brass); W.lift.position.set(W.cx + .05, bedY + .085, W.cz); g.add(W.lift);
  // --- card prism and feelers
  W.prism = new THREE.Group(); W.prism.position.set(rx, py, rz); const PB = new Buckets(); const pr = box(.7, .25, .25, .006); PB.add('wood', pr, M(), 1.6); for (const s of [-1, 1]) PB.add('brass', cyl(.028, .028, .12, 20), M(s * .4, 0, 0, 0, 0, Math.PI / 2), 3); for (let f = 0; f < 4; f++) for (const s of [-1, 1]) { const m = M(0, 0, 0, f * Math.PI / 2); PB.add('brass', lathe([[0, 0], [.011, 0], [.009, .018], [0, .024]], 12), m.multiply(M(s * .268, 0, .125, Math.PI / 2)), 4); } PB.build(mats, W.prism); g.add(W.prism);
  W.feel = new THREE.Group(); W.feel.position.set(rx, py - .40, rz + .262); const FE = new Buckets(); FE.add('brass', box(.62, .04, .03), M(0, .31, .055), 3).add('steel', cyl(.012, .012, .8, 12), M(0, 0, 0, 0, 0, Math.PI / 2), 4); for (const s of [-1, 1]) FE.add('iron', box(.03, .34, .025), M(s * .325, .16, .04), 3); W.pins = []; FE.build(mats, W.feel); for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(boxUV(mergeGeometries([cyl(.0065, .0065, .15, 10).toNonIndexed(), (() => { const c = new THREE.SphereGeometry(.011, 12, 8).toNonIndexed(); c.translate(0, .075, 0); return c; })()]), 4), mats.steel); p.rotation.x = Math.PI / 2; p.position.set(-.31 + .62 * (.127 + i * .09326), .332, .022); p.castShadow = true; W.feel.add(p); W.pins.push(p); } W.feel.rotation.x = 1.25; g.add(W.feel);
}
const cpOf = W => [W.clip];

function desk(W, T, mats) {
  const g = new THREE.Group(); W.desk = g; g.position.set(-4.75, 0, 3.15); g.rotation.y = .38; W.room.add(g); const B = new Buckets(), k = 1.3, h = .78;
  B.add('bench', box(1.9, .045, .95, .012), M(0, h - .022, 0), k).add('bench', box(1.74, .13, .82, .006), M(0, h - .11, 0), k); for (const x of [-.82, .82]) for (const z of [-.36, .36]) B.add('bench', turnedLeg(h - .12, .036), M(x, 0, z), k);
  for (const x of [-.45, .45]) { B.add('bench', box(.7, .09, .02, .004), M(x, h - .11, .415), k); B.add('brass', new THREE.SphereGeometry(.014, 14, 10), M(x, h - .11, .437), 3); }
  // closed books
  for (const [y, w, d, ry, mt] of [[.022, .34, .25, .12, 'leather'], [.064, .3, .22, -.2, 'ironR'], [.1, .26, .19, .3, 'leather']]) { B.add(mt, box(w, .036, d, .006), M(-.68, h + y, -.22, 0, ry), 4); B.add('paper', box(w - .012, .028, d - .012, .002), M(-.674, h + y, -.215, 0, ry), 3); }
  // ink bottle, quill, candle, loose wheels
  B.add('glass', lathe([[0, 0], [.034, 0], [.036, .01], [.036, .04], [.016, .052], [.016, .066], [.02, .07], [.013, .07], [.013, .05], [0, .05]], 28), M(.62, h, -.22), 2).add('black', cyl(.031, .031, .03, 24), M(.62, h + .02, -.22), 2);
  B.add('brass', lathe([[0, 0], [.075, 0], [.08, .012], [.055, .02], [.018, .03], [.014, .09], [.024, .12], [.024, .15], [.017, .15], [0, .14]], 32), M(.82, h, -.28), 3).add('wax', cyl(.0135, .0145, .13, 16), M(.82, h + .2, -.28), 2).add('black', cyl(.0015, .0015, .018, 6), M(.82, h + .272, -.28), 2);
  B.build(mats, g);
  const wb = mergeGeometries([boxUV(lathe([[.016, -.047], [.166, -.047], [.17, -.043], [.17, .043], [.166, .047], [.148, .047], [.138, .031], [.06, .036], [.048, .05], [.018, .05]], 44), 3)]); const [dt, db] = art.digitBand();
  for (const [x, z, s, ry, tilt] of [[.72, .24, .62, .6, 0], [-.62, .27, .5, 2, 0]]) { const q = new THREE.Group(); q.add(new THREE.Mesh(wb, W.deskBrass ||= Object.assign(mats.brass.clone(), { clippingPlanes: null }))); q.add(new THREE.Mesh(new THREE.CylinderGeometry(.1705, .1705, .086, 48, 1, true), W.deskRim ||= new THREE.MeshStandardMaterial({ map: dt, bumpMap: db, bumpScale: -1, color: 0xefc879, metalness: .92, roughness: .36 }))); q.children.forEach(m => m.castShadow = m.receiveShadow = true); q.scale.setScalar(s); q.position.set(x, h + .047 * s, z); q.rotation.set(tilt, ry, 0); g.add(q); }
  const qs = new THREE.Shape(); qs.moveTo(0, 0); qs.bezierCurveTo(.03, .08, .035, .22, .004, .3); qs.bezierCurveTo(-.02, .22, -.018, .1, 0, 0); const quill = new THREE.Mesh(new THREE.ShapeGeometry(qs, 14), new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: .8, side: 2 })); quill.position.set(.62, h + .06, -.22); quill.rotation.set(.2, .5, -.42); quill.castShadow = true; g.add(quill);
  // the open book of tables: curved pages
  const book = W.book = new THREE.Group(); book.position.set(0, h, .04); g.add(book); const cover = new THREE.Mesh(box(.76, .012, .53, .004), mats.leather); cover.position.y = .006; cover.castShadow = cover.receiveShadow = true; book.add(cover);
  const pgs = art.pages(T.card.image); W.pageMats = pgs.map(t => new THREE.MeshStandardMaterial({ map: t, roughness: .92, side: 2 })); W.pageHot = null; W.markPage = () => { W.pageHot ||= art.pages(T.card.image, 5)[1]; W.pageMats[1].map = W.pageHot; }; W.unmarkPage = () => { W.pageMats[1].map = pgs[1]; };
  W.pages = []; for (const s of [0, 1]) { const p = new THREE.PlaneGeometry(.36, .5, 24, 1); p.rotateX(-Math.PI / 2); const a = p.attributes.position; for (let i = 0; i < a.count; i++) { let u = (a.getX(i) + .18) / .36; if (!s) u = 1 - u; a.setY(i, .02 + .034 * Math.exp(-Math.pow((u - .16) / .2, 2)) * Math.min(1, u * 7) + .008 * (1 - u)); } p.computeVertexNormals(); const m = new THREE.Mesh(p, W.pageMats[s]); m.position.x = s ? .182 : -.182; m.castShadow = m.receiveShadow = true; book.add(m); W.pages.push(m); const bl = new THREE.Mesh(box(.35, .012, .49, .003), mats.paper); bl.position.set(s ? .18 : -.18, .0125, 0); book.add(bl); }
}

function ghost(W) {                                               // ink-line version of the engine
  const v = [], seg = (a, b) => v.push(...a, ...b), circ = (x, y, z, r, n = 28, ax = 'y') => { for (let i = 0; i < n; i++) { const p = [i, i + 1].map(j => { const a = j / n * 6.2832; return ax === 'y' ? [x + Math.cos(a) * r, y, z + Math.sin(a) * r] : [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; }); seg(...p); } };
  const top = lvY(7) + .16; for (const [x, z] of W.cols) { for (let l = 0; l < 8; l++) { circ(x, lvY(l) + .045, z, .17); circ(x, lvY(l) - .045, z, .17); } seg([x, .74, z], [x, top + .1, z]); }
  for (let l = 0; l < 8; l++) { for (const z of [-.03, .03]) seg([-2.8, lvY(l) - .068, z], [6.3, lvY(l) - .068, z]); circ(MC.x, lvY(l) - .068, W.ccz, W.cr, 64); circ(MC.x, lvY(l) - .068, W.ccz, .1, 20); for (const [x, z] of W.sat) circ(x, lvY(l) - .068, z, .17, 22); }
  for (const y of [.665, .735]) { circ(MC.x, y, W.mz, W.mr, 72); for (const z of [-.66, .66]) seg([.42, y, z], [6.28, y, z]); for (const x of [.42, 6.28]) seg([x, y, -.66], [x, y, .66]); } circ(MC.x, top, W.mz, W.mr - .14, 72); circ(MC.x, top, W.mz, W.mr - .3, 72);
  for (const z of [-.342, .342]) for (const d of [-.05, .05]) seg([.42, top, z + d], [6.28, top, z + d]); for (const z of [-.52, .52]) for (let i = 0; i < 5; i++) for (const d of [-.04, .04]) seg([.68 + i * 1.335 + d, 0, z], [.68 + i * 1.335 + d, .66, z]); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + .22, x = MC.x + Math.cos(a) * 1.34, z = W.mz + Math.sin(a) * 1.34; seg([x - .05, 0, z], [x - .05, .6, z]); seg([x + .05, 0, z], [x + .05, .6, z]); }
  for (const r of [.525, .595, .08]) circ(6.75, 1, .32, r, 64, 'z'); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; seg([6.75 + Math.cos(a) * .08, 1 + Math.sin(a) * .08, .32], [6.75 + Math.cos(a) * .53, 1 + Math.sin(a) * .53, .32]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); W.ghost = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x174a73, transparent: true, opacity: .8, clippingPlanes: [W.ghostClip], fog: false })); W.ghost.visible = false; W.ghost.frustumCulled = false; W.engine.add(W.ghost);
}

function proxies(W, scene) {
  const mt = new THREE.MeshBasicMaterial({ visible: false }), add = (id, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); m.position.set(x, y, z); m.userData.id = id; scene.add(m); W.proxies.push(m); };
  for (let i = 0; i < NC; i++) add('col' + i, .43, 2.02, .42, colX(i), 1.7, colZ(i) + (i < 12 ? .03 : -.03)); for (const [k, a] of Object.entries(AX)) add('axis-' + k, .4, 1.8, .4, a.x, 1.66, a.z + .02);
  add('mill', 2.6, 1.9, 1.7, MC.x, 1.6, -.95); add('rack', 1.05, 1.7, .3, -.1, 1.6, 0); add('reader', 1.1, 2.1, 1.2, W.rx, 1.1, W.rz + .3); add('fly', 1.2, 1.3, .3, 6.75, 1, .4); add('barrel', .75, 1.5, .7, -2.85, 1.55, -1.55);
}

// ---- moving parts: write simulation state into the instanced meshes
const _m = new THREE.Matrix4(), _c = new THREE.Color();
export function syncMachine(W) {
  if (!W.vDirty) return; W.vDirty = false; const n = W.cols.length;
  for (let c = 0; c < n; c++) { const [x, z] = W.cols[c], s = Math.sign(z); for (let l = 0; l < LEVELS; l++) { const i = c * LEVELS + l, y = lvY(l); _m.makeRotationY(-W.v[i] * Math.PI / 5); _m.setPosition(x, y, z); if (W.hide[c]) _m.makeScale(0, 0, 0); W.rims.setMatrixAt(i, _m); const t = W.tint[i]; _c.setRGB(t, t, t); W.rims.setColorAt(i, _c); W.body.setColorAt(i, _c); const e = W.eng[c]; _m.makeRotationY(W.pinRot[i] + (c % 2) * .26); _m.setPosition(x, y - .068 + (1 - e) * .075, s * .104); if (W.hide[c]) _m.makeScale(0, 0, 0); W.pin.setMatrixAt(i, _m); _c.setRGB(1 + e * .5, 1 + e * .35, 1 + e * .1); W.pin.setColorAt(i, _c); } }
  for (let l = 0; l < LEVELS; l++) { W.racks[l].position.x = 1.72 + W.rk[l]; _m.makeRotationY(W.cRot); _m.setPosition(MC.x, lvY(l) - .068, W.ccz); W.central.setMatrixAt(l, _m); W.sat.forEach(([x, z], k) => { _m.makeRotationY(-W.cRot * 104 / 30 + k * .7); _m.setPosition(x, lvY(l) - .068, z); W.sats.setMatrixAt(k * LEVELS + l, _m); }); }
  for (const m of [W.rims, W.pin, W.central, W.sats]) m.instanceMatrix.needsUpdate = true; for (const m of [W.rims, W.body, W.pin]) m.instanceColor.needsUpdate = true; W.shadowDirty = true;
}
