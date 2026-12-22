/* =====================================================================
   PREFLIGHT: a middlegame checklist you have to prove on the board.
   SCAN (tap challenges) → COMMIT (up to 3 candidates, play one) → VERDICT.
   All answers live in preflight-data.js (Stockfish + exact board facts),
   so nothing here needs a server or a running engine.
   ===================================================================== */
import { Chess } from './vendor/chess.js';

const P = window.PREFLIGHT;
const $ = s => document.querySelector(s);
const NAME = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };
const color = s => s === 'w' ? 'White' : 'Black';
const fmt = cp => Math.abs(cp) > 5000 ? (cp > 0 ? 'mate' : '−mate') : (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

/* ---------- theme ---------- */
(() => {
  const b = $('#themebtn'), light = () => document.documentElement.getAttribute('data-theme') !== 'dark';
  const paint = () => { b.textContent = light() ? '☀️ Light' : '🌙 Dark'; }; paint();
  b.addEventListener('click', () => { const t = light() ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('dml-theme', t); } catch (e) { } paint(); });
})();

/* ---------- saved progress ---------- */
const KEY = 'dml-preflight-v1';
const blank = () => ({ v: 1, res: {}, done: 0, item: {}, all: false });
let M = blank();
try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) M = Object.assign(blank(), x); } catch (e) { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { } };

/* ---------- the checklist ---------- */
const ITEMS = [
  { k: 'checks', s: 'Checks', from: 0 }, { k: 'caps', s: 'Captures', from: 0 }, { k: 'loose', s: 'Loose', from: 0 }, { k: 'threat', s: 'Threat', from: 0 },
  { k: 'king', s: 'Kings', from: 3, soft: true }, { k: 'pawns', s: 'Pawns', from: 5 }, { k: 'worst', s: 'Worst', from: 7, soft: true }];
const st = k => M.item[k] || (M.item[k] = { run: 0, faded: false, wait: 0 });
function planItems() {
  return ITEMS.filter(i => {
    if (!M.all && M.done < i.from) return false;
    const s = st(i.k); if (!s.faded) return true;
    return s.wait >= 2;                       // surprise test every third position
  });
}

/* ---------- state + board ---------- */
let S = null, timer = null;
const board = new window.MiniBoard($('#board'), { onMove: u => S && S.onMove && S.onMove(u) });
$('#board').addEventListener('click', e => {
  if (!S || !S.onTap) return;
  const r = $('#board').getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
  if (x < 0 || y < 0 || x > 7 || y > 7) return;
  S.onTap(S.x.side === 'w' ? 'abcdefgh'[x] + (8 - y) : 'abcdefgh'[7 - x] + (y + 1));
});
const panel = $('#panel'), q = $('#q');
const toTop = () => $('#play').scrollIntoView({ behavior: 'smooth' });
const at = sq => board.map[sq];
const whose = sq => at(sq)[0] === S.x.side ? 'your' : 'their';
const pc = sq => `${whose(sq)} ${NAME[at(sq)[1]]} on ${sq}`;
const cap1 = s => s[0].toUpperCase() + s.slice(1);
function idle() { S.onTap = null; S.onMove = null; $('#board').classList.remove('tapping'); board.disable(); }
function clearBoard() { board.marks = []; board.arrows = []; board.render(); }
function fb(html, cls) { const f = $('#fb'); f.className = 'fb ' + (cls || ''); f.innerHTML = html; }

function dots() {
  $('#dots').innerHTML = P.map((x, i) => {
    const r = M.res[x.id]; return `<button type="button" data-i="${i}" class="${r ? 'p' + r.ch : ''} ${S && S.i === i ? 'now' : ''}" aria-label="Position ${i + 1}${r ? ', done' : ''}"><i></i></button>`;
  }).join('');
}
$('#dots').addEventListener('click', e => { const b = e.target.closest('button'); if (b) start(+b.dataset.i); });
function strip() {
  const steps = S.plan.map((it, i) => `<span class="${S.scan[it.k] ? S.scan[it.k].cls : i === S.step ? 'cur' : ''}">${it.s}</span>`);
  steps.push(`<span class="${S.moveCls || (S.step >= S.plan.length ? 'cur' : '')}">Move</span>`);
  $('#strip').innerHTML = steps.join('');
}

