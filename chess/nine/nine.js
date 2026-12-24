/* =====================================================================
   NINE QUESTIONS: five for the middlegame, four for the endgame.
   Each is worked out on a real position, tied to a true story, then
   practised on positions near your level. Nothing leaves this device.
   ===================================================================== */
import { Chess } from '../vendor/chess.js';
import { createStage, CALM } from '../grain/stage.js?v=5';
import { Q } from './lessons.js?v=1';

const D = window.DRILLS, $ = s => document.querySelector(s), top = $('#top'), sky = $('#say'), tray = $('#tray'), stage = createStage($('#scene'), '../grain/');
const wait = ms => new Promise(r => setTimeout(r, CALM ? Math.min(ms, 60) : ms)), pick = a => a[Math.floor(Math.random() * a.length)], shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };
const KEY = 'dml-nine-v1', DAY = 864e5, SET = 4, GAPS = [2, 5, 12, 30];
let M = { v: 1, k: {}, seen: [], mine: [], user: '', met: false }; try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) Object.assign(M, x); } catch (e) { } const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { } };
const rec = k => M.k[k] || (M.k[k] = { done: 0, lv: 1500, log: [], due: 0, gap: 0 }), learned = () => Q.filter(q => rec(q.k).done), solid = k => { const l = rec(k).log.slice(-6); return l.length >= 6 && l.filter(Boolean).length >= 5; }, due = () => learned().filter(q => rec(q.k).due <= Date.now()), nextQ = () => Q.find(q => !rec(q.k).done);

/* ---------- interface pieces ---------- */
class Bye extends Error { } let think = false, live = null; const say = h => { sky.className = ''; sky.innerHTML = h; }, hush = () => sky.classList.add('out'); function show(h) { tray.innerHTML = h; void tray.offsetHeight; tray.classList.add('on'); fit(); } const hide = () => tray.classList.remove('on');
function fit() { if (think) stage.setInsets({ top: 78, bottom: Math.max(150, tray.offsetHeight) }); }
const btn = (k, t, c = 'slab') => `<button type="button" class="${c}" data-k="${k}">${t}</button>`, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* every wait for the player can be cut short by the close button */
const until = f => new Promise((res, rej) => { live = rej; f(v => { live = null; res(v); }); }), press = () => until(r => { tray.onclick = e => { const b = e.target.closest('[data-k]'); if (!b || b.disabled) return; tray.onclick = null; r(b.dataset.k); }; });
function head(small, h) { top.innerHTML = `<div class="qhead">${small ? `<small>${small}</small>` : ''}${h}</div><button type="button" class="bye" aria-label="Close"><svg viewBox="0 0 20 20" fill="none"><path d="M3 3l14 14M17 3L3 17"/></svg></button>`; top.classList.add('on'); top.querySelector('.bye').onclick = () => { if (live) { const x = live; live = null; reel++; stage.onSquare = stage.onDrop = null; tray.onclick = null; x(new Bye()); } }; }
const bare = () => { top.classList.remove('on'); top.innerHTML = ''; };

