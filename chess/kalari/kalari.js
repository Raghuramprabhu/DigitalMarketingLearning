/* =====================================================================
   THE KALARI: a training ground. You build the session, real games fill it.
   Every position comes from a public game between players near one level.
   Nothing leaves this device.
   ===================================================================== */
import { Chess } from '../vendor/chess.js';
import { createStage, CALM } from '../grain/stage.js?v=6';

const { pos: POS, conv: CONV } = window.KL, $ = s => document.querySelector(s), top = $('#top'), sky = $('#say'), tray = $('#tray'), stage = createStage($('#scene'), '../grain/');
const wait = ms => new Promise(r => setTimeout(r, CALM ? Math.min(ms, 60) : ms)), pick = a => a[Math.floor(Math.random() * a.length)], shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };
const KIND = {
  best: ['One strong move', 'One move gives you a clear edge. Find it.'], sac: ['Sacrifice', 'Give something up, and get more back.'], flat: ['No clear plan', 'The position is level and nothing is urgent. What now?'], closed: ['Locked up', 'The pawns are jammed. Where do your pieces go?'],
  hold: ['Hang on', "You're under pressure, and one move keeps you in the game."], end: ['Win the endgame', 'One move wins. The others let it slip.'], sail: ['Steer it', 'Play five moves of a real middlegame against Stockfish and keep the balance.'], conv: ['Finish it', "Play out a winning endgame that the real player didn't win."] }, KEYS = Object.keys(KIND), CALMK = k => k === 'flat' || k === 'closed';
const LEVELS = ['Climb', '1', '2', '3', '4', '5'], CLOCKS = [0, 90, 60, 30, 15], THINK = ['Off', 'Short', 'Full'], COUNTS = [3, 5, 10, 20], KEY = 'dml-kalari-v1';
let M = { v: 1, set: null, lv: {}, run: {}, seen: [], proof: [], n: 0 }; try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) Object.assign(M, x); } catch (e) { } const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { } };

/* ---------- interface pieces ---------- */
class Bye extends Error { } let think = false, live = null; const say = h => { sky.className = ''; sky.innerHTML = h; }, hush = () => sky.classList.add('out'); function show(h) { tray.innerHTML = h; void tray.offsetHeight; tray.classList.add('on'); fit(); } const hide = () => tray.classList.remove('on');
function fit() { if (think) stage.setInsets({ top: 82, bottom: Math.max(150, tray.offsetHeight) }); }
const btn = (k, t, c = 'slab') => `<button type="button" class="${c}" data-k="${k}">${t}</button>`, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* every wait for the player can be cut short by the close button */
const until = f => new Promise((res, rej) => { live = rej; f(v => { live = null; res(v); }); }), press = () => until(r => { tray.onclick = e => { const b = e.target.closest('[data-k]'); if (!b || b.disabled) return; tray.onclick = null; r(b.dataset.k); }; });
function head(small, h) { top.innerHTML = `<div class="qhead">${small ? `<small>${small}</small>` : ''}${h}</div><div id="extra"></div><button type="button" class="bye" aria-label="Close"><svg viewBox="0 0 20 20" fill="none"><path d="M3 3l14 14M17 3L3 17"/></svg></button>`; top.classList.add('on'); top.querySelector('.bye').onclick = () => { if (live) { const x = live; live = null; reel++; stage.onSquare = stage.onDrop = null; tray.onclick = null; x(new Bye()); } }; }
const bare = () => { top.classList.remove('on'); top.innerHTML = ''; };