function start(i) {
  clearInterval(timer);
  const x = P[i];
  S = { i, x, plan: planItems(), step: 0, scan: {}, cands: [], tries: 0 };
  board.marks = []; board.arrows = []; board.disable();
  board.setOrientation(x.side); board.setFen(x.fen, [x.last.slice(0, 2), x.last.slice(2, 4)]);
  $('#who').textContent = `${i + 1}. You're ${color(x.side)}`;
  const n = Math.floor((x.ply - 1) / 2) + 1;
  $('#lastmv').textContent = `They played ${n}${x.side === 'w' ? '…' : '.'}${x.hist[x.hist.length - 1]}`;
  dots(); ask();
}

/* ---------- step 1: SCAN ---------- */
function ask() {
  strip(); clearBoard();
  const it = S.plan[S.step]; if (!it) return commit();
  ({ checks: askChecks, caps: askCaps, loose: askLoose, threat: askThreat, king: askKing, pawns: askPawns, worst: askWorst })[it.k]();
}
function frame(title, text, sub, buttons) {
  const it = S.plan[S.step], back = it && st(it.k).faded ? '<p class="sub"><b>Surprise test.</b> You had this one in your head. Still there?</p>' : '';
  q.innerHTML = `${back}<h2>${title}</h2><p>${text}</p>${sub ? `<p class="sub">${sub}</p>` : ''}`;
  panel.innerHTML = `<div class="fb" id="fb"></div><div class="row" id="btns">${buttons}</div>`;
}
/* record a scan result; score is 0…1, soft items don't count */
function settle(k, score, soft) {
  S.scan[k] = { score, soft: !!soft, cls: soft || score === 1 ? 'ok' : score >= 0.5 ? 'part' : 'miss' };
  idle(); strip();
  $('#btns').innerHTML = `<button type="button" class="main" id="go">${S.step + 1 < S.plan.length ? 'Next check' : 'Choose my move'}</button>`;
  $('#go').onclick = () => { S.step++; ask(); if (innerWidth < 820) toTop(); };
}

/* A "tap them all" challenge with instant feedback on every tap. */
function tapAll(k, { title, text, sub, answer, why, none, reveal, right }) {
  const hit = new Set(), bad = new Set();
  frame(title, text, sub, '<button type="button" class="main" id="fin">None here</button>');
  $('#board').classList.add('tapping');
  const paint = () => { board.setMarks([...hit].map(sq => ({ sq, cls: 'good' })).concat([...bad].map(sq => ({ sq, cls: 'bad' })))); };
  S.onTap = sq => {
    if (hit.has(sq) || bad.has(sq)) return;
    if (!at(sq)) { fb('Tap a piece, not an empty square.'); return; }
    if (answer.includes(sq)) { hit.add(sq); fb(`<b>Yes.</b> ${right(sq)}`, 'g'); }
    else { bad.add(sq); fb(`<b>No.</b> ${why(sq)}`, 'r'); }
    $('#fin').textContent = "That's all of them"; paint();
  };
  $('#fin').onclick = () => {
    const miss = answer.filter(s => !hit.has(s));
    const score = answer.length ? hit.size / (answer.length + bad.size) : bad.size ? 0 : 1;
    board.marks = [...hit].map(sq => ({ sq, cls: 'good' })).concat([...bad].map(sq => ({ sq, cls: 'bad' })), miss.map(sq => ({ sq, cls: 'hint' })));
    board.arrows = (reveal && reveal()) || [];
    board.render();
    if (!answer.length) fb(bad.size ? `<b>There were none.</b> ${none}` : `<b>Right, none.</b> ${none}`, bad.size ? 'r' : 'g');
    else if (!miss.length) fb(bad.size ? `<b>You found all ${answer.length}</b>, with ${bad.size} false alarm${bad.size > 1 ? 's' : ''}.` : `<b>Clean.</b> All ${answer.length} found.`, 'g');
    else fb(`<b>You missed ${miss.length}:</b> ${list(miss.map(pc))}.`, 'r');
    settle(k, score);
  };
}

