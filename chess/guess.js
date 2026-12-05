/* =====================================================================
   GUESS THE MOVE
   Stockfish 18 (lite, single-threaded WASM) runs in a Web Worker right
   here in the page: no server, no special headers, works on iPhone
   Safari. For every move you guess, Stockfish looks at the position with
   MultiPV 5 and tells you where your move ranks: #1 … #5, or outside the
   top five, in which case each of the top five is explained.
   ===================================================================== */
import { Chess } from './vendor/chess.js';

const $ = s => document.querySelector(s);
const GAMES = window.GUESS_GAMES;
const KEY = 'dml-guess-v1';
const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const POINTS = [0, 5, 4, 3, 2, 1];          // index = Stockfish rank
const ARROW = ['', 'c', 'a', 'd', 'e', 'e']; // arrow colour per rank

/* ---------- theme (same switch as the other chess pages) ---------- */
(function () {
  const b = $('#themebtn'); if (!b) return;
  const light = () => document.documentElement.getAttribute('data-theme') === 'light';
  const paint = () => { b.textContent = light() ? '🌙 Dark' : '☀️ Light'; };
  b.addEventListener('click', () => { const t = light() ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('dml-theme', t); } catch (e) { } paint(); });
  paint();
})();

/* ---------- saved bests ---------- */
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { } };
const prefs = Object.assign({ think: 2500 }, saved.prefs || {});

/* =================================================================
   ENGINE: one Stockfish worker, one job at a time, MultiPV aware
   ================================================================= */
const Engine = {
  w: null, ready: false, failed: false, q: [], cur: null,
  setStatus(txt, cls) { const el = $('#engStat'); if (el) { el.textContent = txt; el.className = 'eng ' + (cls || ''); } },
  start() {
    if (this.w || this.failed) return;
    this.setStatus('Stockfish: loading…', 'load');
    try {
      if (typeof WebAssembly !== 'object') throw new Error('no wasm');
      this.w = new Worker('vendor/stockfish-18-lite-single.js');
    } catch (e) { this.fail(); return; }
    this.w.onmessage = e => this.line(String(e.data));
    this.w.onerror = () => this.fail();
    this.send('uci'); this.send('setoption name Hash value 32'); this.send('isready');
    this.bootTimer = setTimeout(() => { if (!this.ready) this.fail(); }, 60000);
  },
  fail() {
    this.failed = true; this.ready = false;
    this.setStatus('Stockfish could not start', 'bad');
    this.q.splice(0).forEach(j => j.reject(new Error('engine')));
    if (this.cur) { this.cur.reject(new Error('engine')); this.cur = null; }
  },
  send(c) { this.w && this.w.postMessage(c); },
  line(s) {
    if (s === 'readyok' && !this.ready) { this.ready = true; clearTimeout(this.bootTimer); this.setStatus('Stockfish 18 ready', 'ok'); this.pump(); return; }
    const j = this.cur; if (!j) return;
    if (s.startsWith('info') && s.includes(' pv ') && s.includes(' score ') && !s.includes('bound')) {
      const mpv = +(s.match(/ multipv (\d+)/) || [0, 1])[1];
      const sc = s.match(/ score (cp|mate) (-?\d+)/), dp = +(s.match(/ depth (\d+)/) || [0, 0])[1];
      const pv = s.split(' pv ')[1].trim().split(' ');
      // Stockfish prints multipv 1…N as one batch per iteration. Keep the
      // latest batch in which every line was searched to the same depth.
      if (mpv === 1) { j.batch = []; }
      if (!j.batch) j.batch = [];
      j.batch[mpv - 1] = { rank: mpv, uci: pv[0], pv, score: { type: sc[1], v: +sc[2] }, depth: dp };
      const need = Math.min(j.multipv, j.legal || j.multipv), b = j.batch;
      if (b.length >= need && b.slice(0, need).every(l => l && l.depth === b[0].depth)) j.good = b.slice(0, need);
      if (!j.anyBatch || mpv === 1) j.anyBatch = b;
      if (mpv === 1) j.onInfo && j.onInfo(dp);
    } else if (s.startsWith('bestmove')) {
      clearTimeout(j.timer);
      this.cur = null;
      if (!this.failed) this.setStatus('Stockfish 18 ready', 'ok');
      let lines = (j.good || (j.anyBatch || []).filter(Boolean)).map(l => Object.assign({}, l));
      lines.sort((a, b) => cpOf(b.score) - cpOf(a.score));
      lines.forEach((l, i) => { l.rank = i + 1; });
      j.depth = lines.length ? lines[0].depth : 0;
      j.resolve({ lines, depth: j.depth });
      this.pump();
    }
  },
  /* opts: { ms, multipv, searchmoves, onInfo } */
  analyse(fen, opts) {
    return new Promise((resolve, reject) => {
      this.start();
      if (this.failed) { reject(new Error('engine')); return; }
      this.q.push(Object.assign({ fen, ms: 2000, multipv: 5, legal: new Chess(fen).moves().length, resolve, reject }, opts));
      this.pump();
    });
  },
  pump() {
    if (!this.ready || this.cur || !this.q.length) return;
    const j = this.cur = this.q.shift();
    this.setStatus('Stockfish thinking…', 'busy');
    this.send('setoption name MultiPV value ' + j.multipv);
    this.send('position fen ' + j.fen);
    this.send('go movetime ' + j.ms + (j.searchmoves ? ' searchmoves ' + j.searchmoves.join(' ') : ''));
    j.timer = setTimeout(() => this.send('stop'), j.ms + 6000);
  },
  cancelAll() {
    this.q.splice(0).forEach(j => j.reject(new Error('cancelled')));
    if (this.cur) { this.cur.cancelled = true; this.send('stop'); }
  }
};