/* ---------- board helpers ---------- */
let cur = null, me = 'w', reel = 0; const after = (f, u) => { const c = new Chess(f); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return c.fen(); }, legal = (f, u) => { try { after(f, u); return true; } catch (e) { return false; } }, san = (f, u) => new Chess(f).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }).san, same = (a, b) => a.slice(0, 4) === b.slice(0, 4);
const clear = () => { stage.ghost(); stage.arrow(); ['sel', 'dot', 'good', 'bad', 'hint'].forEach(k => stage.mark(k)); };
function put(f) { reel++; clear(); cur = f; stage.setPosition(f, me, false); }
async function watch(L, ms = 620) { const id = ++reel; clear(); for (const u of L) { if (id !== reel) return; const n = after(cur, u); await stage.move(u, n, { ms: Math.min(ms, 560) }); if (id !== reel) return; cur = n; await wait(ms - 100); } }
async function toBoard(f, last, s) { me = s; hush(); hide(); const far = !think; think = true; await place(); put(f); if (far) { stage.go('think', 1100); await wait(950); } await wait(200); if (last) { await stage.move(last, after(f, last)); cur = after(f, last); } }
let land = 'kalari'; async function place(l) { if (l) land = l; if (stage.land() === land) return; const f = $('#fold'); f.classList.add('on'); await wait(330); stage.setLand(land); await wait(140); f.classList.remove('on'); }
const pieceName = s => ({ P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' }[(stage.code(s) || '  ')[1]]);

/* tap one square */
function tapOne(ask, ok, no) {
  let miss = 0; show(`<p class="think" style="margin-bottom:4px">${ask}</p>`);
  return until(r => { stage.onSquare = s => { if (ok.includes(s)) { stage.onSquare = null; clear(); stage.mark('good', ok); stage.shock(s); buzz(15); r(miss); } else { miss++; clear(); stage.mark('bad', [s]); buzz(30); if (miss > 1) stage.mark('hint', ok); show(`<p class="think" style="margin-bottom:4px">${ask}</p><p class="note" style="margin-bottom:2px">${miss > 1 ? 'It’s the glowing one. Tap it.' : no}</p>`); } return false; }; });
}
/* the lamp: a clock you can feel without reading it. When it goes out you may still answer */
let lamp = null; function light(sec) { snuff(); const x = $('#extra'); if (!x || !sec) return; x.innerHTML = '<div id="lamp" role="timer" aria-label="Time left"><i></i></div>'; const t0 = performance.now(), me2 = lamp = { late: false }; const f = () => { if (lamp !== me2) return; const p = 1 - (performance.now() - t0) / sec / 1000, L = $('#lamp'); if (!L) return; L.firstChild.style.width = Math.max(0, p) * 100 + '%'; L.classList.toggle('low', p < .3); if (p <= 0) { me2.late = true; L.classList.add('out'); buzz([40, 60, 40]); const n = $('#late'); if (n) { n.textContent = 'The lamp is out. Answer anyway.'; fit(); } return; } requestAnimationFrame(f); }; requestAnimationFrame(f); }
const snuff = () => { const l = lamp; lamp = null; const x = $('#extra'); if (x) x.innerHTML = ''; return !!(l && l.late); };
/* find a move: tap or drag, then commit with how much you believe it */
function findMove(ask, { sure = true, hint = null } = {}) {
  return until(res => {
    const c = new Chess(cur), leg = c.moves({ verbose: true }).map(m => m.from + m.to); let from = null, sel = null, hinted = false; const end = v => { stage.onSquare = stage.onDrop = null; tray.onclick = null; clear(); res(v); };
    const paint = () => show(sel ? `<p class="think"><b>${san(cur, sel)}</b>${sure ? '. How sure are you?' : ''}</p>${sure ? `<div class="pair">${btn('s', "I'm sure")}${btn('h', 'A hunch', 'slab pale')}</div>` : btn('s', 'Play it')}` : `<p class="think" style="margin-bottom:2px">${ask} <span id="late">${lamp && lamp.late ? 'The lamp is out. Answer anyway.' : ''}</span></p>${hint ? `<div class="hints">${hinted ? '' : btn('hint', 'Small hint', 'plain')}${btn('x', 'Show me', 'plain')}</div>` : ''}`);
    const choose = u => { from = null; sel = u; clear(); stage.ghost(u); stage.arrow([{ u, k: 'pick' }]); paint(); }; paint();
    stage.onSquare = s => { if (from && leg.includes(from + s)) { choose(from + s); return false; } const own = (stage.code(s) || ' ')[0] === me && leg.some(u => u.startsWith(s)); from = own ? s : null; if (sel) { sel = null; stage.ghost(); stage.arrow(); paint(); } stage.mark('sel', own ? [s] : []); stage.mark('dot', own ? [...new Set(leg.filter(u => u.startsWith(s)).map(u => u.slice(2, 4)))] : []); return own; }; stage.onDrop = (a, b) => { if (b && leg.includes(a + b)) choose(a + b); };
    tray.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; if (k === 'hint') { hinted = true; clear(); stage.mark('hint', [hint]); return paint(); } end({ u: k === 'x' ? null : sel, sure: k === 's', hinted }); };
  });
}
async function choices(ask, O, tail = 'Go on') {
  /* a wrong answer leaves the list and its reason takes the place, so the board never has to shrink */
  let left = O.slice(), miss = 0, won = null, msg = '';
  for (; ;) { show(won ? `<div class="opts"><button type="button" class="yes" disabled>${won[0]}</button></div><p class="note">${won[2]}</p>${btn('n', tail)}` : `<p class="think tight">${msg || ask}</p><div class="opts">${left.map(o => `<button type="button" data-k="${O.indexOf(o)}">${o[0]}</button>`).join('')}</div>`); const k = await press(); if (k === 'n') return miss; const o = O[+k]; if (o[1]) { won = o; buzz(15); } else { miss++; left = left.filter(x => x !== o); msg = `<b>${o[0].length < 34 ? o[0] + '? ' : ''}</b>${o[2]}`; buzz(30); } }
}


/* ---------- thinking steps: slow is smooth, and it's how strong players start ---------- */
const go = async (h, k = 'Go on') => { show(`<p class="think">${h}</p>${btn('n', k)}`); await press(); };
const names = L => L.map(s => `${pieceName(s)} on ${s}`), listOf = a => a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
async function stepKind(d) {
  const t = CALMK(d.k) ? 2 : d.k === 'hold' ? 1 : 0; await choices(`You're <b>${me === 'w' ? 'White' : 'Black'}</b>. Before any move: <b>what kind of moment is this?</b>`, [
    ['There is something to win right now', +(t === 0), t === 2 ? 'Nothing is really hanging, and forcing it would only help him. This one is calm.' : t === 0 ? 'So look at checks, captures and threats first.' : 'Not yet. He has the better of it here, so safety comes first.'],
    ["I'm in trouble and need to hold", +(t === 1), t === 1 ? 'So look for the move that answers his idea, not the one you want to play.' : t === 0 ? 'Look again, with more courage. There is a chance here.' : "It feels tense, but you're fine. Nothing is falling."],
    ['It is calm. Nothing is urgent', +(t === 2), t === 2 ? 'So this is about improving, not attacking.' : t === 0 ? "It looks quiet, but there's a chance hiding here." : 'Not quite. He has a real idea, and you need to meet it.']]);
}
async function stepLoose(d) {
  if (!d.loose.length) return; await tapOne('<b>Tap a piece with no guard.</b> Yours or his, pawns count too.', d.loose, 'That one is protected. Look for something standing alone.'); const mine = d.loose.filter(s => (stage.code(s) || ' ')[0] === me), his = d.loose.filter(s => !mine.includes(s)); await go(`${d.loose.length === 1 ? 'That’s the only one.' : `There are ${d.loose.length}.`} ${mine.length ? `Yours: ${listOf(names(mine))}. ` : ''}${his.length ? `His: ${listOf(names(his))}.` : ''}`); clear();
}
async function stepThreat(d) {
  const r = await until(res => { show(`<p class="think"><b>If he could move again, what would he take?</b> Tap it.</p>${btn('z', 'Nothing important', 'slab pale')}`); stage.onSquare = s => { if ((stage.code(s) || ' ')[0] !== me) return false; stage.onSquare = null; tray.onclick = null; res(s); return false; }; tray.onclick = e => { if (e.target.closest('[data-k=z]')) { stage.onSquare = null; tray.onclick = null; res(null); } }; });
  clear(); if (d.thr) { stage.arrow([{ u: d.thr.u, k: 'them' }]); stage.mark(r === d.thr.u.slice(2, 4) ? 'good' : 'hint', [d.thr.u.slice(2, 4)]); await go(r === d.thr.u.slice(2, 4) ? `Yes. ${d.thr.s} is what he wants.` : `Watch out for ${d.thr.s}. That's his real idea.`); } else await go(r ? "He can't really win that. Nothing of yours is in serious danger." : 'Right. He has no serious threat, so the move is yours to use.'); clear();
}
const share = cp => 100 / (1 + Math.exp(-.00368208 * cp)), words = p => p > 92 ? 'White is winning' : p > 68 ? 'White is clearly better' : p > 56 ? 'White is a little better' : p >= 44 ? 'It’s level' : p >= 32 ? 'Black is a little better' : p >= 8 ? 'Black is clearly better' : 'Black is winning';
async function stepJudge(d) {
  const real = share(d.cp); let v = 50; show(`<p class="think" style="margin-bottom:2px"><b>Who stands better?</b> Drag the bar, then lock it.</p><div class="judge"><div class="j"><i></i></div><input type="range" min="3" max="97" value="50" aria-label="Who stands better"></div><div class="ends"><span id="jw">It’s level</span></div>${btn('n', 'Lock it')}`);
  const i = tray.querySelector('input'), f = tray.querySelector('.j i'); i.oninput = () => { v = +i.value; f.style.width = v + '%'; $('#jw').textContent = words(v); }; await press(); const o = Math.abs(v - real); show(`<div class="judge" style="margin-top:0"><div class="j"><i style="width:${v}%"></i></div><span class="real" style="left:${Math.max(2, Math.min(98, real))}%"></span></div><p class="think"><b>${o < 9 ? 'Spot on.' : o < 20 ? 'Close.' : (v > 50) !== (real > 50) && Math.abs(real - 50) > 6 ? 'The other way round.' : 'Further than that.'}</b> With best play, ${words(real).replace(/^It/, 'it')}. ${d.e}</p>${btn('n', 'Go on')}`); await press();
}
const PLAN = { wake: 'Wake up a sleeping piece', file: 'Put a rook on an open file', brk: 'Open the position with a pawn', post: 'Plant a piece where no pawn can chase it', trade: 'Swap a piece off', king: 'Make the king safer', hit: 'Attack something weak', room: 'Take space with a pawn', guard: 'Protect something loose' };
async function stepPlan(d) {
  if (d.lazy.length) { await tapOne('No fire to put out. <b>Which of your pieces is doing the least?</b>', d.lazy, 'That one already has work. Look for a piece with few squares, or none.'); await go(`${listOf(names(d.lazy))[0].toUpperCase() + listOf(names(d.lazy)).slice(1)}. When you have no plan, <b>that piece is your plan</b>.`); clear(); }
  if (d.plan) await choices('<b>Which idea fits this position?</b>', shuffle([[PLAN[d.plan.good], 1, 'Yes. Now find a move that does it.'], ...d.plan.bad.map(p => [PLAN[p], 0, 'None of the good moves here do that. Look at what your pieces are asking for.'])]), 'Find the move');
}

/* ---------- one position ---------- */
let WHY = null; const whys = () => WHY || (WHY = fetch('whys.json?v=1').then(r => r.json()).catch(() => { WHY = null; return {}; }));
const inTen = p => p >= .85 ? 'Most players at this level find it.' : `Players at this level find it about ${Math.max(1, Math.round(p * 10))} time${Math.round(p * 10) > 1 ? 's' : ''} in 10.`;
async function drill(d, i, n, S, again) {
  const mixed = S.k.length > 1 && !again, name = KIND[d.k][0]; whys(); head(again ? 'One more look' : `${i + 1} of ${n}`, mixed ? 'What does it need?' : name); await toBoard(d.prev, d.last, d.fen.split(' ')[1]); cur = d.fen; await wait(200); const T = again ? 0 : S.think;
  if (T) { if (mixed) await stepKind(d); if (CALMK(d.k)) { if (T > 1) await stepJudge(d); await stepPlan(d); } else { await stepLoose(d); if (T > 1) { await stepThreat(d); await stepJudge(d); } } } if (mixed) head(`${i + 1} of ${n}`, name);
  if (!again) light(S.clock); const a = await findMove(`You're <b>${me === 'w' ? 'White' : 'Black'}</b>. ${CALMK(d.k) ? '<b>Improve your position.</b>' : d.k === 'hold' ? '<b>Find the move that holds.</b>' : d.k === 'end' ? '<b>Find the win.</b>' : d.k === 'sac' && !mixed ? '<b>What can you give up?</b>' : '<b>Find the best move.</b>'}`, { hint: d.sol[0].slice(0, 2) }), late = snuff(), u = a.u, f = d.fen; hide();
  const life = () => d.miss ? `<p class="real-life">In the real game, move ${d.n}, this player <b>missed it</b> and played ${san(f, d.played)}.</p>` : `<p class="real-life">The real player found it too, on move ${d.n}.</p>`;
  if (CALMK(d.k)) {
    const r = u ? d.m[u.slice(0, 4)] || [2, 'It drifts. Your pieces don’t gain anything from it.'] : null; if (u) { cur = after(f, u); await stage.move(u, cur, { ms: 540 }); } const ok = !!r && r[0] < 2, alt = d.ok.filter(x => !u || !same(x, u)).slice(0, 3).map(x => san(f, x)); if (ok) { stage.mark('good', [u.slice(2, 4)]); stage.king.nod(); buzz(15); } else buzz(40);
    show(`<p class="think"><b>${!u ? san(f, d.sol[0]) + '.' : r[0] === 0 ? pick(['A good, calm move.', 'That improves you.', 'Exactly the right mood.']) : r[0] === 1 ? 'Playable.' : `Not ${san(f, u)}.`}</b> ${u ? r[1] : d.y}</p>${alt.length ? `<p class="note" style="margin-top:0">${ok ? 'Also fine' : 'Better'}: ${listOf(alt)}.${ok ? '' : ' ' + d.y}</p>` : ''}${btn('n', 'Go on')}`); await press(); clear(); return { ok, late, sure: u ? a.sure : null, hinted: a.hinted };
  }
  const good = !!u && (d.ok.some(x => same(x, u)) || (() => { const c = new Chess(f); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: 'q' }); return c.isCheckmate(); })());
  if (good) {
    const v = d.ok.find(x => same(x, u)) || u; cur = after(f, v); await stage.move(v, cur, { ms: 520, slam: true }); stage.mark('good', [v.slice(2, 4)]); stage.king.nod(); buzz(15); show(`<p class="think"><b>${pick(['Yes.', 'Found it.', 'That’s the one.'])}</b> ${d.y}</p>${life()}${btn('n', 'Go on')}`); const id = ++reel; if (same(v, d.sol[0]) && d.sol.length > 1) wait(900).then(() => { if (id === reel) watch(d.sol.slice(1, 5), 760); }); await press(); reel++; clear(); return { ok: true, late, sure: a.sure, hinted: a.hinted };
  }
  buzz(40); if (u) { const w = ((await whys())[d.id] || {})[u.slice(0, 4)]; cur = after(f, u); await stage.move(u, cur, { slam: true }); show(`<p class="think"><b>Not ${san(f, u)}.</b> ${w ? w[0] : 'It lets the moment pass.'}</p>${same(u, d.played) ? '<p class="real-life">The real player chose the same move. It’s a natural mistake, and now you know why.</p>' : ''}${btn('n', 'Show me the move')}`); if (w && w[1]) { const id = ++reel; wait(500).then(() => { if (id === reel) watch(w[1].split(' ')); }); } await press(); reel++; await wait(80); }
  put(f); show(`<p class="think"><b>${san(f, d.sol[0])}.</b> ${d.y}</p><p class="note" style="margin-top:0">${inTen(d.p)}</p>${btn('n', 'Go on')}`); const id = reel; wait(350).then(() => { if (id === reel) watch(d.sol.slice(0, 5), 760); }); await press(); reel++; clear(); return { ok: false, late, sure: u ? a.sure : null, hinted: a.hinted };
}

