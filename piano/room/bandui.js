/* Music Room · the Beat sheet: choose, tap or draw a rhythm; choose what hums underneath; let it find your scale. */
(function () {
  'use strict';
  var RB = window.RoomBand, ROWS = RB.ROWS;
  var LETTER = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  window.RoomBandUI = function (api) {
    var $ = function (s) { return document.querySelector(s); }, B = RB.create(api.ac, api.out), dlg = $('#bandDlg'), lastBeat = -1, S;
    var DEF = { sys: 'H', style: 'H', pick: { H: 'keherwa', C: 'adi', W: 'rock', M: '' }, kit: { H: 'tabla', C: 'mridangam', W: 'kit', M: 'tabla' }, back: { H: 'tanpura', C: 'tanpura', W: 'chords', M: 'tanpura' }, bpm: {}, over: {}, mine: [], vd: .8, vb: .7, inrec: true, sa: -1, scale: '' };
    try { S = Object.assign({}, DEF, JSON.parse(api.store.get('band', '{}'))); } catch (e) { S = DEF; }
    var saveT; function save() { clearTimeout(saveT); saveT = setTimeout(function () { api.store.set('band', JSON.stringify(S)); }, 200); }

    /* ---------- which rhythm ---------- */
    function list(sys) { return sys === 'M' ? S.mine : RB.RHYTHMS.filter(function (r) { return r.sys === sys; }); }
    function current() { var l = list(S.sys); return l.filter(function (r) { return r.id === S.pick[S.sys]; })[0] || l[0]; }
    function pattern() { var r = current(); return S.over[r.id] || r.pat; }
    function editable() { var r = current(); if (S.sys === 'M') return r.pat; return S.over[r.id] || (S.over[r.id] = RB.copy(r.pat)); } // presets are never spoiled: your changes sit on top
    function apply(resync) {
      var r = current(); B.pat = pattern(); B.bpm = S.bpm[r.id] || r.bpm; B.kit = S.kit[S.sys]; B.preload();
      if (B.backing !== S.back[S.sys]) B.setBacking(S.back[S.sys]);
      if (resync) B.resync(); save(); paint(); api.dirty();
    }

    /* ---------- painting ---------- */
    function options(sel, arr, val) { sel.textContent = ''; arr.forEach(function (a) { var o = document.createElement('option'); o.value = a[0]; o.textContent = a[1]; sel.appendChild(o); }); sel.value = val; }
    function press(box, val) { document.querySelectorAll(box + ' button[data-v]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === val); }); }
    function paint() {
      var r = current(), p = pattern(), mine = S.sys === 'M';
      press('#bSys', S.sys); press('#bBack', S.back[S.sys]);
      options($('#bRhythm'), list(S.sys).map(function (x) { return [x.id, x.name + (S.over[x.id] ? ' (changed)' : '')]; }), r.id); $('#bKit').value = S.kit[S.sys];
      $('#bBpm').textContent = B.bpm; $('#bSpeed').value = B.bpm;
      $('#bBeats').value = p.groups.join('+'); $('#bSub').value = p.sub;
      $('#bUndo').hidden = mine || !S.over[r.id]; $('#bDelete').hidden = $('#bNameRow').hidden = !mine; if (mine && document.activeElement !== $('#bName')) $('#bName').value = r.name;
      $('#bSys [data-v="M"]').hidden = !S.mine.length; $('#bHome').value = S.sa; $('#bScale').value = S.scale;
      $('#bRec').checked = S.inrec; $('#bVd').value = S.vd * 100; $('#bVb').value = S.vb * 100;
      var go = $('#bGo'); go.textContent = B.playing ? 'Stop' : 'Start'; go.classList.toggle('on', B.playing);
      $('#beat').setAttribute('aria-pressed', B.playing); heard(); drawGrid();
    }
    function heard() { $('#bHeard').textContent = text() || 'Play a few notes and I’ll find your home note and scale.'; $('#bRelisten').hidden = !B.found || S.sa >= 0; }
    function text() {
      if (!B.found) return '';
      var home = LETTER[(B.found.sa + Math.round(api.shift() / 100) + 24) % 12], sc = RB.SCALE[B.found.scale];
      return S.style === 'W' ? home + ' ' + sc.W : 'Sa = ' + home + ' · ' + sc[S.style];
    }

    /* ---------- the beat editor: 5 strokes × time ---------- */
    var grid = $('#bGrid'), heads = [];
    function drawGrid() {
      if (!$('#bEdit').open) return;
      var p = pattern(), n = RB.beatsOf(p), starts = {}, s = 0, h = '<div class="gr"><span class="lab"></span>'; p.groups.forEach(function (g) { starts[s] = 1; s += g; });
      for (var i = 0; i < n * p.sub; i++) h += '<i class="hd' + (i % p.sub ? '' : ' b') + (i && !(i % p.sub) && starts[i / p.sub] ? ' s' : '') + '">' + (i % p.sub ? '·' : i / p.sub + 1) + '</i>';
      h += '</div>';
      ROWS.slice().reverse().forEach(function (c) {
        var lab = RB.KITS[B.kit].labels[ROWS.indexOf(c)];
        h += '<div class="gr"><button type="button" class="lab" data-pad="' + c + '">' + lab + '</button>';
        p.rows[c].forEach(function (v, i) { h += '<button type="button" class="c' + (i % p.sub ? '' : ' b') + (i && !(i % p.sub) && starts[i / p.sub] ? ' s' : '') + '" data-r="' + c + '" data-i="' + i + '" data-v="' + v + '" aria-label="' + lab + ', beat ' + (Math.floor(i / p.sub) + 1) + (i % p.sub ? ' part ' + (i % p.sub + 1) : '') + (v ? v > 1 ? ', strong' : ', on' : ', off') + '"></button>'; });
        h += '</div>';
      });
      grid.innerHTML = h; heads = grid.querySelectorAll('.hd');
    }
    grid.addEventListener('click', function (e) {
      var b = e.target.closest('.c'); if (!b) return; var p = editable(), v = (p.rows[b.dataset.r][+b.dataset.i] + 1) % 3, first = B.pat !== p;
      p.rows[b.dataset.r][+b.dataset.i] = v; b.dataset.v = v; B.pat = p; if (v && !B.playing) { api.wake(); B.taste(b.dataset.r); } save(); if (first) paint();
    });
    grid.addEventListener('pointerdown', function (e) { // tap a drum's name: hear it, and if the beat is running, drop it in
      var b = e.target.closest('[data-pad]'); if (!b) return; e.preventDefault(); api.wake(); B.taste(b.dataset.pad);
      if (!B.playing) return; var i = B.nearestStep(), p = editable(); if (i === null || !(i in p.rows[b.dataset.pad])) return;
      p.rows[b.dataset.pad][i] = p.rows[b.dataset.pad][i] || 1; B.pat = p; save(); var x = grid.scrollLeft; paint(); grid.scrollLeft = x;
    });
    function sections(str) {
      var g = str.replace(/\s/g, '').split(/[+,]/).map(Number); if (!g.length || g.some(function (x) { return !(x >= 1 && x <= 32 && x % 1 === 0); })) return null;
      if (g.length === 1 && g[0] > 4) { var n = g[0], u = n % 4 === 0 ? 4 : n % 3 === 0 ? 3 : 0; if (u) { g = []; for (; n > 0; n -= u) g.push(u); } }
      return g.reduce(function (a, b) { return a + b; }) <= 32 ? g : null;
    }
    function resize() {
      var g = sections($('#bBeats').value), sub = +$('#bSub').value; if (!g) { api.toast('Type a number like 8, or sections like 3+2+2 (32 beats at most).'); paint(); return; }
      var old = editable(), q = RB.reshape(old, g, sub); if (S.sys === 'M') current().pat = q; else S.over[current().id] = q; apply(true);
    }
    $('#bBeats').addEventListener('change', resize); $('#bSub').addEventListener('change', resize);
    $('#bUndo').addEventListener('click', function () { delete S.over[current().id]; apply(true); });
    $('#bClear').addEventListener('click', function () { var p = editable(), q = RB.blank(RB.beatsOf(p), p.sub); ROWS.forEach(function (c) { p.rows[c] = q[c]; }); apply(); });
    $('#bNew').addEventListener('click', function () {
      var r = current(), k = 1; while (S.mine.some(function (x) { return x.name === 'My rhythm ' + k; })) k++;
      var id = 'my' + Date.now(); S.mine.push({ id: id, name: 'My rhythm ' + k, sys: 'M', bpm: B.bpm, pat: RB.copy(pattern()) });
      S.kit.M = S.kit[S.sys]; S.back.M = S.back[S.sys]; if (S.sys !== 'M') delete S.over[r.id]; S.sys = 'M'; S.pick.M = id; apply(); $('#bName').focus(); $('#bName').select();
    });
    $('#bName').addEventListener('input', function () { current().name = this.value.trim() || 'My rhythm'; save(); }); $('#bName').addEventListener('change', paint);
    $('#bDelete').addEventListener('click', function () {
      if (!confirm('Delete “' + current().name + '”?')) return; var id = current().id; S.mine = S.mine.filter(function (x) { return x.id !== id; }); if (!S.mine.length) S.sys = S.style; apply(true);
    });
    $('#bEdit').addEventListener('toggle', drawGrid);

    /* ---------- controls ---------- */
    options($('#bKit'), Object.keys(RB.KITS).map(function (k) { return [k, RB.KITS[k].name]; }), 'tabla');
    options($('#bHome'), [[-1, 'Auto (listens)']].concat(LETTER.map(function (l, i) { return [i, l + ' key']; })), -1);
    options($('#bScale'), [['', 'Auto']].concat(RB.SCALES.map(function (s) { return [s.id, s.W[0].toUpperCase() + s.W.slice(1) + ' · ' + s.C + (s.H !== s.C ? ' · ' + s.H : '')]; })), '');
    $('#bSys').addEventListener('click', function (e) { var v = e.target.dataset.v; if (!v || v === S.sys) return; S.sys = v; if (v !== 'M') S.style = v; apply(true); });
    $('#bBack').addEventListener('click', function (e) { var v = e.target.dataset.v; if (!v) return; S.back[S.sys] = v; apply(); });
    $('#bRhythm').addEventListener('change', function () { S.pick[S.sys] = this.value; apply(true); });
    $('#bKit').addEventListener('change', function () { S.kit[S.sys] = this.value; apply(); });
    function speed(v) { v = Math.max(30, Math.min(260, Math.round(v))); S.bpm[current().id] = v; B.bpm = v; $('#bBpm').textContent = v; $('#bSpeed').value = v; save(); }
    $('#bSpeed').addEventListener('input', function () { speed(+this.value); }); $('#bSlow').addEventListener('click', function () { speed(B.bpm - 2); }); $('#bFast').addEventListener('click', function () { speed(B.bpm + 2); });
    var taps = [];
    $('#bTap').addEventListener('pointerdown', function (e) { var t = e.timeStamp; if (taps.length && t - taps[taps.length - 1] > 2200) taps = []; taps.push(t); if (taps.length > 6) taps.shift(); if (taps.length > 2) speed(60000 * (taps.length - 1) / (t - taps[0])); });
    $('#bTap').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) this.dispatchEvent(new PointerEvent('pointerdown')); } });
    function home() { B.fix(S.sa, S.scale); save(); paint(); api.dirty(); }
    $('#bHome').addEventListener('change', function () { S.sa = +this.value; home(); }); $('#bScale').addEventListener('change', function () { S.scale = this.value; home(); });
    $('#bRelisten').addEventListener('click', function () { B.relisten(); heard(); });
    function vols() { B.volumes(S.vd, S.vb); save(); }
    $('#bVd').addEventListener('input', function () { S.vd = this.value / 100; vols(); }); $('#bVb').addEventListener('input', function () { S.vb = this.value / 100; vols(); });
    $('#bRec').addEventListener('change', function () { S.inrec = this.checked; B.route(S.inrec); save(); });
    function stop() { if (!B.playing) return; B.stop(); lastBeat = -1; paint(); api.dirty(); }
    $('#bGo').addEventListener('click', function () { if (B.playing) stop(); else { api.wake(); B.start(); paint(); } });
    $('#beat').addEventListener('click', function () { api.quiet(); paint(); dlg.showModal(); }); $('#closeBand').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) { var r = dlg.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) dlg.close(); } });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    B.onscale = function () { api.dirty(); if (dlg.open) heard(); };

    B.route(S.inrec); B.volumes(S.vd, S.vb); B.setShift(api.shift()); B.fix(S.sa, S.scale); apply();
    return {
      band: B, state: S, stop: stop, hear: B.hear, unhear: B.unhear, shift: function (c) { B.setShift(c); },
      caption: function () { return !B.playing ? '' : text() || (B.backing !== 'off' ? 'Listening for your scale…' : current().name); },
      tick: function () { // called every screen refresh; true when the picture must change
        var w = B.where(), i = w ? w.i : -1; if (i === lastBeat) return false; lastBeat = i;
        if (dlg.open && heads.length) { var o = grid.querySelector('.hd.now'); if (o) o.classList.remove('now'); if (heads[i]) heads[i].classList.add('now'); }
        return !w || w.i % B.pat.sub === 0;
      },
      // the felt strip above the keys turns into the taalam: one block per beat, a gap at each section, the current beat filled
      strip: function (g, x, y, w, accent) {
        if (!B.playing) return; var p = B.pat, n = RB.beatsOf(p), now = B.where(), gap = 7, bw = (w - gap * (p.groups.length - 1)) / n, cx = x, k = 0;
        g.fillStyle = '#fffdf9'; g.fillRect(x, y - 9, w, 9);
        p.groups.forEach(function (len) { for (var j = 0; j < len; j++, k++) { g.globalAlpha = now && now.beat === k ? 1 : k === 0 ? .42 : .2; g.fillStyle = accent; g.fillRect(cx + .75, y - 8, bw - 1.5, 7); cx += bw; } cx += gap; }); g.globalAlpha = 1;
      }
    };
  };
})();
