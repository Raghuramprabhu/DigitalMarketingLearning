/* =====================================================================
   THE WEIGHING: every puzzle is a known weight. Put enough of them on the
   other pan and the scale tells you roughly how strong you are.
   Nothing leaves this device.
   ===================================================================== */
import { Chess } from '../vendor/chess.js';
import { createStage, CALM } from '../grain/stage.js?v=4';
import * as E from './elo.js?v=1';

const P = window.WEIGHTS, $ = s => document.querySelector(s), top = $('#top'), sky = $('#say'), tray = $('#tray'), stage = createStage($('#scene'), '../grain/');
const wait = ms => new Promise(r => setTimeout(r, CALM ? Math.min(ms, 80) : ms)), pick = a => a[Math.floor(Math.random() * a.length)], shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const FULL = 20, EARLY = 10, MORE = 10, KEY = 'dml-weighing-v1', num = n => Math.round(n).toLocaleString('en-US'), ten = n => Math.round(n / 10) * 10, buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };
const SKILL = { strike: ['Strike', 'winning pieces', 'forks, pins and loose pieces'], hunt: ['Hunt', 'finding mate', 'checks that never stop'], hold: ['Hold', 'defending', 'the one move that survives'], still: ['Stillness', 'quiet moves', 'the threat nobody hears'], end: ['Endgame', 'playing with few pieces left', 'small edges that grow'] }, AREAS = Object.keys(SKILL);

let M = { v: 1, log: [], guess: null, on: 'li', seen: [], past: [], goal: FULL }; try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) Object.assign(M, x); } catch (e) { } const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { } };
const belief = () => M.log.reduce((p, x) => E.update(p, x.r, x.ok), E.start());

/* ---------- interface pieces ---------- */
let think = false; const say = h => { sky.className = ''; sky.innerHTML = h; }, hush = () => sky.classList.add('out'); function show(h) { tray.innerHTML = h; void tray.offsetHeight; tray.classList.add('on'); fit(); } const hide = () => tray.classList.remove('on');
function fit() { if (think) stage.setInsets({ top: 104, bottom: Math.max(150, tray.offsetHeight) }); }
const press = () => new Promise(r => { tray.onclick = e => { const b = e.target.closest('[data-k]'); if (!b || b.disabled) return; tray.onclick = null; r(b.dataset.k); }; });
const btn = (k, t, c = 'slab') => `<button type="button" class="${c}" data-k="${k}">${t}</button>`;

/* the curve of doubt: how believable each rating is right now */
const X0 = 500, X1 = 2500; let seenP = null;
function meter(p, ms = 900) {
  if (!$('#curve')) top.innerHTML = '<div class="meter"><span id="cnt"></span><b id="rng"></b></div><svg id="curve" viewBox="0 0 360 50" preserveAspectRatio="none" role="img" aria-label="Range of likely ratings"><path/><line y1="47" y2="47"/></svg>';
  const pts = q => { const r = E.read(q); return Array.from({ length: 61 }, (_, i) => { const x = X0 + (X1 - X0) * i / 60; return [Math.exp(-.5 * ((x - r.mid) / (E.FIT.a * r.doubt * 1.15 + 18)) ** 2) * Math.min(1, 90 / (r.doubt * .62 + 34)), r]; }); }, a = pts(seenP || p), b = pts(p), A = a[0][1], B = b[0][1]; seenP = p; const X = v => Math.max(4, Math.min(356, (v - X0) / (X1 - X0) * 360));
  $('#cnt').textContent = `${Math.min(M.log.length + (think ? 1 : 0), M.goal)} of ${M.goal}`; top.classList.add('on');
  return stage.tw(ms, t => { const L = $('#curve'); if (!L) return; L.firstChild.setAttribute('d', 'M0 47' + a.map((u, i) => `L${i * 6} ${(47 - 43 * (u[0] + (b[i][0] - u[0]) * t)).toFixed(1)}`).join('') + 'L360 47Z'); const lo = A.lo + (B.lo - A.lo) * t, hi = A.hi + (B.hi - A.hi) * t; L.lastChild.setAttribute('x1', X(lo)); L.lastChild.setAttribute('x2', X(hi)); $('#rng').textContent = `${num(ten(Math.max(600, lo)))} to ${num(ten(hi))}`; });
}