/* ---------- playing on, against Stockfish in this page ---------- */
let sf = null; async function wake() { if (!sf) sf = import('../nine/mine.js?v=2').then(async m => { const e = new m.Engine(); await e.ready; return e; }).catch(x => { sf = null; throw x; }); return sf; }
const meter = cp => { const x = $('#extra'); if (!x) return; if (!$('#meter')) x.innerHTML = '<div id="meter" role="img" aria-label="Who stands better"><i></i></div>'; requestAnimationFrame(() => { const m = $('#meter i'); if (m) m.style.width = Math.max(3, Math.min(97, share(cp))) + '%'; }); }, sgn = () => me === 'w' ? 1 : -1;
async function playOn(d, i, n, S, win) {
  head(`${i + 1} of ${n}`, KIND[win ? 'conv' : 'sail'][0]); await toBoard(d.prev, d.last, d.fen.split(' ')[1]); cur = d.fen; let e; show('<p class="think" style="margin:0">Stockfish is sitting down.</p>'); try { e = await wake(); } catch (x) { await go('Stockfish couldn’t load on this connection. Let’s skip this one.'); return null; }
  const look = async (f, ms = 350, k = 1) => { const c = new Chess(f); if (c.isCheckmate()) return [{ cp: -10000, pv: [] }]; if (c.isGameOver()) return [{ cp: 0, pv: [] }]; const r = (await e.go(f, 'movetime ' + ms, k)).filter(Boolean); return r.length ? r : [{ cp: 0, pv: [] }]; };
  let now = (await look(cur, 500))[0], begin = share(now.cp), slips = 0, moves = 0; meter(now.cp * sgn());
  await go(win ? `You're <b>${me === 'w' ? 'White' : 'Black'}</b>, and you're winning. In the real game, from here, this player <b>${d.res} it</b>. Finish the job.` : `You're <b>${me === 'w' ? 'White' : 'Black'}</b> in a level middlegame. Play five moves and <b>keep the bar steady</b>. You can take moves back.`, 'Play');
  for (; ;) {
    const base = cur; light(S.clock); if (!S.clock) meter(now.cp * sgn()); const a = await findMove(moves ? pick(['Your move.', 'And now?', 'Go on.']) : 'Your move.', { sure: false, hint: now.pv[0] && now.pv[0].slice(0, 2) }); snuff(); const u = a.u || now.pv[0]; hide(); cur = after(base, u); await stage.move(u, cur, { ms: 500, slam: true }); const c = new Chess(cur); if (c.isCheckmate()) { stage.king.nod(); buzz([30, 40, 30]); return end(true, 'Checkmate.'); } if (c.isGameOver()) return end(!win, c.isStalemate() ? 'Stalemate. He has no move, so it’s a draw. Leave his king a square next time.' : 'It’s a draw.');
    const nx = await look(cur, 350, win ? 1 : 3), mineNow = -nx[0].cp, was = share(now.cp), is = share(mineNow); meter(mineNow * sgn()); const r = nx[0].pv[0], bad = win ? is < 75 && was - is > 10 : was - is > 9;
    if (bad && r) { slips++; buzz(40); stage.arrow([{ u: r, k: 'them' }]); show(`<p class="think"><b>${win ? 'That lets him back in.' : 'The bar moved.'}</b> His answer is ${san(cur, r)}. ${now.pv[0] ? `${san(base, now.pv[0])} kept ${win ? 'the win' : 'the balance'}.` : ''}</p><div class="pair">${btn('t', 'Take it back')}${btn('n', 'Play on', 'slab ink')}</div>`); const k = await press(); clear(); if (k === 't') { put(base); await wait(200); continue; } }
    moves++; if (win && mineNow > 1400) { stage.king.nod(); buzz([30, 40, 30]); return end(true, 'He resigns.'); } if (win && is < 45) return end(false, 'The win is gone for good.');
    const near = nx.filter(x => x.pv[0] && share(nx[0].cp) - share(x.cp) < 6), rep = (win ? nx[0] : pick(near.length ? near : nx)).pv[0]; if (!rep) return end(!win, 'It’s a draw.'); await wait(350); cur = after(cur, rep); await stage.move(rep, cur, { ms: 560 }); const z = new Chess(cur); if (z.isCheckmate()) return end(false, 'He mates you.'); if (z.isGameOver()) return end(!win, 'It’s a draw.');
    now = (await look(cur, 400))[0]; if (!$('#lamp')) meter(now.cp * sgn()); if (!win && moves >= 5) { const fin = share(now.cp), diff = fin - begin; return end(diff > -12, diff > 8 ? 'You came out better than you started.' : diff > -12 ? 'You kept the balance for five moves.' : 'The position slid away a little.'); } if (win && moves > 45) return end(false, 'It’s taking too long. Let’s call it.');
  }
  async function end(ok, t) { snuff(); await go(`<b>${t}</b> ${ok ? win ? `${slips ? `${slips} slip${slips > 1 ? 's' : ''} on the way, and you still got there.` : 'No slips at all.'} The real player ${d.res} this.` : slips ? 'You took the hard moments seriously.' : 'Not one slip.' : win ? 'It’s a hard skill, and it’s learned one ending at a time.' : 'Nobody holds every position. Look for the first move that shook the bar.'}`); clear(); return { ok, late: false, sure: null, hinted: false }; }
}

