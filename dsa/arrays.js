/* Arrays → MAANG — playground engine, widgets, quiz and an in-browser judge.
   Plain JS, no dependencies. Playgrounds are pre-computed by actually running the
   algorithm, so every step you see is what the code does. User code runs in a Web Worker
   with a time budget per test, so an infinite loop can never freeze the page. */
(function () {
  'use strict';

  /* ================= utilities ================= */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function fmtIN(x) { return Math.round(x).toLocaleString('en-IN'); }
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage off */ } }
  };

  var KW = /\b(int|long|void|boolean|char|for|while|if|else|return|new|true|false)\b/g;
  var TY = /\b(String|Set|HashSet|Map|HashMap|List|ArrayList|Arrays|Math|Integer)\b/g;
  function javaLine(line) {
    var ci = line.indexOf('//'), code = ci >= 0 ? line.slice(0, ci) : line, cm = ci >= 0 ? line.slice(ci) : '';
    var out = esc(code).replace(/\b(\d+)\b/g, '<span class="num">$1</span>').replace(KW, '<span class="kw">$1</span>').replace(TY, '<span class="kw">$1</span>');
    if (cm) out += '<span class="cm">' + esc(cm) + '</span>';
    return out || ' ';
  }

  // Code lines carry /*#label*/ markers so each step knows which line(s) it is on.
  function parseCode(src) {
    var lines = src.replace(/^\n+/, '').replace(/\s+$/, '').split('\n'), map = {};
    var clean = lines.map(function (ln, i) {
      var m = ln.match(/\s*\/\*#(\w+)\*\/\s*$/);
      if (m) { (map[m[1]] = map[m[1]] || []).push(i); return ln.slice(0, m.index); }
      return ln;
    });
    return { lines: clean, map: map };
  }

  // A step = which lines are lit + rows of cells + optional notebook (hash map) + variables + message.
  function Tracer(code) {
    var P = parseCode(code), steps = [];
    return {
      P: P, steps: steps,
      step: function (label, s) {
        if (label && !P.map[label]) throw new Error('Unknown code label: ' + label);
        steps.push({
          lines: label ? P.map[label] : [],
          rows: clone(s.rows || []),
          map: s.map ? clone(s.map) : null,
          vars: clone(s.vars || {}),
          msg: s.msg || ''
        });
      }
    };
  }
  function row(lab, arr, o) { o = o || {}; return { lab: lab, arr: arr.slice(), ptrs: o.ptrs || {}, marks: o.marks || {}, win: o.win || null }; }

  var PCOL = { i: 'p-plum', home: 'p-accent', start: 'p-teal' };

  /* ================= playground ================= */
  function Playground(host, spec) {
    var T = Tracer(spec.code);
    spec.build(T);
    this.steps = T.steps; this.lines = T.P.lines; this.spec = spec; this.i = 0; this.timer = null;
    var self = this;

    var root = h('div', 'pg');
    this.viz = h('div', 'pg-viz'); root.appendChild(this.viz);
    this.mapEl = h('div', 'pg-map'); root.appendChild(this.mapEl);
    this.msg = h('div', 'pg-msg'); root.appendChild(this.msg);

    var ctr = h('div', 'pg-controls');
    this.bReset = h('button', 'btn ghost', '⏮'); this.bReset.title = 'Back to the start';
    this.bBack = h('button', 'btn ghost', '◀ Back');
    this.bStep = h('button', 'btn', 'Step ▶');
    this.bPlay = h('button', 'btn ghost', '▶ Auto-run');
    this.count = h('span', 'pg-count');
    this.speed = h('select', null, '<option value="2600">Slow</option><option value="1600" selected>Normal</option><option value="850">Fast</option>');
    this.speed.setAttribute('aria-label', 'Auto-run speed');
    [this.bReset, this.bBack, this.bStep, this.bPlay, this.count, this.speed].forEach(function (b) { if (b.tagName === 'BUTTON') b.type = 'button'; ctr.appendChild(b); });
    root.appendChild(ctr);

    var split = h('div', 'pg-split');
    this.codeEl = h('pre', 'code');
    this.lines.forEach(function (ln, n) { var s = h('span', 'ln', javaLine(ln)); s.setAttribute('data-n', n + 1); self.codeEl.appendChild(s); });
    this.varsEl = h('div', 'vars');
    split.appendChild(this.codeEl); split.appendChild(this.varsEl);
    root.appendChild(split);
    host.appendChild(root);

    this.bStep.onclick = function () { self.stop(); self.go(self.i + 1); };
    this.bBack.onclick = function () { self.stop(); self.go(self.i - 1); };
    this.bReset.onclick = function () { self.stop(); self.go(0); };
    this.bPlay.onclick = function () { self.timer ? self.stop() : self.play(); };
    this.speed.onchange = function () { if (self.timer) { self.stop(); self.play(); } };
    this.go(0);
  }
  Playground.prototype.play = function () {
    var self = this;
    if (this.i >= this.steps.length - 1) this.go(0);
    this.bPlay.innerHTML = '⏸ Pause';
    this.timer = setInterval(function () {
      if (self.i >= self.steps.length - 1) { self.stop(); return; }
      self.go(self.i + 1);
    }, +this.speed.value);
  };
  Playground.prototype.stop = function () { clearInterval(this.timer); this.timer = null; this.bPlay.innerHTML = '▶ Auto-run'; };
  Playground.prototype.go = function (i) {
    i = Math.max(0, Math.min(this.steps.length - 1, i));
    this.i = i;
    var st = this.steps[i], prev = i > 0 ? this.steps[i - 1] : null, spec = this.spec, self = this;

    // rows of cells
    this.viz.innerHTML = '';
    st.rows.forEach(function (r, ri) {
      var wrap = h('div', 'pg-row');
      if (st.rows.length > 1 || r.lab) wrap.appendChild(h('div', 'row-lab', esc(r.lab || '')));
      var box = h('div', 'cells');
      r.arr.forEach(function (val, idx) {
        var col = h('div', 'col');
        var cls = 'cell' + (spec.cellClass ? ' ' + spec.cellClass(val, idx, ri) : '');
        if (r.win && idx >= r.win[0] && idx <= r.win[1]) cls += ' win';
        if (r.marks[idx]) cls += ' ' + r.marks[idx];
        col.appendChild(h('div', cls, esc(spec.fmt ? spec.fmt(val, idx, ri) : val)));
        col.appendChild(h('div', 'idx', spec.idxFmt ? spec.idxFmt(idx) : idx));
        var p = h('div', 'ptrs');
        Object.keys(r.ptrs).forEach(function (name) { if (r.ptrs[name] === idx) p.appendChild(h('span', 'ptr ' + (PCOL[name] || 'p-ink'), name)); });
        col.appendChild(p);
        box.appendChild(col);
      });
      wrap.appendChild(box);
      self.viz.appendChild(wrap);
    });

    // notebook
    if (st.map) {
      this.mapEl.style.display = '';
      var html = '<h6>' + esc(st.map.title) + '</h6><div class="ents">';
      if (!st.map.ents.length) html += '<span class="empty">empty</span>';
      st.map.ents.forEach(function (e) { html += '<span class="ent ' + (e[2] || '') + '">' + esc(e[0]) + ' → ' + esc(e[1]) + '</span>'; });
      this.mapEl.innerHTML = html + '</div>';
    } else this.mapEl.style.display = 'none';

    this.msg.innerHTML = st.msg;
    this.count.textContent = 'Step ' + (i + 1) + ' / ' + this.steps.length;
    this.bBack.disabled = i === 0; this.bStep.disabled = i === this.steps.length - 1;
    var on = {}; st.lines.forEach(function (n) { on[n] = 1; });
    Array.prototype.forEach.call(this.codeEl.children, function (s, n) { s.classList.toggle('on', !!on[n]); });
    var firstOn = this.codeEl.children[st.lines[0]];
    if (firstOn) { var c = this.codeEl; var top = firstOn.offsetTop - c.offsetTop; if (top < c.scrollTop || top > c.scrollTop + c.clientHeight - 24) c.scrollTop = top - 20; }
    var v = '<h5>Variables</h5>', keys = Object.keys(st.vars);
    if (!keys.length) v += '<div class="var"><span>—</span><span></span></div>';
    keys.forEach(function (k) {
      var changed = prev && JSON.stringify(prev.vars[k]) !== JSON.stringify(st.vars[k]);
      v += '<div class="var' + (changed ? ' changed' : '') + '"><span>' + esc(k) + '</span><span>' + esc(st.vars[k]) + '</span></div>';
    });
    this.varsEl.innerHTML = v;
  };

  /* ================= solved examples ================= */
  var EX = {};

  /* ---------- EASY: Two Sum with a notebook ---------- */
  EX.twosum = {
    fmt: function (v) { return '₹' + v; },
    code: `
int[] twoSum(int[] amt, int target) {
    Map<Integer, Integer> seen = new HashMap<>();   /*#init*/
    for (int i = 0; i < amt.length; i++) {          /*#loop*/
        int need = target - amt[i];                 /*#need*/
        if (seen.containsKey(need))                 /*#check*/
            return new int[]{seen.get(need), i};    /*#found*/
        seen.put(amt[i], i);                        /*#put*/
    }
    return new int[]{-1, -1};                       // no pair
}`,
    build: function (T) {
      var a = [300, 720, 160, 500, 180, 400], target = 900, seen = [], checks = 0;
      // what brute force would spend to find the same first pair
      var brute = 0, done = false;
      for (var x = 0; x < a.length && !done; x++) for (var y = x + 1; y < a.length; y++) { brute++; if (a[x] + a[y] === target) { done = true; break; } }
      function ents(extra, hot) { var e = seen.map(function (p) { return ['₹' + p[0], 'receipt ' + p[1], p[0] === hot ? 'hit' : '']; }); if (extra) e.push(extra); return e; }
      function M(extra, hot) { return { title: 'Notebook: amount → position (HashMap)', ents: ents(extra, hot) }; }
      T.step('init', { rows: [row('', a)], map: M(), vars: { target: target, checks: 0 }, msg: 'An empty notebook. We will read each receipt <b>once</b>, left to right.' });
      for (var i = 0; i < a.length; i++) {
        T.step('loop', { rows: [row('', a, { ptrs: { i: i } })], map: M(), vars: { target: target, i: i, checks: checks }, msg: 'Pick up receipt ' + i + ': <b>₹' + a[i] + '</b>.' });
        var need = target - a[i];
        T.step('need', { rows: [row('', a, { ptrs: { i: i }, marks: { [i]: 'hot' } })], map: M(), vars: { target: target, i: i, 'amt[i]': a[i], need: need, checks: checks }, msg: 'Its partner would have to be ₹900 − ₹' + a[i] + ' = <b>₹' + need + '</b>. No other amount can complete it.' });
        checks++;
        var hit = null; seen.forEach(function (p) { if (p[0] === need) hit = p; });
        if (hit) {
          T.step('check', { rows: [row('', a, { ptrs: { i: i }, marks: { [i]: 'hot', [hit[1]]: 'good' } })], map: M(null, need), vars: { target: target, i: i, 'amt[i]': a[i], need: need, checks: checks }, msg: 'Look up ₹' + need + ' in the notebook: <b>found</b>, at receipt ' + hit[1] + '. One lookup, no searching.' });
          T.step('found', { rows: [row('', a, { marks: { [i]: 'good', [hit[1]]: 'good' } })], map: M(null, need), vars: { target: target, answer: '[' + hit[1] + ', ' + i + ']', checks: checks, 'brute-force checks': brute }, msg: '<b>Return [' + hit[1] + ', ' + i + ']</b>: ₹' + a[hit[1]] + ' + ₹' + a[i] + ' = ₹900. Here: ' + checks + ' lookups vs ' + brute + ' pair checks. With 1 lakh receipts: ≤ 1 lakh lookups vs up to <b>500 crore</b> pair checks.' });
          return;
        }
        T.step('check', { rows: [row('', a, { ptrs: { i: i }, marks: { [i]: 'hot' } })], map: M(['₹' + need + '?', 'not seen', 'miss']), vars: { target: target, i: i, 'amt[i]': a[i], need: need, checks: checks }, msg: 'Look up ₹' + need + ': <b>not seen yet</b>. Its partner might still be ahead, so…' });
        seen.push([a[i], i]);
        var e = ents(); e[e.length - 1][2] = 'new';
        T.step('put', { rows: [row('', a, { ptrs: { i: i } })], map: { title: 'Notebook: amount → position (HashMap)', ents: e }, vars: { target: target, i: i, checks: checks }, msg: '…write ₹' + a[i] + ' into the notebook, so a <i>future</i> receipt can find it instantly.' });
      }
    }
  };

  /* ---------- MEDIUM: subarray sum = k (prefix sum + notebook) ---------- */
  EX.subk = {
    fmt: function (v, idx, ri) { if (v === null) return '·'; return ri === 0 && v > 0 ? '+' + v : v; },
    cellClass: function (v) { return v === null ? 'gap' : ''; },
    code: `
int countStretches(int[] change, int k) {
    Map<Integer, Integer> count = new HashMap<>();   /*#init*/
    count.put(0, 1);           // altitude 0 at the start  /*#init*/
    int prefix = 0, answer = 0;                       /*#init*/
    for (int i = 0; i < change.length; i++) {         /*#loop*/
        prefix += change[i];   // altitude now         /*#add*/
        answer += count.getOrDefault(prefix - k, 0);  /*#look*/
        count.merge(prefix, 1, Integer::sum);         /*#put*/
    }
    return answer;                                    /*#ret*/
}`,
    build: function (T) {
      var a = [3, 4, -7, 3, 1, 3, 1, -4], k = 7, n = a.length;
      var alt = a.map(function () { return null; }), count = [[0, 1]], prefix = 0, answer = 0, hist = [0];
      function M(hotKey, cls, extra) {
        var e = count.map(function (p) { return ['alt ' + p[0], p[1] + '×', p[0] === hotKey ? cls : '']; });
        if (extra) e.push(extra);
        return { title: 'Notebook: altitude → times I stood there', ents: e };
      }
      function R(o, o2) { return [row('climb', a, o || {}), row('altitude', alt, o2 || {})]; }
      T.step('init', { rows: R(), map: M(0, 'new'), vars: { k: k, prefix: 0, answer: 0 }, msg: 'Before hour 0 you stand at altitude <b>0</b>. Write that in the notebook: seen once.' });
      for (var i = 0; i < n; i++) {
        T.step('loop', { rows: R({ ptrs: { i: i } }), map: M(), vars: { k: k, i: i, prefix: prefix, answer: answer }, msg: 'Hour ' + i + ': the log says <b>' + (a[i] > 0 ? '+' : '') + a[i] + '</b>.' });
        prefix += a[i]; alt[i] = prefix; hist.push(prefix);
        T.step('add', { rows: R({ ptrs: { i: i }, marks: { [i]: 'hot' } }, { marks: { [i]: 'hot' } }), map: M(), vars: { k: k, i: i, prefix: prefix, answer: answer }, msg: 'Altitude now <b>' + prefix + '</b>. (Old altitude + this hour\'s change. Never re-add the past.)' });
        var need = prefix - k, starts = [];
        for (var j = 0; j < hist.length - 1; j++) if (hist[j] === need) starts.push(j);
        var c = starts.length;
        if (c) {
          answer += c;
          var desc = starts.map(function (s) { return 'hours ' + s + '–' + i + ' (' + a.slice(s, i + 1).map(function (x) { return x > 0 ? '+' + x : x; }).join(' ') + ')'; }).join(' and ');
          var marks = {}; for (var q = starts[starts.length - 1]; q <= i; q++) marks[q] = 'good';
          T.step('look', { rows: R({ ptrs: { i: i }, win: [starts[0], i], marks: marks }), map: M(need, 'hit'), vars: { k: k, i: i, prefix: prefix, 'prefix − k': need, answer: answer }, msg: 'To have climbed exactly 7 by now, I must have been at altitude <b>' + prefix + ' − 7 = ' + need + '</b> earlier. Notebook says: <b>' + c + '×</b>. So ' + c + ' new stretch' + (c > 1 ? 'es' : '') + ': ' + desc + '. answer = ' + answer + '.' });
        } else {
          T.step('look', { rows: R({ ptrs: { i: i } }), map: M(null, '', ['alt ' + need + '?', '0×', 'miss']), vars: { k: k, i: i, prefix: prefix, 'prefix − k': need, answer: answer }, msg: 'A 7-climb ending now needs a past altitude of ' + prefix + ' − 7 = <b>' + need + '</b>. Never stood there, so no stretch ends here.' });
        }
        var found = false; count.forEach(function (p) { if (p[0] === prefix) { p[1]++; found = true; } });
        if (!found) count.push([prefix, 1]);
        T.step('put', { rows: R({ ptrs: { i: i } }), map: M(prefix, 'new'), vars: { k: k, i: i, prefix: prefix, answer: answer }, msg: 'Record altitude ' + prefix + ' in the notebook, for stretches that might end later.' });
      }
      T.step('ret', { rows: R(), map: M(), vars: { k: k, answer: answer }, msg: '<b>Return ' + answer + '.</b> One pass, O(n) time, O(n) space. Brute force would check all n(n+1)/2 = ' + (n * (n + 1) / 2) + ' stretches; for 1 lakh hours that is 500 crore.' });
    }
  };

  /* ---------- JUNIOR solution: product except self ---------- */
  EX.product = {
    fmt: function (v) { return v === null ? '·' : v; },
    cellClass: function (v) { return v === null ? 'gap' : ''; },
    code: `
int[] productExceptSelf(int[] nums) {
    int n = nums.length;
    int[] ans = new int[n];                  /*#init*/
    ans[0] = 1;              // nothing left of 0  /*#init*/
    for (int i = 1; i < n; i++)              /*#lloop*/
        ans[i] = ans[i - 1] * nums[i - 1];   /*#left*/
    int right = 1;           // nothing right of n-1  /*#rinit*/
    for (int i = n - 1; i >= 0; i--) {       /*#rloop*/
        ans[i] *= right;                     /*#mul*/
        right *= nums[i];                    /*#right*/
    }
    return ans;                              /*#ret*/
}`,
    build: function (T) {
      var a = [2, 3, 4, 5], n = a.length, ans = [1, null, null, null], fin = {};
      function R(o1, o2) { var m = Object.assign({}, fin, (o2 || {}).marks || {}); return [row('nums', a, o1 || {}), row('ans', ans, { ptrs: (o2 || {}).ptrs || {}, marks: m })]; }
      T.step('init', { rows: R(null, { marks: { 0: 'hot' } }), vars: { n: n }, msg: 'Plan: <b>ans[i] = (product of everything LEFT of i) × (product of everything RIGHT of i)</b>. Pass 1 fills the left halves. ans[0] = 1 because nothing is left of index 0 (an empty product is 1).' });
      for (var i = 1; i < n; i++) {
        T.step('lloop', { rows: R({ ptrs: { i: i } }, { ptrs: { i: i } }), vars: { n: n, i: i }, msg: 'Left pass, i = ' + i + '.' });
        ans[i] = ans[i - 1] * a[i - 1];
        T.step('left', { rows: R({ marks: { [i - 1]: 'hot' } }, { ptrs: { i: i }, marks: { [i]: 'hot', [i - 1]: 'win' } }), vars: { n: n, i: i }, msg: 'ans[' + i + '] = ans[' + (i - 1) + '] × nums[' + (i - 1) + '] = ' + ans[i - 1] + ' × ' + a[i - 1] + ' = <b>' + ans[i] + '</b> = product of everything left of index ' + i + '. Reuse yesterday\'s product, add one factor.' });
      }
      var right = 1;
      T.step('rinit', { rows: R(), vars: { n: n, right: right }, msg: 'ans now holds every LEFT product. The right halves need no array: one running number <b>right</b>, sweeping from the end, is enough.' });
      for (i = n - 1; i >= 0; i--) {
        T.step('rloop', { rows: R({ ptrs: { i: i } }, { ptrs: { i: i } }), vars: { n: n, i: i, right: right }, msg: 'Right pass, i = ' + i + '. <b>right</b> = product of everything to the right of ' + i + ' = ' + right + '.' });
        var before = ans[i];
        ans[i] *= right; fin[i] = 'good';
        T.step('mul', { rows: R(null, { ptrs: { i: i } }), vars: { n: n, i: i, right: right }, msg: 'ans[' + i + '] = ' + before + ' (left) × ' + right + ' (right) = <b>' + ans[i] + '</b>. Final ✓. Check: ' + a.filter(function (_, j) { return j !== i; }).join(' × ') + ' = ' + ans[i] + '.' });
        right *= a[i];
        T.step('right', { rows: R({ marks: { [i]: 'hot' } }, { ptrs: { i: i } }), vars: { n: n, i: i, right: right }, msg: 'Fold nums[' + i + '] = ' + a[i] + ' into right → <b>' + right + '</b>, ready for index ' + (i - 1) + '.' });
      }
      T.step('ret', { rows: R(), vars: { right: right }, msg: '<b>Return [' + ans.join(', ') + '].</b> Two passes = O(n) time. Extra memory: just <i>right</i> → O(1) (the output array doesn\'t count). No division, so zeros are harmless.' });
    }
  };

  /* ---------- SENIOR solution: first missing positive (cyclic sort) ---------- */
  EX.fmp = {
    idxFmt: function (i) { return 'seat ' + (i + 1); },
    code: `
int firstMissingPositive(int[] a) {
    int n = a.length;                                      /*#init*/
    for (int i = 0; i < n; i++) {                          /*#loop*/
        while (a[i] >= 1 && a[i] <= n                      /*#cond*/
               && a[a[i] - 1] != a[i]) {                    /*#cond*/
            int home = a[i] - 1;          // v's seat      /*#swap*/
            int t = a[home]; a[home] = a[i]; a[i] = t;     /*#swap*/
        }
    }
    for (int i = 0; i < n; i++)                            /*#scan*/
        if (a[i] != i + 1) return i + 1;                   /*#found*/
    return n + 1;                                          /*#all*/
}`,
    build: function (T) {
      var a = [3, 4, -1, 1, 9, 2], n = a.length, swaps = 0;
      function seated(extra) { var m = {}; a.forEach(function (v, i) { if (v === i + 1) m[i] = 'good'; }); return Object.assign(m, extra || {}); }
      function R(ptrs, extra) { return [row('', a, { ptrs: ptrs || {}, marks: seated(extra) })]; }
      T.step('init', { rows: R(), vars: { n: n, swaps: 0 }, msg: 'n = 6, so the answer is somewhere in <b>1…7</b>. Only values 1…6 can block it, and each has a natural seat: <b>value v sits in seat v</b> (index v−1). Green = already in its own seat.' });
      for (var i = 0; i < n; i++) {
        T.step('loop', { rows: R({ i: i }), vars: { n: n, i: i, swaps: swaps }, msg: 'Visit seat ' + (i + 1) + ' (index ' + i + '), holding <b>' + a[i] + '</b>.' });
        for (;;) {
          var v = a[i], inRange = v >= 1 && v <= n, ok = inRange && a[v - 1] !== v;
          var why;
          if (v < 1) why = '<b>' + v + '</b> is ≤ 0. No seat exists for it; it can never block a positive answer. Leave it.';
          else if (v > n) why = '<b>' + v + '</b> > n = ' + n + '. Even if present, it can\'t block an answer ≤ ' + (n + 1) + '. Leave it.';
          else if (!ok && v - 1 === i) why = '<b>' + v + '</b> is already in its own seat. Move on.';
          else if (!ok) why = 'Seat ' + v + ' already holds a ' + v + ': this one is a <b>duplicate</b>. Leave it (this check is what stops an infinite loop on [1, 1]).';
          else why = '<b>' + v + '</b> is in range and seat ' + v + ' holds ' + a[v - 1] + ', not ' + v + '. It must go home.';
          T.step('cond', { rows: R({ i: i }, { [i]: 'hot' }), vars: { n: n, i: i, 'a[i]': v, swaps: swaps }, msg: why });
          if (!ok) break;
          var home = v - 1, t = a[home]; a[home] = a[i]; a[i] = t; swaps++;
          T.step('swap', { rows: R({ i: i, home: home }, { [i]: 'hot' }), vars: { n: n, i: i, home: home, swaps: swaps }, msg: 'Swap: ' + v + ' goes to seat ' + v + ' <b>for good</b>. ' + a[i] + ' lands in seat ' + (i + 1) + ', so check this seat again.' });
        }
      }
      T.step('scan', { rows: R(), vars: { n: n, swaps: swaps }, msg: 'Seating done with <b>' + swaps + ' swaps</b> (never more than n: each swap seats one value permanently). Now walk the seats.' });
      for (i = 0; i < n; i++) {
        if (a[i] !== i + 1) {
          T.step('found', { rows: R({ i: i }, { [i]: 'bad' }), vars: { n: n, i: i, 'a[i]': a[i], answer: i + 1 }, msg: 'Seat ' + (i + 1) + ' holds ' + a[i] + ', not ' + (i + 1) + '. So <b>' + (i + 1) + ' is missing. Return ' + (i + 1) + '.</b> O(n) time, O(1) extra space: the array was its own notebook.' });
          return;
        }
        T.step('scan', { rows: R({ i: i }, { [i]: 'hot' }), vars: { n: n, i: i, 'a[i]': a[i] }, msg: 'Seat ' + (i + 1) + ' holds ' + (i + 1) + '. Present.' });
      }
      T.step('all', { rows: R(), vars: { n: n, answer: n + 1 }, msg: 'Every seat 1…n is filled, so the answer is n + 1.' });
    }
  };

  /* ================= 1. growth race ================= */
  var CLASSES = [
    { lab: 'O(1)', col: '#2b8a3e', L: function () { return 0; }, dbl: 'n doubles → same work' },
    { lab: 'O(log n)', col: '#5c940d', L: function (n) { return Math.log10(Math.max(1, Math.log2(n))); }, dbl: 'n doubles → +1 step' },
    { lab: 'O(n)', col: '#0b7285', L: function (n) { return Math.log10(n); }, dbl: 'n doubles → ×2' },
    { lab: 'O(n log n)', col: '#1c7ed6', L: function (n) { return Math.log10(n * Math.max(1, Math.log2(n))); }, dbl: 'n doubles → a bit over ×2' },
    { lab: 'O(n²)', col: '#e8590c', L: function (n) { return 2 * Math.log10(n); }, dbl: 'n doubles → ×4' },
    { lab: 'O(2ⁿ)', col: '#c92a2a', L: function (n) { return n * Math.LOG10E * Math.LN2; }, dbl: 'n doubles → work gets squared' }
  ];
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  function pow10(L) { return '10' + String(Math.round(L)).replace(/\d/g, function (d) { return SUP[d]; }); }
  function fmtOps(L) { if (L === 0) return '1'; return L < 12 ? fmtIN(Math.pow(10, L)) : '≈ ' + (L > 1e6 ? 'unimaginable' : pow10(L)); }
  function fmtTime(L) {
    var s = L - 8; // log10 seconds
    if (s > 17.64) return '> age of the universe';
    var t = Math.pow(10, s);
    if (t < 1e-6) return '< 1 µs';
    if (t < 1e-3) return Math.round(t * 1e6) + ' µs';
    if (t < 1) return Math.round(t * 1e3) + ' ms';
    if (t < 120) return Math.round(t) + ' s';
    if (t < 7200) return Math.round(t / 60) + ' min';
    if (t < 172800) return Math.round(t / 3600) + ' hours';
    if (t < 3.15e7 * 2) return Math.round(t / 86400) + ' days';
    return fmtIN(t / 3.15e7) + ' years';
  }
  function race() {
    var s = $('#race-slider'), rows = $('#race-rows'); if (!s) return;
    var els = CLASSES.map(function (c) {
      var r = h('div', 'rrow');
      r.innerHTML = '<span class="lab" style="color:' + c.col + '">' + c.lab + '</span><div class="track"><div class="fill" style="background:' + c.col + '2e;border-right:3px solid ' + c.col + '"></div><div class="txt"><span class="o"></span><span class="t"></span></div></div><span class="dbl">' + c.dbl + '</span>';
      rows.appendChild(r); return r;
    });
    function upd() {
      var n = Math.max(2, Math.round(Math.pow(10, +s.value)));
      $('#race-n').textContent = 'n = ' + fmtIN(n);
      CLASSES.forEach(function (c, i) {
        var L = c.L(n), w = Math.max(2, Math.min(100, L / 18 * 100));
        els[i].querySelector('.fill').style.width = w + '%';
        els[i].querySelector('.o').textContent = fmtOps(L) + (L === 0 ? ' step' : ' steps');
        els[i].querySelector('.t').textContent = fmtTime(L);
      });
    }
    s.addEventListener('input', upd); upd();
  }

  /* ================= constraint decoder ================= */
  var DECODE = [
    { c: 'n ≤ 10', big: 'O(n!) is affordable', why: '10! ≈ 36 lakh orderings. They are inviting you to try every arrangement (permutations, backtracking).' },
    { c: 'n ≤ 20', big: 'O(2ⁿ) is affordable', why: '2²⁰ ≈ 10 lakh subsets. Try every include/exclude choice (bitmasks, backtracking).' },
    { c: 'n ≤ 500', big: 'O(n³)', why: '500³ = 12.5 crore steps ≈ 1 second. Triple loops survive (interval DP, Floyd–Warshall).' },
    { c: 'n ≤ 5,000', big: 'O(n²)', why: '5,000² = 2.5 crore. A double loop or a 2-D DP table is what they expect.' },
    { c: 'n ≤ 10⁵', big: 'O(n log n) or O(n)', why: '(10⁵)² = 10¹⁰ steps ≈ 100 seconds. Dead. You need sort + scan, hashing, two pointers, a heap or binary search. <b>This is the most common constraint in array rounds.</b> Both problems below use it.' },
    { c: 'n ≤ 10⁶', big: 'O(n), or a lean O(n log n)', why: 'n log n ≈ 2 crore, fine. Anything heavier dies. Think one pass: prefix sums, a window, a notebook.' },
    { c: 'n ≤ 10⁹', big: 'O(log n) or O(√n)', why: 'You can\'t even <i>read</i> 10⁹ numbers in time. The answer must come from math or binary search on the answer.' }
  ];
  function decoder() {
    var box = $('#decoder-chips'), out = $('#decoder-out'); if (!box) return;
    DECODE.forEach(function (d) {
      var b = h('button', 'chip', esc(d.c)); b.type = 'button';
      b.onclick = function () {
        box.querySelectorAll('.chip').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on');
        out.innerHTML = '<span class="verdict-big">' + d.big + '</span>' + d.why;
      };
      box.appendChild(b);
    });
  }

  /* ================= Big O carousel quiz ================= */
  var QUIZ = [
    { kind: 'time', code: 'for (int i = 0; i < n; i++)\n    for (int j = 0; j < n; j++)\n        count++;', q: 'Time?', opts: ['O(n)', 'O(n log n)', 'O(n²)'], a: 2, why: 'n rows × n columns = n² visits. Nested → multiply. The warm-up.' },
    { kind: 'time', code: 'for (int i = 0; i < n; i++)\n    for (int j = 0; j < i; j++)\n        count++;', q: 'Time? (the inner loop is shorter each round)', opts: ['O(n)', 'O(n log n)', 'O(n²)'], a: 2, why: '0 + 1 + 2 + … + (n−1) = n(n−1)/2. That\'s ½n², and ½ is a constant. Still O(n²). Halving the work never changes the shape.' },
    { kind: 'time', code: 'while (n > 1)\n    n = n / 2;', q: 'Time?', opts: ['O(1)', 'O(log n)', 'O(n)'], a: 1, why: 'How many halvings from n to 1? That question <i>is</i> the definition of log₂ n. 10 lakh → 20 rounds.' },
    { kind: 'time', code: 'for (int i = 0; i < n; i++)\n    for (int j = 1; j < n; j *= 2)\n        count++;', q: 'Time?', opts: ['O(n)', 'O(n log n)', 'O(n²)'], a: 1, why: 'The inner loop doubles j, so it runs log n times. n outer rounds × log n = O(n log n). Same shape as merge sort.' },
    { kind: 'time', code: 'for (int i = 0; i < n; i++) a++;\nfor (int j = 0; j < m; j++) b++;', q: 'Time?', opts: ['O(n)', 'O(n × m)', 'O(n + m)'], a: 2, why: 'One after another → add. And you can\'t drop m: nobody told you it\'s smaller than n. Two different inputs keep two letters.' },
    { kind: 'time', code: 'int left = 0;\nfor (int right = 0; right < n; right++) {\n    sum += a[right];\n    while (sum > k)\n        sum -= a[left++];\n}', q: 'Time? (a while inside a for… trap?)', opts: ['O(n)', 'O(n log n)', 'O(n²)'], a: 0, why: '<b>Trap!</b> Don\'t count loops, count moves. <i>left</i> only ever moves forward and can move at most n times <b>in total</b>, across all rounds. So ≤ n + n steps = O(n). This is why sliding windows are linear.' },
    { kind: 'time', code: 'List<Integer> list = new ArrayList<>(nums);\nwhile (!list.isEmpty())\n    list.remove(0);', q: 'Time? (looks like one loop)', opts: ['O(n)', 'O(n log n)', 'O(n²)'], a: 2, why: '<b>Hidden cost.</b> remove(0) on an ArrayList shuffles every remaining element one locker left (section 3): O(n) per call, n calls → O(n²). Use an ArrayDeque, or remove from the end.' },
    { kind: 'time', code: 'String s = "";\nfor (int i = 0; i < n; i++)\n    s += "x";', q: 'Time?', opts: ['O(n)', 'O(n log n)', 'O(n²)'], a: 2, why: 'Java Strings are immutable. Each += builds a brand-new string and copies all old characters: 1 + 2 + … + n = O(n²). StringBuilder appends in amortized O(1), making this O(n).' },
    { kind: 'space', code: 'int fact(int n) {\n    if (n <= 1) return 1;\n    return n * fact(n - 1);\n}', q: 'Extra space?', opts: ['O(1)', 'O(log n)', 'O(n)'], a: 2, why: 'No arrays, but n stack frames are alive at the deepest point, each waiting for the one below. Recursion depth = space. (A loop would be O(1).)' },
    { kind: 'space', code: 'int[] copy = Arrays.copyOf(a, n);\nArrays.sort(copy);\nreturn copy[n / 2];', q: 'Extra space?', opts: ['O(1)', 'O(log n)', 'O(n)'], a: 2, why: 'The copy is n ints. (The sort adds O(log n) of its own for primitives.) Biggest term wins: O(n). Sorting <i>a</i> itself would avoid the copy, if you\'re allowed to touch the input. Ask!' },
    { kind: 'space', code: 'int cur = a[0], best = a[0];\nfor (int i = 1; i < n; i++) {\n    cur = Math.max(a[i], cur + a[i]);\n    best = Math.max(best, cur);\n}', q: 'Time and extra space?', opts: ['O(n), O(n)', 'O(n), O(1)', 'O(n²), O(1)'], a: 1, why: 'Kadane: one pass, two variables. O(n) time, O(1) space. The best possible for "maximum subarray sum", since you must at least look at every number once.' }
  ];
  function carousel() {
    var host = $('#bigo-quiz'); if (!host) return;
    var cur = 0, res = QUIZ.map(function () { return null; });
    function score() { return res.filter(function (r) { return r === true; }).length; }
    function render() {
      if (cur >= QUIZ.length) {
        var sc = score();
        host.innerHTML = '<div class="qc-done"><b>' + sc + ' / ' + QUIZ.length + '</b>' + (sc >= 9 ? 'You read complexity like a reviewer. On to memory.' : sc >= 6 ? 'Solid. Re-read the traps (6, 7, 8): they\'re where interviews are won.' : 'Good start. Run it again: the second pass is where it sticks.') + '<p><button class="btn ghost" type="button">↺ Again</button></p></div>';
        host.querySelector('button').onclick = function () { cur = 0; res = res.map(function () { return null; }); render(); };
        return;
      }
      var q = QUIZ[cur];
      var dots = QUIZ.map(function (_, i) { return '<span class="' + (i === cur ? 'cur' : res[i] === true ? 'ok' : res[i] === false ? 'no' : '') + '"></span>'; }).join('');
      host.innerHTML = '<div class="qc-top"><span class="qc-kind ' + q.kind + '">' + (q.kind === 'space' ? '🧠 space' : '⏱️ time') + ' · ' + (cur + 1) + ' of ' + QUIZ.length + '</span><span class="qc-score">Score ' + score() + '</span></div>' +
        '<div class="qc-dots">' + dots + '</div><pre class="qc-code">' + esc(q.code) + '</pre><div class="qc-q">' + q.q + '</div><div class="qc-opts"></div><div class="qc-why"></div>' +
        '<div class="qc-nav"><button class="btn ghost" type="button" data-b>◀ Back</button><button class="btn" type="button" data-n>Next ▶</button></div>';
      var opts = host.querySelector('.qc-opts'), why = host.querySelector('.qc-why');
      var btns = q.opts.map(function (o, i) {
        var b = h('button', 'opt', esc(o)); b.type = 'button';
        b.onclick = function () {
          if (res[cur] !== null) return;
          res[cur] = i === q.a;
          btns.forEach(function (x, j) { x.disabled = true; if (j === q.a) x.classList.add('right'); else if (j === i) x.classList.add('wrong'); });
          why.innerHTML = (i === q.a ? '<b>✓ Yes.</b> ' : '<b>✗ Not quite.</b> ') + q.why; why.classList.add('show');
          host.querySelector('.qc-score').textContent = 'Score ' + score();
          host.querySelectorAll('.qc-dots span')[cur].className = res[cur] ? 'ok' : 'no';
        };
        opts.appendChild(b); return b;
      });
      if (res[cur] !== null) { // revisiting: show the answer
        btns.forEach(function (x, j) { x.disabled = true; if (j === q.a) x.classList.add('right'); });
        why.innerHTML = q.why; why.classList.add('show');
      }
      var back = host.querySelector('[data-b]'); back.disabled = cur === 0;
      back.onclick = function () { cur--; render(); };
      host.querySelector('[data-n]').onclick = function () { cur++; render(); };
    }
    render();
  }

  /* ================= 3. lockers ================= */
  function lockers() {
    var host = $('#lockers'), out = $('#locker-readout'); if (!host) return;
    var START = [42, 7, 19, 88, 3, 56, 21, 64], CAP = 10, BASE = 1000;
    var a, size, busy = false;
    function reset() { a = START.slice(); while (a.length < CAP) a.push(null); size = START.length; draw(); out.innerHTML = 'Tap a locker to see how the CPU finds it.'; }
    function draw(marks) {
      marks = marks || {};
      host.innerHTML = '';
      a.forEach(function (v, i) {
        var el = h('div', 'locker' + (v === null ? ' empty' : '') + (marks[i] ? ' ' + marks[i] : ''));
        el.innerHTML = '<div class="lv">' + (v === null ? '' : v) + '</div><div class="li">[' + i + ']</div><div class="la">@' + (BASE + i * 4) + '</div>';
        el.onclick = function () {
          if (busy) return;
          draw({ [i]: 'hot' });
          out.innerHTML = '<span class="formula">address = 1000 + ' + i + ' × 4 = ' + (BASE + i * 4) + '</span><br>' + (v === null ? 'Empty, but it still has an address: the row was reserved in one piece. ' : 'Value here: <b>' + v + '</b>. ') + 'One multiply, one add, then go straight there. No walking past the others. <b>O(1).</b>';
        };
        host.appendChild(el);
      });
    }
    function animate(moves, after) {
      busy = true; var k = 0;
      (function next() {
        if (k >= moves.length) { busy = false; after(); return; }
        var m = moves[k++]; a[m.to] = a[m.from]; a[m.from] = null;
        draw({ [m.to]: 'moved' });
        out.innerHTML = 'Shuffling… move <b>' + k + '</b>: locker [' + m.from + '] → [' + m.to + ']';
        setTimeout(next, 330);
      })();
    }
    $('#lk-far').onclick = function () {
      if (busy) return; draw();
      out.innerHTML = '<span class="formula">address = 1000 + 50,00,000 × 4 = ' + fmtIN(BASE + 5e6 * 4) + '</span><br>Still one multiply and one add. Index 3 or index 50 lakh costs the same. <b>That\'s what O(1) access means.</b>';
    };
    $('#lk-insert').onclick = function () {
      if (busy) return;
      if (size >= CAP) { draw(); out.innerHTML = '<b>The row is full.</b> A plain <code>int[]</code> can never grow: the lockers next door belong to someone else. You\'d have to rent a bigger row and copy everything. That is exactly what ArrayList does (below).'; return; }
      var moves = []; for (var j = size - 1; j >= 1; j--) moves.push({ from: j, to: j + 1 });
      animate(moves, function () { a[1] = 99; size++; draw({ 1: 'hot' }); out.innerHTML = 'Inserted 99 at index 1 after <b>' + moves.length + ' moves</b>. Everyone after the gap had to shift. Near the front of n items: ~n moves → <b>O(n)</b>. At the end: 0 moves → O(1).'; });
    };
    $('#lk-delete').onclick = function () {
      if (busy) return;
      if (size === 0) { out.innerHTML = 'Nothing left to delete. Tap Reset.'; return; }
      a[0] = null; var moves = []; for (var j = 1; j < size; j++) moves.push({ from: j, to: j - 1 });
      animate(moves, function () { size--; draw(); out.innerHTML = 'Deleted index 0 after <b>' + moves.length + ' moves</b> to close the gap. Arrays don\'t allow holes in the middle, so deleting at the front is <b>O(n)</b>.'; });
    };
    $('#lk-reset').onclick = function () { if (!busy) reset(); };
    reset();
  }

  /* ================= dynamic array ================= */
  function dynArray() {
    var boxes = $('#dyn-boxes'), stats = $('#dyn-stats'), msg = $('#dyn-msg'); if (!boxes) return;
    var cap, size, copies, pushes, lastCopied, resizes;
    function reset() { cap = 1; size = 0; copies = 0; pushes = 0; lastCopied = 0; resizes = 0; draw(); msg.innerHTML = 'Capacity 1, empty. Push something.'; }
    function push() {
      var copied = 0;
      if (size === cap) { copied = size; copies += size; cap *= 2; resizes++; }
      size++; pushes++; lastCopied = copied;
      return copied;
    }
    function draw() {
      var html = '';
      for (var i = 0; i < cap; i++) {
        var cls = i >= size ? '' : i === size - 1 ? 'new' : i < lastCopied ? 'copied' : 'full';
        html += '<span class="' + cls + '">' + (i < size && cap <= 64 ? i + 1 : '') + '</span>';
      }
      boxes.innerHTML = html;
      var avg = pushes ? (copies / pushes) : 0;
      stats.innerHTML = '<div><b>' + pushes + '</b>pushes</div><div><b>' + cap + '</b>capacity</div><div><b>' + copies + '</b>total copies</div><div class="avg"><b>' + avg.toFixed(2) + '</b>copies per push</div>';
    }
    $('#dyn-1').onclick = function () {
      if (pushes >= 200) { msg.innerHTML = 'That\'s plenty. The average is settled below 2. Tap Reset to watch again.'; return; }
      var c = push(); draw();
      msg.innerHTML = c ? '<b>Full!</b> Rent a row of ' + cap + ', copy all ' + c + ' old values (orange), then write. <b>Expensive push: ' + (c + 1) + ' writes.</b>' : 'Room available: <b>1 write</b>. Cheap push.';
    };
    $('#dyn-10').onclick = function () {
      var before = resizes, n = 0;
      while (n < 10 && pushes < 200) { push(); n++; }
      draw();
      msg.innerHTML = n + ' pushes, ' + (resizes - before) + ' of them triggered a resize. Notice: resizes get <b>rarer</b> as the row grows, because each one buys twice as much room. Total copies stay under 2 per push → <b>amortized O(1)</b>.';
    };
    $('#dyn-reset').onclick = reset;
    reset();
  }

  /* ================= toolbox whisper chips ================= */
  var WHISPER = [
    ['the array is sorted', 'two', 'Sorted order tells each finger which way to move. Also consider binary search.', 'binary'],
    ['pair to a target, unsorted', 'hash', 'For each x, remember what you\'ve seen and look up target − x.'],
    ['contiguous, all numbers ≥ 0', 'window', 'Adding an item only grows the sum, so the window always knows: grow or shrink.'],
    ['longest substring, no repeats', 'window', 'A variable window plus a set or last-seen map of what\'s inside.', 'hash'],
    ['subarray sum = k, negatives allowed', 'prefix', 'Windows break with negatives. Stretch sum = prefix now − prefix then, and a notebook counts the "thens".', 'hash'],
    ['many range-sum queries', 'prefix', 'Build once in O(n), answer each query as P[r+1] − P[l] in O(1).'],
    ['maximum subarray sum', 'kadane', 'Carry the running sum only while it helps; restart when it turns into a burden.'],
    ['"smallest X such that…"', 'binary', 'If "X works" flips from no to yes exactly once, binary search over X itself.'],
    ['for each i: all the others', 'sides', 'Precompute what\'s left and what\'s right of every index, then combine.'],
    ['values are 1…n, O(1) space', 'cyclic', 'Value v has a natural seat at index v−1. The array becomes its own hash table.'],
    ['next greater element', 'mono', 'Keep a stack of "still waiting" indexes; a bigger number resolves them all at once.'],
    ['seen before? duplicates?', 'hash', 'A HashSet turns "search the past" into a single lookup.']
  ];
  function whisper() {
    var box = $('#whisper-chips'), out = $('#whisper-out'), tools = $('#tools'); if (!box) return;
    WHISPER.forEach(function (w) {
      var b = h('button', 'chip', esc(w[0])); b.type = 'button';
      b.onclick = function () {
        var was = b.classList.contains('on');
        box.querySelectorAll('.chip').forEach(function (x) { x.classList.remove('on'); });
        tools.querySelectorAll('.tool').forEach(function (t) { t.classList.remove('lit'); });
        if (was) { tools.classList.remove('focus'); out.innerHTML = 'Tap a clue to light up the tool it points to.'; return; }
        b.classList.add('on'); tools.classList.add('focus');
        var names = [w[1]].concat(w[3] ? [w[3]] : []), titles = [];
        names.forEach(function (n) { var t = tools.querySelector('[data-tool="' + n + '"]'); if (t) { t.classList.add('lit'); titles.push(t.querySelector('h4').textContent); } });
        out.innerHTML = '<b>→ ' + titles.join(' + ') + '.</b> ' + w[2];
      };
      box.appendChild(b);
    });
  }

  /* ================= small MCQ ================= */
  function mcqMini(host, m) {
    var wrap = h('div', 'mcq-mini');
    wrap.appendChild(h('div', 'q', m.q));
    var why = h('div', 'why');
    var btns = m.opts.map(function (o, i) {
      var b = h('button', 'opt', o); b.type = 'button';
      b.onclick = function () {
        btns.forEach(function (x, j) { x.disabled = true; if (j === m.a) x.classList.add('right'); else if (j === i) x.classList.add('wrong'); });
        why.innerHTML = (i === m.a ? '<b>✓ Right.</b> ' : '<b>✗ Not this one.</b> ') + m.why; why.classList.add('show');
      };
      wrap.appendChild(b); return b;
    });
    wrap.appendChild(why);
    host.appendChild(wrap);
  }

  /* ================= problems ================= */
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(arr, r) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }

  function refProduct(nums) {
    var n = nums.length, ans = new Array(n); ans[0] = 1;
    for (var i = 1; i < n; i++) ans[i] = ans[i - 1] * nums[i - 1];
    var r = 1; for (i = n - 1; i >= 0; i--) { ans[i] = ans[i] * r; r *= nums[i]; }
    return ans.map(function (x) { return x === 0 ? 0 : x; });
  }
  function refFMP(nums) {
    var a = nums.slice(), n = a.length;
    for (var i = 0; i < n; i++) while (a[i] >= 1 && a[i] <= n && a[a[i] - 1] !== a[i]) { var j = a[i] - 1, t = a[j]; a[j] = a[i]; a[i] = t; }
    for (i = 0; i < n; i++) if (a[i] !== i + 1) return i + 1;
    return n + 1;
  }

  function stripCode(code) {
    return code.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, ' ').replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
  }

  var PROBLEMS = {
    junior: {
      key: 'junior', level: 'MAANG junior · medium', lc: 'LeetCode 238', minutes: 25,
      companies: 'Often reported from Amazon, Meta, Microsoft and Apple loops.',
      title: 'The broken ÷ key',
      story: 'A Chennai sweet-shop chain has n branches. For a combo-pricing formula, each branch needs <b>the product of every <i>other</i> branch\'s orders</b> today. The obvious shortcut, "multiply everything, then divide by my own", is out: the billing chip has <b>no division</b>, and some branches sold <b>zero</b> today.',
      stmt: '<p>Given an integer array <code>nums</code>, return an array <code>answer</code> where <code>answer[i]</code> is the product of all elements of <code>nums</code> except <code>nums[i]</code>.</p><p>You <b>must not use division</b>, and it must run in <b>O(n)</b> time.</p>',
      examples: ['nums = [1, 2, 3, 4]\n→     [24, 12, 8, 6]', 'nums = [-1, 1, 0, -3, 3]\n→     [0, 0, 9, 0, 0]'],
      cons: ['2 ≤ n ≤ 10⁵', '−30 ≤ nums[i] ≤ 30', 'Every answer fits in a 32-bit int', '<b>Follow-up:</b> O(1) extra space (the output array doesn\'t count)'],
      check: { q: 'Before coding. n can be 10⁵. The obvious double loop (for each i, multiply all the others) costs about…', opts: ['10⁵ steps: fine', '10¹⁰ steps: about 100 seconds, too slow', '10⁷ steps: fine'], a: 1, why: '10⁵ × 10⁵ = 10¹⁰. The constraint is telling you: <b>O(n)</b>, each element touched a constant number of times. Now: what could you compute <i>once</i> and reuse?' },
      hints: [
        'Split <code>answer[i]</code> into two halves: <b>(product of everything left of i) × (product of everything right of i)</b>. Neither half contains nums[i], so no division is needed.',
        'All the left products can be built in one left-to-right pass: <code>left[i] = left[i−1] × nums[i−1]</code>, starting from <code>left[0] = 1</code>. Right products: same idea, right to left.',
        'For O(1) extra space: write the left products straight into the output array. Then sweep from the right with a <b>single running variable</b>, multiplying it in as you go.'
      ],
      fname: 'productExceptSelf',
      starter: '/**\n * @param {number[]} nums\n * @return {number[]}\n */\nfunction productExceptSelf(nums) {\n    // Your code here. Java habits work: for loops, nums.length, nums[i].\n    \n}\n',
      cases: function () {
        var r = rng(238), out = [];
        function add(name, inp, opt) { out.push(Object.assign({ name: name, input: inp, expect: refProduct(inp) }, opt || {})); }
        add('Example 1', [1, 2, 3, 4], { sample: true });
        add('Example 2', [-1, 1, 0, -3, 3], { sample: true });
        add('Two items', [2, 3]);
        add('Two zeros', [0, 0]);
        add('One zero inside', [5, 0, 2]);
        add('All ones', [1, 1, 1, 1, 1]);
        add('Negatives', [-2, -3, 4]);
        add('Zero among negatives', [4, -1, 0, 2, -3]);
        add('Opposite pair', [10, -10]);
        var big = []; for (var i = 0; i < 1000; i++) big.push(r() < 0.5 ? -1 : 1);
        for (i = 0; i < 20; i++) big[Math.floor(r() * 1000)] = 2;
        add('1,000 random', big);
        var z = big.slice(); z[617] = 0; add('1,000 with one zero', z);
        var perf = []; for (i = 0; i < 200000; i++) perf.push(r() < 0.5 ? -1 : 1);
        for (i = 0; i < 20; i++) perf[Math.floor(r() * 200000)] = 2;
        add('Speed: n = 2,00,000', perf, { perf: true, budget: 2500 });
        return out;
      },
      slowMsg: 'An O(n²) solution needs about 4 × 10¹⁰ steps here: minutes, not milliseconds. Each element should be touched a constant number of times.',
      lint: function (code) {
        var c = stripCode(code), notes = [];
        if (/[\w)\]]\s*\/(?![\/*=])\s*[\w(\-]/.test(c) || /\/=/.test(c)) notes.push({ hard: true, t: 'It looks like you used <b>division</b>, which the problem bans. (It also breaks on zeros.)' });
        var allocs = (c.match(/(?:new\s+)?\bArray\s*\(|\bArray\.from\b|\.slice\s*\(|\.map\s*\(|=\s*\[\s*\]|\.concat\s*\(/g) || []).length;
        if (allocs > 1) notes.push({ hard: false, t: 'You seem to build <b>' + allocs + ' arrays</b>. Correct and O(n), and a fine first answer. The follow-up asks for O(1) extra space: can the output array hold the left products, with one variable for the right side?' });
        return notes;
      },
      winMsg: 'O(n) time, O(1) extra space, no division. That\'s the answer interviewers hope to see, and the follow-up handled.',
      solutionPg: 'product',
      solution: '<p><b>The idea in one line:</b> everything except me = everything to my left × everything to my right.</p><p><b>Pass 1 (→):</b> <code>ans[i]</code> = product of <code>nums[0..i−1]</code>, built from <code>ans[i−1]</code> in one multiplication. <b>Pass 2 (←):</b> a running <code>right</code> holds the product of <code>nums[i+1..]</code>; multiply it into <code>ans[i]</code>, then fold <code>nums[i]</code> into it.</p><p><b>Cost:</b> 2 passes → O(n) time. Extra memory: one variable → O(1). Zeros need no special case because nothing is ever divided.</p>',
      talk: ['"Can I clarify: are zeros possible? Does the product fit in an int?" (zeros: yes; fits: yes)', '"Brute force is O(n²). Division would be O(n) but it\'s banned and fails on zeros."', '"answer[i] = left product × right product. Two arrays gives O(n) time and space."', '"Follow-up: store left in the output, right as one variable → O(1) extra."', '"Test: [2,3], a single zero, two zeros, negatives."'],
      follow: [
        { q: 'Interviewer: "If division <i>were</i> allowed, would total ÷ nums[i] just work?"', opts: ['Yes, always', 'No: zeros. One zero makes the total 0, and dividing by that zero crashes', 'No: negative numbers break it'], a: 1, why: 'The full answer counts zeros. <b>0 zeros:</b> total ÷ x works. <b>1 zero:</b> only the zero\'s slot is non-zero (product of the rest). <b>2+ zeros:</b> everything is 0. Saying this unprompted is an edge-case signal.' },
        { q: 'What is the extra space of the two-pass solution?', opts: ['O(n): it builds the answer array', 'O(1): only <code>right</code>; the output array doesn\'t count', 'O(log n)'], a: 1, why: 'By convention the required output isn\'t "extra". Say the convention out loud: "O(1) auxiliary, O(n) including output."' },
        { q: 'Interviewer: "Now values go up to 10⁹." What do you say first?', opts: ['Switch int to long and move on', 'Ask whether the product still fits. If not, do they want it modulo a prime, or exact (BigInteger)?', 'Use double for range'], a: 1, why: '30 numbers of 10⁹ overflow even a long (~9.2 × 10¹⁸), and double silently loses precision. Clarifying the contract <i>before</i> coding is exactly what they listen for.' }
      ]
    },
    senior: {
      key: 'senior', level: 'MAANG senior · hard', lc: 'LeetCode 41', minutes: 40,
      companies: 'Often reported from Amazon, Google and Microsoft loops. A favourite for testing first-principles thinking.',
      title: 'The smallest free locker token',
      story: 'Bengaluru Metro\'s smart lockers keep a messy list of issued tokens: cancelled ones (negative), typos (absurdly big) and duplicates. A passenger walks up. <b>Hand them the smallest positive token not in the list.</b> The controller is an old embedded chip: it may scan the list a few times and rearrange it, but it has <b>no spare memory</b> beyond a few variables.',
      stmt: '<p>Given an unsorted integer array <code>nums</code>, return the <b>smallest positive integer</b> that does not appear in it.</p><p>Your algorithm must run in <b>O(n) time</b> and use <b>O(1) auxiliary space</b>. You may modify <code>nums</code>.</p>',
      examples: ['nums = [1, 2, 0]          → 3', 'nums = [3, 4, -1, 1]       → 2', 'nums = [7, 8, 9, 11, 12]   → 1'],
      cons: ['1 ≤ n ≤ 10⁵', '−2³¹ ≤ nums[i] ≤ 2³¹ − 1', 'Duplicates allowed', 'O(n) time <b>and</b> O(1) extra space, both required'],
      check: { q: 'The rules demand O(n) time <b>and</b> O(1) extra space. Which of your usual tools just got banned?', opts: ['A for loop', 'A HashSet of seen numbers, and sorting', 'Swapping two elements'], a: 1, why: 'A HashSet is O(n) space; sorting is O(n log n) time. Either is a great answer in a junior round. Here they are the trap: the interviewer wants to see if you can make <b>the array itself</b> do the remembering.' },
      hints: [
        'Think about the <b>range of possible answers</b>. With n numbers, can the answer ever be bigger than n + 1? (To block 1, 2, …, n+1 you would need n+1 numbers.)',
        'So only the values <b>1…n</b> matter. And you have exactly n slots, index 0…n−1. Value v has a natural "seat": <b>index v − 1</b>.',
        'Walk the array. While the current value v is in 1…n and not already in its seat, <b>swap it into seat v−1</b>. Then scan: the first index i where <code>a[i] ≠ i + 1</code> gives the answer i + 1. If none, n + 1.',
        '<b>The trap:</b> guard the swap with <code>a[v−1] !== v</code>, not <code>a[i] !== i+1</code>. With duplicates like [1, 1], the second check swaps two equal values forever. And for the interviewer: each swap seats one value for good, so total swaps ≤ n. That\'s why the while-inside-for is still O(n).'
      ],
      fname: 'firstMissingPositive',
      starter: '/**\n * @param {number[]} nums\n * @return {number}\n */\nfunction firstMissingPositive(nums) {\n    // Your code here. Swap in JS: [a[i], a[j]] = [a[j], a[i]];\n    \n}\n',
      cases: function () {
        var r = rng(41), out = [];
        function add(name, inp, opt) { out.push(Object.assign({ name: name, input: inp, expect: refFMP(inp) }, opt || {})); }
        add('Example 1', [1, 2, 0], { sample: true });
        add('Example 2', [3, 4, -1, 1], { sample: true });
        add('Example 3', [7, 8, 9, 11, 12], { sample: true });
        add('Single 1', [1]);
        add('Single 2', [2]);
        add('Duplicate trap [1,1]', [1, 1]);
        add('Duplicate trap [2,2]', [2, 2]);
        add('All present', [1, 2, 3]);
        add('All non-positive', [0, -1, -2]);
        add('Reversed', [2, 1]);
        add('Huge value', [1, 1000]);
        add('Int extremes', [-2147483648, 2147483647]);
        add('Many duplicates', [3, 3, 1, 1, 2, 2]);
        var p = []; for (var i = 1; i <= 1000; i++) p.push(i);
        p[536] = 1; shuffle(p, r);
        add('1,000 shuffled, one gap', p);
        var q = []; for (i = 1; i <= 200000; i++) q.push(i);
        q[123455] = -5; shuffle(q, r);
        add('Speed: n = 2,00,000', q, { perf: true, budget: 2500 });
        return out;
      },
      slowMsg: 'Checking 1, 2, 3, … with a scan each time is O(n²): about 2.5 × 10¹⁰ steps on this input. You need O(n).',
      lint: function (code) {
        var c = stripCode(code), notes = [];
        if (/new\s+(Set|Map|WeakMap)\b/.test(c)) notes.push({ hard: true, t: 'You used a <b>Set/Map</b>. That\'s O(n) extra space, the exact tool the rules ban. In a senior round this passes the tests but fails the interview.' });
        if (/\.sort\s*\(/.test(c)) notes.push({ hard: true, t: 'You used <b>sort</b>: O(n log n) time, not O(n). Close, but the bar here is linear.' });
        if (/(?:new\s+)?\bArray\s*\(|\bArray\.from\b|\.slice\s*\(|\.map\s*\(|\.filter\s*\(|\.concat\s*\(|=\s*\[\s*\]|\.\.\.\s*\w|=\s*\{\s*\}/.test(c)) notes.push({ hard: true, t: 'You seem to <b>allocate a new array or object</b> (copy, filter, map or an empty [] / {}). That\'s O(n) extra space. Can the input array be its own notebook?' });
        return notes;
      },
      winMsg: 'O(n) time, O(1) extra space, duplicates and extremes handled. This is the solution that separates senior candidates. Now try the follow-ups below.',
      solutionPg: 'fmp',
      solution: '<p><b>Three first-principles moves:</b></p><p>1. <b>Shrink the search space.</b> n numbers can block at most n answers, so the answer is in <b>1…n+1</b> (pigeonhole). Everything ≤ 0 or > n is noise.</p><p>2. <b>Turn the array into the hash table.</b> Values 1…n map perfectly onto seats 0…n−1. "Is v present?" becomes "is <code>a[v−1] == v</code>?"</p><p>3. <b>Seat everyone with swaps</b>, then the first wrong seat names the answer.</p><p><b>Why the while loop is still O(n):</b> every successful swap puts one value into its final seat, and a seated value never moves again. So there are at most n swaps <i>in total</i>, across all iterations. Count moves, not loops (quiz question 6, again).</p>',
      talk: ['"Clarify: may I modify the input? Duplicates? Negatives?" (yes, yes, yes)', '"Brute: try 1, 2, 3… with a scan each: O(n²). Better: HashSet, O(n) time and O(n) space. Or sort, O(n log n)."', '"Key insight: the answer is in 1…n+1, so values map onto indexes. The array can be its own set."', '"Cyclic sort with a duplicate-safe guard, then scan. O(n) amortized: each swap seats one value forever."', '"Edge tests: [1], [2], [1,1], all negatives, already 1…n."'],
      follow: [
        { q: 'Interviewer: "There\'s a <i>while</i> inside your <i>for</i>. Isn\'t that O(n²)?"', opts: ['Yes, worst case O(n²)', 'No, O(n log n)', 'No, O(n): each swap seats a value permanently, so at most n swaps in total'], a: 2, why: 'This is amortized analysis, and seniors are expected to say it crisply: bound the <b>total</b> number of swaps across the whole run, not per iteration.' },
        { q: 'Interviewer: "Now the array is <b>read-only</b>, and memory must stay tiny." What\'s the honest answer?', opts: ['Same O(n) time / O(1) space, with a cleverer trick', 'Name the trade-off: an n-bit bitset gives O(n) time with n/8 bytes, or truly O(1) space costs O(n²) time. Ask which matters more.', 'Sort it first'], a: 1, why: 'Without writing into the input there\'s no free notebook. Seniors don\'t pretend: they name the trade-off and quantify it (10⁵ bits is just 12.5 KB, often the pragmatic pick). Sorting needs writes, so it\'s out.' },
        { q: 'Interviewer: "10 billion user IDs in a file. 64 MB of RAM. Find the smallest unused positive ID."', opts: ['Load them all into a HashSet', 'Windowed bitmap: 64 MB = ~53 crore bits. Each pass over the file marks one 53-crore-wide ID range; stop at the first range with an unmarked bit', 'Read the IDs one by one and keep the minimum'], a: 1, why: 'A HashSet of 10¹⁰ IDs needs well over 100 GB. The bitmap trades extra <b>passes over the disk</b> for memory, and since answers are usually small, the first pass typically finds it. An external sort + scan also works but costs far more disk I/O. The minimum ID tells you nothing about gaps.' }
      ]
    }
  };

  /* ================= judge (Web Worker) ================= */
  var WORKER_SRC = [
    'self.onmessage = function (e) {',
    '  var d = e.data, fn;',
    '  var logs = [];',
    '  var con = { log: function () { if (logs.length < 20) logs.push([].map.call(arguments, function (a) { try { return typeof a === "string" ? a : JSON.stringify(a); } catch (x) { return String(a); } }).join(" ")); } };',
    '  con.error = con.warn = con.info = con.log;',
    '  try { fn = (new Function("console", d.code + "\\n;return (typeof " + d.fname + " === \\"function\\") ? " + d.fname + " : null;"))(con); }',
    '  catch (err) { postMessage({ type: "compile", error: String(err && err.message || err) }); return; }',
    '  if (!fn) { postMessage({ type: "compile", error: "I could not find a function named " + d.fname + "." }); return; }',
    '  for (var i = 0; i < d.cases.length; i++) {',
    '    var inp = d.cases[i].slice(), out, err = null, t0 = performance.now();',
    '    try { out = fn(inp); } catch (ex) { err = String(ex && ex.message || ex); }',
    '    postMessage({ type: "case", i: i, out: out, err: err, ms: performance.now() - t0, logs: logs.splice(0) });',
    '  }',
    '  postMessage({ type: "done" });',
    '};'
  ].join('\n');

  function judge(code, prob, cases, onUpdate, onDone) {
    var url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    var w = new Worker(url), results = cases.map(function () { return { state: 'wait' }; }), next = 0, timer = null, finished = false;
    function arm() {
      clearTimeout(timer);
      if (next >= cases.length) return;
      timer = setTimeout(function () {
        w.terminate(); URL.revokeObjectURL(url);
        results[next] = { state: 'slow', ms: cases[next].budget || 2000 };
        for (var k = next + 1; k < cases.length; k++) results[k] = { state: 'skip' };
        finish();
      }, cases[next].budget || 2000);
    }
    function finish() { if (finished) return; finished = true; clearTimeout(timer); onUpdate(results); onDone(results, null); }
    w.onmessage = function (e) {
      var m = e.data;
      if (m.type === 'compile') { clearTimeout(timer); w.terminate(); URL.revokeObjectURL(url); finished = true; onDone(results, m.error); return; }
      if (m.type === 'case') {
        var c = cases[m.i], ok = !m.err && same(m.out, c.expect);
        results[m.i] = { state: m.err ? 'error' : ok ? 'pass' : 'fail', out: m.out, err: m.err, ms: m.ms, logs: m.logs };
        next = m.i + 1; onUpdate(results); arm();
      }
      if (m.type === 'done') { w.terminate(); URL.revokeObjectURL(url); finish(); }
    };
    w.onerror = function (e) { e.preventDefault(); clearTimeout(timer); w.terminate(); finished = true; onDone(results, e.message || 'Your code threw an error.'); };
    w.postMessage({ code: code, fname: prob.fname, cases: cases.map(function (c) { return c.input; }) });
    arm();
  }
  function same(a, b) {
    if (Array.isArray(b)) { if (!a || typeof a.length !== 'number' || a.length !== b.length) return false; for (var i = 0; i < b.length; i++) if (a[i] !== b[i]) return false; return true; }
    return a === b;
  }
  function show(v) {
    if (v === undefined) return 'undefined (did you forget to return?)';
    if (Array.isArray(v)) { var s = v.length > 14 ? v.slice(0, 12).join(', ') + ', … (' + fmtIN(v.length) + ' items)' : v.join(', '); return '[' + s + ']'; }
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }

  /* ================= solve panel ================= */
  var CRIB = [
    ['int[] a = new int[n];', 'const a = new Array(n).fill(0);'],
    ['int x = 5; long y = 0;', 'let x = 5, y = 0;'],
    ['Map<Integer,Integer> m = new HashMap<>();', 'const m = new Map();  m.set(k, v)  m.get(k) ?? 0  m.has(k)'],
    ['Set<Integer> s = new HashSet<>();', 'const s = new Set();  s.add(x)  s.has(x)'],
    ['a / b  (int division)', 'Math.trunc(a / b)'],
    ['swap a[i], a[j]', '[a[i], a[j]] = [a[j], a[i]];'],
    ['System.out.println(x);', 'console.log(x);  (shown under the test)']
  ];

  function solvePanel(host, P) {
    var KEY = 'dsa-arrays-' + P.key;
    var solved = store.get(KEY + '-solved') === '1';
    host.innerHTML = '';

    /* --- problem card --- */
    var card = h('div', 'solve-card');
    card.innerHTML = '<div class="ex-head"><span class="level ' + (P.key === 'senior' ? 'hard' : 'medium') + '">' + P.level + '</span><span class="tag">' + P.lc + '</span></div>' +
      '<h3>' + P.title + '</h3><p class="companies">' + P.companies + '</p><p>' + P.story + '</p>' +
      '<div class="stmt">' + P.stmt + '</div><div class="exs">' + P.examples.map(function (e) { return '<div>' + esc(e) + '</div>'; }).join('') + '</div>' +
      '<ul class="cons">' + P.cons.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ul>' +
      '<div class="timer-row"><span>Interview clock</span><span class="timer">' + P.minutes + ':00</span><button class="btn" type="button" data-t="go">▶ Start</button><button class="btn ghost" type="button" data-t="reset">↺</button></div>';
    host.appendChild(card);
    timerWidget(card, P.minutes);

    /* --- checkpoint --- */
    var cp = h('div', 'solve-card'); cp.appendChild(h('h4', null, '🧭 Checkpoint · think before typing'));
    mcqMini(cp, P.check); host.appendChild(cp);

    /* --- hints --- */
    var hc = h('div', 'solve-card hints'); hc.appendChild(h('h4', null, '💡 Hint ladder · one rung at a time'));
    var hintEls = P.hints.map(function (t, i) { var d = h('div', 'hint', '<b>Hint ' + (i + 1) + '.</b> ' + t); hc.appendChild(d); return d; });
    var shown = 0, hb = h('button', 'btn ghost', 'Show hint 1 of ' + P.hints.length); hb.type = 'button'; hb.style.marginTop = '8px';
    hb.onclick = function () { if (shown < hintEls.length) hintEls[shown++].classList.add('show'); hb.textContent = shown < hintEls.length ? 'Show hint ' + (shown + 1) + ' of ' + P.hints.length : 'No more hints. You have everything.'; hb.disabled = shown >= hintEls.length; };
    hc.appendChild(hb); host.appendChild(hc);

    /* --- editor --- */
    var ed = h('div', 'solve-card'); ed.appendChild(h('h4', null, '⌨️ Your solution · JavaScript, runs in your browser'));
    var crib = h('details', 'crib', '<summary>Java → JavaScript in 7 lines</summary><table>' + CRIB.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>');
    ed.appendChild(crib);
    var ta = h('textarea', 'editor'); ta.spellcheck = false; ta.setAttribute('autocapitalize', 'off'); ta.setAttribute('autocomplete', 'off'); ta.setAttribute('aria-label', 'Code editor');
    ta.value = store.get(KEY + '-code') || P.starter;
    ed.appendChild(ta);
    var bar = h('div', 'ed-bar');
    var bRun = h('button', 'btn ghost', '▶ Run examples'), bSub = h('button', 'btn', '✔ Submit (all tests)'), bRst = h('button', 'btn ghost', '↺ Starter code');
    [bRun, bSub, bRst].forEach(function (b) { b.type = 'button'; bar.appendChild(b); });
    bar.appendChild(h('span', 'kbd', 'Ctrl/⌘ + Enter = Submit'));
    ed.appendChild(bar);
    var resEl = h('div', 'results'), verdict = h('div');
    ed.appendChild(resEl); ed.appendChild(verdict);
    host.appendChild(ed);
    editorKeys(ta, function () { bSub.click(); });
    ta.addEventListener('input', function () { store.set(KEY + '-code', ta.value); });

    var rstArmed = false;
    bRst.onclick = function () {
      if (!rstArmed) { rstArmed = true; bRst.textContent = 'Tap again to wipe your code'; setTimeout(function () { rstArmed = false; bRst.textContent = '↺ Starter code'; }, 2500); return; }
      rstArmed = false; bRst.textContent = '↺ Starter code'; ta.value = P.starter; store.set(KEY + '-code', ta.value);
    };

    var allCases = null;
    function run(full) {
      allCases = allCases || P.cases();
      var cases = full ? allCases : allCases.filter(function (c) { return c.sample; });
      bRun.disabled = bSub.disabled = true; verdict.innerHTML = '';
      judge(ta.value, P, cases, function (res) { drawResults(resEl, cases, res); }, function (res, compileErr) {
        bRun.disabled = bSub.disabled = false;
        if (compileErr) { resEl.innerHTML = ''; verdict.innerHTML = '<div class="verdict-banner lose"><b class="big">Didn\'t run</b>' + esc(compileErr) + '</div>'; return; }
        drawResults(resEl, cases, res);
        var pass = res.filter(function (r) { return r.state === 'pass'; }).length, slow = res.some(function (r) { return r.state === 'slow'; });
        if (!full) {
          verdict.innerHTML = pass === cases.length ? '<div class="verdict-banner almost"><b class="big">Examples pass ✓</b>Now <b>Submit</b>: the hidden tests include duplicates, zeros, extremes and a 2-lakh speed test.</div>' : '<div class="verdict-banner lose"><b class="big">' + pass + ' / ' + cases.length + ' examples pass</b>Trace the failing one by hand, or add <code>console.log</code> to peek inside.</div>';
          return;
        }
        if (pass === cases.length) {
          var notes = P.lint(ta.value), hard = notes.some(function (n) { return n.hard; });
          if (!notes.length) verdict.innerHTML = '<div class="verdict-banner win"><b class="big">🎉 Accepted · ' + pass + ' / ' + cases.length + '</b>' + P.winMsg + '</div>';
          else verdict.innerHTML = '<div class="verdict-banner almost"><b class="big">' + (hard ? 'Tests pass, but the interviewer would push back' : 'Accepted, with a follow-up') + '</b>' + notes.map(function (n) { return n.t; }).join('<br>') + '</div>';
          markSolved();
        } else if (slow) {
          verdict.innerHTML = '<div class="verdict-banner lose"><b class="big">⏳ Too slow</b>' + P.slowMsg + '</div>';
        } else {
          verdict.innerHTML = '<div class="verdict-banner lose"><b class="big">' + pass + ' / ' + cases.length + ' tests pass</b>Look at the first red test: its name tells you which edge case bit you. The hint ladder is there if you want it.</div>';
        }
      });
    }
    bRun.onclick = function () { run(false); };
    bSub.onclick = function () { run(true); };

    /* --- solution (locked) --- */
    var sol = h('div', 'solve-card'); host.appendChild(sol);
    function markSolved() { if (!solved) { solved = true; store.set(KEY + '-solved', '1'); } openSolution(true); }
    function openSolution(won) {
      if (sol.getAttribute('data-open')) return;
      sol.setAttribute('data-open', '1');
      sol.innerHTML = '<h4>' + (won ? '🏆 Compare with the reference' : '📖 Walkthrough') + '</h4><div class="sol-text">' + P.solution + '</div><div data-sol-pg></div>' +
        '<h4 style="margin-top:16px">🗣️ How a strong candidate narrates it</h4><ol class="cons">' + P.talk.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' +
        '<h4 style="margin-top:16px">🔥 Interviewer follow-ups</h4><div data-follow></div>';
      new Playground(sol.querySelector('[data-sol-pg]'), EX[P.solutionPg]);
      var fh = sol.querySelector('[data-follow]');
      P.follow.forEach(function (f) { mcqMini(fh, f); });
    }
    if (solved) openSolution(true);
    else {
      sol.innerHTML = '<div class="locked"><p>🔒 The full walkthrough, a step-by-step playground of the optimal solution and the interviewer\'s follow-ups unlock when you pass all tests.</p><button class="btn ghost" type="button">I\'m stuck. Show me anyway</button></div>';
      var giveUp = sol.querySelector('button'), armed = false;
      giveUp.onclick = function () {
        if (!armed) { armed = true; giveUp.textContent = 'Sure? Have you tried all ' + P.hints.length + ' hints? Tap again'; return; }
        openSolution(false);
      };
    }
  }

  function drawResults(el, cases, res) {
    el.innerHTML = '';
    cases.forEach(function (c, i) {
      var r = res[i] || { state: 'wait' };
      var cls = r.state === 'pass' ? 'pass' : r.state === 'slow' ? 'slow' : (r.state === 'fail' || r.state === 'error') ? 'fail' : '';
      var icon = { pass: '✅', fail: '❌', error: '💥', slow: '⏳', skip: '⏭️', wait: '…' }[r.state];
      var right = r.state === 'pass' || r.state === 'fail' || r.state === 'error' ? (r.ms < 1 ? '< 1 ms' : Math.round(r.ms) + ' ms') : r.state === 'slow' ? 'over ' + (r.ms / 1000) + ' s' : r.state === 'skip' ? 'not run' : 'running';
      var d = h('div', 'res ' + cls);
      var body = '';
      if (r.state === 'fail') body = 'input:    ' + show(c.input) + '\nexpected: ' + show(c.expect) + '\nyours:    ' + show(r.out);
      else if (r.state === 'error') body = 'input: ' + show(c.input) + '\nerror: ' + r.err;
      else if (r.state === 'slow') body = 'Stopped after the time limit. Infinite loop, or not O(n) yet.';
      if (r.logs && r.logs.length) body += (body ? '\n' : '') + 'console: ' + r.logs.join(' | ');
      d.innerHTML = '<div class="rh"><span>' + icon + ' ' + esc(c.name) + '</span><span>' + right + '</span></div>' + (body ? '<pre>' + esc(body) + '</pre>' : '');
      el.appendChild(d);
    });
  }

  function editorKeys(ta, submit) {
    ta.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); submit(); return; }
      var s = ta.selectionStart, en = ta.selectionEnd, v = ta.value;
      if (e.key === 'Tab') {
        e.preventDefault();
        ta.value = v.slice(0, s) + '    ' + v.slice(en); ta.selectionStart = ta.selectionEnd = s + 4;
        ta.dispatchEvent(new Event('input'));
      } else if (e.key === 'Enter' && !e.shiftKey) {
        var lineStart = v.lastIndexOf('\n', s - 1) + 1, line = v.slice(lineStart, s), ind = (line.match(/^\s*/) || [''])[0];
        if (/[{(\[]\s*$/.test(line)) ind += '    ';
        e.preventDefault();
        ta.value = v.slice(0, s) + '\n' + ind + v.slice(en); ta.selectionStart = ta.selectionEnd = s + 1 + ind.length;
        ta.dispatchEvent(new Event('input'));
      } else if (e.key === '}') {
        var ls = v.lastIndexOf('\n', s - 1) + 1, before = v.slice(ls, s);
        if (/^\s{4,}$/.test(before)) { e.preventDefault(); ta.value = v.slice(0, s - 4) + '}' + v.slice(en); ta.selectionStart = ta.selectionEnd = s - 3; ta.dispatchEvent(new Event('input')); }
      }
    });
  }

  function timerWidget(card, minutes) {
    var el = card.querySelector('.timer'), go = card.querySelector('[data-t="go"]'), rs = card.querySelector('[data-t="reset"]');
    var left = minutes * 60, t = null;
    function draw() { var a = Math.abs(left), m = Math.floor(a / 60), s = a % 60; el.textContent = (left < 0 ? '+' : '') + m + ':' + (s < 10 ? '0' : '') + s; el.classList.toggle('late', left < 0); }
    go.onclick = function () {
      if (t) { clearInterval(t); t = null; go.textContent = '▶ Resume'; return; }
      go.textContent = '⏸ Pause';
      t = setInterval(function () { left--; draw(); }, 1000);
    };
    rs.onclick = function () { clearInterval(t); t = null; left = minutes * 60; go.textContent = '▶ Start'; draw(); };
    draw();
  }

  /* ================= reading progress ================= */
  function progress() {
    var bar = $('.progress-bar'); if (!bar) return;
    function u() { var d = document.documentElement, m = d.scrollHeight - d.clientHeight; bar.style.width = (m > 0 ? d.scrollTop / m * 100 : 0) + '%'; }
    window.addEventListener('scroll', u, { passive: true }); u();
  }

  /* ================= boot ================= */
  function boot() {
    race(); decoder(); carousel(); lockers(); dynArray(); whisper();
    document.querySelectorAll('[data-pg]').forEach(function (el) { new Playground(el, EX[el.getAttribute('data-pg')]); });
    document.querySelectorAll('[data-solve]').forEach(function (el) { solvePanel(el, PROBLEMS[el.getAttribute('data-solve')]); });
    progress();
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { EX: EX, Tracer: Tracer, PROBLEMS: PROBLEMS, refProduct: refProduct, refFMP: refFMP, stripCode: stripCode }; }
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