/* =================================================================
   CHESS HELPERS
   ================================================================= */
function parsePgn(pgn) { return pgn.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/).filter(Boolean); }
function uciOf(m) { return m.from + m.to + (m.promotion || ''); }
function toMove(uci) { return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }; }
function legalUci(fen) { return new Chess(fen).moves({ verbose: true }).map(uciOf); }
function sanOf(fen, uci) { try { return new Chess(fen).move(toMove(uci)).san; } catch (e) { return uci; } }
function moveLabel(fen, san) {
  const p = fen.split(' '), n = p[5], white = p[1] === 'w';
  return white ? n + '.' + san : n + '…' + san;
}
function pvSan(fen, pv, max) {
  const c = new Chess(fen), out = [];
  for (let i = 0; i < Math.min(pv.length, max); i++) {
    const p = c.fen().split(' '), n = p[5], white = p[1] === 'w';
    let m; try { m = c.move(toMove(pv[i])); } catch (e) { break; }
    out.push((white ? n + '.' : (i === 0 ? n + '…' : '')) + m.san);
  }
  return out.join(' ');
}
function cpOf(sc) { return sc.type === 'mate' ? (sc.v > 0 ? 100000 - sc.v * 100 : -100000 - sc.v * 100) : sc.v; }
function fmtScore(sc) {
  if (sc.type === 'mate') return (sc.v > 0 ? '+M' : '−M') + Math.abs(sc.v);
  const v = sc.v / 100;
  return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
}
function gapText(best, sc) {
  if (best.type === 'mate' && sc.type !== 'mate') return 'misses a forced mate';
  const d = (cpOf(best) - cpOf(sc)) / 100;
  if (d <= 0.05) return 'as good as the best move';
  if (d < 0.3) return 'almost as good (' + d.toFixed(2) + ' behind)';
  if (d < 1) return d.toFixed(2) + ' pawns behind the best';
  return d > 50 ? 'loses decisively' : d.toFixed(1) + ' pawns behind the best';
}