/* ---------- a session ---------- */
const lvl = k => M.lv[k] || (M.lv[k] = 1); function draw(k, used, S) {
  const P = (k === 'conv' ? CONV : k === 'sail' ? POS.filter(p => CALMK(p.k)) : POS.filter(p => p.k === k)).filter(p => !used.has(p.id)); if (!P.length) return null; const want = S.lv || lvl(k), F = P.filter(p => !M.seen.includes(p.id)), L = F.length ? F : P, d = Math.min(...L.map(p => Math.abs((p.lv || 1) - want))); return pick(L.filter(p => Math.abs((p.lv || 1) - want) === d)); }
async function session(S) {
  const used = new Set(), log = []; let order = []; const before = {}; S.k.forEach(k => { before[k] = lvl(k); });
  for (let i = 0; i < S.n; i++) {
    if (!order.length) order = shuffle(S.k); const k = order.pop(), d = draw(k, used, S); if (!d) continue; used.add(d.id); const r = k === 'sail' || k === 'conv' ? await playOn(d, i, S.n, S, k === 'conv') : await drill(d, i, S.n, S); if (!r) continue; const win = r.ok && !r.hinted; log.push({ d, k, ...r });
    M.seen = [d.id].concat(M.seen).slice(0, 240); if (!S.lv) { if (win) { M.run[k] = (M.run[k] || 0) + 1; if (M.run[k] >= 2) { M.lv[k] = Math.min(5, lvl(k) + 1); M.run[k] = 0; } } else if (!r.ok) { M.run[k] = 0; M.lv[k] = Math.max(1, lvl(k) - 1); } }
    if (win && (k === 'conv' || (d.miss && !CALMK(k) && k !== 'sail'))) M.proof = [{ id: d.id, k, s: k === 'conv' ? 'Won' : san(d.fen, d.sol[0]), n: d.n, r: k === 'conv' ? d.res : san(d.fen, d.played), t: Date.now() }].concat(M.proof.filter(p => p.id !== d.id)).slice(0, 200); save();
  } M.n++; save(); return done(S, log, before);
}
async function scene(v = 'tale') { bare(); hide(); snuff(); think = false; reel++; clear(); await place('kalari'); stage.go(v, 1300); await wait(400); }
async function done(S, log, before) {
  const won = log.filter(x => x.ok).length, proof = log.filter(x => x.ok && !x.hinted && (x.k === 'conv' || (x.d.miss && !CALMK(x.k) && x.k !== 'sail'))).length, bad = log.filter(x => !x.ok && x.d.sol && x.k !== 'sail').map(x => x.d), hu = log.filter(x => x.sure === false), su = log.filter(x => x.sure === true), hit = L => L.filter(x => x.ok).length, up = S.lv ? [] : S.k.filter(k => lvl(k) > before[k]); await scene(); say(`<h2 class="sm">${won} of ${log.length}</h2><p class="sub">${proof ? `${proof} that the real player missed` : 'Real positions, real work'}</p>`); stage.king.nod();
  const L = []; if (up.length) L.push(`<b>${listOf(up.map(k => KIND[k][0]))}</b> moved up to level ${up.length > 1 ? 'higher' : lvl(up[0])}.`.replace('level higher', 'a higher level')); if (hu.length > 1 && hit(hu) / hu.length >= .5) L.push(`<b>${hit(hu)} of your ${hu.length} hunches were right.</b> Trust them a little more.`); else if (su.length > 2 && hit(su) / su.length < .6) L.push(`You were sure ${su.length} times and right ${hit(su)}. One extra look before you commit.`); else if (su.length > 2) L.push(`When you were sure, you were right ${hit(su)} times out of ${su.length}.`); if (log.some(x => x.late && x.ok)) L.push('You found one after the lamp went out. The eye is there, the speed will follow.'); if (!L.length) L.push(won ? 'Every one of these came up in someone’s real game. The next one could be yours.' : 'A hard set. Meeting them here is cheaper than meeting them in a game.');
  show(`<p class="think">${L.slice(0, 2).join(' ')}</p>${bad.length ? btn('again', bad.length > 1 ? `One more look at the ${bad.length} I missed` : 'One more look at the one I missed') : btn('more', 'Another round')}<div class="links">${bad.length ? btn('more', 'Another round', 'plain') : ''}${M.proof.length ? btn('proof', 'My proof', 'plain') : ''}${btn('b', 'Done', 'plain')}</div>`); const k = await press(); if (k === 'more') return session(S); if (k === 'proof') return proofs(); if (k === 'b') return;
  let fix = 0; for (const d of bad) fix += (await drill(d, 0, 1, S, true)).ok; await scene(); say(`<h2 class="sm">${fix === bad.length ? 'All fixed' : `${fix} of ${bad.length} fixed`}</h2>`); stage.king.nod(); show(`<p class="think">${fix ? '<b>You just did what you couldn’t do a few minutes ago.</b> That’s all training is.' : 'They’ll wait for you. Some moves need a second day.'}</p>${btn('more', 'Another round')}${btn('b', 'Done', 'plain')}`); if (await press() === 'more') return session(S);
}
async function proofs() {
  for (; ;) {
    await scene(); say(`<h2 class="sm">My proof</h2><p class="sub">${M.proof.length} time${M.proof.length === 1 ? '' : 's'} you saw what the player in the real game didn’t</p>`); show(`<div class="proof">${M.proof.map((p, i) => `<button type="button" data-k="p${i}"><b>${p.s}</b><span>${p.k === 'conv' ? `an endgame the real player ${p.r}` : `where they played ${p.r}, move ${p.n}`}</span></button>`).join('')}</div>${btn('b', 'Back')}`); const k = await press(); if (k === 'b') return;
    const p = M.proof[+k.slice(1)], d = (p.k === 'conv' ? CONV : POS).find(x => x.id === p.id); if (!d) continue; head('You found this', KIND[p.k][0]); await toBoard(d.prev, d.last, d.fen.split(' ')[1]); cur = d.fen; if (d.sol) { await wait(300); show(`<p class="think"><b>${p.s}.</b> ${d.y}</p>${btn('n', 'Back to my proof')}`); const id = reel; wait(500).then(() => { if (id === reel) watch(d.sol.slice(0, 5), 760); }); await press(); reel++; } else await go(`You won this from here. The real player ${d.res} it.`, 'Back to my proof');
  }
}

