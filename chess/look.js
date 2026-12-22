/* =====================================================================
   ONE LOOK: the board, one sentence, one thing to press.
   The camera points, the pieces answer, and you judge by tilting the board.
   Position facts come from preflight-data.js, the words from look-words.js.
   ===================================================================== */
import { Chess } from './vendor/chess.js';
import { Board, Sound, wait, CALM } from './preflight-stage.js?v=3';
import { WORDS } from './look-words.js?v=1';

const P = window.PREFLIGHT, $ = s => document.querySelector(s), stage = $('#stage'), world = $('#world'), act = $('#act');
const NAME = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' }, YES = '#0b9a63', HOT = '#ff5436';
const fmt = cp => (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1), cap1 = s => s[0].toUpperCase() + s.slice(1), LIM = 600;

/* ---------- saved progress ---------- */
const KEY = 'dml-onelook-v1', blank = () => ({ v: 1, res: {}, done: 0, item: {}, snd: false }); let M = blank();
try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) M = Object.assign(blank(), x); } catch (e) { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { } }; Sound.on = M.snd;
const ITEMS = [['checks', 0], ['caps', 0], ['loose', 0], ['threat', 0], ['king', 3], ['pawns', 5], ['worst', 7]].map(([k, from]) => ({ k, from }));
const st = k => M.item[k] || (M.item[k] = { run: 0, faded: false, wait: 0 });

/* ---------- the sentence and the button ---------- */
const line = $('#line'); let S = null;
function say(t) { line.className = ''; line.innerHTML = t.split(' ').map((w, i) => `<span style="--i:${i}">${w} </span>`).join(''); }
function huge(n, t) { if (line.className !== 'huge') { line.className = 'huge'; line.innerHTML = '<b></b><small></small>'; } line.firstChild.textContent = n; line.lastChild.textContent = t; }
function button(t, fn) { if (!t) { act.hidden = true; return; } if (act.hidden) act.hidden = false; act.textContent = t; act.onclick = fn; }
const press = t => new Promise(r => button(t, () => { button(null); r(); }));