/* Plain-language reasons for a move, worked out from the position. */
function reasons(fen, uci, line) {
  const c = new Chess(fen), me = c.turn(), them = me === 'w' ? 'b' : 'w';
  const out = [];
  let mv; try { mv = c.move(toMove(uci)); } catch (e) { return out; }
  const pc = NAMES[mv.piece];
  const wasAttacked = new Chess(fen).attackers(mv.from, them).length > 0;
  if (mv.flags.includes('k') || mv.flags.includes('q')) out.push('Castles: the king tucks away and the rook joins the game.');
  if (mv.captured) {
    const cap = NAMES[mv.captured];
    out.push(VAL[mv.captured] > VAL[mv.piece] ? `Wins material: the ${pc} takes a ${cap} on ${mv.to}.` : `Captures the ${cap} on ${mv.to}.`);
  }
  if (mv.promotion) out.push(`Promotes to a ${NAMES[mv.promotion]}.`);
  if (c.isCheckmate()) out.push('Checkmate!');
  else if (c.inCheck()) out.push('Gives check, so the reply is forced.');
  if (line && line.score.type === 'mate' && line.score.v > 0) out.push(`Stockfish sees a forced mate in ${line.score.v}.`);
  const homeRank = me === 'w' ? '1' : '8';
  if ((mv.piece === 'n' || mv.piece === 'b') && mv.from[1] === homeRank) out.push(`Develops the ${pc}.`);
  if (mv.piece === 'p' && !mv.captured) {
    const dir = me === 'w' ? 1 : -1, f = mv.to.charCodeAt(0), r = +mv.to[1] + dir;
    const hits = [-1, 1].map(d => String.fromCharCode(f + d) + r).filter(s => { const p = c.get(s); return p && p.color === them && p.type === 'p'; });
    if (hits.length) out.push(`Pawn lever: strikes at the pawn on ${hits.join(' and ')}, to open lines.`);
    else out.push('Gains space with a pawn push.');
  }
  // what the moved piece now hits
  if (!c.isCheckmate()) {
    const targets = [];
    c.board().forEach(row => row.forEach(sq => {
      if (!sq || sq.color !== them || sq.type === 'k') return;
      if (!c.attackers(sq.square, me).includes(mv.to)) return;
      const defended = c.attackers(sq.square, them).length > 0;
      if (!defended || VAL[sq.type] > VAL[mv.piece]) targets.push(`${NAMES[sq.type]} on ${sq.square}${defended ? '' : ' (undefended)'}`);
    }));
    if (targets.length) out.push('Attacks the ' + targets.join(' and the ') + '.');
  }
  if (wasAttacked && !mv.captured && c.attackers(mv.to, them).length === 0) out.push(`Takes the ${pc} out of danger.`);
  if (!out.length) out.push(`A quiet improving move: the ${pc} goes from ${mv.from} to a better square on ${mv.to}.`);
  return out;
}

/* =================================================================
   GAME STATE
   ================================================================= */
const S = {
  g: null, side: 'b', sans: [], ucis: [], fens: [], idx: 0, start: 0,
  score: 0, max: 0, guesses: 0, top1: 0, top5: 0, matched: 0,
  phase: 'idle', analysis: null, token: 0
};
let board;

function buildGame(g) {
  const c = new Chess(), sans = parsePgn(g.pgn), ucis = [], fens = [c.fen()];
  sans.forEach(s => { const m = c.move(s); ucis.push(uciOf(m)); fens.push(c.fen()); });
  return { sans, ucis, fens };
}
const sideToMove = i => (i % 2 === 0 ? 'w' : 'b');
const playerName = (g, s) => (s === 'w' ? g.white : g.black).split(' ').slice(-1)[0];