/* ---------- board helpers ---------- */
let cur = null, me = 'w', reel = 0; const after = (f, u) => { const c = new Chess(f); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return c.fen(); }, legal = (f, u) => { try { after(f, u); return true; } catch (e) { return false; } }, san = (f, u) => new Chess(f).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }).san, same = (a, b) => a.slice(0, 4) === b.slice(0, 4);
const clear = () => { stage.ghost(); stage.arrow(); ['sel', 'dot', 'good', 'bad', 'hint'].forEach(k => stage.mark(k)); };
function put(f) { reel++; clear(); cur = f; stage.setPosition(f, me, false); }
async function watch(L, ms = 620) { const id = ++reel; clear(); for (const u of L) { if (id !== reel) return; const n = after(cur, u); await stage.move(u, n, { ms: Math.min(ms, 560) }); if (id !== reel) return; cur = n; await wait(ms - 100); } }
async function toBoard(f, last, s) { me = s; hush(); hide(); const far = !think; think = true; await place(); put(f); if (far) { stage.go('think', 1100); await wait(950); } await wait(200); if (last) { await stage.move(last, after(f, last)); cur = after(f, last); } }
let land = 'india'; async function place(l) { if (l) land = l; if (stage.land() === land) return; const f = $('#fold'); f.classList.add('on'); await wait(330); stage.setLand(land); await wait(140); f.classList.remove('on'); }
const pieceName = s => ({ P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' }[(stage.code(s) || '  ')[1]]);

/* tap one square */
function tapOne(ask, ok, no) {
  let miss = 0; show(`<p class="think" style="margin-bottom:4px">${ask}</p>`);
  return until(r => { stage.onSquare = s => { if (ok.includes(s)) { stage.onSquare = null; clear(); stage.mark('good', ok); stage.shock(s); buzz(15); r(miss); } else { miss++; clear(); stage.mark('bad', [s]); buzz(30); if (miss > 1) stage.mark('hint', ok); show(`<p class="think" style="margin-bottom:4px">${ask}</p><p class="note" style="margin-bottom:2px">${miss > 1 ? 'It’s the glowing one. Tap it.' : no}</p>`); } return false; }; });
}
/* find a move: tap or drag, then confirm */
function findMove(ask, extra = '') {
  return until(res => {
    const c = new Chess(cur), leg = c.moves({ verbose: true }).map(m => m.from + m.to); let from = null, sel = null; const end = v => { stage.onSquare = stage.onDrop = null; tray.onclick = null; clear(); res(v); };
    const paint = () => show(sel ? `<p class="think"><b>${san(cur, sel)}</b></p>${btn('p', 'Play it')}` : `<p class="think" style="margin-bottom:${extra ? 2 : 4}px">${ask}</p>${extra}`), choose = u => { from = null; sel = u; clear(); stage.ghost(u); stage.arrow([{ u, k: 'pick' }]); paint(); }; paint();
    stage.onSquare = s => { if (from && leg.includes(from + s)) { choose(from + s); return false; } const own = (stage.code(s) || ' ')[0] === me && leg.some(u => u.startsWith(s)); from = own ? s : null; if (sel) { sel = null; stage.ghost(); stage.arrow(); paint(); } stage.mark('sel', own ? [s] : []); stage.mark('dot', own ? [...new Set(leg.filter(u => u.startsWith(s)).map(u => u.slice(2, 4)))] : []); return own; }; stage.onDrop = (a, b) => { if (b && leg.includes(a + b)) choose(a + b); };
    tray.onclick = e => { const b = e.target.closest('[data-k]'); if (b) end(b.dataset.k === 'x' ? null : sel); };
  });
}
async function choices(ask, O, tail = 'Go on') {
  /* a wrong answer leaves the list and its reason takes the place, so the board never has to shrink */
  let left = O.slice(), miss = 0, won = null, msg = '';
  for (; ;) { show(won ? `<div class="opts"><button type="button" class="yes" disabled>${won[0]}</button></div><p class="note">${won[2]}</p>${btn('n', tail)}` : `<p class="think tight">${msg || ask}</p><div class="opts">${left.map(o => `<button type="button" data-k="${O.indexOf(o)}">${o[0]}</button>`).join('')}</div>`); const k = await press(); if (k === 'n') return miss; const o = O[+k]; if (o[1]) { won = o; buzz(15); } else { miss++; left = left.filter(x => x !== o); msg = `<b>${o[0].length < 34 ? o[0] + '? ' : ''}</b>${o[2]}`; buzz(30); } }
}

/* ---------- a lesson ---------- */
async function story(L, B, first) {
  think = false; reel++; stage.onSquare = null; clear(); hide(); bare(); await place(L.land); stage.king.lean(0); stage.go('tale', first ? 1700 : 1300); await wait(500); say(first ? `<h2 class="sm">${L.title}</h2><p class="sub">${L.where}</p>` : `<h2 class="sm">${L.title}</h2>`);
  for (let i = 0; i < B.length; i++) { if (i === B.length - 1) stage.king.nod(); else stage.king.lean(i ? .5 : 0, 900); show(`<p class="tale">${B[i]}</p><div class="beats" aria-hidden="true">${B.length > 1 ? B.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('') : ''}</div>${btn('n', 'Go on')}`); await press(); }
  stage.king.lean(0); hush();
}
async function lesson(L) {
  const chain = L.s; let told = false; bare(); hush(); hide(); await place(L.land); think = false; stage.go('tale', 1500); await wait(400); say(`<h2 class="sm">Question ${L.k}</h2><p class="sub">${L.part}</p>`); stage.king.nod(); show(`<p class="tale">“${L.q}”</p><div style="height:14px"></div>${btn('n', chain[0].st ? 'Tell me the story' : 'Show me the board')}${btn('b', 'Not now', 'plain')}`); if (await press() === 'b') return;
  const H = () => head(`Question ${L.k}`, L.where);
  for (let i = 0; i < chain.length; i++) {
    const x = chain[i], nx = chain[i + 1];
    if (x.st) { await story(L, x.st, !told); told = true; }
    else if (x.b) { H(); await toBoard(x.b, x.l, x.s); await wait(250); }
    else {
      H(); if (!think) { think = true; hush(); hide(); stage.go('think', 1100); await wait(950); }
      if (x.t && !x.go) { show(`<p class="think">${x.t}</p>${btn('n', 'Go on')}`); await press(); }
      if (x.tap) { await tapOne(x.tap, x.ok, x.no); show(`<p class="think">${x.yes}</p>${btn('n', 'Go on')}`); await press(); clear(); }
      if (x.pick) await choices(x.pick, x.o);
      if (x.go) { hide(); show(`<p class="think" style="margin-bottom:4px">Watch.</p>`); const from = cur; let run = watch(x.go, x.ms || 760); await run; show(`<p class="think">${x.t}</p>${btn('n', 'Go on')}${btn('r', 'Play that again', 'plain')}`); while (await press() === 'r') { put(from); show(`<p class="think" style="margin-bottom:4px">Watch.</p>`); await wait(300); await watch(x.go, x.ms || 760); show(`<p class="think">${x.t}</p>${btn('n', 'Go on')}${btn('r', 'Play that again', 'plain')}`); } }
      if (x.mv) {
        const base = cur, main = x.then || Object.keys(x.ok)[0]; let tries = 0;
        for (; ;) {
          const u = await findMove(x.mv, tries > 1 ? btn('x', 'Show me', 'plain') : ''), key = u && [...Object.keys(x.ok), ...Object.keys(x.x || {})].find(k => same(k, u)), good = !u || (key && x.ok[key] !== undefined), v = u || main, n = after(base, v); hide(); await stage.move(v, n, { ms: 520, slam: good }); cur = n;
          if (good) { stage.mark('good', [v.slice(2, 4)]); buzz(15); show(`<p class="think"><b>${san(base, v)}.</b> ${x.ok[u ? key : main]}</p>${btn('n', 'Go on')}`); await press(); if (!same(v, main) && nx && (nx.go || nx.mv || nx.pick || nx.tap)) { put(base); await wait(250); await stage.move(main, after(base, main)); cur = after(base, main); } clear(); break; }
          tries++; buzz(40); if (x.bad && legal(cur, x.bad[0])) { await wait(250); await stage.move(x.bad[0], after(cur, x.bad[0]), { slam: true }); } show(`<p class="think"><b>Not ${san(base, v)}.</b> ${(x.x && x.x[key]) || x.no}</p>${btn('n', 'Try again')}`); await press(); put(base);
        }
      }
    }
  }
  bare(); hide(); think = false; reel++; clear(); stage.go('tale', 1300); await wait(400); say(`<h2 class="sm">${L.q}</h2>`); stage.king.nod(); show(`<p class="rulecard">${L.rule}</p>${btn('n', `Try it on ${SET} positions`)}${btn('b', 'Later', 'plain')}`); const r = rec(L.k); r.done = r.done || Date.now(); r.gap = 0; r.due = Date.now() + GAPS[0] * DAY; save(); if (await press() === 'n') await practice(choose(L.k, SET), false);
}

/* ---------- practice ---------- */
function choose(k, n) { const lv = rec(k).lv, got = []; for (let i = 0; i < n; i++) { const P = D.filter(d => d.k === k && !got.includes(d)), F = P.filter(d => !M.seen.includes(d.id)), want = lv + (i - 1) * 60, L = (F.length ? F : P).sort((a, b) => Math.abs(a.lv - want) - Math.abs(b.lv - want)).slice(0, 3); if (L.length) got.push(pick(L)); } return got; }
let WHY = null; const whys = () => WHY || (WHY = fetch('whys.json?v=1').then(r => r.json()).catch(() => { WHY = null; return {}; }));
async function drill(d, i, n, mixed) {
  const L = Q[d.k - 1], small = d.mine ? `Your game, move ${d.n}` : `Position ${i + 1} of ${n}`; whys(); head(small, mixed ? 'Which question opens this?' : L.q); await toBoard(d.prev, d.last, d.fen.split(' ')[1]); cur = d.fen; const col = me === 'w' ? 'White' : 'Black'; let clean = true; await wait(200);
  if (mixed) { const full = d.fen.split(' ')[0].replace(/[^nbrqNBRQ]/g, '').length > 6, near = full ? Q.slice(0, 5) : Q.slice(6), O = shuffle([L, ...shuffle(near.filter(q => q !== L)).slice(0, 2)]); await choices(`You're <b>${col}</b>. Which question helps most here?`, O.map(q => [q.q, q === L ? 1 : 0, q === L ? 'That one opens it. Now answer it.' : 'A fair thing to ask, but it won’t find the move here.']), 'Now find the move'); head(small, L.q); }
  if (d.tap) { const m = await tapOne(`You're <b>${col}</b>. ${d.k === 1 ? 'Something of yours is in danger. <b>Tap it.</b>' : d.k === 2 ? 'His last move left something behind. <b>Tap it.</b>' : 'One of his pieces has no way home. <b>Tap it.</b>'}`, d.tap, d.k === 1 ? 'That one is fine for now. Follow his pieces’ lines, one by one.' : d.k === 2 ? 'That one is still protected, or costs too much. What just lost its guard?' : 'That one can still get away. Look for the piece with no safe square.'); if (m) clean = false; await wait(500); clear(); }
  let f = d.fen; for (let s = 0; s < d.sol.length; s += 2) {
    const u = await findMove(s ? 'Good. <b>And now?</b>' : d.tap ? `The ${pieceName(d.tap[0]) || 'piece'} on ${d.tap[0]}. <b>So what do you play?</b>` : `You're <b>${col}</b>. Ask the question, then <b>find the move.</b>`, btn('x', 'Show me', 'plain')); hide(); let good = !!u && (s ? same(u, d.sol[s]) : d.ok.some(o => same(o, u))); if (u && !good) { const c = new Chess(f); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: 'q' }); if (c.isCheckmate()) good = true; }
    if (!good) {
      clean = false; buzz(40); if (u) { const w = s || d.mine ? null : ((await whys())[d.id] || {})[u.slice(0, 4)], was = d.mine && same(u, d.was); await stage.move(u, after(f, u), { slam: true }); cur = after(f, u); show(`<p class="think"><b>Not ${san(f, u)}.</b> ${was ? 'That’s what you played in the game. ' + d.wasY.replace(/^.*?<\/b>\. /, '') : w ? w[0] : s ? 'You started well, but this lets him breathe.' : 'It lets the moment pass.'}</p>${btn('n', 'Show me the move')}`); const line = was ? d.line : w && w[1] ? w[1].split(' ') : []; if (line.length) { const id = ++reel; wait(500).then(() => { if (id === reel) watch(line); }); } await press(); reel++; await wait(80); }
      put(f); show(`<p class="think"><b>${san(f, d.sol[s])}.</b> ${s ? 'This is what finishes it.' : d.y}</p>${btn('n', i + 1 < n ? 'Next position' : 'Done')}`); const id = reel; wait(350).then(() => { if (id === reel) watch(d.sol.slice(s, s + 5)); }); await press(); reel++; return false;
    }
    const n2 = after(f, u); await stage.move(u, n2, { ms: 520, slam: true }); f = cur = n2; buzz(15); if (s + 1 >= d.sol.length || !same(u, d.sol[s]) || new Chess(f).isGameOver()) break; await wait(250); const m = after(f, d.sol[s + 1]); await stage.move(d.sol[s + 1], m); f = cur = m; await wait(120);
  }
  stage.king.nod(); show(`<p class="think"><b>${clean ? pick(['Yes.', 'That’s it.', 'Seen.']) : 'There it is.'}</b> ${d.y}</p>${btn('n', i + 1 < n ? 'Next position' : 'Done')}`); await press(); return clean;
}
async function practice(L, mixed) {
  let won = 0; for (let i = 0; i < L.length; i++) { const d = L[i], ok = await drill(d, i, L.length, mixed), r = rec(d.k); won += ok; if (!d.mine) { r.lv = Math.max(1150, Math.min(2350, r.lv + (ok ? 55 : -45))); M.seen = [d.id].concat(M.seen).slice(0, 160); } r.log = r.log.concat(ok ? 1 : 0).slice(-12); if (mixed) { r.gap = ok ? Math.min(GAPS.length - 1, r.gap + 1) : 0; r.due = Date.now() + GAPS[r.gap] * DAY; } save(); }
  bare(); hide(); think = false; reel++; clear(); stage.go('tale', 1300); await wait(400); say(`<h2 class="sm">${won} of ${L.length}</h2><p class="sub">${won === L.length ? 'Clean.' : won ? 'Seen on the first try.' : 'These are the ones worth meeting.'}</p>`); stage.king.nod(); const miss = L.length - won;
  show(`<p class="think">${miss ? 'The ones you missed will come back, dressed as something else. That’s how they stick.' : 'Next time they’ll be a little harder, and they won’t tell you which question to ask.'} <b>Now play a real game, and ask just one of these questions every move.</b></p>${btn('n', 'Done')}`); await press();
}
const warmup = () => { const k = shuffle(due().length ? due() : learned()).slice(0, 4).map(q => q.k); while (k.length < 4 && learned().length) k.push(pick(learned()).k); const got = []; k.forEach(x => { const d = choose(x, 3).find(y => !got.includes(y)); if (d) got.push(d); }); return practice(got, true); };

