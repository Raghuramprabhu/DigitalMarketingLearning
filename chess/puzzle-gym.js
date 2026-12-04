/* =====================================================================
   The Fortress Puzzle Gym. Data: puzzles-data.js (engine-checked).
   Each puzzle: watch the opponent's move, run the handler, find the
   punishment. Progress lives in this browser only (localStorage).
   ===================================================================== */
import { Chess } from './vendor/chess.js';

const ALL = window.PUZZLES || [];
const $ = (s) => document.querySelector(s);
const KEY = 'fortress-gym-v1';
const FAMS = [
  ['all', 'All'], ['yours', 'From your games'], ['kid', "King's Indian"], ['pirc', 'Pirc'], ['modern', 'Modern'], ['kia', "King's Indian Attack"]
];
const SIDES = [['all', 'Both seats'], ['you', 'Your side'], ['danger', 'Danger drills']];
const DIFFS = [['all', 'All'], ['1', '★'], ['2', '★★'], ['3', '★★★']];
const FAMNAME = Object.fromEntries(FAMS);

/* ---------- theme ---------- */
(function () {
  const b = $('#themebtn'); if (!b) return;
  const light = () => document.documentElement.getAttribute('data-theme') === 'light';
  const paint = () => { b.textContent = light() ? '🌙 Dark' : '☀️ Light'; };
  b.addEventListener('click', () => { const t = light() ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('dml-theme', t); } catch (e) { } paint(); });
  paint();
})();

/* ---------- progress ---------- */
let prog = {};
try { prog = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { prog = {}; }
const RANK = { miss: 1, help: 2, clean: 3 };
function record(id, res) {
  const old = prog[id];
  if (!old || RANK[res] > RANK[old]) prog[id] = res;
  try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch (e) { }
}

/* ---------- filters ---------- */
const F = { fam: 'all', side: 'all', diff: 'all', unsolved: false, shuffle: false };
let list = [], pos = 0, cur = null;

function matches(p) {
  return (F.fam === 'all' || p.fam === F.fam) && (F.side === 'all' || p.side === F.side) &&
    (F.diff === 'all' || String(p.diff) === F.diff) && (!F.unsolved || prog[p.id] !== 'clean');
}
function chipRow(el, items, key) {
  items.forEach(([v, label]) => {
    const n = v === 'all' ? null : ALL.filter((p) => String(p[key === 'fam' ? 'fam' : key === 'side' ? 'side' : 'diff']) === v).length;
    if (n === 0) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip' + (F[key] === v ? ' on' : ''); b.dataset.v = v;
    b.innerHTML = label + (n ? '<span class="ct">' + n + '</span>' : '');
    b.addEventListener('click', () => { F[key] = v; el.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.v === v)); rebuild(); });
    el.appendChild(b);
  });
}
chipRow($('#fFam'), FAMS, 'fam'); chipRow($('#fSide'), SIDES, 'side'); chipRow($('#fDiff'), DIFFS, 'diff');
$('#fUnsolved').addEventListener('click', (e) => { F.unsolved = !F.unsolved; e.currentTarget.classList.toggle('on', F.unsolved); rebuild(); });
$('#fShuffle').addEventListener('click', (e) => { F.shuffle = !F.shuffle; e.currentTarget.classList.toggle('on', F.shuffle); rebuild(); });

function rebuild(keepId) {
  list = ALL.filter(matches);
  if (F.shuffle) for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  $('#setInfo').innerHTML = list.length ? '<b>' + list.length + '</b> puzzles in this set' : 'No puzzles match. Loosen a filter.';
  let i = keepId ? list.findIndex((p) => p.id === keepId) : -1;
  if (i < 0) { i = list.findIndex((p) => !prog[p.id]); if (i < 0) i = 0; }
  pos = i;
  if (list.length) load(list[pos]);
  paintMap(); paintStats();
}

/* ---------- board ---------- */
const board = new MiniBoard($('#pBoard'), { orientation: 'w', onMove: onUserMove });
const toObj = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
const toUci = (m) => m.from + m.to + (m.promotion || '');
function legal(game) { return game.moves({ verbose: true }).map(toUci); }
function flash(kind) { const f = $('#flash'); f.className = 'flash ' + kind; setTimeout(() => { f.className = 'flash'; }, 550); }
function status(html, cls) { const s = $('#pStatus'); s.className = 'status' + (cls ? ' ' + cls : ''); s.innerHTML = html; }

let timers = [];
function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