function renderDoors() {
  $('#doors').innerHTML = GAMES.map(g => {
    const best = saved[g.id] && saved[g.id].best;
    return `<button type="button" class="door" data-id="${g.id}"><span class="fam">${g.emoji} ${g.family}</span><b>${g.white.split(' ').slice(-1)[0]} – ${g.black.split(' ').slice(-1)[0]}</b><small>${g.event} ${g.year}</small>${best != null ? `<i class="bestbadge">best ${best}%</i>` : ''}</button>`;
  }).join('');
  document.querySelectorAll('.door').forEach(b => b.addEventListener('click', () => load(b.dataset.id)));
  markDoor();
}
function markDoor() { document.querySelectorAll('.door').forEach(b => b.classList.toggle('on', S.g && b.dataset.id === S.g.id)); }

function load(id, side, startMove) {
  const g = GAMES.find(x => x.id === id) || GAMES[0];
  Engine.cancelAll(); S.token++;
  S.g = g; S.side = side || g.side;
  Object.assign(S, buildGame(g));
  const sm = startMove != null ? startMove : +($('#startSel').value || 1);
  S.start = Math.min(Math.max(0, (sm - 1) * 2), S.sans.length - 1);
  S.idx = S.start; S.score = 0; S.max = 0; S.guesses = 0; S.top1 = 0; S.top5 = 0; S.matched = 0;
  S.analysis = null;
  board.setOrientation(S.side);
  board.setArrows([]); board.setMarks([]);
  board.setFen(S.fens[S.idx], S.idx > 0 ? [S.ucis[S.idx - 1].slice(0, 2), S.ucis[S.idx - 1].slice(2, 4)] : null);
  $('#gTitle').textContent = g.title;
  $('#gSrc').textContent = `${g.white} – ${g.black} · ${g.event} ${g.year} · ${g.result}`;
  $('#gIntro').innerHTML = g.intro;
  $('#sideBtns').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.s === S.side));
  $('#sideBtns').querySelector('[data-s="w"]').textContent = '♔ ' + playerName(g, 'w');
  $('#sideBtns').querySelector('[data-s="b"]').textContent = '♚ ' + playerName(g, 'b');
  $('#noteBox').innerHTML = ''; $('#noteBox').hidden = true;
  $('#result').innerHTML = '';
  markDoor(); renderMoves(); renderScore();
  try { history.replaceState(null, '', '#' + g.id); } catch (e) { }
  advance();
}

/* Play game moves until it's the guesser's turn. */
function advance() {
  const tok = S.token;
  if (S.idx >= S.sans.length) { finish(); return; }
  if (sideToMove(S.idx) !== S.side) {
    setStatus(`${playerName(S.g, sideToMove(S.idx))} is moving…`, '');
    setButtons({});
    setTimeout(() => {
      if (tok !== S.token) return;
      playGameMove(() => { if (tok === S.token) advance(); });
    }, 450);
    return;
  }
  askGuess();
}

function playGameMove(done) {
  const i = S.idx;
  board.setArrows([]);
  board.play(S.ucis[i], S.fens[i + 1], () => {
    S.idx = i + 1;
    renderMoves();
    showNote(i);
    done && done();
  });
}

function showNote(i) {
  const n = S.g.notes && S.g.notes[i];
  if (!n) return;
  const box = $('#noteBox');
  box.innerHTML = '<span class="tag">📖 Story</span> ' + n;
  box.hidden = false;
  box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
}

function askGuess() {
  const fen = S.fens[S.idx], tok = S.token;
  S.phase = 'guess';
  $('#result').innerHTML = '';
  const who = playerName(S.g, S.side);
  setStatus(`<b>Your move.</b> What did ${who} play here? Tap a piece, then a square.`, '');
  setButtons({ reveal: true });
  board.enable(legalUci(fen));
  // Start thinking right away, while you think.
  S.analysis = Engine.analyse(fen, { ms: prefs.think, multipv: 5, onInfo: d => { if (tok === S.token && S.phase === 'wait') $('#depth').textContent = 'depth ' + d; } })
    .catch(e => { if (e.message === 'cancelled') return null; throw e; });
}