/* ---------- the camera ---------- */
const board = new Board($('#board'));
function look(sqs, z) {
  world.classList.remove('live', 'swing'); board.el.classList.toggle('focus', !!(sqs && sqs.length)); stage.classList.toggle('near', !!(sqs && sqs.length)); Object.values(board.pcs).forEach(p => p.classList.remove('lit'));
  if (!sqs || !sqs.length) { world.style.transform = ''; return; }
  const p = sqs.map(s => board.xy(s)), xs = p.map(a => a[0] + .5), ys = p.map(a => a[1] + .5), mid = a => (Math.min(...a) + Math.max(...a)) / 2, span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  z = z || Math.max(1, Math.min(2.1, 6 / (span + 2.4))); sqs.forEach(s => board.pcs[s] && board.pcs[s].classList.add('lit'));
  world.style.transform = `scale(${z}) translate(${(4 - mid(xs)) * 12.5}%, ${(4 - mid(ys)) * 12.5}%)`;
}
function tag(sq, t, plus) { const d = document.createElement('div'), [x, y] = board.xy(sq); d.className = 'tag' + (plus ? ' p' : ''); d.style.transform = `translate(${x * 100}%, ${y * 100}%)`; d.innerHTML = `<b>${t}</b>`; if (y === 0) d.firstChild.style.marginTop = '110%'; board.el.appendChild(d); setTimeout(() => d.remove(), 1500); }
const lastOf = x => [x.last.slice(0, 2), x.last.slice(2, 4)], at = s => board.map[s], who = s => at(s)[0] === S.x.side ? 'Your' : 'Their';
const fenAfter = (fen, u) => { const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); return c.fen(); };
const flip = fen => { const p = fen.split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'; return p.join(' '); };
const go = (fen, u) => { const f = fenAfter(fen, u); board.to(f, [u.slice(0, 2), u.slice(2, 4)]); return f; };
const home = () => { board.to(S.x.fen, lastOf(S.x)); };

/* ---------- a position, start to finish ---------- */
class Left extends Error { }
function guard(me) { return p => Promise.resolve(p).then(v => { if (S !== me) throw new Left(); return v; }); }
async function fly(i) {
  const x = P[i], me = S = { i, x, w: WORDS[x.id], scan: {}, plan: ITEMS.filter(q => M.done >= q.from && (!st(q.k).faded || st(q.k).wait >= 2)) }, on = me.on = guard(me);
  close(); button(null); board.idle(); board.clear(); look(null); world.onpointerdown = null;
  try {
    say(`Position ${i + 1}. You're ${x.side === 'w' ? 'White' : 'Black'}.`); board.load(x.prev, x.side); await on(wait(1500));
    const [a, b] = lastOf(x); look([a, b], 1.7); say(`Watch their ${NAME[at(a)[1]]}.`); await on(wait(1150)); board.to(x.fen, [a, b]); await on(wait(1000)); look(null); await on(wait(650));
    for (const q of me.plan) { await ASK[q.k](on); board.idle(); board.clear(); }
    await tilt(on); await move(on); await cards(on, story(me)); next();
  } catch (e) { if (!(e instanceof Left)) throw e; }
}
function next() { const left = P.findIndex(x => !M.res[x.id]); if (left < 0) return finale(); let i = S.i; do { i = (i + 1) % P.length; } while (M.res[P[i].id]); fly(i); }

/* ---------- questions the pieces answer ---------- */
function tapAll(on, k, text, answer, { yes, no, missed, none }) {
  const me = S, hit = new Set(), bad = new Set(); say(text);
  return new Promise((res, rej) => {
    board.onTap = sq => {
      if (hit.has(sq) || !at(sq)) return; board.arrows([]);
      if (answer.includes(sq)) { hit.add(sq); board.marks[sq] = 'good'; board.paint(); board.hop(sq); board.ring(sq, YES); board.burst(sq, YES, 7); Sound.yes(hit.size); if (yes) yes(sq); }
      else { bad.add(sq); board.shake(sq); Sound.no(); if (no) no(sq); }
      if (hit.size) button("That's all", done);
    };
    const done = async () => {
      try {
        board.onTap = null; button(null); board.arrows([]); const miss = answer.filter(s => !hit.has(s)); me.scan[k] = answer.length ? hit.size / (answer.length + bad.size) : bad.size ? 0 : 1;
        if (!miss.length) { say(answer.length ? (bad.size ? 'You found them all.' : answer.length === 1 ? 'Just the one. Clean.' : `All ${answer.length}. Clean.`) : none); Sound.clear(); hit.forEach(s => board.hop(s)); await on(wait(1500)); return res(); }
        /* fly to what was missed, one piece at a time */
        for (const s of miss.slice(0, 3)) { look([s]); board.marks[s] = 'miss'; board.paint(); board.hop(s); say(missed(s)); await on(wait(1900)); }
        miss.forEach(s => { board.marks[s] = 'miss'; }); board.paint(); look(null); say(miss.length === 1 ? 'You missed one.' : `You missed ${miss.length}.`); await on(press('Next')); res();
      } catch (e) { rej(e); }
    };
    button('None', done);
  });
}
const thing = s => `${who(s)} ${NAME[at(s)[1]]}`;
const ASK = {
  checks(on) {
    const x = S.x, all = [...x.checks.me, ...x.checks.opp], of = s => all.filter(c => c[0].slice(0, 2) === s).map(c => ({ u: c[0], k: at(s)[0] === x.side ? 'me' : 'op' }));
    return tapAll(on, 'checks', 'Tap every piece that can give check. Yours and theirs.', [...new Set(all.map(c => c[0].slice(0, 2)))], { yes: s => board.arrows(of(s)), missed: s => { board.arrows(of(s)); return `${thing(s)} can give check.`; }, none: 'Right. No checks.' });
  },
  caps(on) {
    const x = S.x, win = Object.keys(x.caps).filter(s => x.caps[s][2] > 0);
    return tapAll(on, 'caps', 'Tap what you can take and come out ahead.', win, {
      yes: s => { board.arrows([{ u: x.caps[s][0], k: 'me' }]); tag(s, '+' + x.caps[s][2], true); },
      no: s => { const c = x.caps[s]; if (!c) return; board.arrows([{ u: c[0], k: 'me' }].concat(x.def_[s] ? [{ u: x.def_[s][0] + s, k: 'op' }] : [])); tag(s, c[2] ? '−' + -c[2] : '0'); },
      missed: s => { board.arrows([{ u: x.caps[s][0], k: 'me' }]); return `You win ${x.caps[s][2] === 1 ? 'a pawn' : x.caps[s][2] + ' points'} here.`; }, none: 'Right. Nothing to win yet.'
    });
  },
  loose(on) {
    const x = S.x, hits = s => (x.hit[s] || []).map(a => ({ u: a + s, k: at(a)[0] === x.side ? 'me' : 'op' }));
    return tapAll(on, 'loose', 'Tap everything with no defender. Pawns too, both sides.', x.loose, { yes: s => board.arrows(hits(s)), no: s => { if (x.def_[s]) board.arrows([{ u: x.def_[s][0] + s, k: 'guard' }]); }, missed: s => { board.arrows(hits(s)); return `Nobody guards ${who(s).toLowerCase()} ${NAME[at(s)[1]]}.`; }, none: 'Right. Everyone is guarded.' });
  },
  pawns(on) { const x = S.x; return tapAll(on, 'pawns', 'Tap every pawn with no friend on the files beside it.', x.iso, { missed: s => `${thing(s)} stands alone.`, none: 'Right. Every pawn has a friend.' }); },
  threat(on) {
    const me = S, x = S.x, T = x.thr; say('Now be them. Play the move that hurts you most.');
    return new Promise((res, rej) => {
      const show = async ok => {
        try {
          board.idle(); button(null); me.scan.threat = ok ? 1 : 0; if (ok) Sound.clear(); else Sound.no();
          if (T.u) { const a = T.u.slice(0, 2), b = T.u.slice(2, 4); look([a, b]); await on(wait(700)); go(flip(x.fen), T.u); await on(wait(700)); }
          say((ok ? 'Yes. ' : T.sq.length ? 'Not quite. ' : 'That is harmless. ') + me.w.th); await on(wait(300)); await on(press('Next')); look(null); if (T.u) { home(); await on(wait(600)); } res();
        } catch (e) { rej(e); }
      };
      board.enable(x.opp, u => show(T.sq.includes(u.slice(2, 4)))); button('No threat', () => show(!T.sq.length));
    });
  },
  king(on) {
    const x = S.x, k = x.king, risk = s => s.att.length * 1.5 + (3 - Math.min(3, s.shield)) + s.open.length, d = risk(k.me) - risk(k.opp), mine = k.read || (Math.abs(d) < 1 ? 'eq' : d > 0 ? 'me' : 'opp'); say('Tap the weaker king.');
    return new Promise((res, rej) => {
      const show = async v => { try { board.onTap = null; button(null); const t = mine === 'opp' ? 'opp' : 'me', s = k[t]; if (mine !== 'eq') { look([s.sq, ...s.att]); board.marks[s.sq] = 'miss'; board.paint(); board.arrows(s.att.map(a => ({ u: a + s.sq, k: t === 'me' ? 'op' : 'me' }))); }
        say(mine === 'eq' ? (v === 'eq' ? 'Agreed. Neither is in trouble.' : "I'd call them about equal.") : `${v === mine ? 'Agreed.' : 'I see it differently.'} ${t === 'me' ? 'Yours' : 'Theirs'} has ${s.shield ? `${s.shield} pawn${s.shield > 1 ? 's' : ''} in front` : 'no pawns in front'}${s.att.length ? ', and enemy pieces aimed at it' : ''}.`); await on(wait(300)); await on(press('Next')); look(null); res(); } catch (e) { rej(e); } };
      board.onTap = s => { if (s === k.me.sq) { board.hop(s); show('me'); } else if (s === k.opp.sq) { board.hop(s); show('opp'); } }; button('About equal', () => show('eq'));
    });
  },
  worst(on) {
    const x = S.x, order = Object.entries(x.mob).sort((a, b) => a[1] - b[1]), low = order[0]; say('Tap your laziest piece.');
    return new Promise((res, rej) => { board.onTap = async s => { if (!(s in x.mob)) return; try { board.onTap = null; const same = x.mob[s] === low[1], z = same ? s : low[0]; board.marks[s] = 'good'; board.paint(); board.hop(s); await on(wait(500)); look([z]); if (!same) { board.marks[z] = 'miss'; board.paint(); } say(`${same ? 'Agreed. ' : 'This one is lazier. '}It has ${low[1] === 0 ? 'no safe squares' : low[1] === 1 ? 'one safe square' : low[1] + ' safe squares'}.`); await on(wait(300)); await on(press('Next')); look(null); res(); } catch (e) { rej(e); } }; });
  }
};

/* ---------- judge the position by tilting the board ---------- */
const toW = cp => 1 / (1 + Math.exp(-.00368 * cp)), word = cp => { const a = Math.abs(cp); return a < 50 ? 'About even' : `${cp > 0 ? "You're" : "They're"} ${a < 120 ? 'slightly better' : a < 250 ? 'clearly better' : 'winning'}`; };
const lean = cp => { world.style.transform = `rotateX(${(toW(cp) - .5) * 104}deg) scale(${1 - Math.abs(toW(cp) - .5) * .22})`; };
async function tilt(on) {
  const me = S, x = S.x, real = x.ev.cp, shown = Math.max(-LIM, Math.min(LIM, real)); let cp = 0, y0 = null, c0 = 0, moved = false; board.idle();
  say('Who is better? Drag down if it is you, up if it is them.'); if (!CALM) world.animate([{ transform: 'none' }, { transform: 'rotateX(16deg)' }, { transform: 'rotateX(-16deg)' }, { transform: 'none' }], { duration: 1500, easing: 'ease-in-out', delay: 250 });
  const set = v => { v = Math.round(Math.max(-LIM, Math.min(LIM, v)) / 10) * 10; if (v !== cp && !(v % 50)) Sound.tone(380 + v / 3, .03, 'sine', .05); cp = v; lean(cp); huge(fmt(cp), word(cp)); };
  const down = e => { if (e.target.closest('#act, #more, #menu')) return; y0 = e.clientY; c0 = toW(cp); world.getAnimations().forEach(a => a.cancel()); world.classList.add('live'); try { stage.setPointerCapture(e.pointerId); } catch (z) { } };
  const mv = e => { if (y0 == null) return; if (!moved && Math.abs(e.clientY - y0) < 5) return; if (!moved) { moved = true; arm(); } const w = Math.max(.08, Math.min(.92, c0 + (e.clientY - y0) / 420)); set(Math.log(w / (1 - w)) / .00368); }, up = () => { y0 = null; };
  const key = e => { const d = { ArrowDown: 20, ArrowUp: -20 }[e.key]; if (d) { e.preventDefault(); if (!moved) { moved = true; arm(); } set(cp + d); } };
  let ok; const locked = new Promise(r => { ok = r; }), arm = () => button('Lock it', ok), off = () => { stage.removeEventListener('pointerdown', down); stage.removeEventListener('pointermove', mv); stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up); removeEventListener('keydown', key); world.classList.remove('live'); };
  button("It's even", ok); stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', mv); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); addEventListener('keydown', key); me.off = off;
  await on(locked); off(); button(null);
  const wrong = cp * real < 0 && Math.abs(cp) >= 50 && Math.abs(real) >= 30, d = Math.abs(toW(cp) - toW(shown)); me.ev = { g: cp, a: real, s: wrong ? 0 : d <= .05 ? 1 : d <= .12 ? .75 : d <= .22 ? .5 : 0 };
  huge(fmt(cp), 'Your call'); await on(wait(500)); world.classList.add('swing'); lean(shown); Sound.rush();
  const t0 = performance.now(), T = CALM ? 1 : 1000; await on(new Promise(r => { const f = n => { const k = Math.min(1, Math.max(0, n - t0) / T), z = 1 - Math.pow(1 - k, 3); if (S !== me) return r(); huge(fmt(Math.round((cp + (real - cp) * z) / 10) * 10), k < 1 ? '' : wrong ? 'The other side, says the engine' : d <= .05 ? 'You read it' : d <= .12 ? 'Close. This is the engine' : 'This is the engine'); if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }));
  if (me.ev.s >= .75) Sound.clear(); await on(press('Why?')); look(null); say(me.w.ev); await on(wait(700)); await on(press('My move'));
}

/* ---------- one move ---------- */
function grade(x, u) { const loss = x.top[0].cp - x.all[u].cp, rank = x.top.findIndex(t => t.u === u) + 1, top3 = rank > 0 && rank <= 3; return { u, loss, rank, g: rank === 1 || loss <= 30 ? 3 : (top3 && loss <= 150) || loss <= 60 ? 2 : top3 || loss <= 120 ? 1 : 0 }; }
async function move(on) {
  const me = S, x = S.x;
  for (let n = 1; ; n++) {
    say(n > 1 ? 'Look again.' : 'Your move.'); let u = null;
    await on(new Promise(r => { board.enable(Object.keys(x.all), m => { u = m; board.arrows([{ u, k: 'try' }]); board.ghost(u); say(`${x.all[u].s}. What do they answer?`); button('Play it', r); }); }));
    button(null); board.idle(); board.clear(); const r = grade(x, u); if (n === 1) { me.first = r; record(me); } me.last = r;
    let fen = go(x.fen, u); await on(wait(650));
    if (r.g >= 2) { const s = u.slice(2, 4); board.ring(s, YES); board.burst(s, YES, 16); setTimeout(() => { if (S === me) board.ring(s, '#ffd95c'); }, 140); Sound.clear(); say(r.g === 3 ? 'Excellent.' : 'Good move.'); await on(wait(1500)); return; }
    const rep = x.all[u].pv[1]; if (rep) { say('They answer.'); await on(wait(600)); look([rep[0].slice(0, 2), rep[0].slice(2, 4)]); await on(wait(600)); go(fen, rep[0]); await on(wait(500)); } Sound.no();
    const p = Math.round(r.loss / 100); say(r.g ? 'Playable. But there was more here.' : x.all[u].cp < -900 && r.loss > 5000 ? 'That gets you mated.' : `That costs about ${p <= 1 ? 'a pawn' : p + ' pawns'}.`);
    await on(press(n > 1 ? 'Show me' : 'Try again')); look(null); home(); await on(wait(600)); if (n > 1) return;
  }
}
function record(me) {
  const x = me.x; ITEMS.forEach(q => { if (q.k === 'king' || q.k === 'worst') return; const s = st(q.k), r = me.scan[q.k]; if (r != null) { if (r === 1) { s.run++; if (s.faded) s.wait = 0; else if (s.run >= 3 && ITEMS.filter(i => st(i.k).faded).length < 2) { s.faded = true; s.wait = 0; } } else { s.run = 0; s.faded = false; } } else if (s.faded) { s.wait++; if (me.first.g === 0) { s.faded = false; s.run = 1; } } });
  if (!M.res[x.id]) M.done++; const v = Object.entries(me.scan); M.res[x.id] = { ch: me.first.g, see: v.length ? v.reduce((a, b) => a + b[1], 0) / v.length : null, ev: me.ev }; save();
}

/* ---------- the story: one sentence per swipe ---------- */
function story(me) {
  const { x, w, last } = me, c = w.cards.slice(); if (last.g >= 2 && last.rank !== 1 && x.top[0].cp - x.all[last.u].cp > 30) c.unshift([`Good. ${x.top[0].s} is even stronger.`, { ar: [x.top[0].u + ' me'] }]); return c;
}
async function cards(on, list) {
  const me = S; let i = 0, from = null, run = 0;
  const show = async () => {
    const id = ++run, [t, o] = list[i], here = () => S === me && id === run, base = S.x; button(i < list.length - 1 ? 'Next' : me.end || 'Next position', () => step(1)); say(t); board.marks = {}; board.arrows([]);
    if (!o) return; home(); look(o.cam || null); await wait(o.play ? 850 : 450); if (!here()) return; let fen = base.fen;
    for (const u of o.play || []) { fen = go(fen, u); await wait(950); if (!here()) return; }
    board.arrows((o.ar || []).map(a => { const [u, k] = a.split(' '); return { u, k }; }));
  };
  let out; const over = new Promise(r => { out = r; });
  const step = d => { if (i + d < 0) return; if (i + d >= list.length) { run++; return out(); } i += d; line.classList.add('out'); setTimeout(show, CALM ? 0 : 90); };
  const down = e => { if (!e.target.closest('#act, #more, #menu')) from = [e.clientX, e.clientY]; }, up = e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1); }, key = e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); };
  stage.addEventListener('pointerdown', down); stage.addEventListener('pointerup', up); addEventListener('keydown', key);
  const off = me.off = () => { stage.removeEventListener('pointerdown', down); stage.removeEventListener('pointerup', up); removeEventListener('keydown', key); };
  show(); await on(over); off(); button(null); board.arrows([]); look(null);
}