function askChecks() {
  const x = S.x, all = [...x.checks.me, ...x.checks.opp], ans = [...new Set(all.map(c => c[0].slice(0, 2)))];
  tapAll('checks', {
    title: 'Checks', text: 'Tap every piece that could give check, <b>yours and theirs</b>.', sub: "For theirs, pretend it's their turn.",
    answer: ans, none: 'Neither side has a check.',
    right: sq => `${cap1(pc(sq))}: ${list(all.filter(c => c[0].slice(0, 2) === sq).map(c => c[1]))}.`,
    why: sq => `${cap1(pc(sq))} has no legal check.`,
    reveal: () => x.checks.me.map(c => ({ u: c[0], k: 'c' })).concat(x.checks.opp.map(c => ({ u: c[0], k: 'b' })))
  });
}
function askCaps() {
  const x = S.x, ans = Object.keys(x.caps).filter(s => x.caps[s][2] > 0);
  const net = sq => { const n = x.caps[sq][2]; return n === 0 ? 'comes out even' : `costs you ${-n} point${n === -1 ? '' : 's'}`; };
  tapAll('caps', {
    title: 'Captures', text: 'Tap every enemy piece or pawn you could take <b>and come out ahead</b>.', sub: 'Count only the trades on that one square. Queen 9, rook 5, bishop and knight 3, pawn 1.',
    answer: ans, none: 'Every capture is even or loses material on that square.',
    right: sq => `${x.caps[sq][1]} gains ${x.caps[sq][2]} on that square.`,
    why: sq => at(sq)[0] === x.side ? "That's your own piece." : x.caps[sq] ? `${x.caps[sq][1]} ${net(sq)} after they take back.` : `Nothing of yours can take on ${sq}.`,
    reveal: () => ans.map(s => ({ u: x.caps[s][0], k: 'c' }))
  });
}
function askLoose() {
  const x = S.x;
  tapAll('loose', {
    title: 'Loose pieces', text: 'Tap every piece with <b>no defender</b>, yours and theirs.', sub: "Pawns and kings don't count.",
    answer: x.loose, none: 'Everything is protected.',
    right: sq => `Nothing protects ${pc(sq)}.`,
    why: sq => { const t = at(sq)[1]; if (t === 'P' || t === 'K') return "Pawns and kings don't count here."; const d = x.def_[sq]; return `${cap1(pc(sq))} is protected by the ${NAME[at(d[0])[1]]} on ${d[0]}.`; }
  });
}
function askThreat() {
  const x = S.x, T = x.thr;
  frame('Their threat', `Suppose you pass. <b>Make the move ${color(x.side === 'w' ? 'b' : 'w')} would play</b> to hurt you.`, 'It counts if it wins about a pawn or more.', '<button type="button" class="main" id="nothing">Nothing serious</button>');
  const show = (ok, lead) => {
    if (T.u) board.setArrows([{ u: T.u, k: 'b' }]);
    fb(`<b>${lead}</b> ${T.note}`, ok ? 'g' : 'r'); settle('threat', ok ? 1 : 0);
  };
  $('#nothing').onclick = () => show(!T.sq.length, T.sq.length ? 'There is one.' : 'Right.');
  board.enable(x.opp);
  S.onMove = u => { const ok = T.sq.includes(u.slice(2, 4)); show(ok, ok ? 'You saw it.' : T.sq.length ? 'Not that one.' : 'That one is harmless.'); };
}
function askKing() {
  const x = S.x, k = x.king;
  frame('King safety', "Whose king is easier to attack?", 'A judgement call. No points either way.', '<button type="button" data-v="me">Mine</button><button type="button" data-v="opp">Theirs</button><button type="button" data-v="eq">About equal</button>');
  const risk = s => s.att.length * 1.5 + (3 - Math.min(3, s.shield)) + s.open.length;
  const facts = (s, w) => `<b>${w} (${s.sq}):</b> ${s.shield} pawn${s.shield === 1 ? '' : 's'} in front, ${s.att.length ? `eyed by ${list(s.att.map(q => NAME[at(q)[1]] + ' ' + q))}` : 'no enemy pieces aimed at it'}${s.open.length ? `, missing a pawn on the ${list(s.open)}-file` : ''}.`;
  $('#btns').onclick = e => {
    const v = e.target.dataset && e.target.dataset.v; if (!v) return; $('#btns').onclick = null;
    const d = risk(k.me) - risk(k.opp), my = k.read || (Math.abs(d) < 1 ? 'eq' : d > 0 ? 'me' : 'opp'), T = { me: 'yours is shakier', opp: 'theirs is shakier', eq: "it's about even" };
    board.setMarks([{ sq: k.me.sq, cls: 'hint' }, { sq: k.opp.sq, cls: 'mark' }]);
    fb(`${v === my ? 'Same read as mine' : 'I read it differently'}: ${T[my]}.<br>${facts(k.me, 'Yours')}<br>${facts(k.opp, 'Theirs')}`);
    settle('king', 1, true);
  };
}
function askPawns() {
  const x = S.x;
  tapAll('pawns', {
    title: 'Weak pawns', text: 'Tap every <b>isolated pawn</b>, yours and theirs.', sub: 'Isolated: no pawn of the same colour on the files beside it.',
    answer: x.iso, none: 'Every pawn has a neighbour.',
    right: sq => `No neighbour can ever protect ${sq}.`,
    why: sq => at(sq)[1] !== 'P' ? "That's not a pawn." : `The pawn on ${sq} has a neighbour beside it.`
  });
  const f = $('#fin').onclick;
  $('#fin').onclick = () => {
    f(); const more = [];
    if (x.open.length) more.push(`Open file${x.open.length > 1 ? 's' : ''} for rooks: ${list(x.open)}.`);
    if (x.half.length) more.push(`Half-open for you: ${list(x.half)}.`);
    if (x.passed.length) more.push(`Passed pawn${x.passed.length > 1 ? 's' : ''}: ${list(x.passed)}.`);
    if (more.length) $('#fb').innerHTML += '<br>' + more.join(' ');
  };
}
function askWorst() {
  const x = S.x, order = Object.entries(x.mob).sort((a, b) => a[1] - b[1]), low = order[0][1];
  frame('Your worst piece', 'Tap <b>your piece that does the least</b>.', 'A judgement call. No points either way.', '');
  $('#board').classList.add('tapping');
  S.onTap = sq => {
    if (!(sq in x.mob)) { fb('Tap one of your own knights, bishops, rooks or queen.'); return; }
    const same = x.mob[sq] === low, worst = order.filter(o => o[1] === low).map(o => o[0]);
    board.setMarks([{ sq, cls: 'good' }].concat(worst.filter(w => w !== sq).map(w => ({ sq: w, cls: 'hint' }))));
    fb(`${cap1(pc(sq))} has ${x.mob[sq]} safe square${x.mob[sq] === 1 ? '' : 's'}. ${same ? 'By that count, nothing of yours is more stuck.' : `By that count, ${list(worst.map(pc))} ${worst.length > 1 ? 'are' : 'is'} worse, with ${low}.`} Squares aren't everything, so trust your eye too.`);
    settle('worst', 1, true);
  };
}

