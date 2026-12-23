/* One Grain: the scene. A red lacquer table in a rice paddy, a toy king across from you.
   Source for ../stage.js. Rebuild: npx esbuild src/stage.src.js --bundle --minify --format=esm --outfile=stage.js */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, DirectionalLight, HemisphereLight, Mesh, Group, InstancedMesh, Object3D, Vector2, Vector3, Plane, Raycaster,
  Shape, Path, ExtrudeGeometry, LatheGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, BoxGeometry, PlaneGeometry, CircleGeometry, RingGeometry, CapsuleGeometry, ShapeGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, MeshLambertMaterial, CanvasTexture, TextureLoader, SRGBColorSpace, RepeatWrapping, PCFShadowMap, DoubleSide, DynamicDrawUsage, NeutralToneMapping, BufferAttribute
} from 'three';
import SHAPES from './shapes.json';

export const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const INK = 0x1b1c4a, RED = 0xc4202f, GOLD = 0xf5b301, WHITE = 0xffffff, SKYLOW = 0xe9f6f4;
export const ease = { out: t => 1 - Math.pow(1 - t, 4), io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, back: t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2), in: t => t * t * t, lin: t => t };
const FL = 'abcdefgh', rnd = (a = 1, b = 0) => b + Math.random() * (a - b), lerp = (a, b, t) => a + (b - a) * t;