/* ---------- one puzzle ---------- */
function load(p) {
  clearTimers();
  cur = { p, step: 0, hints: 0, misses: 0, done: false, shown: false, game: new Chess(p.pre), sanLog: [] };
  board.disable(); board.setArrows([]); board.setMarks([]);
  board.setOrientation(p.solver); board.setFen(p.pre);
  const famTag = '<span class="tag fam-' + p.fam + '">' + FAMNAME[p.fam] + '</span>';
  const seat = p.side === 'danger' ? '<span class="tag danger">Danger drill</span>' : '';
  $('#pTags').innerHTML = famTag + seat + '<span class="diff">' + '★'.repeat(p.diff) + '</span>' + (prog[p.id] ? '<span class="tag" style="--c:var(--green)">' + ({ clean: 'solved clean', help: 'solved with help', miss: 'seen the answer' })[prog[p.id]] + '</span>' : '');
  $('#pTitle').textContent = p.line;
  $('#pRoadMoves').textContent = p.road;
  $('#pRoad').open = false;
  $('#pTurn').textContent = (p.solver === 'w' ? 'White' : 'Black') + ' to play';
  $('#pNum').textContent = '#' + p.n;
  $('#pPos').textContent = (pos + 1) + ' / ' + list.length;
  $('#pSol').innerHTML = '';
  $('#pStory').classList.remove('show');
  document.querySelectorAll('#pHandler button').forEach((b) => b.classList.remove('done'));
  setBtns();
  status('Watch your opponent\'s move…');
  later(() => {
    const mv = cur.game.move(toObj(p.opp));
    board.play(p.opp, cur.game.fen(), () => {
      status('Your opponent played <b class="mono">' + mv.san + '</b>. What did that change? Run the handler, then find the punishment' + (p.mate ? ' (there\'s a <b>mate</b> here)' : '') + '.');
      board.enable(legal(cur.game));
      setBtns();
    });
  }, 650);
  paintMap();
}

function setBtns() {
  const live = cur && !cur.done;
  $('#pHint').disabled = !live; $('#pShow').disabled = !live;
  $('#pRetry').disabled = !cur;
}

function onUserMove(u) {
  if (!cur || cur.done) return;
  const p = cur.p, want = p.sol[cur.step];
  const test = new Chess(cur.game.fen()); const mv = test.move(toObj(u));
  const ok = u === want || (mv && test.isCheckmate());
  if (!ok) {
    cur.misses++;
    board.setMarks([{ sq: u.slice(2, 4), cls: 'bad' }]); flash('bad');
    later(() => board.setMarks([]), 700);
    status(cur.misses === 1 ? 'Not this one. Go back to the clue: what did <b>their last move</b> change?' : cur.misses === 2 ? 'Still not it. Look for the most forcing move: checks first, then captures, then threats.' : 'Tricky one. Try a hint, or keep hunting.', 'no');
    return;
  }
  board.disable(); board.setArrows([]); board.setMarks([]);
  const real = cur.game.move(toObj(u));
  cur.sanLog.push({ s: real.san, me: true });
  flash('good');
  board.play(u, cur.game.fen(), () => {
    cur.step++;
    paintSol();
    if (cur.step >= p.sol.length || cur.game.isGameOver()) return solved();
    status('Yes! <b class="mono">' + real.san + '</b>. Now watch the reply…', 'ok');
    later(() => {
      const r = cur.game.move(toObj(p.sol[cur.step]));
      cur.sanLog.push({ s: r.san, me: false });
      board.play(p.sol[cur.step], cur.game.fen(), () => {
        cur.step++; paintSol();
        status('They answered <b class="mono">' + r.san + '</b>. Keep going: what does that change?', 'meh');
        board.enable(legal(cur.game));
      });
    }, 520);
  });
}

function paintSol() {
  $('#pSol').innerHTML = cur.sanLog.map((m) => '<span class="' + (m.me ? 'me' : 'op') + '">' + m.s + '</span>').join('');
}

function solved() {
  cur.done = true; board.disable();
  const res = cur.shown ? 'miss' : (cur.misses === 0 && cur.hints === 0 ? 'clean' : 'help');
  record(cur.p.id, res);
  const msg = cur.shown ? 'Here\'s the whole idea. Read the story, then come back to this one later.'
    : res === 'clean' ? '🎯 Clean solve. You saw it straight away.' : '✅ Solved. The help was part of the training, not a failure.';
  status(msg, cur.shown ? 'meh' : 'win');
  const p = cur.p;
  $('#sTitle').textContent = p.title; $('#sStory').textContent = p.story; $('#sIdea').textContent = p.idea; $('#sChunk').textContent = p.chunk;
  $('#pStory').classList.add('show');
  setBtns(); paintMap(); paintStats();
}

