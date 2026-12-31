import { THREE, step, ticks, stopAll, clock, wait } from './kit.js';
import { makeStage } from './stage.js';
import { makeTown } from './town.js';
import { CH, HOME, FINAL, SQPINS, sqCam } from './chapters.js';
import { sound } from './sound.js';
const $ = s => document.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const Q = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { d: { done: {}, best: null, at: null }, load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem('slice-town') || '{}')); } catch (e) { } }, save() { try { localStorage.setItem('slice-town', JSON.stringify(this.d)); } catch (e) { } } }; store.load();
let S, W, tok = 0, sub = 0, cur = null, voice = false, labels = [], where = { ch: -1, i: 0 };
const cap = $('#cap'), ctl = $('#ctl'), say = $('#say'), beads = $('#beads'), kick = $('#kick'), next = $('#next'), back = $('#back');

/* ---- voice ---- */
const speak = h => { if (!voice || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(h.replace(/<br>/g, '. ').replace(/<[^>]+>/g, '').replace(/&amp;/g, ' and ').replace(/₹([\d,.]+)( lakh| crore)?/g, '$1$2 rupees')); u.lang = 'en-IN'; u.rate = 1; speechSynthesis.speak(u); };

/* ---- labels pinned to the 3D world ---- */
const lay = $('#labels'), pv = new THREE.Vector3();
function setLabels(list) { lay.innerHTML = ''; labels = (list || []).map(([t, p, c, f]) => { const e = el(f ? 'button' : 'div', 'lab ' + (c || ''), t); if (f) { e.type = 'button'; e.onclick = f; } lay.append(e); return { e, p, w: 0 }; }); }
function placeLabels() { for (const l of labels) { pv.set(...l.p).project(S.cam); const on = pv.z < 1 && (l.e.tagName === 'BUTTON' || Math.abs(pv.x) < 1.05 && Math.abs(pv.y) < 1.12); l.e.style.display = on ? '' : 'none'; if (!on) continue; const w = l.w || (l.w = l.e.offsetWidth), h = l.h || (l.h = l.e.offsetHeight); let x = (pv.x * .5 + .5) * S.w, y = (-pv.y * .5 + .5) * S.h; x = Math.max(w / 2 + 6, Math.min(S.w - w / 2 - 6, x)); y = Math.max(h + 54, Math.min(S.h - 4, y)); l.X = x; l.Y = y; } // keep pins from sitting on each other
  const s = labels.filter(l => l.e.style.display !== 'none').sort((a, b) => a.Y - b.Y); for (let i = 1; i < s.length; i++) for (let j = 0; j < i; j++) if (Math.abs(s[i].X - s[j].X) < (s[i].w + s[j].w) / 2 + 4 && s[i].Y - s[j].Y < s[i].h + 3 && s[i].Y - s[j].Y > -s[i].h) s[i].Y = s[j].Y + s[i].h + 3; for (const l of s) l.e.style.transform = `translate(${l.X - l.w / 2}px,${l.Y - l.h}px)`; }

/* ---- controls handed to a stop ---- */
const ui = {
  say(h) { say.innerHTML = h; say.classList.remove('in'); void say.offsetWidth; say.classList.add('in'); if (ui.live) { speak(h); const w = $('#words'); if (w.scrollHeight > w.clientHeight + 4) w.scrollTo({ top: w.scrollHeight, behavior: calm ? 'auto' : 'smooth' }); } },
  cam: (p, t, f, d) => S.go(p, t, f, d),
  did() { next.classList.add('ready'); },
  run(f) { const a = ++sub, t = tok; stopAll(); return f(() => a === sub && t === tok); },
  btns(list) { const r = el('div', 'row'); const seen = new Set(); list.forEach((b, i) => { const e = el('button', b.main ? 'act main' : 'act', b.t); e.type = 'button'; e.onclick = () => { sound.wake(); sound.play('tap'); r.querySelectorAll('.act').forEach(x => x.classList.toggle('sel', x === e && list.length > 1 && !b.main)); e.classList.add('seen'); seen.add(i); if (b.again) e.textContent = b.again; b.f(); if (seen.size === list.length || b.main) ui.did(); }; r.append(e); }); ctl.append(r); return r; },
  pick(list, v, f) { const r = el('div', 'seg'); r.setAttribute('role', 'group'); list.forEach(([t, x]) => { const e = el('button', x === v ? 'on' : '', t); e.type = 'button'; e.setAttribute('aria-pressed', x === v); e.onclick = () => { sound.wake(); sound.play('tap'); [...r.children].forEach(c => { c.className = c === e ? 'on' : ''; c.setAttribute('aria-pressed', c === e); }); f(x); }; r.append(e); }); ctl.append(r); },
  slider({ min = 0, max, step: st = 1, v, name, lab, on }) { const r = el('label', 'sl'), n = el('span', 'n', name), o = el('output', '', lab(v)), i = el('input'); Object.assign(i, { type: 'range', min, max, step: st }); i.value = v; i.setAttribute('aria-valuetext', lab(v)); const fill = () => i.style.setProperty('--p', (i.value - min) / (max - min) * 100 + '%'); fill(); let l = v; i.oninput = () => { sound.wake(); const x = +i.value; fill(); if (x === l) return; l = x; o.textContent = lab(x); i.setAttribute('aria-valuetext', lab(x)); on(x); ui.did(); }; r.append(n, o, i); ctl.append(r); return i; }
};
const words = () => { $('#words').scrollTop = 0; };
function clear() { tok++; sub++; stopAll(); if (cur && cur.off) cur.off(W); cur = null; ctl.innerHTML = ''; say.innerHTML = ''; next.classList.remove('ready'); next.disabled = false; ui.live = false; words(); }
function camTo(c, d) { S.go(c.p, c.t, c.f, d); }
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
function drawBeads(n, i, qn = 0) { beads.innerHTML = ''; for (let k = 0; k < n; k++) { const b = el('i', (k < i ? 'd' : k === i ? 'c' : '') + (k >= n - qn ? ' q' : '')); beads.append(b); } }
function setCap(h, q) { cap.innerHTML = h; cap.className = q ? 'q' : ''; cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in'); }

function ask(x, done) { // one question; done(correct)
  document.body.classList.add('quiz'); document.body.classList.toggle('tapq', !!x.tap); setCap(x.q, 1); speak(x.q); next.disabled = true; const t = tok;
  const verdict = (ok, right) => { sound.play(ok ? 'yes' : 'no'); say.innerHTML = `<strong class="${ok ? 'ok' : 'bad'}">${ok ? 'Yes.' : 'Not this one.'}</strong> ${ok || !right ? '' : `It’s <b>${right}</b>. `}${x.why}`; say.classList.remove('in'); void say.offsetWidth; say.classList.add('in'); speak(say.innerHTML); next.disabled = false; next.classList.add('ready'); done(ok); requestAnimationFrame(() => say.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' })); };
  if (x.tap) { const pins = x.tap === 1 ? CH.map(c => [c.name, c.k, c.pin]) : SQPINS; let used = false; setLabels(pins.map(([n, k, p]) => [n, p, 'pin', () => { if (used || t !== tok) return; used = true; sound.wake(); const ok = k === x.a; labels.forEach((l, i) => { const K = pins[i][1]; if (K === x.a) l.e.classList.add('right'); else if (K === k) l.e.classList.add('wrong'); l.e.disabled = true; }); verdict(ok, pins.find(z => z[1] === x.a)[0]); }])); ctl.append(el('p', 'tip', 'Tap a sign in the town above.')); return; }
  const box = el('div', 'opts'); shuffle(x.o).forEach(o => { const b = el('button', 'opt', o); b.type = 'button'; b.onclick = () => { if (t !== tok) return; sound.wake(); const ok = o === x.o[0];[...box.children].forEach(c => { c.disabled = true; if (c.textContent === el('i', '', x.o[0]).textContent) c.classList.add('right'); else if (c === b) c.classList.add('wrong'); }); verdict(ok); }; box.append(b); }); ctl.append(box);
}

/* ---- walking through a chapter ---- */
function goTo(ch, i, d) {
  const c = CH[ch], n = c.beats.length, tot = n + c.quiz.length; if (i < 0) return ch ? goTo(ch - 1, 0) : home(); if (i >= tot) return finish(ch);
  clear(); document.body.className = 'playing'; where = { ch, i }; store.d.at = [ch, i]; store.save(); kick.textContent = `${ch + 1}. ${c.name}`; drawBeads(tot, i, c.quiz.length); back.disabled = false; next.textContent = 'Next';
  if (i < n) { const b = cur = c.beats[i]; const t = tok, s = sub; camTo(b.cam, d); setLabels(b.labels); setCap(b.cap); speak(b.cap); b.on && b.on(W, () => t === tok); b.ui ? b.ui(ui, W) : ui.did(); if (!ctl.children.length) ui.did(); ui.live = true; }
  else { setLabels([]); rest(ch); camTo(c.cam, d); kick.textContent = `${ch + 1}. ${c.name} · Quick check ${i - n + 1} of ${c.quiz.length}`; ask(c.quiz[i - n], () => { }); if (i === tot - 1) next.textContent = ch < CH.length - 1 ? 'Finish chapter' : 'Finish chapter'; }
}
function rest(ch) { W.shop.reset({ folk: 5 }); W.shop.you.visible = false; W.tank.reset(); W.sq.reset(); W.fo.reset(); W.har.mode('view'); W.har.own(0); W.far.mode('view'); Object.assign(W.far.boat, { x: -6, z: -22.6 }); }
function finish(ch) { store.d.done[CH[ch].k] = 1; store.save(); sound.play('done'); if (ch < CH.length - 1) goTo(ch + 1, 0, 2600); else quizIntro(); }
next.onclick = () => { sound.wake(); if (fin) return fin.next(); goTo(where.ch, where.i + 1); };
back.onclick = () => { sound.wake(); if (fin) return home(); where.i ? goTo(where.ch, where.i - 1) : where.ch ? goTo(where.ch - 1, CH[where.ch - 1].beats.length - 1) : home(); };

/* ---- town map ---- */
let fin = null;
function home(d = 1600) {
  clear(); fin = null; rest(); document.body.className = 'home'; camTo(HOME, d); const D = store.d;
  setLabels(CH.map((c, i) => [`<em>${D.done[c.k] ? '✓' : i + 1}</em>${c.name}`, c.pin, 'pin' + (D.done[c.k] ? ' done' : ''), () => { sound.wake(); sound.play('tap'); goTo(i, 0); }]));
  const st = $('#start'); const has = D.at && (D.at[0] || D.at[1]); st.textContent = has ? `Continue: ${CH[D.at[0]].name}` : 'Start at the coffee shop'; st.onclick = () => { sound.wake(); sound.play('tap'); has ? goTo(D.at[0], D.at[1]) : goTo(0, 0); }; $('#toquiz').onclick = () => { sound.wake(); quizIntro(); }; $('#best').textContent = D.best != null ? `Best score: ${D.best} of ${FINAL.length}` : '';
}
$('#map').onclick = () => { sound.wake(); home(); };

/* ---- the last walk: a mixed quiz over the whole town ---- */
function quizIntro() {
  clear(); fin = null; rest(); document.body.className = 'playing'; camTo(HOME, 1800); setLabels([]); kick.textContent = 'The whole town'; beads.innerHTML = ''; setCap('Close your eyes for a second and walk it: the shop, the tank, the square, the harbour, the far shore. Twelve questions, all mixed up. Anything you miss comes back once.'); next.textContent = 'Begin'; ui.did(); back.disabled = false;
  const list = FINAL.map((q, i) => ({ q, first: true })); let i = -1, score = 0, missed = 0;
  fin = { next() { i++; if (i >= list.length) return end(); clear(); const it = list[i], q = it.q; drawBeads(list.length, i); kick.textContent = it.first ? `The whole town · ${i + 1} of ${FINAL.length}` : 'Back again: one you missed'; next.textContent = 'Next'; setLabels([]); if (q.tap) camTo(q.tap === 1 ? HOME : sqCam, 1400); else camTo(CH.find(c => c.k === q.see).cam, 1400); ask(q, ok => { if (ok && it.first) score++; if (!ok && it.first) { missed++; list.push({ q, first: false }); } }); } };
  function end() { clear(); document.body.className = 'playing'; camTo(HOME, 1800); setLabels([]); sound.play('done'); beads.innerHTML = ''; kick.textContent = 'Done'; store.d.best = Math.max(store.d.best ?? 0, score); store.d.at = null; store.save(); setCap(`<b>${score} of ${FINAL.length}</b> on the first try.`); say.innerHTML = 'Before real money, most beginner guides settle three things first: some emergency savings, any high-interest loans, and a nominee on the account. Nothing here is advice on what to buy.'; say.classList.add('in'); ctl.innerHTML = ''; const r = el('div', 'row'); const a = el('button', 'act main', 'Walk it again'); a.onclick = quizIntro; const b = el('button', 'act', 'Town map'); b.onclick = () => home(); r.append(a, b); ctl.append(r); fin = { next: () => home() }; next.textContent = 'Town map'; back.disabled = true; }
}

/* ---- buttons on the stage ---- */
const tog = (b, v) => b.setAttribute('aria-pressed', v); const snd = $('#snd'), voi = $('#voi'); snd.onclick = () => { sound.wake(); sound.set(!sound.on); tog(snd, sound.on); sound.play('tap'); }; voi.onclick = () => { voice = !voice; tog(voi, voice); if (voice) speak(cap.innerHTML); else window.speechSynthesis && speechSynthesis.cancel(); }; if (!window.speechSynthesis) voi.hidden = true;
$('#about').onclick = () => $('#notes').showModal(); $('#notes').addEventListener('click', e => { if (e.target === $('#notes')) $('#notes').close(); });
addEventListener('keydown', e => { if (e.target.closest('input,dialog') || document.body.classList.contains('home')) return; if (e.key === 'ArrowRight' && !next.disabled) next.click(); if (e.key === 'ArrowLeft' && !back.disabled) back.click(); });

/* ---- lean with a finger ---- */
function drag(cv) { const P = new Map(); let d0 = 0, z0 = 1; cv.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); if (P.size === 2) { const [a, b] = [...P.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = S.lean.zoom; } }); cv.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (P.size === 2) { const [a, b] = [...P.values()]; S.lean.zoom = Math.max(.55, Math.min(1.35, z0 * d0 / Math.hypot(a[0] - b[0], a[1] - b[1]))); } else { S.lean.yaw = Math.max(-1.1, Math.min(1.1, S.lean.yaw - dx * .005)); S.lean.pitch = Math.max(-.7, Math.min(.45, S.lean.pitch - dy * .004)); } }); const up = e => P.delete(e.pointerId); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', e => { e.preventDefault(); S.lean.zoom = Math.max(.55, Math.min(1.35, S.lean.zoom * Math.exp(e.deltaY * .001))); }, { passive: false }); }

/* ---- start ---- */
(async () => {
  const cv = $('#view');
  try { await Promise.all([document.fonts.load('700 40px "Baloo 2"', 'A₹'), document.fonts.load('500 18px "Anek Latin"', 'A₹')]); } catch (e) { }
  const q = Q.get('q'), hi = q ? q === 'hi' : true;
  try { S = makeStage(cv, hi); } catch (e) { document.body.className = 'home'; $('#nogl').hidden = false; return; }
  S.calm = calm; W = makeTown(S.scene); S.size(); new ResizeObserver(() => { S.size(); if (last) { S.apply(clock.t / 1000); placeLabels(); S.render(); } }).observe(cv); drag(cv); clock.k = +(Q.get('k') || 1);
  let last = 0, slow = 0, n = 0; const loop = t => { requestAnimationFrame(loop); const dt = Math.min(60, t - (last || t)); const raw = t - last; last = t; step(dt); S.apply(clock.t / 1000); placeLabels(); S.render(); if (!q && !S.simple && ++n > 30 && document.visibilityState === 'visible' && raw < 400) { slow = slow * .96 + raw * .04; if (n > 90 && slow > 27) { if (S.pr > 1.5) { S.pr = 1.5; S.size(); n = 31; slow = 16; } else { S.simple = true; S.pr = Math.min(devicePixelRatio || 1, 1.75); S.size(); } } } };
  home(1); const j = Q.get('at'); if (j) { const [c, i] = j.split('.').map(Number); c > CH.length ? quizIntro() : goTo(c - 1, (i || 1) - 1, 1); } document.documentElement.classList.add('up'); $('#load').remove(); requestAnimationFrame(loop); window.__town = { S, W, goTo, home, quizIntro, CH, clock, get fin() { return fin; } };
})();
