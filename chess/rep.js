/* =====================================================================
   The Fortress Repertoire: trainer, plan demos, story games.
   All positions/moves come from rep-data.js (window.REP), generated
   with python-chess and checked with Stockfish 16.
   ===================================================================== */
(function () {
  'use strict';
  var R = window.REP, N = R.nodes, L = R.leaves, PL = R.plans;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  };
  var KEY = 'dml-chess-fortress-rep';
  var prog = store.get(KEY, { leaves: {}, games: {} });
  function save() { store.set(KEY, prog); paintProgress(); }
  function turnOf(fen) { return fen.split(' ')[1]; }
  function moveNo(fen) { return parseInt(fen.split(' ')[5], 10) || 1; }
  function label(no, by, san) { return no + (by === 'w' ? '.' : '...') + san; }
  function wpick(arr, wf) { var t = 0; arr.forEach(function (a) { t += wf(a); }); var r = Math.random() * t; for (var i = 0; i < arr.length; i++) { r -= wf(arr[i]); if (r <= 0) return arr[i]; } return arr[arr.length - 1]; }
  var TIER = { 5: 'very common', 4: 'common', 3: 'regular', 2: 'sometimes', 1: 'rare' };

  /* ---------- theme (same switch as the sibling pages) ---------- */
  (function () {
    var b = $('#themebtn'); if (!b) return;
    function light() { return document.documentElement.getAttribute('data-theme') === 'light'; }
    function paint() { b.textContent = light() ? '🌙 Dark' : '☀️ Light'; }
    b.addEventListener('click', function () { var t = light() ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('dml-theme', t); } catch (e) { } paint(); });
    paint();
  })();

  /* ---------- graph helpers ---------- */
  var under = {};
  function leavesUnder(i) {
    if (under[i]) return under[i];
    var n = N[i], out = [];
    if (n.l != null) out.push(n.l);
    n.m.forEach(function (e) { leavesUnder(e.t).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); }); });
    return (under[i] = out);
  }
  function walk(path) {
    var i = R.start;
    for (var k = 0; k < path.length; k++) {
      var e = N[i].m.filter(function (x) { return x.s === path[k]; })[0];
      if (!e) return null;
      i = e.t;
    }
    return i;
  }
  function leafState(li) { return prog.leaves[L[li].id] || 0; }

  /* =================================================================
     1) TRAINER
     ================================================================= */
  var T = {
    board: new MiniBoard($('#trBoard'), { orientation: 'b', onMove: function (u) { onUserMove(u); } }),
    node: R.start, forced: [], hist: [], mode: 'explore', door: 'all', busy: false,
    miss: 0, hintLevel: 0, lineMistakes: 0
  };
  var trStatus = $('#trStatus'), trLog = $('#trLog'), trPlan = $('#trPlan'), trLine = $('#trLine'), trTitle = $('#trTitle');

  function setStatus(html, cls) { trStatus.className = 'status' + (cls ? ' ' + cls : ''); trStatus.innerHTML = html; }
  function logLine(by, san, note, no) {
    var who = by === 'w' ? '<span class="who-w">He</span>' : '<span class="who-b">You</span>';
    var d = el('div', 'lg ' + by, who + ' <span class="mv">' + label(no, by, san) + '</span> ' + (note || ''));
    trLog.insertBefore(d, trLog.firstChild);
    while (trLog.children.length > 4) trLog.removeChild(trLog.lastChild);
  }
  function paintLine() {
    var h = '';
    T.hist.forEach(function (x) {
      if (x.by === 'w') h += '<span class="no">' + x.no + '.</span>';
      else if (!h) h += '<span class="no">' + x.no + '...</span>';
      h += '<span class="m">' + x.s + '</span>';
    });
    trLine.innerHTML = h || '<span class="no">Starting position</span>';
  }

  function startDrill(opts) {
    opts = opts || {};
    T.node = R.start; T.hist = []; T.forced = (opts.path || []).slice(); T.lineMistakes = 0; T.target = opts.target == null ? null : opts.target;
    T.firstChoices = opts.first || null;
    trLog.innerHTML = ''; trPlan.innerHTML = ''; trPlan.classList.remove('show');
    T.board.setArrows([]); T.board.setMarks([]);
    T.board.setFen(N[R.start].f);
    trTitle.textContent = opts.title || 'A new game';
    setStatus('Setting up the board…');
    paintLine();
    $('#trNext').style.display = 'none';
    setTimeout(step, 350);
  }

  function chooseWhite(n) {
    var edges = n.m;
    if (T.forced.length) {
      var f = T.forced.shift(), e = edges.filter(function (x) { return x.s === f; })[0];
      if (e) return e;
    }
    if (T.target != null) {
      var tl = edges.filter(function (x) { return leavesUnder(x.t).indexOf(T.target) >= 0; });
      if (tl.length) return tl[0];
    }
    if (T.node === R.start && T.firstChoices) {
      var fc = edges.filter(function (x) { return T.firstChoices.indexOf(x.s) >= 0; });
      if (fc.length) edges = fc;
    }
    if (T.mode === 'explore') {
      var fresh = edges.filter(function (x) { return leavesUnder(x.t).some(function (li) { return !leafState(li); }); });
      if (fresh.length) return wpick(fresh, function (x) { return x.w * x.w * x.w; });
    }
    return wpick(edges, function (x) { return x.w * x.w; });
  }

  function step() {
    var n = N[T.node];
    if (n.l != null) return finishLine(n.l);
    if (turnOf(n.f) === 'w') {
      var e = chooseWhite(n), no = moveNo(n.f);
      T.board.disable();
      setStatus('He is thinking…');
      setTimeout(function () {
        T.board.setArrows([]);
        T.board.play(e.u, N[e.t].f, function () {
          T.hist.push({ s: e.s, by: 'w', no: no });
          logLine('w', e.s, e.n ? '— ' + e.n + (e.w ? ' <span class="tier t' + e.w + '">' + TIER[e.w] + '</span>' : '') : (e.w ? '<span class="tier t' + e.w + '">' + TIER[e.w] + '</span>' : ''), no);
          paintLine();
          T.node = e.t; step();
        });
      }, 420);
    } else {
      var me = n.m[0];
      T.miss = 0; T.hintLevel = 0;
      var legal = (n.lg || '').split(' ').map(function (x) { return x.split(':')[0]; }).filter(Boolean);
      T.board.enable(legal);
      setStatus('<b>Your move.</b> Tap a piece, then its square. <span class="dim">Stuck? Use 💡.</span>');
    }
  }

  function sanOf(n, u) {
    var parts = (n.lg || '').split(' ');
    for (var i = 0; i < parts.length; i++) { var p = parts[i].split(':'); if (p[0] === u) return p[1]; }
    return u;
  }

  function onUserMove(u) {
    var n = N[T.node], me = n.m[0], no = moveNo(n.f);
    if (u === me.u) {
      T.board.disable();
      T.board.setArrows([]);
      T.board.play(u, N[me.t].f, function () {
        T.hist.push({ s: me.s, by: 'b', no: no });
        logLine('b', me.s, me.n ? '— ' + me.n : '', no);
        paintLine();
        setStatus(T.miss ? '✅ That\'s the one.' : '✅ ' + ['Exactly.', 'Fortress move.', 'Right.', 'Yes.', 'Good.'][Math.floor(Math.random() * 5)], 'ok');
        T.node = me.t;
        setTimeout(step, 500);
      });
    } else {
      T.miss++; T.lineMistakes++;
      var s = sanOf(n, u);
      T.board.setMarks([{ sq: u.slice(2, 4), cls: 'bad' }]);
      setTimeout(function () { T.board.setMarks([]); }, 700);
      if (T.miss === 1) setStatus('❌ <b>…' + s + '</b> isn\'t the repertoire move here. Think about the idea: <i>' + (me.h || 'what does the fortress need?') + '</i>', 'no');
      else { T.board.setArrows([{ u: me.u, k: 'c' }]); setStatus('❌ Follow the arrow: <b>…' + me.s + '</b>. ' + (me.h || ''), 'no'); }
      T.board.enable((n.lg || '').split(' ').map(function (x) { return x.split(':')[0]; }));
    }
  }

  $('#trHint').addEventListener('click', function () {
    var n = N[T.node]; if (n.l != null || turnOf(n.f) !== 'b') return;
    var me = n.m[0]; T.hintLevel++; T.lineMistakes += .5;
    if (T.hintLevel === 1) setStatus('💡 ' + (me.h || 'Which brick is missing?'), 'meh');
    else { T.board.setArrows([{ u: me.u, k: 'c' }]); setStatus('💡 The arrow shows it: <b>…' + me.s + '</b>.', 'meh'); }
  });
  $('#trRestart').addEventListener('click', function () { startDrill(T.lastOpts); });
  $('#trNext').addEventListener('click', function () { newDrill(); });
  $('#trNew').addEventListener('click', function () { newDrill(); });

  function finishLine(li) {
    var lf = L[li], p = PL[lf.plan], clean = T.lineMistakes === 0;
    T.board.disable();
    var prev = leafState(li), now = clean ? 2 : 1;
    if (now > prev) { prog.leaves[lf.id] = now; save(); }
    T.board.setArrows(lf.arrows.map(function (u, i) { return { u: u, k: ['a', 'd', 'e'][i % 3] }; }));
    setStatus((clean ? '★ Clean line! ' : '✓ Line complete. ') + '<b>' + lf.name + '</b>. ' + (clean ? 'No hints, no slips.' : 'Play it again later for a clean ★.'), 'win');
    var demo = R.demos[lf.plan];
    trPlan.innerHTML = '<div class="lbl">Middlegame plan · ' + lf.name + '</div><h4>' + p.title + '</h4><p class="hook">' + p.hook + '</p><ol>' +
      p.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>' +
      (lf.arrows.length ? '<p class="dim small">Arrows on the board: the first moves of the plan from this position.</p>' : '') +
      (demo ? '<button class="btn small" type="button" id="trWatch">▶ Watch this plan in action</button>' : '');
    trPlan.classList.add('show');
    var w = $('#trWatch'); if (w) w.onclick = function () { openDemo(lf.plan, true); };
    $('#trNext').style.display = '';
    paintMap();
  }

  function newDrill() {
    var d = T.door, o = { title: 'A new game' };
    var door = R.doors.filter(function (x) { return x.id === d; })[0];
    if (door) {
      if (door.path) o.path = door.path.split(' ');
      if (door.first) o.first = door.first;
      o.title = door.label;
    }
    T.lastOpts = o; startDrill(o);
  }

  /* door + mode pickers */
  var doorBox = $('#doors');
  R.doors.forEach(function (d) {
    var b = el('button', 'door' + (d.id === T.door ? ' on' : ''), '<b>' + d.label + '</b><small>' + d.sub + '</small>');
    b.type = 'button';
    b.onclick = function () { T.door = d.id; $$('.door', doorBox).forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); newDrill(); };
    doorBox.appendChild(b);
  });
  $$('#modes button').forEach(function (b) {
    b.onclick = function () { T.mode = b.getAttribute('data-m'); $$('#modes button').forEach(function (x) { x.classList.toggle('on', x === b); }); };
  });

  /* ---------- map of lines ---------- */
  function groupOf(lf) { var f = lf.path.split(' ')[0]; return f === 'e4' ? 'e4' : f === 'd4' ? (/Bf4|Bg5|Nf3 g6 (e3|Bg5|g3)/.test(lf.path) && lf.path.indexOf('c4') < 0 ? 'sys' : 'd4') : 'other'; }
  var GROUPS = [['d4', '1.d4 c4: the King\'s Indian'], ['sys', '1.d4 without c4: London, Colle, Torre, Trompowsky'], ['e4', '1.e4: the Pirc'], ['other', '1.c4, 1.Nf3, 1.f4']];
  function paintMap() {
    var box = $('#trMap'); box.innerHTML = '';
    GROUPS.forEach(function (g) {
      var items = L.map(function (lf, i) { return [lf, i]; }).filter(function (x) { return groupOf(x[0]) === g[0]; });
      if (!items.length) return;
      var done = items.filter(function (x) { return leafState(x[1]); }).length;
      var det = el('details', 'mapgrp');
      det.innerHTML = '<summary><b>' + g[1] + '</b> <span class="cnt">' + done + '/' + items.length + '</span></summary>';
      var ul = el('div', 'maplist');
      items.forEach(function (x) {
        var lf = x[0], st = leafState(x[1]);
        var b = el('button', 'mapitem s' + st, '<span class="ic">' + (st === 2 ? '★' : st === 1 ? '✓' : '○') + '</span><span class="nm">' + lf.name + '</span><span class="pth">' + prettyPath(lf.path) + '</span>');
        b.type = 'button';
        b.onclick = function () { var o = { target: x[1], title: lf.name }; T.lastOpts = o; startDrill(o); document.getElementById('trainer').scrollIntoView({ behavior: 'smooth' }); };
        ul.appendChild(b);
      });
      det.appendChild(ul); box.appendChild(det);
    });
  }
  function prettyPath(p) {
    var t = p.split(' '), h = '', no = 1;
    for (var i = 0; i < t.length; i++) { if (i % 2 === 0) h += no + '.'; h += t[i] + ' '; if (i % 2 === 1) no++; }
    return h.trim();
  }
  function paintProgress() {
    var tot = L.length, done = 0, clean = 0;
    L.forEach(function (lf, i) { var s = leafState(i); if (s) done++; if (s === 2) clean++; });
    $('#scorePill').innerHTML = '♞ ' + done + '/' + tot;
    var sc = $('#trScore'); if (sc) sc.innerHTML = 'Lines played: <b>' + done + '</b> of ' + tot + ' · clean ★: <b>' + clean + '</b>';
    var bar = $('#trBar'); if (bar) bar.style.width = (100 * done / tot) + '%';
  }
  $('#trReset').addEventListener('click', function () { if (!confirm('Forget which lines you\'ve played?')) return; prog.leaves = {}; save(); paintMap(); });

  /* =================================================================
     2) RADAR: what club players throw at you
     ================================================================= */
  var FORKS = [
    { path: 'd4 Nf6', q: 'After 1.d4 Nf6, White plays…' },
    { path: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6', q: 'In the King\'s Indian, move 5 is the big fork…' },
    { path: 'e4 d6 d4 Nf6 Nc3 g6', q: 'In the Pirc, move 4 decides the game\'s character…' },
    { path: 'd4 Nf6 Nf3 g6 Bf4 Bg7 e3 d6', q: 'Against the London, move 5…' },
  ];
  var rbox = $('#radarForks');
  FORKS.forEach(function (fk) {
    var i = walk(fk.path.split(' ')); if (i == null) return;
    var edges = N[i].m.slice().sort(function (a, b) { return b.w - a.w; });
    var card = el('div', 'fork');
    card.innerHTML = '<div class="q">' + fk.q + '</div><div class="pth">' + prettyPath(fk.path) + '</div>';
    edges.forEach(function (e) {
      var no = moveNo(N[i].f);
      var row = el('button', 'frow', '<span class="mv">' + no + '.' + e.s + '</span><span class="bar"><i style="width:' + (e.w * 20) + '%"></i></span><span class="tier t' + e.w + '">' + TIER[e.w] + '</span>');
      row.type = 'button'; row.title = 'Drill this line';
      row.onclick = function () { var o = { path: fk.path.split(' ').concat([e.s]), title: 'After ' + no + '.' + e.s }; T.lastOpts = o; startDrill(o); document.getElementById('trainer').scrollIntoView({ behavior: 'smooth' }); };
      card.appendChild(row);
    });
    rbox.appendChild(card);
  });

  /* =================================================================
     3) STEP VIEWER (plan demos and story games)
     ================================================================= */
  function Viewer(root) {
    this.root = root;
    root.innerHTML =
      '<div><div class="vb"></div><div class="who"><span class="turn"></span><span>← → keys work too</span></div></div>' +
      '<div class="vt"><div class="title"></div><div class="src"></div><div class="intro"></div><div class="pause"></div><div class="narr"></div>' +
      '<div class="ctrls"><button class="b0" type="button" title="Start">⏮</button><button class="bp" type="button" title="Back">◀</button>' +
      '<button class="main bn" type="button">Next move ▶</button><button class="be" type="button" title="End">⏭</button><span class="stepno"></span></div>' +
      '<div class="movelist"></div><div class="lessons"></div></div>';
    this.board = new MiniBoard($('.vb', root), {});
    var self = this;
    $('.b0', root).onclick = function () { self.go(0); };
    $('.bp', root).onclick = function () { self.go(self.i - 1); };
    $('.bn', root).onclick = function () { self.go(self.i + 1); };
    $('.be', root).onclick = function () { self.go(self.item.steps.length); };
    $('.movelist', root).addEventListener('click', function (e) { var i = e.target.getAttribute('data-i'); if (i) self.go(+i); });
    root.tabIndex = 0;
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); self.go(self.i + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); self.go(self.i - 1); }
    });
  }
  Viewer.prototype.load = function (item) {
    this.item = item; this.i = 0; this.answered = {}; this.tried = false; this.triedOnce = false;
    this.board.setOrientation(item.orient || 'b');
    $('.title', this.root).innerHTML = item.title;
    $('.src', this.root).innerHTML = item.src || '';
    $('.intro', this.root).innerHTML = item.intro || '';
    $('.lessons', this.root).innerHTML = '';
    this.go(0, true);
  };
  /* first ply (1-based) whose pause is unanswered */
  Viewer.prototype.blockAt = function () {
    var p = this.item.pauses || {}, self = this, best = Infinity;
    Object.keys(p).forEach(function (k) { if (!self.answered[k] && +k < best) best = +k; });
    return best;
  };
  Viewer.prototype.go = function (i, instant) {
    var it = this.item, n = it.steps.length, self = this;
    if (i < 0 || i > n) return;
    if (i >= this.blockAt()) { i = this.blockAt() - 1; if (i === this.i && !instant) { this.showPause(); return; } }
    var anim = !instant && i === this.i + 1;
    this.i = i;
    var s = i ? it.steps[i - 1] : null, fen = s ? s.f : it.fen;
    this.board.setArrows([]);
    if (anim) this.board.play(s.u, fen, function () { self.after(); });
    else { this.board.setFen(fen, s ? [s.u.slice(0, 2), s.u.slice(2, 4)] : null); this.after(); }
  };
  Viewer.prototype.after = function () {
    var it = this.item, i = this.i, n = it.steps.length, s = i ? it.steps[i - 1] : null, r = this.root;
    var nar = '';
    if (s) {
      var tag = s.k === 'good' ? '<span class="tg good">✓ right</span>' : s.k === 'bad' ? '<span class="tg bad">✗ wrong</span>' : s.k === 'key' ? '<span class="tg key">★ key moment</span>' : '';
      nar = '<p><span class="mv">' + label(s.no, s.by, s.s) + '</span> ' + tag + '</p><p>' + (s.n || '') + '</p>';
    } else nar = '<p class="dim">' + (it.start || 'Press <b>Next move</b> to begin.') + '</p>';
    $('.narr', r).innerHTML = nar;
    $('.intro', r).style.display = i === 0 ? '' : 'none';
    var tf = turnOf(s ? s.f : it.fen);
    $('.turn', r).textContent = (tf === 'w' ? 'White' : 'Black') + ' to move';
    $('.stepno', r).textContent = i + ' / ' + n;
    $('.b0', r).disabled = $('.bp', r).disabled = i === 0;
    $('.bn', r).disabled = $('.be', r).disabled = i === n;
    var h = '';
    it.steps.forEach(function (st, k) {
      if (st.by === 'w') h += '<span class="no">' + st.no + '.</span>';
      else if (k === 0) h += '<span class="no">' + st.no + '...</span>';
      h += '<span class="m' + (k + 1 === i ? ' on' : '') + (st.k ? ' k-' + st.k : '') + '" data-i="' + (k + 1) + '">' + st.s + '</span>';
    });
    $('.movelist', r).innerHTML = h;
    this.showPause();
    if (i === n && it.onEnd) it.onEnd(this);
  };
  Viewer.prototype.showPause = function () {
    var box = $('.pause', this.root), p = (this.item.pauses || {})[this.i + 1], self = this;
    box.innerHTML = '';
    if (!p || this.answered[this.i + 1]) { $('.bn', this.root).classList.remove('wait'); return; }
    $('.bn', this.root).classList.add('wait');
    var w = el('div', 'pq', '<div class="q">🤔 Your turn to think. ' + p.q + '</div><div class="choices"></div><div class="verdict"></div>');
    var ch = $('.choices', w), ply = this.i + 1;
    var opts = p.opts.slice().sort(function () { return Math.random() - .5; });
    opts.forEach(function (o) {
      var b = el('button', 'cand', '<b>…</b>' + o[0]); b.type = 'button';
      b.onclick = function () {
        var ok = o[0] === p.ok;
        b.classList.add(ok ? 'glow' : 'wrong');
        $('.verdict', w).innerHTML = (ok ? '✅ ' : '❌ ') + o[1];
        if (ok || self.tried) {
          [].forEach.call(ch.children, function (x) { x.disabled = true; if (x.textContent.slice(1) === p.ok) x.classList.add('glow'); });
          if (!ok) $('.verdict', w).innerHTML += '<br>✅ <b>…' + p.ok + '</b>: ' + p.opts.filter(function (x) { return x[0] === p.ok; })[0][1];
          self.answered[ply] = true; self.tried = false;
          $('.bn', self.root).classList.remove('wait');
          if (self.item.onAnswer) self.item.onAnswer(ply, ok && !self.triedOnce);
          self.triedOnce = false;
        } else { self.tried = true; self.triedOnce = true; $('.verdict', w).innerHTML += ' <i>One more try.</i>'; }
      };
      ch.appendChild(b);
    });
    box.appendChild(w);
  };

  /* ---------- plan demos ---------- */
  var demoV = new Viewer($('#demoViewer'));
  var demoKeys = Object.keys(R.demos);
  var dchips = $('#demoChips');
  function openDemo(fam, scroll) {
    var d = R.demos[fam], p = PL[fam];
    $$('.chip', dchips).forEach(function (c) { c.classList.toggle('on', c.getAttribute('data-f') === fam); });
    demoV.load({
      title: p.title, src: 'from: ' + prettyPath(d.pre), fen: d.fen, orient: 'b', steps: d.steps,
      intro: '<p class="hook">' + p.hook + '</p><ol class="steps">' + p.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>',
      start: 'The opening is done. Press <b>Next move</b> and watch the plan unfold.'
    });
    if (scroll) document.getElementById('plans').scrollIntoView({ behavior: 'smooth' });
  }
  demoKeys.forEach(function (k) {
    var c = el('button', 'chip', PL[k].title); c.type = 'button'; c.setAttribute('data-f', k);
    c.onclick = function () { openDemo(k); };
    dchips.appendChild(c);
  });
  openDemo(demoKeys[0]);
  /* other plans as cards */
  var more = $('#morePlans');
  Object.keys(PL).filter(function (k) { return !R.demos[k]; }).forEach(function (k) {
    var p = PL[k], used = L.filter(function (lf) { return lf.plan === k; }).map(function (lf) { return lf.name; });
    var d = el('details', 'plancard', '<summary><b>' + p.title + '</b><small>' + used.join(' · ') + '</small></summary><p class="hook">' + p.hook + '</p><ol>' + p.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>');
    more.appendChild(d);
  });

  /* ---------- story games ---------- */
  var gameV = new Viewer($('#gameViewer'));
  var gdeck = $('#gameDeck');
  function openGame(gi) {
    var g = R.games[gi];
    $$('.gcard', gdeck).forEach(function (c, k) { c.classList.toggle('on', k === gi); });
    gameV.load({
      title: g.title, src: g.opening + ' · ' + g.result, fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', orient: g.orient, steps: g.steps, pauses: g.pauses,
      intro: '<div class="story"><p>' + g.hook + '</p><p class="dim small">' + g.cast + '</p></div>',
      start: 'Press <b>Next move</b>. The game will stop at the big moments and ask you what you\'d play.',
      onAnswer: function (ply, first) { prog.games[g.id] = prog.games[g.id] || {}; prog.games[g.id][ply] = first ? 2 : 1; save(); paintDeck(); },
      onEnd: function (v) {
        prog.games[g.id] = prog.games[g.id] || {}; prog.games[g.id].done = 1; save(); paintDeck();
        $('.lessons', v.root).innerHTML = '<div class="lesson-box"><div class="col ok"><div class="lbl">What went right</div><ul>' + g.right.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>' +
          '<div class="col no"><div class="lbl">What went wrong</div><ul>' + g.wrong.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>' +
          '<div class="col mem"><div class="lbl">Remember it by</div><p>' + g.remember + '</p></div></div>';
      }
    });
  }
  function paintDeck() {
    $$('.gcard', gdeck).forEach(function (c, k) { var g = R.games[k], st = prog.games[g.id]; c.classList.toggle('done', !!(st && st.done)); });
  }
  R.games.forEach(function (g, gi) {
    var c = el('button', 'gcard', '<span class="n">Game ' + (gi + 1) + '</span><b>' + g.title + '</b><small>' + g.opening + '</small><small class="res">' + g.result + '</small>');
    c.type = 'button'; c.onclick = function () { openGame(gi); };
    gdeck.appendChild(c);
  });
  openGame(0); paintDeck();

  /* ---------- go ---------- */
  paintProgress(); paintMap();
  T.lastOpts = { first: R.doors[R.doors.length - 1].first, title: 'Surprise me' };
  startDrill(T.lastOpts);
})();