async function onGuess(uci) {
  if (S.phase !== 'guess') return;
  const tok = S.token, fen = S.fens[S.idx];
  S.phase = 'wait';
  board.disable();
  const san = sanOf(fen, uci);
  board.setArrows([{ u: uci, k: 'b' }]);
  setStatus(`You played <b>${moveLabel(fen, san)}</b>. Stockfish is checking it… <span id="depth" class="dim"></span>`, '');
  setButtons({});
  let res;
  try { res = await S.analysis; } catch (e) { res = null; }
  if (tok !== S.token) return;
  if (!res || !res.lines.length) { engineDown(uci); return; }
  const lines = res.lines;
  const hit = lines.find(l => l.uci === uci);
  let own = null;
  if (!hit) {
    try {
      const r2 = await Engine.analyse(fen, { ms: Math.min(1500, prefs.think), multipv: 1, searchmoves: [uci] });
      own = r2 && r2.lines[0];
    } catch (e) { own = null; }
    if (tok !== S.token) return;
  }
  judge(uci, lines, hit, own, res.depth);
}

function judge(uci, lines, hit, own, depth) {
  const fen = S.fens[S.idx], gameUci = S.ucis[S.idx], gameSan = S.sans[S.idx];
  const rank = hit ? hit.rank : 0, pts = POINTS[rank] || 0;
  const matched = uci === gameUci;
  const gameLine = lines.find(l => l.uci === gameUci);
  S.guesses++; S.max += 6; S.score += pts + (matched ? 1 : 0);
  if (rank === 1) S.top1++;
  if (rank) S.top5++;
  if (matched) S.matched++;
  renderScore();

  const san = sanOf(fen, uci), who = playerName(S.g, S.side);
  let head, cls;
  if (rank === 1) { head = `🎯 <b>${moveLabel(fen, san)}</b> is Stockfish's <b>first choice</b>! +${pts}`; cls = 'win'; }
  else if (rank) { head = `✅ <b>${moveLabel(fen, san)}</b> is Stockfish's <b>#${rank}</b> choice. +${pts}`; cls = 'ok'; }
  else { head = `❌ <b>${moveLabel(fen, san)}</b> isn't in Stockfish's top 5.`; cls = 'no'; }
  let gameTxt = matched
    ? `<br>🤝 And it's exactly what ${who} played! +1`
    : `<br>In the game, ${who} played <b>${moveLabel(fen, gameSan)}</b>, ${gameLine ? `Stockfish's #${gameLine.rank}` : 'which is outside Stockfish\'s top 5'}.`;
  setStatus(head + gameTxt, cls);

  // board: top 3 arrows + your move + the game move
  const arrows = lines.slice(0, 3).map(l => ({ u: l.uci, k: ARROW[l.rank] }));
  if (!rank) arrows.push({ u: uci, k: 'b' });
  board.setArrows(arrows);
  board.setMarks([{ sq: gameUci.slice(2, 4), cls: 'hint' }]);

  // the top five, explained
  const best = lines[0].score;
  let html = `<div class="rhead">Stockfish's top ${lines.length} <span class="dim">· depth ${depth} · scores from ${S.side === 'w' ? 'White' : 'Black'}'s side</span></div><ol class="top5">`;
  lines.forEach(l => {
    const isYou = l.uci === uci, isGame = l.uci === gameUci;
    const rs = reasons(fen, l.uci, l);
    html += `<li class="r${l.rank}${isYou ? ' you' : ''}" data-u="${l.uci}">
      <div class="lh"><span class="rk">#${l.rank}</span><b class="mv">${moveLabel(fen, sanOf(fen, l.uci))}</b><span class="ev">${fmtScore(l.score)}</span>${isYou ? '<span class="gm-chip you">you</span>' : ''}${isGame ? `<span class="gm-chip game">${who}</span>` : ''}</div>
      <div class="gm-why">${l.rank === 1 ? 'The best move. ' : 'This move is ' + gapText(best, l.score) + '. '}${rs.join(' ')}</div>
      <div class="pv"><span>Line:</span> ${pvSan(fen, l.pv, 8)}</div>
    </li>`;
  });
  html += '</ol>';
  if (!rank) {
    const rs = reasons(fen, uci, own);
    html += `<div class="yours"><div class="lh"><span class="rk">you</span><b class="mv">${moveLabel(fen, san)}</b>${own ? `<span class="ev">${fmtScore(own.score)}</span>` : ''}</div>
      <div class="gm-why">${own ? 'Your move is ' + gapText(best, own.score) + '. ' : ''}${rs.join(' ')}</div>
      ${own && own.pv.length > 1 ? `<div class="pv"><span>Stockfish's answer:</span> ${pvSan(fen, own.pv, 8)}</div>` : ''}</div>`;
  }
  html += '<p class="dim small tapnote">Tap any move above to see its arrow on the board.</p>';
  $('#result').innerHTML = html;
  document.querySelectorAll('.top5 li').forEach(li => li.addEventListener('click', () => {
    document.querySelectorAll('.top5 li').forEach(x => x.classList.remove('sel'));
    li.classList.add('sel');
    const l = lines.find(x => x.uci === li.dataset.u);
    board.setArrows([{ u: l.uci, k: ARROW[l.rank] }].concat(l.pv[1] ? [{ u: l.pv[1], k: 'b' }] : []));
  }));
  S.phase = 'judged';
  setButtons({ next: true });
}

function engineDown(uci) {
  const fen = S.fens[S.idx], gameUci = S.ucis[S.idx];
  const ok = uci === gameUci;
  setStatus(`Stockfish couldn't run on this device, so I can only compare with the game: ${ok ? '✅ you found the game move!' : `the game move was <b>${moveLabel(fen, S.sans[S.idx])}</b>.`}`, ok ? 'ok' : 'no');
  board.setArrows([{ u: gameUci, k: 'c' }]);
  S.phase = 'judged';
  setButtons({ next: true });
}