/* ---------- arriving ---------- */
async function home() {
  think = false; hide(); top.classList.remove('on'); stage.scale.show(true); stage.scale.tip(0); stage.king.lean(0); stage.go('scale', 1500); const mid = M.log.length && M.log.length < M.goal, last = M.past[M.past.length - 1];
  say('<h2>The<br>Weighing</h2>'); show(`<p class="ask" style="margin-bottom:12px">Every puzzle here has a <b>known weight</b>. You sit on one side of the scale. ${FULL} puzzles go on the other.</p>${btn('go', mid ? `Carry on from ${M.log.length} of ${M.goal}` : 'Step on the scale')}<div class="links">${mid ? btn('new', 'Start over', 'plain') : last ? btn('last', `Last result: ${num(ten(last.mid))}`, 'plain') : ''}${btn('how', 'How can it know?', 'plain')}</div>`);
  const k = await press(); if (k === 'how') { await how(); return home(); } if (k === 'last') return result(true); if (k === 'new') { M.log = []; M.goal = FULL; save(); return guess(); } if (mid) return run(); M.log = []; M.goal = FULL; save(); return guess();
}
async function how() {
  const B = ["You can't weigh one thing alone. You need something on the other side. Chess strength is the same: it only shows when you're up against something.", "So we use puzzles. On Lichess, each puzzle has faced hundreds of real solvers, and earned a rating of its own. That's its weight.", "If you solve a 1,600 half the time, you weigh about 1,600. Solve it and the scale tips your way. Miss it and it tips back. Each answer rules out some ratings.", `One catch. Solving isn't playing. So we compared ${num(E.FIT.n)} real players: their puzzle strength and their rapid rating. They move together, but not perfectly. That's why you'll get a range and not a number.`];
  for (let i = 0; i < B.length; i++) { stage.scale.tip([0, -.2, .24, 0][i]); if (i === 1) stage.scale.weigh('1600'); show(`<p class="tale">${B[i]}</p><div class="beats" aria-hidden="true">${B.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>${btn('n', i < 3 ? 'Go on' : 'I see')}`); await press(); } stage.scale.lift();
}
async function guess() {
  let v = M.guess == null ? 1200 : M.guess; for (; ;) {
    say('<h2 class="sm">First, your own guess</h2><p class="sub">We\'ll hold it up against the scale at the end.</p>'); show(`<div class="modes">${[['li', 'Lichess'], ['cc', 'Chess.com']].map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${M.on === k}">${t} rapid</button>`).join('')}</div><div class="set"><output>${num(v)}</output><input type="range" min="400" max="2400" step="50" value="${v}" aria-label="Your rating guess"></div><div style="height:12px"></div>${btn('ok', 'That\'s my guess')}${btn('no', 'I have no idea', 'plain')}`);
    const i = tray.querySelector('input'); i.oninput = () => { v = +i.value; tray.querySelector('output').textContent = num(v); }; const k = await press(); if (k === 'li' || k === 'cc') { M.on = k; continue; } M.guess = k === 'ok' ? v : null; save(); return run();
  }
}
const guessLi = () => M.guess == null ? null : M.on === 'cc' ? E.fromChesscom(M.guess) : M.guess;

/* ---------- the test ---------- */
const after = (f, u) => { const c = new Chess(f); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return c.fen(); }, san = (f, u) => new Chess(f).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }).san, sideOf = q => q.fen.split(' ')[1];
let WHY = null; const whys = () => WHY || (WHY = fetch('whys.json?v=1').then(r => r.json()).catch(() => { WHY = null; return {}; }));
async function run() {
  whys(); const used = new Set(M.log.map(x => x.id)); let bag = []; const count = a => M.log.filter(x => x.a === a).length; seenP = null; hush(); hide();
  while (M.log.length < M.goal) {
    const p = belief(), low = Math.min(...AREAS.map(count)); bag = shuffle(AREAS.filter(a => count(a) === low)); const g = guessLi(), pool = P.filter(q => !M.seen.includes(q.id)), src = pool.length > 200 ? pool : P, q = E.next(src, used, p, bag[0], M.log.length ? 0 : g == null ? 1300 : (g - E.FIT.b) / E.FIT.a); used.add(q.id);
    const res = await puzzle(q, p); M.log.push({ id: q.id, r: q.r, a: q.a, ok: res.ok, s: res.sure }); M.seen = [q.id].concat(M.seen).slice(0, 400); save(); await tipped(q, res);
    if (M.log.length === EARLY && M.goal === FULL) { show(`<p class="ask">Halfway. The scale already has a rough reading. <b>Ten more</b> makes your skills much clearer.</p><div class="pair" style="margin-top:14px">${btn('n', 'Keep going')}${btn('r', 'Read it now', 'slab ink')}</div>`); if (await press() === 'r') break; }
  }
  M.goal = Math.max(FULL, M.log.length); const r = E.read(belief()); M.past.push({ t: Date.now(), mid: r.mid, lo: r.lo, hi: r.hi, n: M.log.length }); M.past = M.past.slice(-20); save(); return result();
}
/* You answer with a move and with how much you believe it. */
function ask(f, me, first, line) {
  return new Promise(res => {
    const c = new Chess(f), leg = c.moves({ verbose: true }).map(m => m.from + m.to); let from = null, sel = null; const clear = () => { stage.ghost(); stage.arrow(); ['sel', 'dot'].forEach(k => stage.mark(k)); }, end = v => { stage.onSquare = stage.onDrop = null; tray.onclick = null; clear(); res(v); };
    const paint = () => { show(sel ? `<p class="ask"><b>${san(f, sel)}</b>${first ? '. How sure are you?' : ''}</p>${first ? `<div class="pair" style="margin-top:13px">${btn('s', "I'm sure")}${btn('h', 'A hunch', 'slab pale')}</div>` : `<div style="height:13px"></div>${btn('s', 'Play it')}`}` : `<p class="ask">${line}</p>${btn('x', "I can't see it", 'plain')}`); };
    const choose = u => { from = null; sel = u; stage.mark('sel'); stage.mark('dot'); stage.ghost(u); stage.arrow([{ u, k: 'pick' }]); paint(); }; paint();
    stage.onSquare = s => { if (from && leg.includes(from + s)) { choose(from + s); return false; } const own = (stage.code(s) || ' ')[0] === me && leg.some(u => u.startsWith(s)); from = own ? s : null; if (sel) { sel = null; stage.ghost(); stage.arrow(); paint(); } stage.mark('sel', own ? [s] : []); stage.mark('dot', own ? [...new Set(leg.filter(u => u.startsWith(s)).map(u => u.slice(2, 4)))] : []); return own; }; stage.onDrop = (a, b) => { if (b && leg.includes(a + b)) choose(a + b); };
    tray.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; if (b.dataset.k === 'x') return end({ u: null }); end({ u: sel, sure: b.dataset.k === 's' }); };
  });
}
async function puzzle(q, p) {
  const me = sideOf(q), col = me === 'w' ? 'White' : 'Black'; hush(); think = true; stage.scale.show(false); stage.setPosition(q.prev, me, false); show(`<p class="ask">You're <b>${col}</b>. Watch his last move.</p>`); meter(p, 1); stage.go('think', 1000); await wait(1100); await stage.move(q.last, q.fen); await wait(300);
  let f = q.fen, sure = null; for (let i = 0; i < q.sol.length; i += 2) {
    const a = await ask(f, me, i === 0, i ? 'Good. <b>And now?</b>' : `You're ${col}. <b>Find the best move.</b>`); if (i === 0) sure = a.u ? !!a.sure : null; const w = q.sol[i]; let ok = !!a.u && a.u.slice(0, 4) === w.slice(0, 4); if (a.u && !ok) { const c = new Chess(f); c.move({ from: a.u.slice(0, 2), to: a.u.slice(2, 4), promotion: 'q' }); if (c.isCheckmate()) ok = true; }
    if (!ok) { hide(); await miss(q, f, i, a.u); return { ok: false, sure }; }
    const n = after(f, a.u.slice(0, 4) === w.slice(0, 4) ? w : a.u); await stage.move(a.u, n, { ms: 520, slam: true }); buzz(15); f = n; if (i + 1 >= q.sol.length || a.u.slice(0, 4) !== w.slice(0, 4)) break; await wait(260); const m = after(f, q.sol[i + 1]); await stage.move(q.sol[i + 1], m); f = m; await wait(120);
  } return { ok: true, sure };
}
let reel = 0; async function play(f, L, me, first) { const id = ++reel; stage.setPosition(f, me, false); if (first) { stage.arrow([{ u: L[0], k: first }]); await wait(480); } for (const u of L) { if (id !== reel) return; const n = after(f, u); stage.arrow(); await stage.move(u, n, { ms: 600 }); f = n; await wait(500); } }
async function miss(q, f, i, u) {
  const me = sideOf(q); buzz(50); if (u) { const w = i ? null : ((await whys())[q.id] || {})[u.slice(0, 4)]; await stage.move(u, after(f, u), { ms: 520, slam: true }); show(`<p class="ask"><b>Not ${san(f, u)}.</b></p><p class="tale short">${w ? w[0] : i ? `You started well. The follow-up was ${san(f, q.sol[i])}.` : 'It lets the moment pass.'}</p>${btn('n', 'Show me the move')}`); const mine = ++reel; if (w && w[1]) wait(500).then(() => mine === reel && play(f, [u, ...w[1].split(' ')], me)); await press(); reel++; await wait(100); }
  show(`<p class="ask"><b>${san(f, q.sol[i])}</b></p><p class="tale short">${i ? "This is what finishes it." : q.y}</p>${btn('n', 'Back to the scale')}`); play(f, q.sol.slice(i), me, 'you'); await press(); reel++;
}
async function tipped(q, res) {
  think = false; stage.arrow(); hide(); stage.scale.show(true); stage.scale.tip(0); stage.go('scale', 900); await wait(650); await stage.scale.weigh(String(q.r)); stage.scale.tip(res.ok ? .3 : -.3); buzz(20); if (res.ok) stage.king.nod(); meter(belief(), 1100); say(`<div style="height:64px"></div><h2 class="sm">${res.ok ? pick(['It moved.', 'You outweigh it.', 'Heavier than that.']) : pick(['Too heavy.', 'Not this one.', 'It held.'])}</h2>`); await wait(500);
  const n = M.log.length, d = q.r - E.read(belief()).puzzle, left = M.goal - n; show(`<p class="ask">${res.ok ? (d > 120 ? 'That was a heavy one. ' : '') + 'The range shifts up.' : (d < -120 ? 'That one was lighter than you. It happens. ' : '') + 'The range shifts down.'} ${res.sure === false && res.ok ? '<b>Trust that hunch more.</b>' : res.sure && !res.ok ? '<b>You were sure, too.</b>' : ''}</p><div style="height:12px"></div>${btn('n', left ? `Next weight, ${left} to go` : 'Read the scale')}`); await press(); hush(); stage.scale.lift(); stage.scale.tip(0); hide(); await wait(250);
}