/* ---------- your own games ---------- */
async function myGames() {
  think = false; bare(); hush(); reel++; await place('india'); stage.go('tale', 1300);
  for (let err = ''; ;) {
    const have = M.mine.length; say('<h2 class="sm">Your own games</h2>'); show(`<p class="think">${err || (have ? `${have} moments from your games are waiting.` : 'Your last five Chess.com rapid games, read on this phone. You’ll get the moments that turned them, and the question that would have saved each one.')}</p>${have ? btn('go', `Play through ${Math.min(4, have)}`) + '<div style="height:10px"></div>' : ''}<input class="field" id="usr" placeholder="Chess.com username" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(M.user)}" aria-label="Chess.com username">${btn('get', have ? 'Read my latest games' : 'Read my games', have ? 'slab pale' : 'slab')}<div class="links">${btn('paste', 'Paste a game instead', 'plain')}${btn('b', 'Back', 'plain')}</div>`);
    const k = await press(), inp = $('#usr'), user = inp ? inp.value.trim() : ''; if (k === 'b') return; if (k === 'go') { const S = M.mine.slice(0, 4); await practice(S, false); M.mine = M.mine.slice(S.length).concat(S); save(); return; }
    let G = null; err = ''; try {
      if (k === 'paste') { show(`<textarea class="field" id="pgn" placeholder="Paste the PGN here" aria-label="PGN"></textarea><div class="pair">${btn('w', 'I was White', 'slab pale')}${btn('b', 'I was Black', 'slab ink')}</div>${btn('x', 'Back', 'plain')}`); const s = await press(), t = $('#pgn') ? $('#pgn').value.trim() : ''; if (s === 'x') continue; if (!t) { err = 'Paste a game first. On Lichess, open the game and copy its PGN.'; continue; } const c = new Chess(); c.loadPgn(t); G = [{ pgn: t, me: s, t: Date.now() }]; }
      else { if (!user) { err = 'Type your Chess.com username first.'; continue; } M.user = user; save(); show('<p class="think">Fetching your games.</p>'); const { fromChesscom } = await import('./mine.js?v=1'); G = await fromChesscom(user); if (!G.length) { err = 'No rapid games in the last three months. Try pasting one.'; continue; } }
      show('<p class="think" id="rd">Waking up Stockfish.</p><div class="bar"><i></i></div><p class="note" style="margin:0">Keep this page open. It takes about a minute.</p>'); const { read } = await import('./mine.js?v=1'), F = await read(G, (g, n, p) => { const t = $('#rd'), b = tray.querySelector('.bar i'); if (!t) return; t.textContent = g < 0 ? 'Looking closely at the turning points.' : n > 1 ? `Reading game ${g + 1} of ${n}.` : 'Reading your game.'; b.style.width = (g < 0 ? 92 + p * 1.3 : (g + p) / n * 90) + '%'; });
      if (!F.length) { err = 'Nothing big went wrong there. No turning points to show you. Nicely played.'; continue; } M.mine = F.concat(M.mine.filter(o => !F.some(f => f.id === o.id))).slice(0, 30); save();
      const C = {}; F.forEach(f => { C[f.k] = (C[f.k] || 0) + 1; }); const w = +Object.keys(C).sort((a, b) => C[b] - C[a])[0]; say(`<h2 class="sm">${F.length} turning point${F.length > 1 ? 's' : ''}</h2>`); show(`<p class="think">${F.length > 1 && C[w] > 1 ? `${C[w] === F.length ? 'They all' : C[w] + ' of them'} come down to one question:` : 'The question that would have helped:'}<br><b>“${Q[w - 1].q}”</b></p>${btn('n', 'Go back to them')}${btn('b', 'Later', 'plain')}`); if (await press() === 'b') return; await practice(F.slice(0, 4), false); return;
    } catch (e) { if (e instanceof Bye) throw e; err = e.message === 'nobody' ? 'Chess.com doesn’t know that name. Check the spelling.' : k === 'paste' ? 'I couldn’t read that game. Copy the whole PGN and try again.' : 'Chess.com didn’t answer. Try again in a minute, or paste a game.'; }
  }
}