/* ---------- step 2: COMMIT ---------- */
function commit() {
  S.step = S.plan.length; strip(); idle(); drawCands();
  const legal = Object.keys(S.x.all);
  const arm = () => { board.enable(legal); S.onMove = u => { if (!S.cands.includes(u)) { if (S.cands.length >= 3) { fb('Three is the limit. Remove one first.', 'r'); return; } S.cands.push(u); } drawCands(); }; };
  arm();
}
function drawCands() {
  const x = S.x;
  q.innerHTML = `<h2>${S.tries ? 'One more try' : 'Your move'}</h2><p>Make up to 3 candidate moves on the board. Nothing is final until you press Play.</p>`;
  panel.innerHTML = `<div class="fb" id="fb">${S.cands.length > 1 ? 'Now compare. What would they reply to each?' : ''}</div><div>${S.cands.map(u => `<div class="cand"><b>${x.all[u].s}</b><button type="button" data-x="${u}" aria-label="Remove ${x.all[u].s}">✕</button><button type="button" class="main" data-p="${u}">Play</button></div>`).join('')}</div>`;
  board.setArrows(S.cands.map(u => ({ u, k: 'a' })));
  panel.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { S.cands = S.cands.filter(c => c !== b.dataset.x); drawCands(); });
  panel.querySelectorAll('[data-p]').forEach(b => b.onclick = () => playMove(b.dataset.p));
}
/* 3 = best or as good · 2 = top 3 or close · 1 = playable, clear step down · 0 = goes wrong */
function grade(u) {
  const x = S.x, loss = x.top[0].cp - x.all[u].cp, rank = x.top.findIndex(t => t.u === u) + 1, top3 = rank > 0 && rank <= 3;
  const g = rank === 1 || loss <= 30 ? 3 : (top3 && loss <= 150) || loss <= 60 ? 2 : top3 || loss <= 120 ? 1 : 0;
  return { g, loss, rank, top3 };
}
const fenAfter = (fen, u) => { const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); return c.fen(); };