/* ---------- the reading ---------- */
const WHO = {
  strike: ['Vasilisa', "She rode into a prince's court in disguise and beat him by the tenth move. You see what's loose, and you take it before anyone feels the danger."], hunt: ['Dilaram', "While her husband stared at his king, she saw the mate and told him to give up both rooks. You smell a king in trouble, and you don't mind the price."],
  hold: ['Ibn Ammar', 'With an army outside Seville, he saved the city without a fight. When things look lost, you find the one move that keeps you standing.'], still: ['Han Xin', 'He kept an army together through a whole winter by giving it something to think about. You find the quiet move that everyone else forgets to look for.'], end: ['The sage', 'He asked for one grain, doubled it, and emptied a kingdom. You know that small things, left to grow, win.'], even: ['The traveller', "You're at home in every land. No skill stands far above the others, and no hole waits for someone to find it."] };
const li = 'Lichess rapid';
async function result(old) {
  think = false; hide(); top.classList.remove('on'); stage.scale.show(true); stage.scale.tip(0); stage.king.lean(.5); await stage.go('scale', 1200); const p = belief(), r = E.read(p), S = AREAS.map(a => { const L = M.log.filter(x => x.a === a), s = E.skill(r, L); return { a, n: L.length, won: L.filter(x => x.ok).length, m: s.m, sd: s.sd }; }).sort((x, y) => y.m - x.m), rap = m => E.FIT.a * m + E.FIT.b, even = S[0].m - S[4].m < 110, who = WHO[even ? 'even' : S[0].a], g = guessLi(), o = E.elsewhere(r.mid);
  stage.scale.piece(r.mid < 1100 ? 'P' : r.mid < 1500 ? 'N' : r.mid < 1900 ? 'R' : 'Q'); await stage.scale.weigh(num(ten(r.mid)).replace(',', '')); stage.king.lean(0); stage.king.nod();
  const cc = m => { const e = E.elsewhere(m); return e.cc == null ? 'under 550' : num(ten(e.cc)); }, SU = M.log.filter(x => x.s === true), HU = M.log.filter(x => x.s === false), hit = L => L.filter(x => x.ok).length;
  const pages = [
    () => { say(`<h2 class="num">${num(ten(r.mid))}</h2><p class="sub">The best single guess, as a ${li} rating</p>`); return `<p class="ask">Two in three people who solve like you play between <b>${num(ten(Math.max(600, r.lo)))} and ${num(ten(r.hi))}</b>.</p><div class="tot" style="border:0;margin-top:6px"><span>Chess.com rapid, roughly</span><b>${cc(r.mid)}</b></div><div class="tot" style="margin-bottom:6px"><span>FIDE, very roughly</span><b>${o.fide ? num(ten(o.fide)) : 'under 1,400'}</b></div>`; },
    () => { say(`<h2 class="num">${num(ten(r.top))}</h2><p class="sub">Your potential, with the skill you have today</p>`); const t = g == null ? '' : g > r.hi ? `You guessed ${num(M.guess)}. That's above what your solving shows. Either the rest of your chess carries you, or it was a hopeful guess.` : g < r.lo ? `You guessed ${num(M.guess)}. The scale says you see more than that. The gap is often the clock, or one careless move a game.` : `You guessed ${num(M.guess)}. That sits inside the range. You know yourself.`; return `<p class="ask">One in ten people who solve like you play at this level or higher. They don't see more than you. <b>They use it better.</b></p>${t ? `<p class="tale short" style="margin-top:9px">${t}</p>` : '<div style="height:14px"></div>'}`; },
    () => { say(`<h2 class="sm">${even ? 'Evenly built' : `${SKILL[S[0].a][0]} leads`}</h2><p class="sub">${even ? 'No skill stands clear of the rest.' : `Your strongest is ${SKILL[S[0].a][1]}.`}</p>`); const X = v => Math.max(3, Math.min(97, 50 + (rap(v) - r.mid) / 7)) + '%'; return `<div class="bars">${S.map(s => `<div><b>${SKILL[s.a][0]}</b><i style="--m:${X(s.m)};--a:${X(s.m - s.sd)};--b:${X(s.m + s.sd)}"></i><span>${s.won}/${s.n}</span></div>`).join('')}</div><p class="small">${even ? 'More puzzles may still separate them.' : `Most room to grow: <b>${SKILL[S[4].a][1]}</b>, ${SKILL[S[4].a][2]}.`} The pale part of each bar is doubt. ${Math.min(...S.map(s => s.n))} puzzles per skill is a hint, not a verdict.</p>`; },
    () => { say(`<h2 class="sm">You play like ${who[0] === 'The sage' ? 'the sage' : who[0] === 'The traveller' ? 'the traveller' : who[0]}</h2>`); const a = SU.length ? `Sure: ${hit(SU)} of ${SU.length} right.` : '', b = HU.length ? `Hunches: ${hit(HU)} of ${HU.length} right.` : '', x = SU.length > 3 && hit(SU) / SU.length < .5 ? 'When you feel sure, take one more look.' : HU.length > 3 && hit(HU) / HU.length > .5 ? 'Your hunches are better than you think.' : SU.length > 3 && HU.length > 3 && hit(SU) / SU.length - hit(HU) / HU.length > .25 ? 'You know when you know. That is rare.' : ''; return `<p class="tale short" style="font-size:21px">${who[1]}</p><p class="ask" style="margin-bottom:14px">${[a, b].filter(Boolean).join(' ')} ${x ? `<b>${x}</b>` : ''}</p>`; },
    () => { say('<h2 class="sm">What this can\'t see</h2>'); return `<ul class="small"><li>It isn't an official Elo. FIDE ratings only come from FIDE-rated games.</li><li>No clock, no openings, no nerves. A real game has all three.</li><li>Even perfect solving data misses by about ${E.FIT.sd} points. Two people can see the same and play differently.</li><li>It's based on ${num(E.FIT.n)} Lichess arena players. The Chess.com and FIDE numbers add another layer of guessing.</li></ul>`; }
  ];
  for (let i = 0; ;) {
    const h = pages[i](), end = i === pages.length - 1; show(h + (end ? `<div class="pair">${btn('more', `Weigh ${MORE} more`)}${btn('grain', 'Play One Grain', 'slab ink')}</div><div class="links">${btn('back', 'Back', 'plain')}${btn('home', 'Done', 'plain')}</div>` : `<div class="beats" style="margin-top:0" aria-hidden="true">${pages.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>${btn('n', ['And my potential?', 'What am I good at?', 'Who do I play like?', 'How far can I trust this?'][i])}`)); const k = await press();
    if (k === 'n') i++; else if (k === 'back') i = 0; else if (k === 'more') { M.goal = M.log.length + MORE; save(); return run(); } else if (k === 'grain') { try { const G = Object.assign({ v: 1 }, JSON.parse(localStorage.getItem('dml-onegrain-v1') || '{}')); G.lvl = Math.max(650, Math.min(2200, Math.round(r.mid))); G.via = 'weighing'; localStorage.setItem('dml-onegrain-v1', JSON.stringify(G)); } catch (e) { } location.href = '../grain/'; return; } else return home();
  }
}

addEventListener('resize', fit); document.addEventListener('gesturestart', e => e.preventDefault());
window.__w = { stage, M, P, E, get belief() { return belief(); } };
stage.setPosition(pick(P).fen, 'w', false); home();
