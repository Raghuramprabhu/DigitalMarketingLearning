// Renderer, light, sea and camera.
import { THREE, C, tw, io, ticks } from './kit.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { N8AOPass } from 'n8ao';

const skyMat = () => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(0x8fcbe6) }, b: { value: new THREE.Color(0xeaf6f3) }, k: { value: 1 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b;uniform float k;void main(){float h=normalize(p).y;gl_FragColor=vec4(mix(b,a,smoothstep(-.02,.55,h))*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });

// one swell function, used by the shader and by every boat
export const sea = { amp: { value: 1 }, t: { value: 0 } };
export const swell = (x, z) => { const t = sea.t.value; return sea.amp.value * (.09 * Math.sin(x * .62 + t * .9) + .07 * Math.sin(z * .81 - t * .72 + x * .23) + .03 * Math.sin((x + z) * 1.7 + t * 1.6)); };

export function makeStage(canvas, hi) {
  const S = {}; const r = S.r = new THREE.WebGLRenderer({ canvas, antialias: !hi, powerPreference: 'high-performance' });
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = S.scene = new THREE.Scene(); scene.background = new THREE.Color(0xeaf6f3); scene.fog = new THREE.Fog(0xd9eff2, 95, 260);
  const cam = S.cam = new THREE.PerspectiveCamera(35, 1, .3, 260);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), skyMat()); scene.add(dome); ticks.add(() => dome.position.copy(cam.position));
  // reflections: a bright studio made of sky, sun panel and ground
  { const e = new THREE.Scene(); e.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), skyMat())); const pan = (c, k, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); e.add(m); }; pan(0xfff1d6, 9, 6, 5, [-9, 9, 8]); pan(0xffffff, 3, 10, 3, [8, 10, 3]); pan(0xcfe9ff, 2, 14, 4, [0, 6, -14]); const g = new THREE.Mesh(new THREE.CircleGeometry(20, 32), new THREE.MeshBasicMaterial({ color: 0xc9bd96 })); g.rotation.x = -1.571; g.position.y = -3; e.add(g); const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(e, .03).texture; scene.environmentIntensity = .62; }
  const sun = S.sun = new THREE.DirectionalLight(0xfff0d4, 3); sun.castShadow = true; const q = hi ? 2048 : 1536; sun.shadow.mapSize.set(q, q); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03; sun.shadow.radius = 4; S.sunDir = new THREE.Vector3(-.55, .95, .62); scene.add(sun, sun.target);
  // sea
  { const g = new THREE.PlaneGeometry(420, 260, 210, 150); g.rotateX(-Math.PI / 2); g.translate(0, 0, -62); const m = new THREE.MeshPhysicalMaterial({ color: 0x1b9fa6, roughness: .28, clearcoat: .35, clearcoatRoughness: .3 });
    m.onBeforeCompile = s => { s.uniforms.uA = sea.amp; s.uniforms.uT = sea.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uA,uT;varying float vH;varying vec2 vP;').replace('#include <beginnormal_vertex>', `float sx=uA*(.0558*cos(position.x*.62+uT*.9)+.0161*cos(position.z*.81-uT*.72+position.x*.23)+.051*cos((position.x+position.z)*1.7+uT*1.6));float sz=uA*(.0567*cos(position.z*.81-uT*.72+position.x*.23)+.051*cos((position.x+position.z)*1.7+uT*1.6));vec3 objectNormal=normalize(vec3(-sx,1.,-sz));`).replace('#include <begin_vertex>', `vec3 transformed=position;vH=uA*(.09*sin(position.x*.62+uT*.9)+.07*sin(position.z*.81-uT*.72+position.x*.23)+.03*sin((position.x+position.z)*1.7+uT*1.6));transformed.y+=vH;vP=position.xz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;varying vec2 vP;').replace('#include <color_fragment>', `#include <color_fragment>\nfloat ring=sin(vP.x*1.1+sin(vP.y*.9)*1.3+vP.y*2.6);float rw=fwidth(vP.x*1.1+vP.y*2.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.62,.62),smoothstep(-.05,.2,vH)*.55);diffuseColor.rgb+=.05*smoothstep(.93,.99,ring)*smoothstep(1.6,.4,rw);`); };
    const w = S.water = new THREE.Mesh(g, m); w.position.y = -.62; w.receiveShadow = true; scene.add(w); ticks.add((t, d) => { sea.t.value += d * (1 + (sea.amp.value - 1) * .25); }); }
  S.hi = hi; S.simple = !hi;
  if (hi) { const c = S.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })); const ao = S.ao = new N8AOPass(scene, cam, 4, 4); Object.assign(ao.configuration, { aoRadius: .9, distanceFalloff: .7, intensity: 2.6, gammaCorrection: false, halfRes: true, color: new THREE.Color(0x2a1a30) }); ao.setQualityMode('Medium'); c.addPass(ao); c.addPass(new OutputPass()); c.addPass(new SMAAPass()); }
  S.pr = Math.min(devicePixelRatio || 1, 2);
  S.size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; S.w = w; S.h = h; r.setPixelRatio(S.pr); r.setSize(w, h, false); if (S.composer) { S.composer.setPixelRatio(S.pr); S.composer.setSize(w, h); } };
  // camera pose; a finger can lean around it
  S.pose = { x: 0, y: 34, z: 44, tx: 0, ty: 0, tz: -12, f: 35 }; S.lean = { yaw: 0, pitch: 0, zoom: 1 }; S.inset = { v: 0, top: 50, right: 0 };
  S.go = (p, t, f = 35, dur = 1500) => { tw(S.lean, { yaw: 0, pitch: 0, zoom: 1 }, dur * .8); return tw(S.pose, { x: p[0], y: p[1], z: p[2], tx: t[0], ty: t[1], tz: t[2], f }, S.calm ? 1 : dur, io); };
  const v = new THREE.Vector3(), T = new THREE.Vector3(), sp = new THREE.Spherical();
  S.apply = t => { const P = S.pose, fh = Math.max(120, S.h - S.inset.v - S.inset.top), fw = S.w - S.inset.right, asp = fw / fh; T.set(P.tx, P.ty, P.tz); v.set(P.x, P.y, P.z).sub(T); sp.setFromVector3(v); const k = asp < .95 ? Math.pow(.95 / asp, .92) : 1; sp.theta += S.lean.yaw + (S.calm ? 0 : Math.sin(t * .21) * .012); sp.phi = Math.max(.15, Math.min(1.53, sp.phi + S.lean.pitch)); sp.radius *= k * S.lean.zoom; v.setFromSpherical(sp).add(T); v.y = Math.max(.5, v.y); cam.position.copy(v); cam.lookAt(T); cam.fov = P.f; cam.aspect = asp; cam.setViewOffset(fw, fh, 0, -S.inset.top, S.w, S.h);
    const R = Math.max(7, Math.min(46, sp.radius * .62)), sc = sun.shadow.camera; if (Math.abs((S.R || 0) - R) > .4) { S.R = R; sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 1; sc.far = 190; sc.updateProjectionMatrix(); } const g = R * 2 / q * 4; const sx = Math.round(T.x / g) * g, sz = Math.round(T.z / g) * g; sun.target.position.set(sx, 0, sz); sun.position.copy(S.sunDir).normalize().multiplyScalar(80).add(sun.target.position); };
  S.render = () => { if (S.simple) r.render(scene, cam); else S.composer.render(); };
  return S;
}