function playMove(u) {
  idle(); board.arrows = []; S.tries++;
  const x = S.x, r = grade(u), me = S;
  if (S.tries === 1) { S.first = Object.assign({ u }, r); S.firstCands = S.cands.slice(); }
  S.moveCls = r.g >= 2 ? 'ok' : r.g ? 'part' : 'miss'; strip();
  panel.innerHTML = ''; q.innerHTML = '';
  board.play(u, fenAfter(x.fen, u), () => {
    if (S !== me) return;
    if (r.g >= 2 || S.tries >= 2) return verdict(u, r);
    const rep = x.all[u].pv[1];
    if (rep) board.setArrows([{ u: rep[0], k: 'b' }]);
    panel.innerHTML = `<h2>${r.g ? 'Playable, but you had better' : 'That one hurts'}</h2>
      <p><b>${x.all[u].s}</b> gives up about ${(r.loss / 100).toFixed(1)} pawns' worth compared with the best move.${rep ? ` Their best answer is <b>${rep[1]}</b>.` : ''}</p>
      <div class="row"><button type="button" class="main" id="again">Try once more</button><button type="button" id="show">Show me</button></div>`;
    $('#again').onclick = () => { S.cands = []; S.moveCls = ''; board.setFen(x.fen, [x.last.slice(0, 2), x.last.slice(2, 4)]); commit(); };
    $('#show').onclick = () => verdict(u, r);
  });
}