export function createStage(canvas, base = './') {
  const R = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.outputColorSpace = SRGBColorSpace; R.toneMapping = NeutralToneMapping; R.toneMappingExposure = 1.08; R.shadowMap.enabled = true; R.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(50, 1, .1, 220); scene.fog = new Fog(SKYLOW, 34, 210);
  { const c = document.createElement('canvas'); c.width = 8; c.height = 512; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 512); l.addColorStop(0, '#58b4e6'); l.addColorStop(.34, '#a9dcf0'); l.addColorStop(.52, '#e9f6f4'); l.addColorStop(1, '#e9f6f4'); g.fillStyle = l; g.fillRect(0, 0, 8, 512); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; scene.background = t; }
  const sun = new DirectionalLight(0xfff4dc, 3.1); sun.position.set(-9, 17, 9); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 13, bottom: -11, near: 2, far: 46 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun, new HemisphereLight(0xdaf1ff, 0x7fae58, 1.55));

  /* ---- tween engine ---- */
  const tws = new Set(); let now = performance.now(), hot = 0;
  const tw = (ms, fn, e = ease.out, delay = 0) => new Promise(r => { if (CALM) ms = Math.min(ms, 1), delay = 0; tws.add({ t0: performance.now() + delay, ms, fn, e, r }); hot = performance.now() + ms + delay + 400; });
  const lac = (color, o = {}) => new MeshPhysicalMaterial(Object.assign({ color, roughness: .34, clearcoat: .75, clearcoatRoughness: .22 }, o));
  const add = (geo, mat, x = 0, y = 0, z = 0, p = scene, cast = true) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; p.add(m); return m; };
  const lathe = (pts, seg = 48) => new LatheGeometry(pts.map(p => new Vector2(p[0], p[1])), seg);

  /* ---- paddies ---- */
  const G0 = -4.6;
  {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), gr = ['#7fc24b', '#93cf55', '#6db548', '#a9d967', '#5fa944', '#8ed0c8', '#a6dbe0']; g.fillStyle = '#4f8f3c'; g.fillRect(0, 0, 1024, 1024);
    let y = 0; while (y < 1024) { const h = rnd(110, 54); let x = -rnd(60); while (x < 1024) { const w = rnd(250, 110); g.fillStyle = gr[Math.floor(Math.random() * gr.length)]; g.beginPath(); g.roundRect(x + 5, y + 5, w - 10, h - 10, 16); g.fill(); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2; for (let k = y + 14; k < y + h - 8; k += 9) { g.beginPath(); g.moveTo(x + 14, k); g.lineTo(x + w - 14, k + rnd(3, -3)); g.stroke(); } x += w; } y += h; }
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(4, 4); t.anisotropy = 8;
    const m = add(new PlaneGeometry(260, 260), new MeshLambertMaterial({ map: t }), 0, G0, -30, scene, false); m.rotation.x = -Math.PI / 2;
    [[-46, -92, 30, 9], [6, -112, 46, 11], [52, -90, 32, 8], [-90, -80, 34, 12], [94, -78, 36, 13]].forEach(([x, z, r, h], i) => { const s = add(new SphereGeometry(1, 32, 16), new MeshLambertMaterial({ color: [0x6fae86, 0x5f9f92, 0x79b57c][i % 3] }), x, G0 - 1, z, scene, false); s.scale.set(r, h, r * .5); });
    const trunk = new MeshLambertMaterial({ color: 0x8a6a4a }), leaf = new MeshLambertMaterial({ color: 0x3f8f3f, side: DoubleSide });
    const lf = new PlaneGeometry(.9, 5.2, 2, 6); { const p = lf.attributes.position; for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + 2.6) / 5.2; p.setZ(i, v * v * 2.9 + Math.abs(p.getX(i)) * .5); p.setX(i, p.getX(i) * (1 - Math.abs(v - .4) * 1.3)); p.setY(i, v * 4.6); } lf.computeVertexNormals(); }
    [[-15, -26, .95], [11.5, -30, .9], [-27, -40, 1.1], [15, -44, 1], [21, -22, .9], [-34, -28, 1.1]].forEach(([x, z, s]) => { const p = new Group(), b = rnd(1.6, -1.6), cv = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(b * .3, 4, 0), new Vector3(b, 9, 0)]); add(new TubeGeometry(cv, 10, .24, 7), trunk, 0, 0, 0, p, false); for (let i = 0; i < 9; i++) { const l = new Mesh(lf, leaf); l.position.set(b, 9, 0); l.rotation.set(0, i / 9 * 6.283, 0); l.rotateX(.95 + (i % 3) * .2); p.add(l); } p.position.set(x, G0, z); p.scale.setScalar(s); scene.add(p); });
  }
  const wind = { value: 0 };
  {
    const N = 2600, geo = new ConeGeometry(.075, 1.7, 3, 4); geo.translate(0, .85, 0); const mat = new MeshLambertMaterial({ color: WHITE });
    mat.onBeforeCompile = s => { s.uniforms.uT = wind; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 ip = vec3(instanceMatrix[3]); float b = position.y * position.y * .16; transformed.x += b * (sin(uT * 1.5 + ip.x * .45 + ip.z * .3) + .35 * sin(uT * 4. + ip.x)); transformed.z += b * .5 * cos(uT * 1.2 + ip.z * .5);'); };
    const m = new InstancedMesh(geo, mat, N), o = new Object3D(), c = new Color(); let k = 0; while (k < N) { const x = rnd(24, -24), z = rnd(15, -30); if (Math.abs(x) < 7.4 && z > -14) continue; o.position.set(Math.round(x * 1.7) / 1.7 + rnd(.16), G0, z); o.rotation.set(rnd(.24, -.24), rnd(6), rnd(.24, -.24)); o.scale.setScalar(rnd(1.35, .7)); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.setHSL(rnd(.29, .22), .55, rnd(.55, .4))); k++; } scene.add(m);
  }

  /* ---- table, stool, board ---- */
  let stool;
  {
    const s = new Shape(), w = 5.3, h0 = -6.9, h1 = 5.1, r = .8; s.moveTo(-w + r, h0); s.lineTo(w - r, h0); s.quadraticCurveTo(w, h0, w, h0 + r); s.lineTo(w, h1 - r); s.quadraticCurveTo(w, h1, w - r, h1); s.lineTo(-w + r, h1); s.quadraticCurveTo(-w, h1, -w, h1 - r); s.lineTo(-w, h0 + r); s.quadraticCurveTo(-w, h0, -w + r, h0);
    const top = add(new ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 4, curveSegments: 12 }), lac(RED)); top.rotation.x = Math.PI / 2; top.position.y = -.22;
    const leg = lathe([[.0, 0], [.42, 0], [.46, .3], [.3, .55], [.36, .8], [.24, 1.3], [.3, 2.4], [.42, 3], [.28, 3.2], [.44, 3.5], [.44, 4], [0, 4]]); [[-4.3, 3.9], [4.3, 3.9], [-4.3, -5.8], [4.3, -5.8]].forEach(([x, z], i) => add(leg, lac(i % 2 ? GOLD : 0x1f7a4d), x, G0, z));
    const st = new Group(); add(lathe([[0, 0], [1.25, 0], [1.3, .12], [1.1, .3], [.5, .6], [.42, 1.4], [.62, 1.7], [.5, 1.9], [1.3, 2.3], [1.55, 2.42], [1.55, 2.66], [1.4, 2.76], [0, 2.8]]), lac(GOLD), 0, 0, 0, st); add(new TorusGeometry(1.52, .1, 12, 60), lac(RED), 0, 2.55, 0, st).rotation.x = Math.PI / 2; st.position.set(0, G0, 8.7); scene.add(st); stool = st;
  }
  const board = new Group(); scene.add(board);
  {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); for (let i = 0; i < 64; i++) { const x = i % 8, y = i >> 3; g.fillStyle = (x + y) % 2 ? '#8ea6ec' : '#ffffff'; g.fillRect(x * 128, y * 128, 128, 128); } const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
    add(new BoxGeometry(8.36, .2, 8.36), lac(INK), 0, -.115, 0, board); const p = add(new PlaneGeometry(8, 8), new MeshStandardMaterial({ map: t, roughness: .62 }), 0, 0, 0, board, false); p.rotation.x = -Math.PI / 2;
  }

  /* ---- pieces: thick lacquer cut-outs that lie flat to be read and stand up to fight ---- */
  const atlas = new TextureLoader().load(base + 'pieces.webp', () => { hot = performance.now() + 600; }); atlas.colorSpace = SRGBColorSpace; atlas.anisotropy = 8;
  const face = { w: new MeshStandardMaterial({ map: atlas, roughness: .45, emissiveMap: atlas, emissive: 0x4a4d58 }), b: new MeshStandardMaterial({ map: atlas, roughness: .38 }) }, side = { w: lac(GOLD), b: lac(RED) }, geos = {}, ORDER = 'PNBRQK', DEP = .17;
  for (const c of 'wb') for (const t of ORDER) {
    const col = ORDER.indexOf(t), row = c === 'w' ? 1 : 0, shapes = SHAPES[c + t].map(s => { const sh = new Shape(s.o.map(p => new Vector2(p[0], p[1]))); s.h.forEach(h => sh.holes.push(new Path(h.map(p => new Vector2(p[0], p[1]))))); return sh; });
    const g = new ExtrudeGeometry(shapes, { depth: DEP - .03, bevelEnabled: true, bevelThickness: .015, bevelSize: .008, bevelOffset: -.008, bevelSegments: 1, curveSegments: 1 }), uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + .5 + col) / 6, (p.getY(i) + .5 + row) / 2); geos[c + t] = g;
  }
  let sideOf = 'w', pcs = {}, stand = 0, yaw = 0, held = null; const tray = new Group(); board.add(tray);
  const xz = sq => { const f = FL.indexOf(sq[0]), r = +sq[1] - 1; return sideOf === 'w' ? [f - 3.5, 3.5 - r] : [3.5 - f, r - 3.5]; };
  const pose = p => { p.inner.rotation.x = -(1 - stand) * Math.PI / 2; p.inner.position.set(0, .435 * stand + .012, -DEP / 2 * stand); p.rotation.y = yaw; };
  function make(code, sq) { const g = new Group(), m = new Mesh(geos[code], [face[code[0]], side[code[0]]]); m.castShadow = m.receiveShadow = true; m.scale.setScalar(1.02); g.add(m); g.inner = m; g.code = code; const [x, z] = xz(sq); g.position.set(x, 0, z); pose(g); tray.add(g); return g; }
  const parse = fen => { const m = {}; fen.split(' ')[0].split('/').forEach((row, i) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += +c; else m[FL[f++] + (8 - i)] = (c < 'a' ? 'w' : 'b') + c.toUpperCase(); } }); return m; };
  const setStand = (v, ms = 900) => { const a = stand; return tw(ms, t => { stand = lerp(a, v, t); Object.values(pcs).forEach(pose); }, v > a ? ease.back : ease.io); };
  const setYaw = (v, ms = 1200) => { const a = yaw; return tw(ms, t => { yaw = lerp(a, v, t); Object.values(pcs).forEach(pose); }, ease.io); };

  /* ---- marks, arrows, the ring that lands ---- */
  const over = new Group(); board.add(over); const flat = (color, o = 1) => new MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, toneMapped: false });
  const MK = { last: [GOLD, .5], sel: [GOLD, .85], good: [0x17a05d, .85], bad: [0xe0303f, .85], hint: [GOLD, .95], dot: [INK, .45] }, marks = {}; let arrows = [], ghost = null;
  const sqG = new PlaneGeometry(1, 1), dotG = new CircleGeometry(.17, 24), ringG = new RingGeometry(.4, .49, 40);
  function mark(k, sqs = []) { (marks[k] || []).forEach(m => over.remove(m)); marks[k] = sqs.map((s, i) => { const m = new Mesh(k === 'dot' ? (pcs[s] ? ringG : dotG) : sqG, flat(...MK[k])); m.rotation.x = -Math.PI / 2; const [x, z] = xz(s); m.position.set(x, k === 'last' ? .004 : .007, z); m.renderOrder = 1; over.add(m); const o = MK[k][1]; m.scale.setScalar(.01); tw(360, t => m.scale.setScalar(Math.max(.01, t)), ease.back, i * 25); if (k === 'hint') m.pulse = o; return m; }); hot = performance.now() + 500; }
  const AC = { you: 0x17a05d, them: 0xe0303f, pick: INK };
  function arrow(list = []) { arrows.forEach(a => over.remove(a)); arrows = list.map(({ u, k }) => { const [x1, z1] = xz(u.slice(0, 2)), [x2, z2] = xz(u.slice(2, 4)), L = Math.hypot(x2 - x1, z2 - z1) - .32, s = new Shape(), w = .085, hd = Math.min(.42, L * .52), hw = hd * .6, h = L - hd, x0 = L < 1 ? .02 : .2; s.moveTo(x0, -w); s.lineTo(h, -w); s.lineTo(h, -hw); s.lineTo(L, 0); s.lineTo(h, hw); s.lineTo(h, w); s.lineTo(x0, w); const m = new Mesh(new ShapeGeometry(s), flat(AC[k], .88)); m.material.depthTest = false; m.renderOrder = 5; m.rotation.set(-Math.PI / 2, 0, Math.atan2(-(z2 - z1), x2 - x1)); m.position.set(x1, .24, z1); over.add(m); tw(420, t => m.scale.set(Math.max(.01, t), 1, 1)); return m; }); }
  function setGhost(u) { if (ghost) { over.remove(ghost); ghost = null; } if (!u || !pcs[u.slice(0, 2)]) return; const src = pcs[u.slice(0, 2)], m = new Mesh(geos[src.code], [face[src.code[0]].clone(), side[src.code[0]].clone()]); m.material.forEach(x => { x.transparent = true; x.opacity = .72; }); m.rotation.x = -Math.PI / 2; m.a = xz(u.slice(0, 2)); m.b = xz(u.slice(2, 4)); m.t0 = performance.now(); ghost = m; over.add(m); }
  function shock(sq, color = GOLD) { const [x, z] = xz(sq); for (let i = 0; i < 2; i++) { const m = new Mesh(new RingGeometry(.42, .5, 60), flat(color, .9)); m.rotation.x = -Math.PI / 2; m.position.set(x, .03, z); over.add(m); tw(900, t => { m.scale.setScalar(1 + t * (3.4 + i * 1.8)); m.material.opacity = .9 * (1 - t); }, ease.out, i * 130).then(() => over.remove(m)); } }

  function setPosition(fen, s, land = true) {
    sideOf = s; Object.values(pcs).forEach(p => tray.remove(p)); pcs = {}; ['last', 'sel', 'good', 'bad', 'hint', 'dot'].forEach(k => mark(k)); arrow(); setGhost(); const m = parse(fen); hot = performance.now() + 1400;
    Object.keys(m).forEach(sq => { const p = pcs[sq] = make(m[sq], sq); if (!land || CALM) return; const [x, z] = xz(sq), d = Math.hypot(x, z) * 55 + rnd(90); p.position.y = 9; p.visible = false; tw(620, t => { p.visible = true; p.position.y = 7 * (1 - t); }, t => t < .62 ? Math.pow(t / .62, 2) : 1 - .06 * Math.sin((t - .62) / .38 * Math.PI), d); });
  }
  const code = sq => pcs[sq] && pcs[sq].code;
  /* one move, then settle on the true position (castling, en passant, promotion) */
  async function move(u, fen, { ms = 560, slam = false } = {}) {
    const a = u.slice(0, 2), b = u.slice(2, 4), p = pcs[a]; if (!p) return setPosition(fen, sideOf, false); const [x1, z1] = xz(a), [x2, z2] = xz(b), v = pcs[b], H = slam ? 2.6 : .9; delete pcs[a]; mark('last', [a, b]);
    await tw(ms, t => { p.position.set(lerp(x1, x2, t), H * 4 * t * (1 - t) * (slam ? 1.1 : 1), lerp(z1, z2, t)); if (v && t > .8 && !v.gone) { v.gone = true; const dx = (x2 - x1) || .3, dz = z2 - z1, l = Math.hypot(dx, dz), sp = rnd(9, 5); tw(900, k => { v.position.set(x2 + dx / l * 7 * k, 4 * 3.2 * k * (1 - k) - k * k * 5, z2 + dz / l * 7 * k); v.rotation.set(k * sp, k * 3, k * sp * .6); }, ease.lin).then(() => tray.remove(v)); } }, slam ? t => t < .7 ? .5 * Math.pow(t / .7, .7) : .5 + .5 * Math.pow((t - .7) / .3, 2.4) : ease.io);
    pcs[b] = p; p.position.set(x2, 0, z2); if (slam) { shock(b); shake = .22; }
    const m = parse(fen); for (const s in pcs) if (m[s] !== pcs[s].code) { tray.remove(pcs[s]); delete pcs[s]; } for (const s in m) if (!pcs[s]) pcs[s] = make(m[s], s);
  }
  const hop = sq => { const p = pcs[sq]; if (p) tw(420, t => { p.position.y = 1.3 * 4 * t * (1 - t) * .5; }, ease.lin); };
  const wob = sq => { const p = pcs[sq]; if (p) { const [x] = xz(sq); tw(380, t => { p.position.x = x + Math.sin(t * 19) * .1 * (1 - t); }, ease.lin); } };

  /* ---- the king: a Channapatna-style wooden toy ---- */
  const king = new Group(), headG = new Group(), lids = [], KY = G0; let kingLean = 0, kingNod = 0, look = [0, 0];
  {
    add(lathe([[0, 0], [2.2, 0], [2.35, .25], [2.3, .7], [2.05, 1]]), lac(0x1f7a4d), 0, 0, 0, king); add(lathe([[2.05, 1], [2.2, 1.15], [2.2, 1.5], [1.95, 1.65]]), lac(GOLD), 0, 0, 0, king); add(lathe([[1.95, 1.65], [2.05, 2.4], [1.95, 3.6], [1.6, 4.8], [1.25, 5.4], [.95, 5.7]]), lac(RED), 0, 0, 0, king); [2.5, 3.5].forEach((y, i) => { const t = add(new TorusGeometry([2.06, 1.97][i], .09, 10, 60), lac(GOLD), 0, y, 0, king); t.rotation.x = Math.PI / 2; });
    add(lathe([[.95, 5.7], [1.45, 5.85], [1.5, 6.05], [.9, 6.2]]), lac(GOLD), 0, 0, 0, king); for (let i = 0; i < 5; i++) add(new SphereGeometry(.13, 16, 12), lac(WHITE), 0, 4.95 - i * .52, 1.6 + i * .115, king, false);
    headG.position.y = 6.1; king.add(headG); add(new SphereGeometry(1.42, 40, 30), lac(0xe9a66b, { roughness: .42 }), 0, 1.25, 0, headG).scale.set(1, .98, .95);
    [-.5, .5].forEach(x => { add(new SphereGeometry(.27, 24, 18), lac(WHITE, { roughness: .2 }), x, 1.45, 1.16, headG, false).scale.set(1, 1.12, .5); const p = add(new SphereGeometry(.14, 20, 14), lac(INK, { roughness: .1 }), x, 1.45, 1.29, headG, false); p.scale.z = .5; p.bx = x; lids.push(p); const b = add(new CapsuleGeometry(.055, .42, 4, 10), lac(INK), x, 1.92, 1.16, headG, false); b.rotation.set(0, 0, Math.PI / 2 + (x > 0 ? .22 : -.22)); b.brow = x; lids.push(b); });
    add(new SphereGeometry(.21, 20, 14), lac(0xdf9458), 0, 1.13, 1.38, headG, false);
    [-1, 1].forEach(s => { const c = new CatmullRomCurve3([new Vector3(.04 * s, .8, 1.36), new Vector3(.42 * s, .62, 1.36), new Vector3(.86 * s, .72, 1.12), new Vector3(1.08 * s, 1.02, .95), new Vector3(.93 * s, 1.16, 1.02)]), g = new TubeGeometry(c, 26, .16, 10), p = g.attributes.position; for (let i = 0; i <= 26; i++) { const k = 1 - Math.pow(i / 26, 1.6) * .8, q = c.getPointAt(i / 26); for (let j = 0; j <= 10; j++) { const n = i * 11 + j; p.setXYZ(n, q.x + (p.getX(n) - q.x) * k, q.y + (p.getY(n) - q.y) * k, q.z + (p.getZ(n) - q.z) * k); } } add(g, lac(INK), 0, 0, 0, headG, false); });
    [-1.38, 1.38].forEach(x => add(new SphereGeometry(.24, 16, 12), lac(GOLD), x, 1, .1, headG, false)); const cr = lac(GOLD, { metalness: .25, roughness: .25 }); add(lathe([[1.2, 0], [1.27, .1], [1.2, .28], [1.26, .42], [1.26, .55], [1.05, .55]]), cr, 0, 2.02, 0, headG);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, c = add(new ConeGeometry(.3, .95, 14), cr, Math.sin(a) * 1.08, 2.95, Math.cos(a) * 1.08, headG, false); c.rotation.set(Math.cos(a) * .16, 0, -Math.sin(a) * .16); add(new SphereGeometry(.13, 14, 10), lac(i % 2 ? RED : WHITE), Math.sin(a) * 1.17, 3.47, Math.cos(a) * 1.17, headG, false); } add(new SphereGeometry(1.08, 28, 14, 0, 6.3, 0, 1.6), lac(RED), 0, 2.4, 0, headG);
    king.position.set(0, KY, -10.3); king.scale.setScalar(1.02); scene.add(king);
  }

  /* ---- rice ---- */
  const riceMat = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#c5ccd8'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { const x = rnd(512), y = rnd(512), a = rnd(3.2), k = i / 5200; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${Math.round(190 + 65 * k)},${Math.round(196 + 59 * k)},${Math.round(208 + 46 * k)})`; g.beginPath(); g.ellipse(0, 0, 9, 3, 0, 0, 7); g.fill(); g.restore(); } const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(5, 2); t.anisotropy = 8; const b = t.clone(); b.colorSpace = ''; return new MeshStandardMaterial({ map: t, bumpMap: b, bumpScale: 2.4, roughness: .8 }); })();
  const heapG = (() => { const g = lathe([[1, 0], [.93, .05], [.74, .2], [.52, .43], [.32, .68], [.16, .88], [.06, .97], [0, 1]], 56), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), n = 1 + .06 * Math.sin(x * 9 + z * 5) + .05 * Math.sin(z * 13 - x * 4); p.setX(i, x * n); p.setZ(i, z * n); } g.computeVertexNormals(); return g; })();
  const heap = (x, y, z) => { const m = add(heapG, riceMat, x, y, z); m.visible = false; return m; };
  const H = [[heap(0, -.02, -5.5), 0, .36, 1.75, 1.35], [heap(-3.6, G0, -8.8), .34, .72, 4, 5.4], [heap(3.8, G0, -9.2), .4, .78, 4.2, 6], [heap(0, G0, -8.1), .5, .86, 4.4, 6.6], [heap(-15, G0, -34), .6, 1, 16, 15], [heap(14, G0, -40), .66, 1, 19, 19], [heap(-1, G0, -58), .72, 1, 34, 31]]; let level = 0;
  function setLevel(v) { level = v; H.forEach(([m, a, b, r, h]) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); m.visible = k > .002; const q = Math.pow(k, .6); m.scale.set(r * q + .001, h * q + .001, Math.min(r, m === H[0][0] ? 1.15 : r) * q + .001); }); sunk = v; }
  let sunk = 0; const riceTo = (v, ms = 1600) => { const a = level; return tw(ms, t => setLevel(lerp(a, v, t)), ease.io); };
  const GN = 900, grains = new InstancedMesh(new CapsuleGeometry(.042, .13, 3, 7), new MeshStandardMaterial({ color: WHITE, roughness: .55 }), GN), GS = []; grains.instanceMatrix.setUsage(DynamicDrawUsage); grains.castShadow = true; grains.frustumCulled = false; scene.add(grains); const O = new Object3D(); O.scale.setScalar(0); O.updateMatrix(); for (let i = 0; i < GN; i++) { grains.setMatrixAt(i, O.matrix); GS.push({ on: false }); }
  let gi = 0; const emit = o => { const g = GS[gi = (gi + 1) % GN]; Object.assign(g, { on: true, x: 0, y: 5, z: -5.5, vx: 0, vy: 0, vz: 0, rx: rnd(6), rz: rnd(6), sx: rnd(9, -9), s: 1, life: 0, max: 2.2, floor: 0, wait: 0 }, o); };
  const heapY = (x, z) => { const m = H[0][0], q = m.scale, r = Math.hypot(x / q.x, (z + 5.5) / q.z); return m.visible && r < 1 ? q.y * Math.pow(1 - r, 1.25) : 0; };
  function pour(n, sec = 1.4) { n = Math.min(n, 620); for (let i = 0; i < n; i++) { const a = rnd(6.283), r = Math.pow(Math.random(), .7) * Math.min(1.3, .15 + n / 500); emit({ x: Math.cos(a) * r * .5, z: -5.5 + Math.sin(a) * r * .4, y: 7.5 + rnd(1.5), vy: -1, vx: Math.cos(a) * r * .8, vz: Math.sin(a) * r * .4, wait: n === 1 ? 0 : i / n * sec, max: n < 4 ? 60 : 1.6 + rnd(1.4) }); } hot = performance.now() + sec * 1000 + 3500; }
  function burst(n = 420) { for (let i = 0; i < n; i++) { const a = rnd(6.283), v = rnd(8, 2); emit({ x: rnd(1, -1), z: -5.5 + rnd(.5, -.5), y: .3 + rnd(1), vx: Math.cos(a) * v, vz: Math.sin(a) * v * .8 + 2.5, vy: rnd(11, 4), wait: rnd(.25), max: 2.6, floor: G0 }); } hot = performance.now() + 4000; }
  function rain(on) { raining = on; hot = on ? Infinity : performance.now() + 3000; } let raining = false;

  /* ---- camera: every view is an orbit, so it can always travel ---- */
  const C = { az: 0, pol: 1.2, d: 20, tx: 0, ty: 0, tz: 0, fov: 50, dy: 0 }; let shake = 0, W = 1, HH = 1, insets = { top: 108, bottom: 180 }, view = 'far';
  function views(n) {
    const tall = W / HH < .9, asp = W / HH;
    if (n === 'think' || n === 'swap') { const fov = 30, free = HH - insets.top - insets.bottom, half = Math.tan(fov * Math.PI / 360), dW = 4.12 / (half * asp), dH = 4.35 * HH / free / half; return { az: n === 'swap' ? Math.PI : 0, pol: .2, d: Math.max(dW, dH), tx: 0, ty: 0, tz: n === 'swap' ? -.1 : .1, fov, dy: (insets.bottom - insets.top) / 2 }; }
    if (n === 'far') return { az: .6, pol: 1.24, d: tall ? 28 : 21, tx: 0, ty: 1.2, tz: -2.4, fov: tall ? 50 : 42, dy: tall ? -HH * .1 : 0 };
    if (n === 'seat') return { az: 0, pol: 1.24, d: tall ? 16.5 : 12.5, tx: 0, ty: 1.5, tz: -5, fov: tall ? 56 : 46, dy: tall ? -HH * .05 : 0 };
    if (n === 'duel') return { az: -.16, pol: 1.34, d: tall ? 13.8 : 11, tx: 0, ty: 1.5, tz: -4.6, fov: tall ? 54 : 46, dy: tall ? -HH * .05 : 0 };
    if (n === 'rice') return { az: .28, pol: 1.27, d: tall ? 14 : 11, tx: 0, ty: 1.8, tz: -7, fov: tall ? 58 : 46, dy: 0 };
    return { az: -.5, pol: 1.13, d: tall ? 40 : 32, tx: 0, ty: 3.6, tz: -12, fov: tall ? 54 : 44, dy: tall ? HH * .01 : 0 }; // land
  }
  let moving = 0; function go(n, ms = 1500, e = ease.io) { view = n; const me = ++goId; moving++; const a = Object.assign({}, C), b = views(n); if (n !== 'think' && n !== 'swap') setStand(1, Math.min(ms, 900)); else setStand(0, ms * .8); setYaw(n === 'swap' ? Math.PI : 0, ms); return tw(ms, t => { if (me !== goId) return; const c = n === 'think' ? views(n) : b; for (const k in b) C[k] = lerp(a[k], c[k], t); }, e).then(() => { moving--; }); }
  let goId = 0;
  function snap(n) { view = n; Object.assign(C, views(n)); stand = n === 'think' ? 0 : 1; Object.values(pcs).forEach(pose); }
  function resize() { W = innerWidth; HH = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(W, HH, false); cam.aspect = W / HH; if (view) Object.assign(C, views(view)); hot = performance.now() + 500; }
  addEventListener('resize', resize);

  /* ---- pointing at squares ---- */
  const ray = new Raycaster(), pl = new Plane(new Vector3(0, 1, 0), -.08), V = new Vector3(), at2 = new Vector2();
  function sqAt(e) { at2.set(e.clientX / W * 2 - 1, -(e.clientY / HH) * 2 + 1); ray.setFromCamera(at2, cam); if (!ray.ray.intersectPlane(pl, V)) return null; const x = Math.floor(V.x + 4), z = Math.floor(V.z + 4); if (x < 0 || z < 0 || x > 7 || z > 7) return null; return sideOf === 'w' ? FL[x] + (8 - z) : FL[7 - x] + (z + 1); }
  const api = { onSquare: null, onDrop: null };
  canvas.addEventListener('pointerdown', e => { const s = sqAt(e); if (!s || !api.onSquare) return; const grab = api.onSquare(s); if (grab && pcs[s]) { held = { s, p: pcs[s], x: e.clientX, y: e.clientY, on: false }; try { canvas.setPointerCapture(e.pointerId); } catch (z) { } } });
  canvas.addEventListener('pointermove', e => { if (!held) return; if (!held.on && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 8) return; held.on = true; sqAt(e); held.p.position.set(V.x, .7, V.z - .35); hot = performance.now() + 300; });
  const drop = e => { if (!held) return; const h = held; held = null; const [x, z] = xz(h.s); h.p.position.set(x, 0, z); if (h.on && api.onDrop) api.onDrop(h.s, sqAt(e)); }; canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', () => { if (held) { const [x, z] = xz(held.s); held.p.position.set(x, 0, z); held = null; } });
  const screenOf = sq => { const [x, z] = xz(sq); V.set(x, .05, z).project(cam); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * HH]; };

  /* ---- the loop ---- */
  let last = 0, blink = 3, paused = false;
  function frame(n) {
    requestAnimationFrame(frame); if (document.hidden || paused) return; const busy = tws.size || n < hot || held || ghost; if (!busy && n - last < 31) return; const dt = Math.min(.05, (n - last) / 1000); last = n; now = n; wind.value = n / 1000;
    for (const t of tws) { if (n < t.t0) continue; const k = t.ms <= 0 ? 1 : Math.min(1, (n - t.t0) / t.ms); t.fn(k >= 1 ? 1 : t.e(k), k); if (k >= 1) { tws.delete(t); t.r(); } }
    if (raining && Math.random() < .9) for (let i = 0; i < 6; i++) emit({ x: rnd(9, -9), z: rnd(3, -16), y: 14 + rnd(4), vy: -4, floor: G0, max: 2.6 });
    let any = false; for (let i = 0; i < GN; i++) { const g = GS[i]; if (!g.on) continue; any = true; if (g.wait > 0) { g.wait -= dt; continue; } g.life += dt; g.vy -= 20 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; const onT = Math.abs(g.x) < 5.3 && g.z > -7 && g.z < 5.1 && g.y > -1 && g.floor === 0, fl = onT ? heapY(g.x, g.z) + .04 : g.floor === 0 ? G0 : g.floor; if (g.y < fl) { g.y = fl; g.vy = Math.abs(g.vy) > 2 ? -g.vy * .24 : 0; g.vx *= .5; g.vz *= .5; g.sx *= .4; if (!g.vy) { g.rx = Math.PI / 2; g.sx = 0; g.vx = g.vz = 0; } } g.rx += g.sx * dt; if (g.life > g.max) { g.s -= dt * 4; if (g.s <= 0) { g.on = false; g.s = 0; } } O.position.set(g.x, g.y, g.z); O.rotation.set(g.rx, 0, g.rz); O.scale.setScalar(g.s); O.updateMatrix(); grains.setMatrixAt(i, O.matrix); } if (any) grains.instanceMatrix.needsUpdate = true;
    if (ghost) { const k = ((n - ghost.t0) % 1700) / 1700, t = ease.io(Math.min(1, Math.max(0, (k - .1) / .45))); ghost.position.set(lerp(ghost.a[0], ghost.b[0], t), .22 + Math.sin(t * Math.PI) * .5, lerp(ghost.a[1], ghost.b[1], t)); const o = k > .86 ? (1 - k) / .14 : 1; ghost.material.forEach(m => { m.opacity = .8 * o; }); }
    (marks.hint || []).forEach(m => { m.material.opacity = .55 + .4 * Math.sin(n / 190); });
    blink -= dt; const bl = blink < .12 ? .12 : 1; if (blink < 0) blink = rnd(5, 2); lids.forEach(l => { if (l.bx != null) { l.position.x = l.bx + look[0] * .1; l.position.y = 1.45 + look[1] * .09; l.scale.y = bl; } else l.position.y = 1.92 + kingLean * -.14 + kingNod * .12; });
    king.rotation.x = kingLean * .16; headG.rotation.set(kingLean * .16 + Math.sin(n / 1500) * .02 + kingNod * .3, Math.sin(n / 2300) * .06, Math.sin(n / 1900) * .025); king.position.y = KY + Math.sin(n / 1700) * .03; stool.visible = C.pol > .5;
    shake *= Math.pow(.004, dt); const sx = shake > .002 ? rnd(shake, -shake) : 0, sy = shake > .002 ? rnd(shake, -shake) : 0, idle = view === 'far' || view === 'land' ? Math.sin(n / 6000) * .13 : view === 'think' || view === 'swap' ? 0 : Math.sin(n / 5200) * .03, az = C.az + (CALM ? 0 : idle);
    cam.fov = C.fov; cam.position.set(C.tx + C.d * Math.sin(C.pol) * Math.sin(az) + sx, C.ty + C.d * Math.cos(C.pol) + sy, C.tz + C.d * Math.sin(C.pol) * Math.cos(az)); cam.lookAt(C.tx, C.ty, C.tz); cam.setViewOffset(W, HH, 0, C.dy, W, HH); cam.updateProjectionMatrix(); R.render(scene, cam);
  }
  resize(); snap('far'); requestAnimationFrame(frame);
  return Object.assign(api, {
    setPosition, move, mark, arrow, ghost: setGhost, shock, hop, wob, code, go, snap, pour, burst, rain, riceTo, setLevel, screenOf, tw, setInsets(i) { const ch = Math.abs(i.bottom - insets.bottom) > 4 || i.top !== insets.top; insets = i; if (ch && view === 'think' && !moving) go('think', 380, ease.out); }, view: () => view,
    king: { lean: (v, ms = 700) => { const a = kingLean; return tw(ms, t => { kingLean = lerp(a, v, t); }, ease.io); }, nod: () => tw(900, t => { kingNod = Math.sin(t * Math.PI * 2) * (1 - t); }, ease.lin), look: (x, y, ms = 500) => { const a = look; return tw(ms, t => { look = [lerp(a[0], x, t), lerp(a[1], y, t)]; }); } }, pause: v => { paused = v; }
  });
}