/* ---------- after all ten ---------- */
async function finale() {
  const R = P.map(x => M.res[x.id]).filter(Boolean), sees = R.filter(r => r.see != null), good = R.filter(r => r.ch >= 2).length, see = sees.reduce((a, r) => a + r.see, 0) / (sees.length || 1), E = R.map(r => r.ev).filter(Boolean), clip = v => Math.max(-LIM, Math.min(LIM, v)), avg = E.reduce((a, e) => a + e.g - clip(e.a), 0) / (E.length || 1);
  const x = P[9], me = S = { i: 9, x, end: 'Again', scan: {} }, on = guard(me); board.idle(); board.load(x.fen, x.side); look(null);
  try {
    await cards(on, [['Ten positions. Ten honest looks.'], [`You saw ${Math.round(see * 100)}% of what was there.`], [`You found ${good} good move${good === 1 ? '' : 's'} on the first try.`], [avg > 50 ? `You overrate your side by about ${fmt(avg).slice(1)}.` : avg < -50 ? `You underrate your side by about ${fmt(avg).slice(1)}.` : 'You judge both sides fairly.'], [see * 10 > good + 1 ? 'You see more than you use. Slow down before the move.' : see * 10 < good - 1 ? 'Your instinct beats your scan. Scan anyway.' : 'Your eyes and your moves agree.']]);
    M.res = {}; save(); fly(0);
  } catch (e) { if (!(e instanceof Left)) throw e; }
}