/* ---------- step 3: VERDICT ---------- */
function seeing() { const a = Object.values(S.scan).filter(s => !s.soft); return a.length ? a.reduce((t, s) => t + s.score, 0) / a.length : null; }
const CLUE = { caps: 'the captures', loose: 'the loose pieces', threat: 'their threat', king: 'the king', checks: 'the checks' };
function diagnose() {
  const x = S.x, f = S.first, c = S.scan[x.clue], b3 = x.top.slice(0, 3).map(t => t.u);
  if (f.g >= 2) return { k: 'ok', t: S.firstCands.length > 1 ? 'You compared options and picked a good one.' : 'Good move, first try. Next time, name a second candidate before you play it.' };
  if (S.firstCands.some(u => u !== f.u && b3.includes(u) && grade(u).g >= 2)) return { k: 'chose', t: 'A good move <b>was on your shortlist</b>, and you picked the other one. You saw it. The comparison let you down.' };
  if (c && !c.soft && c.score < 1) return { k: 'saw', t: `The clue was in ${CLUE[x.clue]}, and that check wasn't clean. This was a <b>seeing</b> miss.` };
  return { k: 'chose', t: `Your scan caught ${c && !c.soft ? CLUE[x.clue] : 'the main facts'}, but the move didn't use it. This was a <b>choosing</b> miss.` };
}
function lineText(fen, pv) {
  const p = fen.split(' '); let n = +p[5], w = p[1] === 'w', o = [];
  pv.forEach((m, i) => { o.push(w ? `${n}.${m[1]}` : i ? m[1] : `${n}…${m[1]}`); if (!w) n++; w = !w; }); return o.join(' ');
}
function record(d) {
  if (S.saved) return; S.saved = true;
  const x = S.x, fresh = !M.res[x.id], msgs = [];
  ITEMS.forEach(it => {
    if (it.soft) return;
    const s = st(it.k), r = S.scan[it.k];
    if (r) {
      if (r.score === 1) { s.run++; if (s.faded) { s.wait = 0; msgs.push(`${it.s} passed its surprise test.`); } else if (s.run >= 3 && ITEMS.filter(i => st(i.k).faded).length < 2) { s.faded = true; s.wait = 0; msgs.push(`<b>${it.s} is in your head now.</b> It leaves the list.`); } }
      else { s.run = 0; if (s.faded) { s.faded = false; msgs.push(`${it.s} is back on your list.`); } }
    } else if (s.faded) {
      s.wait++;
      if (S.first.g === 0) { s.faded = false; s.run = 1; msgs.push(`That was a big miss, so ${it.s} is back on your list.`); }
    }
  });
  const before = M.done;
  if (fresh) M.done++;
  if (!M.all) ITEMS.forEach(it => { if (it.from && before < it.from && M.done >= it.from) msgs.push(`<b>New check unlocked: ${{ king: 'king safety', pawns: 'weak pawns', worst: 'your worst piece' }[it.k]}.</b>`); });
  M.res[x.id] = { ch: S.first.g, see: seeing(), k: d.k };
  save(); S.msgs = msgs;
}
function verdict(u, r) {
  const x = S.x, d = diagnose(); record(d); dots();
  q.innerHTML = '';
  const see = seeing(), W = ['Missed', 'Playable', 'Good', 'Excellent'];
  const home = () => { clearInterval(timer); board.arrows = x.top.slice(0, 3).filter(t => x.top[0].cp - t.cp <= 150).map((t, i) => ({ u: t.u, k: ['c', 'a', 'd'][i] })); board.setFen(x.fen, [x.last.slice(0, 2), x.last.slice(2, 4)]); };
  home();
  const rank = r.rank ? `Stockfish's #${r.rank}` : 'outside the top 6';
  const second = S.tries > 1 ? ` Your first try was ${x.all[S.first.u].s}, and that's the one that scores.` : '';
  const left = P.filter(q => !M.res[q.id]).length;
  const gm = x.all[x.gm], g = grade(x.gm);
  panel.innerHTML = `<h2>${x.title}</h2>
    <p><b>${x.all[u].s}</b> is ${rank}.${second}</p>
    <div class="scores"><div><b>${see == null ? '–' : Math.round(see * 100) + '%'}</b>Seeing</div><div><b>${W[S.first.g]}</b>Choosing</div></div>
    <p>${d.t}</p><p>${x.les}</p>
    <table class="top"><tbody>${x.top.slice(0, 3).map((t, i) => `<tr><td>${i + 1}</td><td>${t.s}</td><td>${lineText(x.fen, t.pv.slice(0, 5))}</td><td>${fmt(t.cp)}</td></tr>`).join('')}</tbody></table>
    <p class="sub">${x.real} <span style="white-space:nowrap">(${gm.s}: ${fmt(gm.cp)}${g.top3 ? ', top 3' : ''})</span></p>
    <p class="habit">${x.hab}</p>
    ${S.msgs.map(m => `<p class="sub">${m}</p>`).join('')}
    <div class="row"><button type="button" class="main" id="next">${left ? 'Next position' : 'See my debrief'}</button><button type="button" id="line">Watch the best line</button><a class="b" target="_blank" rel="noopener" href="https://lichess.org/${x.id}${x.side === 'b' ? '/black' : ''}#${x.ply}">Real game ↗</a></div>`;
  $('#next').onclick = () => { if (!P.some(q => !M.res[q.id])) return debrief(); let i = S.i; do { i = (i + 1) % P.length; } while (M.res[P[i].id]); start(i); toTop(); };
  $('#line').onclick = () => {
    clearInterval(timer); board.arrows = []; let fen = x.fen, i = 0; const pv = x.top[0].pv, me = S; board.setFen(fen, null);
    toTop();
    timer = setInterval(() => {
      if (S !== me) return clearInterval(timer);
      if (i >= pv.length) { clearInterval(timer); timer = setTimeout(() => { if (S === me) home(); }, 1800); return; }
      const m = pv[i++][0]; fen = fenAfter(fen, m); board.play(m, fen);
    }, 1150);
  };
}

