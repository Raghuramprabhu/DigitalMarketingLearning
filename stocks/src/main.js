import { THREE, step, ticks, stopAll, clock, wait, tw, hop, C } from './kit.js';
import { makeStage } from './stage.js';
import { makeTown } from './town.js';
import { makeProps, blocked, route, NODE } from './props.js';
import { makeTouch, box } from './touch.js';
import { CH, HOME, FINAL, SQPINS, sqCam, clamp } from './chapters.js';
import { sound } from './sound.js';
const $ = s => document.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const Q = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { d: { done: {}, best: null, at: null }, load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem('slice-town') || '{}')); } catch (e) { } }, save() { try { localStorage.setItem('slice-town', JSON.stringify(this.d)); } catch (e) { } } }; store.load();
let S, W, T, P, tok = 0, sub = 0, cur = null, voice = false, busy = false, mode = 'home', where = { ch: 0, i: 0 }, fin = null, walk = [], target = 0, junk = [], tickers = [];
const cap = $('#cap'), beads = $('#beads'), kick = $('#kick'), next = $('#next'), back = $('#back'), srs = $('#sr');
const speak = h => { if (!voice || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(h.replace(/<br>/g, '. ').replace(/<[^>]+>/g, '').replace(/&amp;/g, ' and ').replace(/₹([\d,.]+)( lakh| crore)?/g, '$1$2 rupees')); u.lang = 'en-IN'; speechSynthesis.speak(u); };
let fit = () => { }; const setMode = m => { mode = m; document.body.dataset.mode = m; fit(); };
function setCap(h) { if (cap.innerHTML === h) return; cap.innerHTML = h; cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in'); }
let sayT = 0; const say = h => { setCap(h); clearTimeout(sayT); sayT = setTimeout(() => speak(h), 350); };

/* ---- what a scene can ask for ---- */
const u = {
  say, done() { next.classList.add('ready'); }, cam: (p, t, f, d) => S.go(p, t, f, d), bubble: (a, t, up) => T.bubble(a, t, up),
  run(f) { const a = ++sub, t = tok; stopAll(); return f(() => a === sub && t === tok); },
  async guard(f) { if (busy) return; busy = true; const t = tok; try { await f(() => t === tok); } finally { if (t === tok) busy = false; } },
  box(c, s) { const b = box(S.scene, c, s); junk.push(b); return b; }, tag: (h, a, c = '', up = 0) => T.tag(h, a, c, null, up), tick(f) { ticks.add(f); tickers.push(f); },
  chip(h, a, f, c = '') { return T.tag(h, a, 'pin chip ' + c, () => { sound.play('tap'); f(); }); }, hot: h => T.hot(h),
  sr(name, min, max, st, v, on) { const i = el('input'); Object.assign(i, { type: 'range', min, max, step: st }); i.value = v; i.setAttribute('aria-label', name); i.oninput = () => on(+i.value); srs.append(i); return i; },
  dial(o) { let v = o.v, off = 0; const st = o.step || 1, tag = T.tag('', o.at, 'dial', null, o.up || 0); const inp = u.sr(o.name, o.min, o.max, st, v, x => set(x)); const draw = () => tag.set(`<i>◂</i>${o.lab(v)}<i>▸</i>`); const a = new THREE.Vector3(), b = new THREE.Vector3(); const near = (x, y, z, q) => { a.set(x, y, z).project(S.cam); b.copy(q).project(S.cam); return Math.hypot((a.x - b.x) * S.w, (a.y - b.y) * S.h); };
    const set = x => { x = clamp(Math.round((x - o.min) / st) * st + o.min, o.min, o.max); if (x === v) return; v = x; inp.value = v; draw(); sound.play('bead'); o.on(v); if (o.req !== false) u.done(); }; draw(); const val = q => o.map(q, null, near); T.hot({ obj: o.obj, at: o.grip || o.at, up: o.up ? 0 : 0, arrow: false, pri: 3, req: false, stay: true, drag: { start: h => { off = o.jump ? 0 : v - val(h.point); if (Math.abs(off) > (o.max - o.min) * .25) off = 0; }, move: q => set(val(q) + off) }, tap: h => o.jump && h.point && set(val(h.point)) }); return { set }; },
  rail(o) { const R = P.rail, X = i => -2 + i / o.max * 4; tw(P.knob.position, { x: X(o.v) }, 1); return u.dial({ ...o, min: 0, obj: [P.rail, P.railHit], jump: true, at: () => [R.position.x + P.knob.position.x, R.position.y + 1.05, R.position.z], map: q => (q.x - R.position.x + 2) / 4 * o.max, on: i => { tw(P.knob.position, { x: X(i) }, 140); o.on(i); } }); }
};
function clear() { tok++; sub++; busy = false; stopAll(); if (cur && cur.off) cur.off(W); cur = null; T.clear(); junk.forEach(b => { S.scene.remove(b); b.geometry.dispose(); }); junk = []; tickers.forEach(f => ticks.delete(f)); tickers = []; srs.innerHTML = ''; next.classList.remove('ready'); next.disabled = back.disabled = false; next.textContent = 'Next'; walk = []; W.sq.you.visible = W.sq.bro.visible = true; clearTimeout(sayT); P.me.visible = P.ring.visible = P.goal.visible = P.dot.visible = false; P.folk.forEach(f => { f.d.visible = false; }); }
function drawBeads(n, i, q = 0) { beads.innerHTML = ''; for (let k = 0; k < n; k++) beads.append(el('i', (k < i ? 'd' : k === i ? 'c' : '') + (k >= n - q ? ' q' : ''))); }
const rest = () => { W.shop.reset({ folk: 5 }); W.shop.you.visible = false; W.tank.reset(); W.sq.reset(); W.fo.reset(); W.har.mode('view'); W.har.own(0); W.far.mode('view'); Object.assign(W.far.boat, { x: -6, z: -22.6 }); P.only(); };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---- questions: three dolls hold the answers ---- */
function ask(x, spot, done) {
  next.disabled = true; setCap(`<b class="ask">${x.q}</b>`); speak(x.q); const t = tok; let used = false;
  const verdict = (ok, right) => { sound.play(ok ? 'yes' : 'no'); say(`<b class="${ok ? 'buyg' : 'sell'}">${ok ? 'Yes.' : 'Not this one.'}</b> ${ok || !right ? '' : `It’s <b>${right}</b>. `}${x.why}`); next.disabled = false; u.done(); done(ok); };
  if (x.tap) { P.only(); const town = x.tap === 1; if (town) camHome(1400); else { W.sq.reset(); S.go(sqCam.p, sqCam.t, sqCam.f, 1400); } const pins = town ? CH.map(c => [c.name, c.k, c.pin]) : SQPINS; const R = { shop: [-6, 2, 13, 5, 5, 5], tank: [8, 2, 8, 10, 6, 12], square: [-7, 1, -5, 11, 4, 11], harbour: [8, 0, -29, 15, 4, 14], far: [0, 2, -64, 44, 8, 18] }; const hs = pins.map(([n, k, p]) => { const b = town ? u.box(R[k].slice(0, 3), R[k].slice(3)) : u.box([p[0], 1.2, p[2]], [2.4, 2.8, 2]); return T.hot({ k, n, t: n, obj: b, at: p, arrow: false, tap: () => { if (used || t !== tok) return; used = true; const ok = k === x.a; hs.forEach(h => { h.off = true; h.tag.e.classList.add(h.k === x.a ? 'right' : h.k === k ? 'wrong' : 'dim'); }); verdict(ok, pins.find(z => z[1] === x.a)[0]); } }); }); return; }
  const [p, cp, ct] = spot; P.quiz.position.set(...p); P.only('quiz'); W.sq.you.visible = false; S.go(cp, ct, 35, 1400); P.ans.forEach(a => { a.d.rotation.set(0, 0, 0); a.d.position.set(0, .54, 0); });
  const hs = shuffle(x.o).map((o, i) => T.hot({ o, t: o, cls: 'ans', obj: P.ans[i].g, at: P.ans[i].g, up: 2.15, arrow: false, tap: () => { if (used || t !== tok) return; used = true; const ok = o === x.o[0]; hs.forEach((h, j) => { h.off = true; h.tag.e.classList.add(h.o === x.o[0] ? 'right' : j === i ? 'wrong' : 'dim'); if (h.o === x.o[0]) { const d = P.ans[j].d; hop(d, 0, .54, 0, 420, .9).then(() => hop(d, 0, .54, 0, 380, .5)); tw(d.rotation, { y: 6.283 }, 800); } else if (j === i) tw(P.ans[j].d.rotation, { z: 1.35 }, 420); }); verdict(ok, x.o[0]); } }));
}

/* ---- chapters ---- */
function goTo(ch, i, d) {
  const c = CH[ch], n = c.beats.length, tot = n + c.quiz.length; if (i < 0) return ch ? roam(ch) : home(); if (i >= tot) return finish(ch);
  clear(); fin = null; setMode('scene'); where = { ch, i }; store.d.at = [ch, i]; store.save(); kick.textContent = `${ch + 1}. ${c.name}`; drawBeads(tot, i, c.quiz.length); back.textContent = 'Back';
  if (i < n) { const b = cur = c.beats[i], t = tok; S.go(b.cam.p, b.cam.t, b.cam.f, d || 1500); setCap(b.cap); speak(b.cap); b.on && b.on(W, () => t === tok); T.after = () => { const r = T.hots.filter(h => h.req !== false); if (r.length && r.every(h => h.done)) u.done(); }; b.ui(u, W); }
  else { rest(); T.after = null; kick.textContent = `${ch + 1}. ${c.name} · Quick check ${i - n + 1} of ${c.quiz.length}`; ask(c.quiz[i - n], c.quizAt, () => { }); if (i === tot - 1) next.textContent = 'Done'; }
}
function finish(ch) { store.d.done[CH[ch].k] = 1; store.save(); sound.play('done'); if (ch < CH.length - 1) roam(ch + 1, NODE[CH[ch].gate]); else quizIntro(); }

/* ---- on foot ---- */
const keys = new Set(); let heading = Math.PI;
function roam(to, from) {
  clear(); fin = null; rest(); setMode('roam'); target = to; const g = NODE[CH[to].gate]; if (from) P.me.position.set(from[0], 0, from[1]); P.me.visible = P.ring.visible = P.goal.visible = true; P.goal.position.set(g[0], 0, g[1]); P.folk.forEach(f => { f.d.visible = true; });
  store.d.at = [to, -1]; store.save(); kick.textContent = 'On foot'; beads.innerHTML = ''; next.textContent = 'Walk me there'; u.done(); back.textContent = 'Town map';
  say(to === 0 ? 'You’re the yellow doll. <b>Tap the ground to walk</b>, and drag to look around. Follow the arrow to the coffee shop.' : `Next: <b>${CH[to].name.toLowerCase()}</b>. ${CH[to].what}. Follow the arrow, and tap anyone you meet on the way.`);
  T.free = true; S.lean.yaw = 0; T.tag(CH[to].name, [g[0], 4.3, g[1]], 'you'); T.after = null; T.ground = q => { walk = [[q.x, q.z]]; P.dot.position.set(q.x, .1, q.z); P.dot.visible = true; sound.play('hop'); }; T.hot({ obj: P.goal, at: P.goal, arrow: false, req: false, stay: true, nofat: 1, tap: () => next.onclick() });
  P.folk.forEach(f => T.hot({ obj: f.d, at: f.d, arrow: false, req: false, stay: true, tap: () => { f.stop = clock.t / 1000 + 5; const p = f.d.position; hop(f.d, p.x, 0, p.z, 350, .6); f.d.rotation.y = Math.atan2(P.me.position.x - p.x, P.me.position.z - p.z); T.bubble(f.d, f.say, 1.5); } }));
}
let hopU = 0; const KEY = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
function feet(dt) {
  if (mode !== 'roam') return; const me = P.me.position; let dx = 0, dz = 0; for (const k of keys) { const v = KEY[k]; if (v) { dx += v[0]; dz += v[1]; } }
  if (dx || dz) { walk = []; P.dot.visible = false; const y = S.lean.yaw, c = Math.cos(y), s = Math.sin(y);[dx, dz] = [dx * c + dz * s, -dx * s + dz * c]; } else if (walk.length) { dx = walk[0][0] - me.x; dz = walk[0][1] - me.z; if (Math.hypot(dx, dz) < .3) { walk.shift(); if (!walk.length) P.dot.visible = false; dx = dz = 0; } }
  const l = Math.hypot(dx, dz); if (l) { const sp = 5.4 * dt; dx = dx / l * sp; dz = dz / l * sp; const ok = (x, z) => !blocked(x, z); let nx = me.x + dx, nz = me.z + dz; if (!ok(nx, nz)) { let hit = false; for (const a of [.5, -.5, 1, -1, 1.45, -1.45]) { const c = Math.cos(a), s = Math.sin(a), X = me.x + dx * c - dz * s, Z = me.z + dx * s + dz * c; if (ok(X, Z)) { nx = X; nz = Z; hit = true; break; } } if (!hit) { if (blocked(me.x, me.z)) { } else { walk = []; P.dot.visible = false; nx = me.x; nz = me.z; } } } if (nx !== me.x || nz !== me.z) heading = Math.atan2(nx - me.x, nz - me.z); me.x = nx; me.z = nz; const o = hopU; hopU += dt * 3.3; if (Math.floor(o) !== Math.floor(hopU)) sound.play('hop'); me.y = Math.abs(Math.sin(hopU * Math.PI)) * .34; } else { me.y *= .7; hopU = Math.ceil(hopU); }
  let r = heading - P.me.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); P.me.rotation.y += r * Math.min(1, dt * 10); P.ring.position.set(me.x, .1, me.z);
  const k = 1 - Math.exp(-dt * 3.4), A = { x: me.x, y: 7.4, z: me.z + 11.5, tx: me.x, ty: 1.5, tz: me.z - 1.6, f: 38 }; for (const q in A) S.pose[q] += (A[q] - S.pose[q]) * k;
  const g = P.goal.position; if (Math.hypot(me.x - g.x, me.z - g.z) < 1.25) { sound.play('yes'); goTo(target, 0, 1900); }
}

/* ---- town map ---- */
const camHome = d => { const wide = S.w / (S.h - 150) > 1.1, x = S.w > 1100 && mode === 'home' ? -13 : 0; S.go(wide ? [x, 42, 42] : HOME.p, wide ? [x, 0, -16] : HOME.t, HOME.f, d); };
function home(d = 1600) {
  clear(); fin = null; rest(); setMode('home'); camHome(d); T.after = null; P.folk.forEach(f => { f.d.visible = true; }); const D = store.d;
  CH.forEach((c, i) => T.hot({ t: `<em>${D.done[c.k] ? '✓' : i + 1}</em>${c.name}`, cls: D.done[c.k] ? 'fin' : '', at: c.pin, arrow: false, tap: () => { sound.play('tap'); goTo(i, 0, 2200); } }));
  const st = $('#start'), has = D.at && (D.at[0] || D.at[1] > 0); st.textContent = has ? `Continue: ${CH[D.at[0]].name.toLowerCase()}` : 'Walk into town'; st.onclick = () => { T.wake(); sound.play('tap'); if (!has) { P.me.position.set(NODE.start[0], 0, NODE.start[1]); roam(0); } else if (D.at[1] < 0) roam(D.at[0], NODE[CH[Math.max(0, D.at[0] - 1)].gate]); else goTo(D.at[0], D.at[1]); }; $('#toquiz').onclick = () => { T.wake(); sound.play('tap'); quizIntro(); }; $('#best').textContent = D.best != null ? `Best quiz score: ${D.best} of ${FINAL.length}` : '';
}
/* ---- the last quiz ---- */
function quizIntro() {
  clear(); fin = null; rest(); setMode('scene'); camHome(1800); T.after = null; kick.textContent = 'The whole town'; beads.innerHTML = ''; setCap('Close your eyes and walk it once: the shop, the tank, the square, the harbour, the far shore. Twelve questions, all mixed. Anything you miss comes back once.'); next.textContent = 'Begin'; u.done(); back.textContent = 'Town map';
  const list = FINAL.map(q => ({ q, first: true })); let i = -1, score = 0;
  fin = { next() { i++; if (i >= list.length) return end(); const f = fin; clear(); fin = f; rest(); const it = list[i], q = it.q; drawBeads(list.length, i); kick.textContent = it.first ? `The whole town · ${i + 1} of ${FINAL.length}` : 'Back again: one you missed'; ask(q, q.tap ? null : CH.find(c => c.k === q.see).quizAt, ok => { if (ok && it.first) score++; if (!ok && it.first) list.push({ q, first: false }); }); } };
  function end() { clear(); rest(); camHome(1800); sound.play('done'); beads.innerHTML = ''; kick.textContent = 'Done'; store.d.best = Math.max(store.d.best ?? 0, score); store.d.at = null; store.save(); setCap(`<b class="ask">${score} of ${FINAL.length} on the first try.</b> Before real money, most beginner guides settle three things: emergency savings, any high-interest loans, and a nominee on the account.`); fin = { next: () => home() }; next.textContent = 'Town map'; u.done(); back.disabled = true; }
}
next.onclick = () => { T.wake(); sound.play('tap'); if (fin) return fin.next(); if (mode === 'roam') { walk = route(P.me.position.x, P.me.position.z, CH[target].gate).map(p => p.slice()); return; } goTo(where.ch, where.i + 1); };
back.onclick = () => { T.wake(); if (fin || mode === 'roam') return home(); goTo(where.ch, where.i - 1); };
$('#map').onclick = () => { T.wake(); home(); };
const tog = (b, v) => b.setAttribute('aria-pressed', v), snd = $('#snd'), voi = $('#voi'); snd.onclick = () => { T.wake(); sound.set(!sound.on); tog(snd, sound.on); sound.play('tap'); }; voi.onclick = () => { voice = !voice; tog(voi, voice); if (voice) speak(cap.innerHTML); else window.speechSynthesis && speechSynthesis.cancel(); }; if (!window.speechSynthesis) voi.hidden = true;
$('#about').onclick = () => $('#notes').showModal(); $('#notes').addEventListener('click', e => { if (e.target === $('#notes')) $('#notes').close(); });
addEventListener('keydown', e => { if (e.target.closest('input,dialog') || e.metaKey || e.ctrlKey) return; if (mode === 'roam' && KEY[e.code]) { keys.add(e.code); e.preventDefault(); return; } if (mode === 'home') return; if (e.key === 'ArrowRight' && !next.disabled) next.click(); if (e.key === 'ArrowLeft' && !back.disabled) back.click(); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());

(async () => {
  const cv = $('#view'); try { await Promise.all([document.fonts.load('700 40px "Baloo 2"', 'A₹'), document.fonts.load('500 18px "Anek Latin"', 'A₹')]); } catch (e) { }
  const q = Q.get('q'), hi = q ? q === 'hi' : true;
  try { S = makeStage(cv, hi); } catch (e) { setMode('home'); $('#load').remove(); $('#nogl').hidden = false; return; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); $('#lost').hidden = false; });
  S.calm = calm; W = makeTown(S.scene); P = makeProps(S.scene, W); T = makeTouch(S, W, cv, $('#labels')); T.wake = () => sound.wake(); clock.k = +(Q.get('k') || 1);
  let last = 0, slow = 0, n = 0; const card = $('#card'); fit = () => { const side = innerHeight <= 480 && innerWidth > innerHeight; tw(S.inset, { right: side ? card.offsetWidth + 16 : 0, v: side || mode === 'home' && innerWidth > 1100 ? 12 : card.offsetHeight + 14, top: 52 }, last ? 380 : 1); }; new ResizeObserver(fit).observe(card); S.size(); new ResizeObserver(() => { S.size(); if (last) { S.apply(clock.t / 1000); S.render(); } T.tags.forEach(t => { t.w = 0; }); if (mode === 'home') camHome(300); }).observe(cv); document.fonts.ready.then(() => T.tags.forEach(t => { t.w = 0; }));
  const loop = t => { requestAnimationFrame(loop); const raw = t - (last || t), dt = Math.min(60, raw); last = t; step(dt); feet(Math.min(.05, dt * clock.k / 1000)); S.apply(clock.t / 1000); S.cam.updateMatrixWorld(); T.place(); S.render();
    if (!q && !S.simple && document.visibilityState === 'visible' && raw < 400 && ++n > 30) { slow = slow * .96 + raw * .04; if (n > 90 && slow > 27) { if (S.pr > 1.5) { S.pr = 1.5; S.size(); n = 31; slow = 16; } else { S.simple = true; S.pr = Math.min(devicePixelRatio || 1, 1.75); S.size(); } } } };
  home(1); const j = Q.get('at'); if (j) { const [c, i] = j.split('.').map(Number); c > CH.length ? quizIntro() : c < 1 ? (P.me.position.set(NODE.start[0], 0, NODE.start[1]), roam(i || 0)) : goTo(c - 1, (i || 1) - 1, 1); }
  $('#load').remove(); requestAnimationFrame(loop); window.__town = { S, W, T, P, goTo, home, roam, quizIntro, CH, FINAL, clock, get mode() { return mode; }, get where() { return where; } };
})();
