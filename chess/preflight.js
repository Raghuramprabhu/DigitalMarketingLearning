/* =====================================================================
   PREFLIGHT: a middlegame checklist you have to prove on the board.
   SCAN (tap challenges) → COMMIT (up to 3 candidates, play one) → VERDICT.
   Answers live in preflight-data.js (Stockfish + exact board facts), so
   nothing needs a server. preflight-stage.js draws sky, board and sound.
   ===================================================================== */
import { Chess } from './vendor/chess.js';
import { Sky, Sound, Board, wait, CALM } from './preflight-stage.js?v=3';

const P = window.PREFLIGHT, $ = s => document.querySelector(s), app = $('#app'), dock = $('#dock');
const NAME = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };
const color = s => s === 'w' ? 'White' : 'Black', GO = '#14b070', NO = '#dd3840';
const fmt = cp => Math.abs(cp) > 5000 ? (cp > 0 ? 'mate' : '−mate') : (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const cap1 = s => s[0].toUpperCase() + s.slice(1);

/* ---------- saved progress ---------- */
const KEY = 'dml-preflight-v1', blank = () => ({ v: 1, res: {}, done: 0, item: {}, all: false, snd: false });
let M = blank();
try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) M = Object.assign(blank(), x); } catch (e) { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { } };
Sound.on = M.snd;

/* ---------- the checklist ---------- */
const ITEMS = [
  { k: 'checks', s: 'Checks', from: 0 }, { k: 'caps', s: 'Captures', from: 0 }, { k: 'loose', s: 'Loose pieces', from: 0 }, { k: 'threat', s: 'Their threat', from: 0 },
  { k: 'king', s: 'King safety', from: 3, soft: true }, { k: 'pawns', s: 'Weak pawns', from: 5 }, { k: 'worst', s: 'Worst piece', from: 7, soft: true }];
const st = k => M.item[k] || (M.item[k] = { run: 0, faded: false, wait: 0 });
const EVAL = { k: 'eval', s: 'Evaluation', soft: true };   // always asked, scored on its own
const planItems = () => ITEMS.filter(i => (M.all || M.done >= i.from) && (!st(i.k).faded || st(i.k).wait >= 2)).concat(EVAL);