/* ---------- home ---------- */
async function why() {
  const B = ['We compared 221 real online games, mostly 5 minutes, some 10: players around 1100 on Chess.com, and players around 1700. Where does the difference come from?', 'Not the endgame. Both groups slip about 3 times in 100 moves. It’s the <b>middlegame: 4.5 big mistakes per 100 moves, against 2.5</b>.', 'And 84 times in 100, when a player near 1100 left something hanging, the danger was already on the board. They needed a question, not a deeper calculation.', 'So here are nine questions. Five for the middlegame, four for the endgame, where the better player still turns more wins into points: 80 in 100, against 70.'];
  think = false; for (let i = 0; i < B.length; i++) { say('<h2 class="sm">Why questions?</h2>'); show(`<p class="tale" style="font-size:21px">${B[i]}</p><div class="beats" aria-hidden="true">${B.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>${btn('n', i < B.length - 1 ? 'Go on' : 'Show me the first one')}`); await press(); }
}
async function list() {
  for (; ;) { say('<h2 class="sm">The nine</h2>'); const row = q => { const r = rec(q.k); return `<button type="button" data-k="${q.k}"><b>${q.k}</b><span>${q.q}</span><small>${solid(q.k) ? 'Solid' : r.done ? 'Learned' : ''}</small></button>`; }; show(`<div class="nine"><p>Middlegame</p>${Q.slice(0, 5).map(row).join('')}<p>Endgame</p>${Q.slice(5).map(row).join('')}</div>${btn('b', 'Back')}`); const k = await press(); if (k === 'b') return; const L = Q[+k - 1]; if (!rec(L.k).done) return lesson(L); say(`<h2 class="sm">${L.q}</h2>`); show(`<p class="rulecard">${L.rule}</p><div class="pair">${btn('p', 'Practise')}${btn('l', 'Hear it again', 'slab ink')}</div>${btn('b', 'Back', 'plain')}`); const z = await press(); if (z === 'p') return practice(choose(L.k, SET), false); if (z === 'l') return lesson(L); }
}
async function home() {
  think = false; reel++; bare(); hide(); clear(); stage.onSquare = stage.onDrop = null; stage.king.lean(0); await place('india'); stage.go('far', 1500); const n = nextQ(), L = learned().length, S = Q.filter(q => solid(q.k)).length, d = due().length; say('<h2>Nine<br>Questions</h2>');
  const warm = L >= 2 && d > 0; show(`<p class="ask" style="margin-bottom:13px">${!L ? 'Strong players don’t see more moves. <b>They ask better questions.</b> Here are nine, each from a real game and a true story.' : warm ? 'Some questions are due for another look. They come <b>mixed</b>, like in a real game.' : n ? `${L} of 9 learned${S ? `, ${S} solid` : ''}. The next one is about the ${n.part.toLowerCase()}.` : `All nine learned, ${S} solid. Now it’s about asking them when it counts.`}</p>${warm ? btn('warm', 'Warm up, 4 positions') : n ? btn('next', L ? `Question ${n.k}` : 'Hear the first question') : btn('warm', 'Four mixed positions')}<div class="links">${warm && n ? btn('next', `Question ${n.k}`, 'plain') : ''}${btn('list', 'All nine', 'plain')}${btn('mine', 'My games', 'plain')}${btn('why', 'Why?', 'plain')}</div>`);
  const k = await press(); if (k === 'next') return lesson(n); if (k === 'warm') return warmup(); if (k === 'list') return list(); if (k === 'mine') return myGames(); if (k === 'why') { await why(); return lesson(nextQ() || Q[0]); }
}
addEventListener('resize', fit); document.addEventListener('gesturestart', e => e.preventDefault()); window.__n = { stage, M, Q, D, get cur() { return cur; } };
stage.setPosition('r1bq1rk1/ppp2pp1/3b1n1p/2pNp3/4P2B/3P1N2/PPP2PPP/R2Q1RK1 b - - 1 10', 'w', false);
(async () => { for (; ;) try { await home(); } catch (e) { if (!(e instanceof Bye)) { console.error(e); await wait(400); } } })();