/* ---------- building a session ---------- */
const DEF = () => ({ k: ['best', 'end', 'flat', 'hold', 'sac'], n: 5, lv: 0, clock: 0, think: 1 });
async function build() {
  const S = Object.assign(DEF(), M.set || {}); S.k = S.k.filter(k => KIND[k]); let step = 0, tell = 'Pick as many as you like.'; const row = (L, v, f) => `<div class="pickers row" style="--n:${L.length}">${L.map((x, i) => `<button type="button" data-k="v${i}" aria-pressed="${v(i)}">${f ? f(x) : x}</button>`).join('')}</div>`; await scene('far');
  const tellLv = () => S.lv ? ['', 'Moves most players at your level find.', 'You’ll need a proper look.', 'About half the players miss these.', 'About two in three players miss these.', 'About three in four players miss these.'][S.lv] : 'Starts easy. Two in a row moves you up, a miss brings you down one.', tellCl = () => S.clock ? `A lamp burns for ${S.clock} seconds while you choose. If it goes out, you can still answer.` : 'No clock. Take all the time you want.', tellTh = () => ['Straight to the move.', 'First: what kind of moment is it, and what stands unguarded? In calm positions: which piece is asleep?', 'The short steps, plus his threat, and you judge who’s better on a bar you drag.'][S.think];
  for (; ;) {
    if (step === 0) { say('<h2 class="sm">What to train</h2>'); show(`<div class="pickers">${KEYS.map(k => `<button type="button" data-k="${k}" aria-pressed="${S.k.includes(k)}">${KIND[k][0]}</button>`).join('')}</div><p class="tell">${tell}</p>${btn('n', 'Next')}${btn('b', 'Back', 'plain')}`); }
    else if (step === 1) { say('<h2 class="sm">How hard</h2>'); show(`${row(LEVELS, i => S.lv === i)}<p class="tell">${tellLv()}</p>${btn('n', 'Next')}${btn('b', 'Back', 'plain')}`); }
    else if (step === 2) { say('<h2 class="sm">The clock</h2>'); show(`${row(CLOCKS, i => S.clock === CLOCKS[i], x => x ? x + 's' : 'Off')}<p class="tell">${tellCl()}</p>${btn('n', 'Next')}${btn('b', 'Back', 'plain')}`); }
    else if (step === 3) { say('<h2 class="sm">Thinking steps</h2>'); show(`${row(THINK, i => S.think === i)}<p class="tell">${tellTh()}</p>${btn('n', 'Next')}${btn('b', 'Back', 'plain')}`); }
    else { say('<h2 class="sm">How many</h2>'); show(`${row(COUNTS, i => S.n === COUNTS[i])}<p class="tell">${S.n < 6 ? 'Short and sharp. You can always go again.' : S.n < 12 ? 'A proper session.' : 'A long one. Bring water.'}</p>${btn('n', 'Begin')}${btn('b', 'Back', 'plain')}`); }
    const k = await press(); if (k === 'n') { if (!S.k.length) { tell = 'Pick at least one.'; continue; } if (++step > 4) { M.set = S; save(); return session(S); } } else if (k === 'b') { if (--step < 0) return; } else if (step === 0) { S.k = S.k.includes(k) ? S.k.filter(x => x !== k) : [...S.k, k]; tell = KIND[k][1]; } else { const i = +k.slice(1); if (step === 1) S.lv = i; if (step === 2) S.clock = CLOCKS[i]; if (step === 3) S.think = i; if (step === 4) S.n = COUNTS[i]; }
  }
}