/* Give up on this move: show Stockfish's view and the game move. */
async function reveal() {
  if (S.phase !== 'guess') return;
  const tok = S.token, fen = S.fens[S.idx];
  S.phase = 'wait'; board.disable(); setButtons({});
  setStatus('Asking Stockfish… <span id="depth" class="dim"></span>', '');
  let res; try { res = await S.analysis; } catch (e) { res = null; }
  if (tok !== S.token) return;
  S.max += 6; S.guesses++; renderScore();
  if (!res || !res.lines.length) { engineDown('none'); return; }
  judgeReveal(res.lines, res.depth);
}
function judgeReveal(lines, depth) {
  const fen = S.fens[S.idx], gameUci = S.ucis[S.idx], who = playerName(S.g, S.side);
  const gameLine = lines.find(l => l.uci === gameUci);
  setStatus(`👀 ${who} played <b>${moveLabel(fen, S.sans[S.idx])}</b>, ${gameLine ? `Stockfish's #${gameLine.rank}` : 'outside Stockfish\'s top 5'}. No points for this one.`, 'meh');
  board.setArrows(lines.slice(0, 3).map(l => ({ u: l.uci, k: ARROW[l.rank] })));
  board.setMarks([{ sq: gameUci.slice(2, 4), cls: 'hint' }]);
  const best = lines[0].score;
  let html = `<div class="rhead">Stockfish's top ${lines.length} <span class="dim">· depth ${depth}</span></div><ol class="top5">`;
  lines.forEach(l => {
    html += `<li class="r${l.rank}" data-u="${l.uci}"><div class="lh"><span class="rk">#${l.rank}</span><b class="mv">${moveLabel(fen, sanOf(fen, l.uci))}</b><span class="ev">${fmtScore(l.score)}</span>${l.uci === gameUci ? `<span class="gm-chip game">${who}</span>` : ''}</div>
      <div class="gm-why">${l.rank === 1 ? 'The best move. ' : 'This move is ' + gapText(best, l.score) + '. '}${reasons(fen, l.uci, l).join(' ')}</div>
      <div class="pv"><span>Line:</span> ${pvSan(fen, l.pv, 8)}</div></li>`;
  });
  $('#result').innerHTML = html + '</ol>';
  document.querySelectorAll('.top5 li').forEach(li => li.addEventListener('click', () => {
    const l = lines.find(x => x.uci === li.dataset.u);
    board.setArrows([{ u: l.uci, k: ARROW[l.rank] }]);
  }));
  S.phase = 'judged'; setButtons({ next: true });
}