/* ---------- after all ten ---------- */
function debrief() {
  clearInterval(timer);
  q.innerHTML = '';
  const R = P.map(x => M.res[x.id]).filter(Boolean), sees = R.filter(r => r.see != null), good = R.filter(r => r.ch >= 2).length;
  const see = sees.length ? Math.round(100 * sees.reduce((a, r) => a + r.see, 0) / sees.length) : null;
  const ns = R.filter(r => r.k === 'saw').length, nc = R.filter(r => r.k === 'chose').length;
  const read = !ns && !nc ? 'No misses to explain. You are ready for harder positions.' : ns > nc ? 'Most of your misses were things you <b>did not see</b>. Slow scans will help you more than studying plans.' : nc > ns ? 'Most of your misses were things you <b>saw, then dismissed</b>. Your eyes are fine. Work on asking what they reply to each candidate.' : 'Your misses split evenly between not seeing and choosing wrong.';
  const inHead = ITEMS.filter(i => st(i.k).faded).map(i => i.s.toLowerCase());
  panel.innerHTML = `<h2>Debrief</h2><div class="scores"><div><b>${see == null ? '–' : see + '%'}</b>Seeing</div><div><b>${good} of ${R.length}</b>Good moves, first try</div></div>
    <p>${read}</p>${inHead.length ? `<p>In your head now: ${list(inHead)}.</p>` : ''}
    <p class="sub">Tap any bar at the top to replay that position.</p><div class="row"><button type="button" class="main" id="re">Fly all ten again</button></div>`;
  $('#re').onclick = () => { M.res = {}; save(); start(0); toTop(); };
}

/* ---------- options ---------- */
$('#optAll').checked = M.all;
$('#optAll').addEventListener('change', e => { M.all = e.target.checked; save(); if (S && !Object.keys(S.scan).length && !S.tries) start(S.i); });
$('#wipe').addEventListener('click', e => {
  const b = e.currentTarget;
  if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Tap again to erase progress'; setTimeout(() => { delete b.dataset.arm; b.textContent = 'Start over'; }, 3000); return; }
  delete b.dataset.arm; b.textContent = 'Start over'; const all = M.all; M = blank(); M.all = all; save(); start(0); toTop();
});

const first = P.findIndex(x => !M.res[x.id]);
start(first < 0 ? 0 : first);
if (first < 0) debrief();