/* ---------- stage helpers ---------- */
let S = null;
const board = new Board($('#board'));
const at = sq => board.map[sq], whose = sq => at(sq)[0] === S.x.side ? 'your' : 'their', pc = sq => `${whose(sq)} ${NAME[at(sq)[1]]} on ${sq}`;
const lastOf = x => [x.last.slice(0, 2), x.last.slice(2, 4)];
function prompt(html) {
  const p = $('#prompt'), swap = () => { p.innerHTML = html; };
  if (CALM || !p.innerHTML) return swap();
  p.getAnimations().forEach(a => a.cancel());
  p.animate([{ transform: 'none', opacity: 1 }, { transform: 'rotateX(80deg)', opacity: 0 }], { duration: 130, easing: 'ease-in' }).onfinish = () => { swap(); p.animate([{ transform: 'rotateX(-80deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,1.4,.5,1)' }); };
}
function setDock(html) { dock.innerHTML = html; dock.classList.remove('enter'); void dock.offsetWidth; dock.classList.add('enter'); }
function fb(html) { const f = $('#fb'); if (!f) return; f.innerHTML = `<div>${html}</div>`; if (!CALM) f.firstChild.animate([{ transform: 'translateY(9px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' }); }
const CK = '✓', X = '✕';
function lights(hit) {
  const el = $('#lights'), n = S.plan.length + 1;
  if (el.children.length !== n) el.innerHTML = '<span></span>'.repeat(n);
  [...el.children].forEach((d, i) => {
    const it = S.plan[i], r = it ? S.scan[it.k] : S.moveCls ? { cls: S.moveCls } : null, cur = i === S.step;
    d.className = (r ? r.cls : '') + (cur ? ' cur' + (r ? ' ' + r.cls : '') : '') + (hit === i ? ' lit' : '');
    d.textContent = cur ? (it ? it.s : 'Your move') + (r && it ? ' ' + (r.cls === 'ok' ? CK : r.cls === 'miss' ? X : '') : '') : r ? (r.cls === 'ok' ? CK : r.cls === 'part' ? '–' : X) : i + 1;
    if (r && cur) d.classList.remove('cur'), d.style.flex = '3.6 1 0'; else d.style.flex = '';
    d.setAttribute('aria-label', `${it ? it.s : 'Your move'}${r ? ', done' : ''}`);
  });
}

/* ---------- the route: ten waypoints and a small orange plane ---------- */
const WP = P.map((_, i) => [14 + i * 23.5, 33 - Math.sin(Math.PI * (i + .35) / 10) * 23]);
const D = 'M' + WP.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L');
function route() {
  const i = S.i, g = $('#path');
  if (!g.childNodes.length) g.innerHTML = `<path class="trail" d="${D}"/><path class="flown" d="${D}" pathLength="9" stroke-dasharray="9" stroke-dashoffset="9"/>${WP.map(p => `<circle r="4.2" cx="${p[0]}" cy="${p[1]}"/>`).join('')}<g class="pl"><path class="plane" d="M13 0 L3 -3.4 L-3 -12 L-7 -12 L-3 -3.2 L-9 -2.6 L-12 -6 L-14.5 -6 L-12.6 0 L-14.5 6 L-12 6 L-9 2.6 L-3 3.2 L-7 12 L-3 12 L3 3.4 Z"/></g>`;
  g.querySelectorAll('circle').forEach((c, j) => { const r = M.res[P[j].id]; c.setAttribute('class', r ? 'g' + r.ch : ''); });
  g.querySelector('.flown').style.strokeDashoffset = 9 - i;
  const pl = g.querySelector('.pl'), a = WP[Math.max(0, i - 1)], b = WP[Math.min(9, i + 1)], ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3;
  pl.style.transition = CALM ? 'none' : 'transform 1.1s cubic-bezier(.16,1,.3,1)'; pl.style.transform = `translate(${WP[i][0]}px, ${WP[i][1]}px) rotate(${ang}deg) scale(.8)`;
  Sky.climb(i / 9);
}

/* ---------- fly to a position ---------- */
async function start(i, { fly = true } = {}) {
  const x = P[i], me = S = { i, x, plan: planItems(), step: 0, scan: {}, cands: [], tries: 0 };
  board.idle(); app.classList.remove('verdict', 'debrief', 'menuon'); $('#sheet').classList.remove('full'); $('#menu').inert = true;
  const el = $('#board'); Sky.rush(1); Sound.rush(); route(); lights(); dock.innerHTML = ''; $('#prompt').innerHTML = '';
  if (fly && !CALM) { await el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(-125%) rotateY(48deg) rotateZ(-13deg) scale(.8)', opacity: .4 }], { duration: 380, easing: 'cubic-bezier(.5,0,.9,.5)' }).finished; if (S !== me) return; }
  board.load(x.prev, x.side, true);
  if (fly && !CALM) el.animate([{ transform: 'translateX(125%) rotateY(-48deg) rotateZ(13deg) scale(.8)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 720, easing: 'cubic-bezier(.16,1,.3,1)' });
  const n = Math.floor((x.ply - 1) / 2) + 1;
  prompt(`<h2>You're ${color(x.side)}</h2><p>Watch their last move.</p>`);
  await wait(1150); if (S !== me) return;
  board.to(x.fen, lastOf(x)); prompt(`<h2>You're ${color(x.side)}</h2><p>They just played <b>${n}${x.side === 'w' ? '…' : '.'}${x.hist[x.hist.length - 1]}</b>. What changed?</p>`);
  await wait(1500); if (S !== me) return; ask();
}

/* ---------- step 1: SCAN ---------- */
function ask() {
  const it = S.plan[S.step]; board.idle(); board.clear(); lights(it ? S.step : S.step); if (!it) return commit();
  ({ checks: askChecks, caps: askCaps, loose: askLoose, threat: askThreat, king: askKing, pawns: askPawns, worst: askWorst, eval: askEval })[it.k]();
}
const q = (text, sub) => { const it = S.plan[S.step]; prompt(`<p>${it && it !== EVAL && st(it.k).faded ? '<b>Surprise test.</b> ' : ''}${text}</p><small>${sub}</small>`); };
function settle(k, score, soft, html, keep) {
  const me = S; S.scan[k] = { score, soft: !!soft, cls: score === 1 ? 'ok' : score >= .5 ? 'part' : 'miss' };
  board.onTap = null; board.legal = null; board.sel = null; board.paint(); lights(S.step);
  prompt(`<p class="${html.replace(/<[^>]+>/g, '').length > 125 ? 'long' : ''}">${html}</p>`);
  if (score === 1) Sound.clear(); else Sound.no();
  setDock(`<button type="button" class="btn" id="go">${S.step + 1 < S.plan.length ? 'Next: ' + S.plan[S.step + 1].s.toLowerCase() : 'Choose my move'}</button>`);
  if (keep) dock.prepend(keep);
  $('#go').onclick = () => { if (S !== me) return; S.step++; if (board.changed) { board.to(S.x.fen, lastOf(S.x)); board.changed = false; } ask(); };
}

/* "Tap them all", with an answer to every tap */
function tapAll(k, { text, sub, answer, why, none, reveal, right, onWrong, more }) {
  const hit = new Set(), bad = new Set(), me = S; q(text, sub);
  setDock('<div class="fb" id="fb"></div><button type="button" class="btn alt" id="fin">There are none</button>');
  board.onTap = sq => {
    if (hit.has(sq) || bad.has(sq)) return; if (!at(sq)) return fb('Tap a piece.');
    board.arrows([]);
    if (answer.includes(sq)) { hit.add(sq); board.marks[sq] = 'good'; board.hop(sq); board.ring(sq, GO); board.burst(sq, GO); Sound.yes(hit.size); fb(`<b class="good">Yes.</b> ${right(sq)}`); }
    else { bad.add(sq); board.marks[sq] = 'bad'; board.shake(sq); Sound.no(); if (onWrong) onWrong(sq); fb(`<b class="bad">No.</b> ${why(sq)}`); }
    board.paint(); const b = $('#fin'); b.textContent = hit.size ? `That's all (${hit.size} found)` : 'There are none'; b.classList.remove('alt');
  };
  $('#fin').onclick = async e => {
    e.currentTarget.disabled = true; board.onTap = null; board.arrows([]);
    const miss = answer.filter(s => !hit.has(s)), score = answer.length ? hit.size / (answer.length + bad.size) : bad.size ? 0 : 1;
    Object.keys(board.marks).forEach(s => { if (board.marks[s] === 'bad') delete board.marks[s]; }); board.paint();
    await board.sweep(miss); if (S !== me) return; board.arrows(reveal ? reveal() : []);
    const v = !answer.length ? (bad.size ? `<b class="bad">There were none.</b> ${none}` : `<b class="good">Right, none.</b> ${none}`)
      : !miss.length ? (bad.size ? `<b class="good">You found all ${answer.length}</b>, with ${bad.size} false alarm${bad.size > 1 ? 's' : ''}.` : `<b class="good">Clean.</b> ${answer.length === 1 ? 'The only one, found.' : `All ${answer.length} found.`}`)
        : `<b class="bad">You missed ${miss.length}:</b> ${list(miss.map(pc))}.`;
    settle(k, score, false, v + (more ? ' ' + more() : ''));
  };
}
function askChecks() {
  const x = S.x, all = [...x.checks.me, ...x.checks.opp];
  tapAll('checks', {
    text: 'Tap every piece that could <b>give check</b>, yours and theirs.', sub: "For theirs, pretend it's their turn.",
    answer: [...new Set(all.map(c => c[0].slice(0, 2)))], none: 'Neither side has a check.',
    right: sq => { const c = all.filter(c => c[0].slice(0, 2) === sq); board.arrows(c.map(m => ({ u: m[0], k: at(sq)[0] === x.side ? 'me' : 'op' }))); return `${list(c.map(m => m[1]))}.`; },
    why: sq => `${cap1(pc(sq))} has no legal check.`, reveal: () => x.checks.me.map(c => ({ u: c[0], k: 'me' })).concat(x.checks.opp.map(c => ({ u: c[0], k: 'op' })))
  });
}
function askCaps() {
  const x = S.x, ans = Object.keys(x.caps).filter(s => x.caps[s][2] > 0), net = sq => { const n = x.caps[sq][2]; return n === 0 ? 'comes out even' : `costs you ${-n} point${n === -1 ? '' : 's'}`; };
  tapAll('caps', {
    text: 'Tap every enemy piece or pawn you could <b>take and come out ahead</b>.', sub: 'Count trades on that one square only. Queen 9, rook 5, bishop and knight 3, pawn 1.',
    answer: ans, none: 'Every capture is even or loses material on that square.',
    right: sq => { board.arrows([{ u: x.caps[sq][0], k: 'me' }]); return `${x.caps[sq][1]} gains ${x.caps[sq][2]} on that square.`; },
    why: sq => at(sq)[0] === x.side ? "That's your own piece." : x.caps[sq] ? `${x.caps[sq][1]} ${net(sq)} after they take back.` : `Nothing of yours can take on ${sq}.`,
    onWrong: sq => { if (x.caps[sq] && x.def_[sq]) board.arrows([{ u: x.def_[sq][0] + sq, k: 'guard' }]); }, reveal: () => ans.map(s => ({ u: x.caps[s][0], k: 'me' }))
  });
}
function askLoose() {
  const x = S.x, skip = sq => at(sq)[1] === 'K';
  tapAll('loose', {
    text: 'Tap every piece <b>and pawn</b> with <b>no defender</b>, yours and theirs.', sub: "Kings don't count.", answer: x.loose, none: 'Everything is protected.',
    right: sq => { const h = x.hit[sq]; if (h.length) board.arrows(h.map(a => ({ u: a + sq, k: at(a)[0] === x.side ? 'me' : 'op' }))); return `Nothing protects ${pc(sq)}${h.length ? `, and ${whose(h[0])} ${NAME[at(h[0])[1]]} hits it` : ''}.`; }, why: sq => skip(sq) ? "Kings don't count here." : `The ${NAME[at(x.def_[sq][0])[1]]} on ${x.def_[sq][0]} protects it.`,
    onWrong: sq => { if (!skip(sq)) board.arrows([{ u: x.def_[sq][0] + sq, k: 'guard' }]); }
  });
}
function askThreat() {
  const x = S.x, T = x.thr, me = S; q(`You pass. <b>Make ${color(x.side === 'w' ? 'b' : 'w')}'s move</b> that hurts you most.`, 'It counts if it wins about a pawn or more.');
  setDock('<div class="fb" id="fb"></div><button type="button" class="btn alt" id="nothing">Nothing serious</button>');
  const show = async (ok, lead) => {
    board.idle(); $('#nothing').disabled = true;
    if (T.u) { board.arrows([{ u: T.u, k: 'op' }]); await wait(420); if (S !== me) return; board.changed = true; board.to(fenAfter(flip(x.fen), T.u), [T.u.slice(0, 2), T.u.slice(2, 4)]); await wait(520); if (S !== me) return; }
    else if (!ok) { board.quake(); }
    settle('threat', ok ? 1 : 0, false, `<b class="${ok ? 'good' : 'bad'}">${lead}</b> ${T.note}`);
  };
  $('#nothing').onclick = () => show(!T.sq.length, T.sq.length ? 'There is one.' : 'Right.');
  board.enable(x.opp, u => { const ok = T.sq.includes(u.slice(2, 4)); show(ok, ok ? 'You saw it.' : T.sq.length ? 'Not that one.' : 'That one is harmless.'); });
}
function askKing() {
  const x = S.x, k = x.king; q('<b>Whose king</b> is easier to attack?', 'A judgement call. No points either way.');
  const risk = s => s.att.length * 1.5 + (3 - Math.min(3, s.shield)) + s.open.length;
  const facts = (s, w) => `<b>${w}:</b> ${s.shield} pawn${s.shield === 1 ? '' : 's'} in front${s.att.length ? `, eyed by ${list(s.att.map(z => NAME[at(z)[1]]))}` : ''}${s.open.length ? `, gap on the ${list(s.open)}-file` : ''}.`;
  setDock('<div class="two"><button type="button" class="btn alt" data-v="me">Mine</button><button type="button" class="btn alt" data-v="opp">Theirs</button><button type="button" class="btn alt" data-v="eq">Even</button></div>');
  dock.onclick = e => {
    const v = e.target.dataset.v; if (!v) return; dock.onclick = null;
    const d = risk(k.me) - risk(k.opp), my = k.read || (Math.abs(d) < 1 ? 'eq' : d > 0 ? 'me' : 'opp'), T = { me: 'yours is shakier', opp: 'theirs is shakier', eq: "it's about even" };
    [['me', '#1673d1'], ['opp', NO]].forEach(([w, c]) => { board.hop(k[w].sq); board.ring(k[w].sq, c); });
    board.arrows(k.me.att.map(a => ({ u: a + k.me.sq, k: 'op' })).concat(k.opp.att.map(a => ({ u: a + k.opp.sq, k: 'me' }))));
    settle('king', 1, true, `${v === my ? 'Same read as mine' : 'I read it differently'}: ${T[my]}. ${facts(k.me, 'Yours')} ${facts(k.opp, 'Theirs')}`);
  };
}
function askPawns() {
  const x = S.x;
  tapAll('pawns', {
    text: 'Tap every <b>isolated pawn</b>, yours and theirs.', sub: 'Isolated: no pawn of the same colour on the files beside it.', answer: x.iso, none: 'Every pawn has a neighbour.',
    right: sq => `No neighbour can ever protect ${sq}.`, why: sq => at(sq)[1] !== 'P' ? "That's not a pawn." : `The pawn on ${sq} has a neighbour beside it.`,
    more: () => (x.open.length ? `Open for rooks: ${list(x.open)}. ` : '') + (x.half.length ? `Half-open for you: ${list(x.half)}. ` : '') + (x.passed.length ? `Passed: ${list(x.passed)}.` : '')
  });
}
function askWorst() {
  const x = S.x, order = Object.entries(x.mob).sort((a, b) => a[1] - b[1]), low = order[0][1]; q('Tap <b>your piece that does the least</b>.', 'A judgement call. No points either way.'); setDock('<div class="fb" id="fb"></div>');
  board.onTap = sq => {
    if (!(sq in x.mob)) return fb('Tap one of your own knights, bishops, rooks or your queen.');
    const same = x.mob[sq] === low, worst = order.filter(o => o[1] === low).map(o => o[0]); board.marks[sq] = 'good'; worst.forEach(w => { if (w !== sq) board.marks[w] = 'miss'; }); board.hop(sq); board.ring(sq, GO);
    settle('worst', 1, true, `${cap1(pc(sq))} has ${x.mob[sq]} safe square${x.mob[sq] === 1 ? '' : 's'}. ${same ? 'By that count, nothing of yours is more stuck.' : `By that count, ${list(worst.map(pc))} ${worst.length > 1 ? 'are' : 'is'} worse, with ${low}.`} Trust your eye too.`);
  };
}

/* ---------- the eval bar: drag your judgement, lock it, see the engine's ---------- */
const toW = cp => 1 / (1 + Math.exp(-.00368 * cp)), LIM = 600;        // pawns ⇄ share of the bar
const say = cp => { const a = Math.abs(cp); return a < 50 ? 'about even' : `${cp > 0 ? 'you are' : 'they are'} ${a < 120 ? 'slightly better' : a < 250 ? 'clearly better' : 'winning'}`; };
function gradeEval(me, real) {
  const d = Math.abs(toW(me) - toW(Math.max(-LIM, Math.min(LIM, real)))), wrong = me * real < 0 && Math.abs(me) >= 50 && Math.abs(real) >= 30;
  return wrong ? { s: 0, t: 'Wrong side' } : d <= .05 ? { s: 1, t: 'Spot on' } : d <= .12 ? { s: .75, t: 'Close' } : d <= .22 ? { s: .5, t: 'Some way off' } : { s: 0, t: 'Far off' };
}
function askEval() {
  const x = S.x, me = S, E = x.ev, bd = $('#board'); let cp = 0, held = false;
  q('<b>Who stands better</b>, and by how much?', 'Drag the bar. One point is worth about a pawn.');
  setDock(`<div class="eb me-${x.side}" id="eb" role="slider" tabindex="0" aria-label="Your evaluation in pawns" aria-valuemin="-6" aria-valuemax="6"><i class="fill"></i><span class="l">You</span><span class="r">Them</span><i class="mid"></i><i class="real"></i><i class="knob"></i></div><button type="button" class="btn" id="lock"></button>`);
  const eb = $('#eb'), lock = $('#lock'), put = (n, v) => { eb.style.setProperty(n, toW(v) * 100 + '%'); };
  const set = v => { v = Math.round(Math.max(-LIM, Math.min(LIM, v)) / 10) * 10; if (v !== cp && !(v % 50)) Sound.tone(380 + v / 3, .03, 'sine', .05); cp = v; put('--v', cp); put('--f', cp); lock.textContent = `Lock in ${fmt(cp)}: ${say(cp)}`; eb.setAttribute('aria-valuenow', cp / 100); eb.setAttribute('aria-valuetext', `${fmt(cp)}, ${say(cp)}`); };
  const from = e => { const r = eb.getBoundingClientRect(), w = Math.max(.05, Math.min(.95, (e.clientX - r.left) / r.width)); set(Math.log(w / (1 - w)) / .00368); if (!CALM) bd.style.transform = `rotateZ(${(w - .5) * -5}deg)`; };
  const free = () => { held = false; eb.classList.remove('held'); bd.style.transform = ''; };
  eb.onpointerdown = e => { held = true; eb.classList.add('held'); try { eb.setPointerCapture(e.pointerId); } catch (z) { } from(e); };
  eb.onpointermove = e => { if (held) from(e); }; eb.onpointerup = eb.onpointercancel = free;
  eb.onkeydown = e => { const d = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 100, PageDown: -100 }[e.key]; if (d) { e.preventDefault(); set(cp + d); } };
  set(0);
  lock.onclick = async () => {
    free(); lock.disabled = true; eb.onpointerdown = eb.onpointermove = eb.onkeydown = null; const real = E.cp, g = gradeEval(cp, real), shown = Math.max(-LIM, Math.min(LIM, real));
    S.ev = { g: cp, a: real, s: g.s, t: g.t }; eb.classList.add('done'); put('--e', cp); void eb.offsetWidth; put('--e', shown); put('--f', shown);
    const t0 = performance.now(), tick = n => { if (S !== me || !lock.isConnected) return; const k = CALM ? 1 : Math.min(1, (n - t0) / 1000), z = 1 - Math.pow(1 - k, 3); lock.textContent = `Engine: ${fmt(Math.round((cp + (real - cp) * z) / 10) * 10)}`; if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    await wait(1250); if (S !== me) return;
    E.sq.forEach((s, i) => setTimeout(() => { if (S !== me || S.plan[S.step] !== EVAL) return; board.marks[s] = 'miss'; board.paint(); if (at(s)) board.hop(s); }, i * 160));
    settle('eval', g.s, true, `<b class="${g.s >= .75 ? 'good' : 'bad'}">${g.t}.</b> You ${fmt(cp)}, engine ${fmt(real)}. ${E.why}`, eb);
  };
}

/* ---------- step 2: COMMIT ---------- */
const mvOf = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
function fenAfter(fen, u) { const c = new Chess(fen); c.move(mvOf(u)); return c.fen(); }
function flip(fen) { const p = fen.split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'; return p.join(' '); }
function commit() {
  prompt(`<p>${S.tries ? '<b>One more try.</b> ' : ''}Make up to <b>3 candidate moves</b>, then pick one to play.</p><small>Nothing is final until you press Play.</small>`); S.sel = null; drawCands(true);
  board.enable(Object.keys(S.x.all), u => {
    if (!S.cands.includes(u)) { if (S.cands.length >= 3) { prompt('<p><b class="bad">Three is the limit.</b> Remove one first.</p>'); board.quake(); return; } S.cands.push(u); Sound.yes(S.cands.length); }
    S.sel = u; drawCands();
  });
}
function drawCands(fresh) {
  const x = S.x, had = S.shown || [], html = `<div class="slots">${[0, 1, 2].map(i => { const u = S.cands[i]; return u ? `<div class="slot full${u === S.sel ? ' on' : ''}"${had.includes(u) ? ' style="animation:none"' : ''}><button type="button" class="mv" data-s="${u}"><img src="pieces/${at(u.slice(0, 2))}.svg" alt="">${x.all[u].s.replace(/^[NBRQK]/, '')}</button><button type="button" class="rm" data-x="${u}" aria-label="Remove ${x.all[u].s}">✕</button></div>` : '<div class="slot empty"></div>'; }).join('')}</div><button type="button" class="btn go" id="play"${S.sel ? '' : ' disabled'}>${S.sel ? 'Play ' + x.all[S.sel].s : 'Add a move on the board'}</button>`;
  if (fresh) setDock(html); else { dock.classList.remove('enter'); dock.innerHTML = html; } S.shown = S.cands.slice();
  board.arrows(S.cands.map(u => ({ u, k: u === S.sel ? 'try' : 'guard' }))); board.ghost(S.sel);
  dock.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { S.sel = b.dataset.s; drawCands(); });
  dock.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { S.cands = S.cands.filter(c => c !== b.dataset.x); if (S.sel === b.dataset.x) S.sel = S.cands[S.cands.length - 1] || null; drawCands(); });
  $('#play').onclick = () => playMove(S.sel);
}
/* 3 = best or as good · 2 = top 3 or close · 1 = playable, clear step down · 0 = goes wrong */
function grade(u) {
  const x = S.x, loss = x.top[0].cp - x.all[u].cp, rank = x.top.findIndex(t => t.u === u) + 1, top3 = rank > 0 && rank <= 3;
  return { g: rank === 1 || loss <= 30 ? 3 : (top3 && loss <= 150) || loss <= 60 ? 2 : top3 || loss <= 120 ? 1 : 0, loss, rank, top3 };
}
async function playMove(u) {
  const x = S.x, me = S, r = grade(u), after = fenAfter(x.fen, u); S.tries++; board.idle(); board.clear();
  if (S.tries === 1) { S.first = Object.assign({ u }, r); S.firstCands = S.cands.slice(); }
  dock.innerHTML = ''; S.shown = []; board.to(after, [u.slice(0, 2), u.slice(2, 4)]); await wait(480); if (S !== me) return;
  S.moveCls = r.g >= 2 ? 'ok' : r.g ? 'part' : 'miss'; lights(S.step);
  if (r.g >= 2) { const s = u.slice(2, 4); board.ring(s, GO); setTimeout(() => board.ring(s, '#ffc43d'), 130); board.burst(s, GO, 16); Sky.rush(1); Sound.clear(); Sound.rush(); prompt(`<h2 class="good">${r.g === 3 ? 'Excellent' : 'Good move'}</h2><p>${x.all[u].s}</p>`); await wait(1150); if (S === me) verdict(u, r); return; }
  const rep = x.all[u].pv[1]; prompt(`<h2>${x.all[u].s}</h2><p>Watch their reply.</p>`); await wait(650); if (S !== me) return;
  if (rep) { board.to(fenAfter(after, rep[0]), [rep[0].slice(0, 2), rep[0].slice(2, 4)]); board.arrows([{ u: rep[0], k: 'op' }]); await wait(420); if (S !== me) return; }
  if (r.g === 0) { board.quake(); Sound.no(); } if (S.tries >= 2) { await wait(1000); if (S === me) verdict(u, r); return; }
  prompt(`<h2 class="${r.g ? '' : 'bad'}">${r.g ? 'Playable, but not best' : 'That one hurts'}</h2><p>${rep ? `<b>${rep[1]}</b> is their answer. ` : ''}You gave up about ${(r.loss / 100).toFixed(1)} pawns.</p>`);
  setDock('<div class="two"><button type="button" class="btn alt" id="show">Show me</button><button type="button" class="btn" id="again">Try again</button></div>');
  $('#again').onclick = () => { S.cands = []; S.moveCls = ''; board.arrows([]); board.to(x.fen, lastOf(x)); lights(S.step); commit(); }; $('#show').onclick = () => verdict(u, r);
}

/* ---------- step 3: VERDICT ---------- */
function seeing() { const a = Object.values(S.scan).filter(s => !s.soft); return a.length ? a.reduce((t, s) => t + s.score, 0) / a.length : null; }
const CLUE = { caps: 'the captures', loose: 'the loose pieces', threat: 'their threat', checks: 'the checks' };
function diagnose() {
  const x = S.x, f = S.first, c = S.scan[x.clue], b3 = x.top.slice(0, 3).map(t => t.u);
  if (f.g >= 2) return { k: 'ok', t: S.firstCands.length > 1 ? 'You compared options and picked a good one.' : 'Good move, first try. Next time, add a second candidate before you play.' };
  if (S.firstCands.some(u => u !== f.u && b3.includes(u) && grade(u).g >= 2)) return { k: 'chose', t: 'A good move <b>was on your shortlist</b>. You saw it, then picked the other one.' };
  if (c && c.score < 1) return { k: 'saw', t: `The clue was in ${CLUE[x.clue]}, and that check wasn't clean. This was a <b>seeing</b> miss.` };
  return { k: 'chose', t: `Your scan caught ${c ? CLUE[x.clue] : 'the main facts'}, but the move didn't use it. This was a <b>choosing</b> miss.` };
}
function lineText(fen, pv) { const p = fen.split(' '); let n = +p[5], w = p[1] === 'w', o = []; pv.forEach((m, i) => { o.push(w ? `${n}.${m[1]}` : i ? m[1] : `${n}…${m[1]}`); if (!w) n++; w = !w; }); return o.join(' '); }
function record(d) {
  if (S.saved) return; S.saved = true; const x = S.x, msgs = [], before = M.done;
  ITEMS.forEach(it => {
    if (it.soft) return; const s = st(it.k), r = S.scan[it.k], n = it.s;
    if (r) {
      if (r.score === 1) { s.run++; if (s.faded) { s.wait = 0; msgs.push(`${n}: passed the surprise test.`); } else if (s.run >= 3 && ITEMS.filter(i => st(i.k).faded).length < 2) { s.faded = true; s.wait = 0; msgs.push(`<b>${n}: in your head now.</b> It leaves the list.`); } }
      else { s.run = 0; if (s.faded) { s.faded = false; msgs.push(`${n}: back on your list.`); } }
    } else if (s.faded) { s.wait++; if (S.first.g === 0) { s.faded = false; s.run = 1; msgs.push(`${n}: back on your list after that miss.`); } }
  });
  if (!M.res[x.id]) M.done++;
  if (!M.all) ITEMS.forEach(it => { if (it.from && before < it.from && M.done >= it.from) msgs.push(`<b>New check: ${it.s.toLowerCase()}.</b>`); });
  M.res[x.id] = { ch: S.first.g, see: seeing(), k: d.k, ev: S.ev ? { g: S.ev.g, a: S.ev.a, s: S.ev.s } : null }; save(); S.msgs = msgs;
}
const arc = 151;
function gauge(v, name, val, col) { const a = (v * 300 - 60) * Math.PI / 180; return `<div class="gauge"><svg viewBox="0 0 58 58"><circle cx="29" cy="29" r="24"/><circle class="v" cx="29" cy="29" r="24" stroke-dasharray="${arc}" stroke-dashoffset="${arc}" data-o="${arc * (1 - v)}" style="stroke:${col}"/></svg><div><b>${val}</b>${name}</div></div>`; }
function openSheet() { requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('.gauge .v').forEach(c => { c.style.strokeDashoffset = c.dataset.o; }))); $('#sheetIn').scrollTop = 0; }
function verdict(u, r) {
  const x = S.x, me = S, d = diagnose(); record(d); route(); board.idle(); board.clear(); board.to(x.fen, lastOf(x));
  const see = seeing(), W = ['Missed', 'Playable', 'Good', 'Excellent'], C = ['var(--stop)', '#f2a71b', 'var(--go)', 'var(--go)'], f = S.first, left = P.some(z => !M.res[z.id]), gm = x.all[x.gm];
  const best = () => board.arrows(x.top.slice(0, 3).filter(t => x.top[0].cp - t.cp <= 150).map((t, i) => ({ u: t.u, k: i ? 'two' : 'me' })).reverse()); setTimeout(() => { if (S === me && !S.line) best(); }, 700);
  $('#sheetIn').innerHTML = `<h2>${x.title}</h2><p style="margin:0">${x.all[u].s} is ${r.rank ? `Stockfish's #${r.rank}` : 'outside the top 6'}.${S.tries > 1 ? ` Your first try, ${x.all[f.u].s}, is the one that scores.` : ''}</p>
    <div class="gauges">${see == null ? '' : gauge(see, 'Seeing', Math.round(see * 100) + '%', see === 1 ? 'var(--go)' : see >= .5 ? '#f2a71b' : 'var(--stop)')}${S.ev ? gauge(Math.max(.06, S.ev.s), 'Judging', S.ev.t, S.ev.s >= .75 ? 'var(--go)' : S.ev.s ? '#f2a71b' : 'var(--stop)') : ''}${gauge([.12, .45, .8, 1][f.g], 'Choosing', W[f.g], C[f.g])}</div>
    ${S.msgs.length ? `<div class="news">${S.msgs.join('<br>')}</div>` : ''}<p>${d.t}</p><p>${x.les}</p>
    <div class="lines">${x.top.slice(0, 3).map((t, i) => `<button type="button" class="ln" data-l="${i}" aria-label="Play the line ${t.s}"><span class="pl"></span><span><b>${t.s}</b><small>${lineText(x.fen, t.pv.slice(0, 5))}</small></span><b>${fmt(t.cp)}</b></button>`).join('')}</div>
    <h3>Why it's ${fmt(x.ev.cp)}${S.ev ? ` <small>You said ${fmt(S.ev.g)}</small>` : ''}</h3><ul class="why">${x.ev.full.map(w => `<li class="${w[0] > 0 ? 'p' : 'm'}"><span class="vh">${w[0] > 0 ? 'For you: ' : 'Against you: '}</span>${w[1]}</li>`).join('')}</ul>
    <p class="note">${x.real} (${gm.s}: ${fmt(gm.cp)}${grade(x.gm).top3 ? ', top 3' : ''})</p><p class="habit">${x.hab}</p><a target="_blank" rel="noopener" href="https://lichess.org/${x.id}${x.side === 'b' ? '/black' : ''}#${x.ply}">See the real game on Lichess</a>`;
  $('#foot').innerHTML = `<button type="button" class="btn" id="next">${left ? 'Next position' : 'See my debrief'}</button>`;
  $('#sheet').classList.remove('full'); app.classList.add('verdict'); openSheet();
  $('#next').onclick = () => { S.line = 0; if (!left) return debrief(); let i = S.i; do { i = (i + 1) % P.length; } while (M.res[P[i].id]); start(i); };
  $('#sheetIn').querySelectorAll('.ln').forEach(b => b.onclick = async () => {
    const id = S.line = (S.line || 0) + 1, ok = () => S === me && S.line === id; $('#sheet').classList.remove('full'); $('#sheetIn').querySelectorAll('.ln').forEach(z => z.classList.toggle('on', z === b)); setTimeout(() => $('#sheetIn').scrollTo({ top: b.offsetTop - $('#sheetIn').offsetTop - 6, behavior: 'smooth' }), 520);
    let fen = x.fen; board.arrows([]); board.to(fen, lastOf(x)); await wait(700);
    for (const m of x.top[+b.dataset.l].pv.slice(0, 7)) { if (!ok()) return; const mine = fen.split(' ')[1] === x.side; board.arrows([{ u: m[0], k: mine ? 'me' : 'op' }]); fen = fenAfter(fen, m[0]); board.to(fen, [m[0].slice(0, 2), m[0].slice(2, 4)]); await wait(1050); }
    await wait(1400); if (!ok()) return; b.classList.remove('on'); board.to(x.fen, lastOf(x)); S.line = 0; best();
  });
}
/* the sheet: drag or tap the handle, or just scroll */
(() => {
  const sh = $('#sheet'), g = $('#grab'), inn = $('#sheetIn'); let y = null, moved = false;
  g.addEventListener('pointerdown', e => { y = e.clientY; moved = false; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', e => { if (y == null || Math.abs(e.clientY - y) < 24) return; moved = true; sh.classList.toggle('full', e.clientY < y); y = null; });
  g.addEventListener('pointerup', () => { y = null; }); g.addEventListener('click', () => { if (!moved) sh.classList.toggle('full'); moved = false; });
  let ty = 0; inn.addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
  inn.addEventListener('touchmove', e => { const d = e.touches[0].clientY - ty; if (d < -12 && !(S && S.line)) sh.classList.add('full'); else if (d > 50 && inn.scrollTop <= 0) sh.classList.remove('full'); }, { passive: true });
  inn.addEventListener('wheel', e => { if (e.deltaY > 0) sh.classList.add('full'); }, { passive: true });
})();

/* ---------- after all ten: your flight, drawn ---------- */
function debrief() {
  const R = P.map(x => M.res[x.id]), done = R.filter(Boolean), sees = done.filter(r => r.see != null), good = done.filter(r => r.ch >= 2).length;
  const see = sees.length ? sees.reduce((a, r) => a + r.see, 0) / sees.length : null, ns = done.filter(r => r.k === 'saw').length, nc = done.filter(r => r.k === 'chose').length;
  const read = !ns && !nc ? 'No misses to explain. You are ready for harder positions.' : ns > nc ? 'Most of your misses were things you <b>did not see</b>. Slow scans will help you more than studying plans.' : nc > ns ? 'Most of your misses were things you <b>saw, then dismissed</b>. Your eyes are fine. Work on asking what they reply to each candidate.' : 'Your misses split evenly between not seeing and choosing wrong.';
  const evs = done.map(r => r.ev).filter(Boolean), clip = v => Math.max(-LIM, Math.min(LIM, v)), avg = evs.length ? evs.reduce((a, e) => a + e.g - clip(e.a), 0) / evs.length : 0, off = evs.length ? evs.reduce((a, e) => a + Math.abs(e.g - clip(e.a)), 0) / evs.length : 0;
  const bias = evs.length < 5 ? '' : `Your evaluations were off by ${(off / 100).toFixed(1)} on average. ${avg > 50 ? `You <b>overrate your side</b> by about ${(avg / 100).toFixed(1)}. Look harder for what they have.` : avg < -50 ? `You <b>underrate your side</b> by about ${(-avg / 100).toFixed(1)}. You are often better than you feel.` : 'You lean neither way, which is a good sign.'}`;
  const heads = ITEMS.filter(i => st(i.k).faded).map(i => i.s.toLowerCase()), pt = R.map((r, i) => [14 + i * 36, r ? [120, 84, 44, 16][r.ch] : 120]), col = ['#cf2f36', '#f2a71b', '#087a50', '#087a50'];
  $('#sheetIn').innerHTML = `<h2>Your flight</h2><svg id="profile" viewBox="0 0 352 150" role="img" aria-label="Move quality for each of the ten positions"><path pathLength="1" d="M${pt.map(p => p.join(' ')).join(' L')}"/>${pt.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="7.5" fill="${R[i] ? col[R[i].ch] : '#c9d9e8'}"/><text x="${p[0]}" y="147" text-anchor="middle">${i + 1}</text>`).join('')}</svg>
    <div class="gauges">${see == null ? '' : gauge(see, 'Seeing', Math.round(see * 100) + '%', 'var(--go)')}${gauge(good / done.length, 'Good first moves', `${good} of ${done.length}`, 'var(--go)')}</div><p>${read}</p>${bias ? `<p>${bias}</p>` : ''}${heads.length ? `<p>In your head now: ${list(heads)}.</p>` : ''}<p class="note">Tap the route at the top to replay any position.</p>`;
  $('#foot').innerHTML = '<button type="button" class="btn" id="re">Fly all ten again</button>'; app.classList.remove('verdict', 'cover', 'menuon'); app.classList.add('debrief'); Sky.climb(1); Sky.rush(.8); openSheet();
  $('#re').onclick = () => { M.res = {}; save(); start(0); };
}

/* ---------- menu ---------- */
function menu() {
  const m = $('#menu'), sw = (id, t, on) => `<button type="button" class="sw" role="switch" aria-checked="${on}" id="${id}"><span>${t}</span><i></i></button>`;
  m.innerHTML = `<h2>Flight log</h2><div class="legs">${P.map((x, i) => `<button type="button" data-i="${i}" class="${M.res[x.id] ? 'g' + M.res[x.id].ch : ''} ${S && S.i === i ? 'now' : ''}" aria-label="Position ${i + 1}">${i + 1}</button>`).join('')}</div>${sw('mSnd', 'Sound', M.snd)}${sw('mAll', 'All 7 checks from the start', M.all)}
    <p>You start with four checks, then judge the position on the eval bar before you move. King safety joins after 3 positions, weak pawns after 5, worst piece after 7. Get one fully right three times running and it leaves your list, then returns as a surprise test.</p><p>Add this page to your Home Screen to use the whole display.</p><button type="button" class="btn alt" id="wipe">Erase progress and start over</button><p>Positions: rated Lichess games near your level, analysed with Stockfish 18. Evaluations are in pawns, from your side. Rules: chess.js (BSD). Pieces: cburnett by Colin M.L. Burnett, CC BY-SA 3.0. <a href="coach.html">Coach's Corner</a></p>`;
  m.inert = false; app.classList.add('menuon');
  m.querySelector('.legs').onclick = e => { const b = e.target.closest('button'); if (b) { app.classList.remove('cover'); start(+b.dataset.i); } };
  $('#mSnd').onclick = e => { setSound(!M.snd); e.currentTarget.setAttribute('aria-checked', M.snd); };
  $('#mAll').onclick = e => { M.all = !M.all; save(); e.currentTarget.setAttribute('aria-checked', M.all); if (S && !Object.keys(S.scan).length && !S.tries && !app.classList.contains('cover')) S.redo = true; };
  $('#wipe').onclick = e => { const b = e.currentTarget; if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Tap again to erase'; return; } const k = { all: M.all, snd: M.snd }; M = Object.assign(blank(), k); save(); app.classList.remove('cover'); start(0); };
}
function closeMenu() { app.classList.remove('menuon'); $('#menu').inert = true; if (S && S.redo) start(S.i); }
function setSound(on) { M.snd = Sound.on = on; save(); Sound.wake(); Sound.clear(); }
$('#menuBtn').onclick = menu; $('#route').onclick = menu; $('#scrim').onclick = closeMenu; addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
addEventListener('pointerdown', () => Sound.wake(), { passive: true });
document.addEventListener('gesturestart', e => e.preventDefault()); // no pinch zoom on the board

/* ---------- opening screen ---------- */
(function hello() {
  Sky.init($('#sky')); const i = P.findIndex(x => !M.res[x.id]), n = i < 0 ? 0 : i, began = Object.keys(M.res).length;
  S = { i: n, x: P[n], plan: [], scan: {}, step: 0 }; board.load(P[n].fen, P[n].side, true); route(); $('#menu').inert = true;
  $('#hero').innerHTML = `<h1>Preflight</h1><p>Look first, then move. Ten middlegames from real games.</p><div class="end"><button type="button" class="btn" id="fly">${i < 0 ? 'See my debrief' : began ? `Continue with position ${n + 1}` : 'Take off'}</button><button type="button" class="snd" id="snd"></button></div>`;
  const lab = () => { $('#snd').textContent = M.snd ? 'Sound is on' : 'Turn sound on'; }; lab(); $('#snd').onclick = () => { setSound(!M.snd); lab(); };
  $('#fly').onclick = () => { app.classList.remove('cover'); if (i < 0) return debrief(); start(n, { fly: false }); };
})();
