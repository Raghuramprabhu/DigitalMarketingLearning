// Renderer, daylight, lens and camera.
import * as THREE from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { N8AOPass } from 'n8ao';

const Lens = { uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, near: { value: .05 }, far: { value: 60 }, focus: { value: 3 }, ap: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse,tDepth;uniform float near,far,focus,ap;uniform vec2 res;
  float dz(vec2 c){float d=texture2D(tDepth,c).x;return near*far/(far-d*(far-near));}
  float coc(float z){return clamp(ap*abs(z-focus)/z*res.y/900.,0.,res.y/900.*15.);}
  void main(){float z=dz(u),r=coc(z);vec4 s=vec4(texture2D(tDiffuse,u).rgb,1.);float m=res.y/900.*15.;float mx=min(m,ap*res.y/900.*2.+r);
    if(ap>.01)for(int i=1;i<34;i++){float f=sqrt(float(i)/34.),a=float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*f*mx;vec2 c=u+o/res;float zz=dz(c),q=coc(zz);if(zz>z)q=min(q,r);float w=smoothstep(0.,1.5,q-f*mx+1.);s+=vec4(texture2D(tDiffuse,c).rgb*w,w);}
    gl_FragColor=vec4(s.rgb/s.a,1.);}` };

export async function makeStage(canvas, base, hi) {
  const S = {}, r = S.r = new THREE.WebGLRenderer({ canvas, antialias: !hi, powerPreference: 'high-performance' });
  r.localClippingEnabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .82; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
  const scene = S.scene = new THREE.Scene(); scene.fog = new THREE.Fog(new THREE.Color(1.7, 1.78, 1.82), 60, 90); scene.background = new THREE.Color(0xe9eff1);
  const cam = S.cam = new THREE.PerspectiveCamera(35, 1, .05, 60); S.hi = hi;
  const exr = await new EXRLoader().loadAsync(base + 'tex/daylight.exr'); exr.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(r); S.env0 = pm.fromEquirectangular(exr).texture; scene.environment = S.env0; scene.environmentIntensity = .75; exr.dispose();
  const sun = S.sun = new THREE.DirectionalLight(0xffecc9, 7.5); sun.position.set(-3.5, 9.2, -8.6); sun.target.position.set(1, 0, .6); sun.castShadow = true; const q = hi ? 4096 : 2048; sun.shadow.mapSize.set(q, q); Object.assign(sun.shadow.camera, { left: -9.5, right: 9.5, top: 7, bottom: -7, near: 1, far: 24 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .012; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
  const key = S.key = new THREE.DirectionalLight(0xf1f6ff, 1.25); key.position.set(3, 6, 8); scene.add(key); S.spot = new THREE.SpotLight(0xfff0cf, 0, 8, .13, .7, 1.2); S.spot.position.set(0, 4.6, 2.6); scene.add(S.spot, S.spot.target);
  S.captureRoom = (engine) => { engine.visible = false; r.shadowMap.needsUpdate = true; const p = pm.fromScene(scene, .012, .1, 40, { size: 512, position: new THREE.Vector3(1.5, 1.7, 1.6) }); engine.visible = true; S.env1 = p.texture; scene.environment = p.texture; scene.environmentIntensity = S.envBase = 1; };
  if (hi) { const c = S.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 })); const ao = S.ao = new N8AOPass(scene, cam, 4, 4); Object.assign(ao.configuration, { aoRadius: .32, distanceFalloff: .6, intensity: 3.4, gammaCorrection: false, halfRes: true, color: new THREE.Color(0x1a1206) }); ao.setQualityMode('Medium'); c.addPass(ao); const L = S.lens = new ShaderPass(Lens); c.addPass(L); c.addPass(S.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .09, .35, 3.0)); c.addPass(new OutputPass()); c.addPass(new SMAAPass()); }
  S.pr = Math.min(devicePixelRatio || 1, hi ? 1.75 : 2);
  S.size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; S.w = w; S.h = h; r.setPixelRatio(S.pr); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (S.composer) { S.composer.setPixelRatio(S.pr); S.composer.setSize(w, h); S.lens.uniforms.res.value.set(w * S.pr, h * S.pr); } };
  S.render = () => { if (S.composer && !S.simple) { const L = S.lens.uniforms; L.tDepth.value = S.ao.beautyRenderTarget.depthTexture; L.near.value = cam.near; L.far.value = cam.far; S.composer.render(); } else r.render(scene, cam); };
  // camera pose = where it stands, what it looks at, lens angle, blur; the viewer can lean around it
  S.pose = { p: new THREE.Vector3(3, 2, 6), t: new THREE.Vector3(1, 1.5, 0), f: 35, a: 0 }; S.lean = { yaw: 0, pitch: 0, zoom: 1, pan: 0 }; const v = new THREE.Vector3(), sph = new THREE.Spherical();
  S.applyCam = (time, calm) => { const P = S.pose, asp = S.w / S.h; let k = asp < 1.45 ? Math.min(2.1, Math.pow(1.45 / asp, .82)) : 1; const f = asp < 1 ? P.f * 1.12 : P.f; v.copy(P.p).sub(P.t); const d0 = v.length(); sph.setFromVector3(v); sph.theta += S.lean.yaw + (calm ? 0 : Math.sin(time * .23) * .009); sph.phi = Math.max(.12, Math.min(1.68, sph.phi + S.lean.pitch + (calm ? 0 : Math.sin(time * .31) * .005))); sph.radius = d0 * k * S.lean.zoom; v.setFromSpherical(sph).add(P.t); v.x += S.lean.pan; const wz = v.z, tx = P.t.x; P.t.x += S.lean.pan; v.x = Math.max(-6.75, Math.min(8.7, v.x)); v.y = Math.max(.14, Math.min(4.6, v.y)); v.z = Math.max(-4.3, Math.min(6.8, v.z)); cam.position.copy(v); cam.lookAt(P.t); const lost = wz > 6.8 ? (wz - P.t.z) / (6.8 - P.t.z) : 1, ff = lost > 1 ? Math.min(74, 2 * Math.atan(Math.tan(f * Math.PI / 360) * lost) * 180 / Math.PI) : f; if (Math.abs(cam.fov - ff) > .01) { cam.fov = ff; cam.updateProjectionMatrix(); } if (S.lens) { S.lens.uniforms.focus.value = v.distanceTo(P.t); S.lens.uniforms.ap.value = P.a; } P.t.x = tx; };
  return S;
}