function next() {
  if (S.phase !== 'judged') return;
  const tok = S.token;
  S.phase = 'moving'; setButtons({});
  board.setMarks([]);
  playGameMove(() => { if (tok === S.token) advance(); });
}

function finish() {
  S.phase = 'done';
  const pct = S.max ? Math.round(S.score / S.max * 100) : 0;
  const g = S.g, rec = saved[g.id] = saved[g.id] || {};
  const fullRun = S.start === 0 && S.guesses > 0;
  if (fullRun && (rec.best == null || pct > rec.best)) rec.best = pct;
  save(); renderDoors();
  setStatus(`🏁 <b>Game over (${g.result}).</b> You scored <b>${S.score} / ${S.max}</b> (${pct}%). Stockfish's #1: ${S.top1} · in its top 5: ${S.top5} of ${S.guesses} · same as ${playerName(g, S.side)}: ${S.matched}.${fullRun ? '' : '<br><span class="dim">Play from move 1 to save a best score for this game.</span>'}`, 'win');
  setButtons({ again: true });
}

/* ---------- UI bits ---------- */
function setStatus(html, cls) { const el = $('#status'); el.innerHTML = html; el.className = 'status ' + (cls || ''); }
function setButtons(o) {
  $('#btnReveal').hidden = !o.reveal;
  $('#btnNext').hidden = !o.next;
  $('#btnAgain').hidden = !o.again;
}
function renderScore() {
  const pct = S.max ? Math.round(S.score / S.max * 100) : 0;
  $('#scoreline').innerHTML = `<b>${S.score}</b> / ${S.max} pts · ${pct}% · 🎯 ${S.top1} · ✅ ${S.top5} / ${S.guesses}`;
  $('#scorePill').textContent = '🎯 ' + S.score;
}
function renderMoves() {
  let h = '';
  for (let i = 0; i < S.sans.length; i++) {
    if (i % 2 === 0) h += `<span class="no">${i / 2 + 1}.</span>`;
    const cls = i < S.idx ? (i === S.idx - 1 ? 'm last' : 'm') : 'm hid';
    h += `<span class="${cls}">${i < S.idx ? S.sans[i] : '…'}</span> `;
    if (i >= S.idx) break;
  }
  const el = $('#moves'); el.innerHTML = h; el.scrollTop = el.scrollHeight;
}

/* ---------- boot ---------- */
function boot() {
  board = new window.MiniBoard($('#board'), { orientation: 'b', pieceBase: 'pieces/', onMove: onGuess });
  renderDoors();
  $('#thinkSel').value = String(prefs.think);
  $('#thinkSel').addEventListener('change', e => { prefs.think = +e.target.value; saved.prefs = prefs; save(); });
  $('#startSel').addEventListener('change', () => load(S.g.id, S.side));
  $('#sideBtns').querySelectorAll('button').forEach(b => b.addEventListener('click', () => load(S.g.id, b.dataset.s)));
  $('#btnReveal').addEventListener('click', reveal);
  $('#btnNext').addEventListener('click', next);
  $('#btnAgain').addEventListener('click', () => load(S.g.id, S.side));
  $('#btnRestart').addEventListener('click', () => load(S.g.id, S.side));
  if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches) $('.intro-d').open = false;
  Engine.start();
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (GAMES.some(g => g.id === h) && (!S.g || S.g.id !== h)) load(h); });
  const id = (location.hash || '').slice(1);
  load(GAMES.some(g => g.id === id) ? id : GAMES[0].id);
}
boot();