/* ---------- controls ---------- */
$('#pHint').addEventListener('click', () => {
  if (!cur || cur.done || cur.step % 2) return;
  const u = cur.p.sol[cur.step]; cur.hints++;
  if (cur.hints === 1) { board.setMarks([{ sq: u.slice(0, 2), cls: 'hint' }]); status('Hint: the move starts from the glowing square. What can that piece reach now?', 'meh'); }
  else { board.setArrows([{ u, k: 'b' }]); status('Here\'s the move. Play it, and ask yourself <i>why</i> it works.', 'meh'); }
});
$('#pShow').addEventListener('click', () => {
  if (!cur || cur.done) return;
  cur.shown = true; board.disable(); board.setMarks([]); board.setArrows([]);
  const p = cur.p;
  const stepOn = () => {
    if (cur.step >= p.sol.length) return solved();
    const u = p.sol[cur.step]; const m = cur.game.move(toObj(u));
    cur.sanLog.push({ s: m.san, me: cur.step % 2 === 0 });
    board.play(u, cur.game.fen(), () => { cur.step++; paintSol(); later(stepOn, 700); });
  };
  stepOn();
});
$('#pRetry').addEventListener('click', () => { if (cur) load(cur.p); });
const go = (d) => { if (!list.length) return; pos = (pos + d + list.length) % list.length; load(list[pos]); };
$('#pNext').addEventListener('click', () => go(1));
$('#pNext2').addEventListener('click', () => go(1));
$('#pPrev').addEventListener('click', () => go(-1));
document.querySelectorAll('#pHandler button').forEach((b) => b.addEventListener('click', () => b.classList.toggle('done')));
$('#pReset').addEventListener('click', () => {
  if (!confirm('Clear your puzzle progress in this browser?')) return;
  prog = {}; try { localStorage.removeItem(KEY); } catch (e) { }
  rebuild(cur && cur.p.id);
});

/* ---------- map + stats ---------- */
function paintMap() {
  const el = $('#pMap'); el.innerHTML = '';
  FAMS.slice(1).forEach(([f, name]) => {
    const ps = ALL.filter((p) => p.fam === f); if (!ps.length) return;
    const g = document.createElement('div'); g.className = 'mapgrp';
    const done = ps.filter((p) => prog[p.id] === 'clean' || prog[p.id] === 'help').length;
    g.innerHTML = '<h4>' + name + ' <span class="dim small">' + done + ' / ' + ps.length + '</span></h4>';
    const cells = document.createElement('div'); cells.className = 'cells';
    ps.forEach((p) => {
      const c = document.createElement('button'); c.type = 'button';
      c.className = 'cell' + (p.side === 'danger' ? ' danger' : '') + (prog[p.id] ? ' ' + prog[p.id] : '') + (cur && cur.p.id === p.id ? ' cur' : '');
      c.textContent = p.n; c.title = p.line + ' · ' + '★'.repeat(p.diff) + (p.side === 'danger' ? ' · danger drill' : '');
      c.addEventListener('click', () => {
        let i = list.findIndex((q) => q.id === p.id);
        if (i < 0) { Object.assign(F, { fam: 'all', side: 'all', diff: 'all', unsolved: false }); resetChips(); list = ALL.filter(matches); i = list.findIndex((q) => q.id === p.id); }
        pos = i; load(list[pos]); document.getElementById('gym').scrollIntoView({ behavior: 'smooth' });
      });
      cells.appendChild(c);
    });
    g.appendChild(cells); el.appendChild(g);
  });
}
function resetChips() {
  ['#fFam', '#fSide', '#fDiff'].forEach((s) => $(s).querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.v === 'all')));
  $('#fUnsolved').classList.remove('on');
  $('#setInfo').innerHTML = '<b>' + ALL.length + '</b> puzzles in this set';
}
function paintStats() {
  const v = Object.values(prog);
  const clean = ALL.filter((p) => prog[p.id] === 'clean').length, help = ALL.filter((p) => prog[p.id] === 'help').length;
  $('#stTotal').textContent = ALL.length; $('#stClean').textContent = clean; $('#stHelp').textContent = help;
  $('#stLeft').textContent = ALL.length - clean - help;
  $('#scorePill').textContent = '♞ ' + (clean + help);
}

rebuild();