/* ---------- home ---------- */
async function home() {
  think = false; reel++; snuff(); bare(); hide(); clear(); stage.onSquare = stage.onDrop = null; stage.king.lean(0); await place('kalari'); stage.go('far', 1500); const P = M.proof.length; say('<h2>The<br>Kalari</h2>');
  show(`<p class="ask" style="margin-bottom:13px">${P ? `<b>${P} time${P > 1 ? 's' : ''}</b> you’ve seen what the player in the real game missed.` : 'Every position here comes from a real game, by players at your level. <b>Many of them missed the move.</b> See if you do.'}</p>${btn('five', M.n ? 'Five more' : 'Begin with five')}<div class="links">${btn('build', 'Build my own', 'plain')}${M.set ? btn('same', 'My last setup', 'plain') : ''}${P ? btn('proof', 'My proof', 'plain') : ''}</div>`);
  const k = await press(); if (k === 'five') return session(DEF()); if (k === 'build') return build(); if (k === 'same') return session(M.set); if (k === 'proof') return proofs();
}
addEventListener('resize', fit); document.addEventListener('gesturestart', e => e.preventDefault()); window.__k = { stage, M, POS, CONV, session, get cur() { return cur; } };
stage.setPosition(pick(POS).fen, 'w', false);
(async () => { for (; ;) try { await home(); } catch (e) { snuff(); if (!(e instanceof Bye)) { console.error(e); await wait(400); } } })();