/* ---------- menu: everything that isn't the board ---------- */
function open() {
  const m = $('#menu'); m.innerHTML = `<div class="ten">${P.map((x, i) => { const r = M.res[x.id]; return `<button type="button" data-i="${i}" class="${r ? 'done' + (r.ch < 2 ? ' miss' : '') : ''}${S && S.i === i ? ' now' : ''}" aria-label="Position ${i + 1}${r ? (r.ch < 2 ? ', missed' : ', solved') : ''}">${i + 1}</button>`; }).join('')}</div><button type="button" class="it" id="snd">Sound ${M.snd ? 'on' : 'off'}</button><button type="button" class="it" id="wipe">Start over</button><a class="it" href="preflight.html">Preflight, the detailed version</a><a class="it" href="../">Field Notes</a><p>Real Lichess games, analysed with Stockfish 18. Evaluations are in pawns, from your side. Rules by chess.js (BSD). Pieces: cburnett by Colin M.L. Burnett, CC BY-SA 3.0.</p>`;
  m.inert = false; stage.classList.add('open'); m.querySelector('.ten').onclick = e => { const b = e.target.closest('button'); if (b) jump(+b.dataset.i); };
  $('#snd').onclick = e => { M.snd = Sound.on = !M.snd; save(); Sound.wake(); Sound.clear(); e.target.textContent = `Sound ${M.snd ? 'on' : 'off'}`; };
  $('#wipe').onclick = e => { if (!e.target.dataset.a) { e.target.dataset.a = 1; e.target.textContent = 'Tap again to erase progress'; return; } M = Object.assign(blank(), { snd: M.snd }); save(); jump(0); };
}
function close() { stage.classList.remove('open'); $('#menu').inert = true; }
function jump(i) { if (S && S.off) S.off(); fly(i); }
$('#more').onclick = () => stage.classList.contains('open') ? close() : open(); addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
addEventListener('pointerdown', () => Sound.wake(), { passive: true }); document.addEventListener('gesturestart', e => e.preventDefault());

/* ---------- hello ---------- */
(() => { const i = P.findIndex(x => !M.res[x.id]), n = i < 0 ? 9 : i; S = { i: n, x: P[n], scan: {} }; board.load(P[n].fen, P[n].side); world.style.transform = 'rotateX(38deg) scale(.94)'; say('Look first. Then move.'); button(i < 0 ? 'How I did' : Object.keys(M.res).length ? 'Continue' : 'Begin', () => i < 0 ? finale() : fly(n)); })();
