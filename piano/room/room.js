/* =====================================================================
   Music Room · keyboard, slider, recorder.
   The keyboard's position is one decimal number: `pos`, the white key at the left edge (0 = lowest A).
   pos 14.0 -> 14.35 moves everything by a third of a key. No octave jumps anywhere; that is the whole trick.
   Everything on the stage (slider, ribbons, keys) is drawn on one canvas, because a canvas can be filmed.
   ===================================================================== */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var PS = window.PS, RV = window.RoomVoices, body = document.body;
  var store = { get: function (k, d) { try { var v = localStorage.getItem('room-' + k); return v === null ? d : v; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem('room-' + k, v); } catch (e) { } } };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- the 88 keys ---------- */
  var BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0], LOW = 21, HIGH = 108, WHITE = [], AT = {};
  for (var m = LOW; m <= HIGH; m++) { if (!BLACK[m % 12]) WHITE.push(m); AT[m] = BLACK[m % 12] ? WHITE.length - .5 : WHITE.length - 1; } // place in white-key units
  var N = WHITE.length; // 52
  var LETTER = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  var SARGAM = ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', 'Má', 'Pa', 'dha', 'Dha', 'ni', 'Ni'];
  var NAMING = ['letters', 'sargam', 'off'], naming = store.get('names', 'letters');
  if (NAMING.indexOf(naming) < 0) naming = 'letters';
  function nm(m, long) { return naming === 'sargam' ? SARGAM[m % 12] : LETTER[m % 12] + (long ? Math.floor(m / 12) - 1 : ''); }

  /* ---------- state ---------- */
  var inst = RV.BY[store.get('inst', 'grand')] || RV.BY.grand, sustain = false, reverb = store.get('hall', '1') === '1';
  var pos = parseFloat(store.get('pos', '')), vis = 10, L = { W: 0, H: 0, dpr: 1, ww: 40, keyY: 0, keyH: 0 };
  if (!isFinite(pos)) pos = -1;
  var rows = store.get('rows', '2') === '2' ? 2 : 1, down = {}, ringing = {}, voices = [], ribbons = [], ptrs = {}, dirty = true;

  /* ---------- sound ---------- */
  var band = null, tune = null, ac = null, V = null, lastNote = 0, filming = false;
  PS.settings.reverb = reverb; PS.settings.volume = .9;
  // iPhone: "ambient" shares the speaker with other apps but obeys silent mode; "playback" ignores silent mode but pauses other apps.
  // Either way the recording is wired straight to the instruments, so another app can never get into it.
  var session = navigator.audioSession, along = store.get('along', '1') === '1';
  function setSession() { PS.settings.session = along ? 'ambient' : 'playback'; try { if (session) session.type = PS.settings.session; } catch (e) { } }
  setSession();
  function wake() {
    ac = PS.init(); if (!ac) return false;
    if (ac.state !== 'running' && ac.resume) ac.resume();
    return true;
  }
  function boot() { // building the context before a touch is allowed; it just stays asleep until one
    ac = PS.init(); if (!ac) { toast('This browser has no Web Audio, so it can’t make sound.'); return; }
    PS.setReverb(reverb);
    V = RV.create(ac, PS.master); V.prepare(inst.id, midiAtCentre());
    band = window.RoomBandUI({ ac: ac, out: PS.master, store: store, shift: shift, toast: toast, wake: wake, quiet: allOff, dirty: function () { dirty = true; } });
    tune = window.RoomTune({
      ac: ac, store: store, wake: wake, quiet: allOff, bandStop: function () { band.stop(); }, accent: function () { return accent; },
      session: function (t) { if (!t) setSession(); else try { if (session) session.type = t; } catch (e) { } },
      out: PS.master, cents: shift, hint: function (keys, name) { hints = {}; if (keys) keys.forEach(function (m) { hints[m] = 1; }); hintName = keys ? name : ''; hintSig++; dirty = true; },
      on: function (m, v) { noteOn(m, v, stacked() && AT[m] >= pos + vis ? 7 : 0); }, off: noteOff,
      fits: function (lo, hi) { return AT[hi] + 1 - AT[lo] <= span(); },
      show: function (m, r) { // slide the keyboard only when the coming notes would fall outside it
        var p = glideTo === null ? pos : glideTo, a = AT[r[0]], b = AT[r[1]] + 1; if (a >= p && b <= p + span()) return;
        glide(b - a <= span() ? (a + b) / 2 - span() / 2 : AT[m] - span() / 2);
      },
      scaleOf: function (ns) { // twelve flags for the scale these notes suggest
        if (ns.length < 5) return null; var ear = window.RoomBand.createEar(), f = null, e = ns[ns.length - 1];
        ns.forEach(function (n) { ear.on(n.m, n.t); ear.off(n.m, n.t + n.d); f = ear.listen(n.t + n.d, -1, '') || f; }); for (var q = 0; q < 25; q++) f = ear.listen(e.t + e.d + q * .06, -1, '') || f;
        if (!f) return null; var fl = new Array(12).fill(0); window.RoomBand.SCALE[f.scale].set.forEach(function (k) { fl[(f.sa + k) % 12] = 1; }); return fl;
      }
    });
  }
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (t) { window.addEventListener(t, wake, { passive: true }); }); // iPhone only unlocks sound when a finger lifts
  document.addEventListener('visibilitychange', function () { if (document.hidden) allOff(); else if (ac) wake(); });

  /* ---------- pitch changer: the keys stay put, the sound moves ---------- */
  var semi = clamp(parseInt(store.get('semi', '0'), 10) || 0, -12, 12), fineC = clamp(parseInt(store.get('fine', '0'), 10) || 0, -50, 50);
  function shift() { return semi * 100 + fineC; }
  function signed(n) { return n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; }
  function pitchText() { return !shift() ? '' : (naming === 'sargam' ? 'Sa = ' : 'C sounds ') + LETTER[(semi % 12 + 12) % 12] + (fineC ? ' ' + signed(fineC) + '¢' : ''); }
  function setPitch(s, f) {
    semi = clamp(s, -12, 12); fineC = clamp(f, -50, 50); store.set('semi', semi); store.set('fine', fineC);
    voices.forEach(function (r) { if (r.v.tune) r.v.tune(shift()); }); if (band) band.shift(shift()); paintPitch(); dirty = true;
  }
  function paintPitch() {
    $('#pVal').textContent = signed(semi); $('#pFine').value = fineC; $('#pDown').disabled = semi <= -12; $('#pUp').disabled = semi >= 12; $('#pReset').disabled = !shift();
    $('#pitch').textContent = semi ? 'Pitch ' + signed(semi) : fineC ? 'Pitch ~' : 'Pitch'; $('#pitch').setAttribute('aria-pressed', !!shift());
  }

  function noteOn(m, vel, off) {
    if (down[m] || m < LOW || m > HIGH || !V) return;
    wake();
    cut(m);
    var v = V.play(inst.id, m, vel, undefined, shift()) || PS.INSTR.piano(m + semi, PS.freq(m + semi + fineC / 100), vel, ac.currentTime); // second half: only before the first note is calculated
    lastNote = performance.now();
    if (session && along && !store.get('told', '')) { store.set('told', '1'); toast('No sound? Turn off silent mode on your iPhone.', 5000); }
    var rec = { m: m, v: v, held: true }; voices.push(rec); down[m] = rec; band.hear(m); tune.mark(m, vel);
    if (voices.length > 28) { var old = voices.shift(); old.v.kill(ac.currentTime); if (ringing[old.m] === old) delete ringing[old.m]; }
    ribbons.push({ m: m, t0: now(), t1: 0, c: accent, off: off || 0 }); if (ribbons.length > 240) ribbons.shift();
    dirty = true;
  }
  function cut(m) { if (ringing[m]) { ringing[m].v.kill(ac.currentTime); drop(ringing[m]); delete ringing[m]; } }
  function drop(r) { var i = voices.indexOf(r); if (i >= 0) voices.splice(i, 1); }
  function noteOff(m) {
    var r = down[m]; if (!r) return; delete down[m]; band.unhear(m); tune.unmark(m); dirty = true;
    for (var i = ribbons.length - 1; i >= 0; i--) if (ribbons[i].m === m && !ribbons[i].t1) { ribbons[i].t1 = now(); break; }
    if (sustain) ringing[m] = r; else { r.v.release(ac.currentTime); drop(r); }
  }
  function setSustain(on) {
    sustain = on; $('#sustain').setAttribute('aria-pressed', on); dirty = true;
    if (!on) for (var m in ringing) { ringing[m].v.release(ac.currentTime); drop(ringing[m]); delete ringing[m]; }
  }
  function allOff() { for (var m in down) noteOff(+m); ptrs = {}; claims = {}; keysHeld = {}; if (sustain) setSustain(false); }

  /* ---------- layout ---------- */
  var cv = $('#stage'), g = cv.getContext('2d'), box = $('#stageBox'), slider = $('#slider'), accent = '#0b6b82';
  // Phones get their own layout. Decided here, not in CSS media queries, so "turn sideways" works even with rotation lock on.
  var phoneMQ = matchMedia('(pointer: coarse)'), rot = false;
  function shape() {
    var w = window.innerWidth, h = window.innerHeight, phone = phoneMQ.matches && Math.min(w, h) <= 500;
    if (rot && (w > h || !phone)) rot = false; // the phone itself has turned: no need to fake it
    var land = phone && (rot || w > h);
    body.classList.toggle('phone', phone); body.classList.toggle('land', land); body.classList.toggle('port', phone && !land); body.classList.toggle('rot', rot);
    $('#turn').setAttribute('aria-label', rot ? 'Turn upright' : 'Turn sideways'); $('#turn').hidden = land && !rot;
  }
  function stacked() { return rows === 2 && body.classList.contains('port'); }
  function span() { return vis + (stacked() ? 7 : 0); } // white keys on show, counting the row an octave up
  function modeKey() { return L.W < 600 ? 'vis-s' : L.W < 1000 ? 'vis-m' : 'vis-l'; }
  function layout() {
    shape();
    var centre = pos + vis / 2, first = !L.W;
    L.W = box.clientWidth; L.H = box.clientHeight; L.dpr = Math.min(filming ? 2 : 3, window.devicePixelRatio || 1);
    cv.width = Math.round(L.W * L.dpr); cv.height = Math.round(L.H * L.dpr);
    L.stripY = L.H < 300 ? 7 : 10; L.stripX = 12; L.stripW = L.W - 24; L.stripH = L.H < 300 ? 30 : 40; L.top = L.stripY + L.stripH + (L.H < 300 ? 8 : 10);
    slider.style.height = L.top + 'px';
    vis = clamp(parseFloat(store.get(modeKey(), '')) || (L.W < 600 ? 9.5 : L.W < 1000 ? 17 : 24), minVis(), maxVis());
    if (first) { if (pos < 0) pos = AT[60] - vis * .3; } else pos = centre - vis / 2;
    fit(); 
  }
  function minVis() { return Math.max(stacked() ? 7 : 5, Math.ceil(L.W / 90)); }
  function maxVis() { return clamp(Math.floor(L.W / 22), 8, 52); }
  function fit() {
    pos = clamp(pos, 0, N - span()); L.ww = L.W / vis;
    var room = L.H - L.top;
    if (stacked()) { L.keyH = Math.min(room * .41, Math.max(L.ww * 5.2, 110)); L.rows = [{ off: 7, y: L.H - 2 * L.keyH - 4 }, { off: 0, y: L.H - L.keyH }]; }
    else { L.keyH = Math.min(room * (L.H < 330 ? .84 : L.H < 420 ? .78 : .66), Math.max(L.ww * 5.6, 130)); L.rows = [{ off: 0, y: L.H - L.keyH }]; }
    L.keyY = L.rows[0].y;
    $('#narrow').disabled = vis >= maxVis(); $('#wide').disabled = vis <= minVis();
    slider.setAttribute('aria-valuenow', Math.round(pos / (N - span() || 1) * 100));
    slider.setAttribute('aria-valuetext', 'From ' + label(WHITE[Math.floor(pos)]) + ' to ' + label(WHITE[Math.min(N - 1, Math.ceil(pos + span()) - 1)]));
    dirty = true;
  }
  function label(m) { return LETTER[m % 12] + (Math.floor(m / 12) - 1); }
  function midiAtCentre() { return WHITE[clamp(Math.round(pos + vis / 2), 0, N - 1)]; }
  var saveT; function moveTo(p) { pos = p; fit(); clearTimeout(saveT); saveT = setTimeout(function () { store.set('pos', pos.toFixed(3)); }, 300); }
  var glideTo = null; function glide(p) { glideTo = clamp(p, 0, N - span()); dirty = true; }
  function resize(d) { var c = pos + vis / 2; vis = clamp(Math.round(vis) + d, minVis(), maxVis()); pos = c - vis / 2; store.set(modeKey(), vis); moveTo(pos); }

  /* ---------- drawing ---------- */
  function now() { return performance.now() / 1000; }
  function X(i, off) { return (i - pos - (off || 0)) * L.ww; }
  function rr(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function roundBottom(x, y, w, h, r) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.closePath(); }
  var layer = document.createElement('canvas'), layerG = layer.getContext('2d'), layerSig = '', fontsIn = 0;
  var hints = {}, hintName = '', hintSig = 0; // the suggested chord, shown on the keys
  var SPEED = 90; // ribbon px per second

  function draw(t) {
    var W = L.W, ww = L.ww, a = Math.floor(pos), b = Math.min(N - 1, Math.ceil(pos + vis)), i;
    g.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    g.fillStyle = '#fffdf9'; g.fillRect(0, 0, W, L.H);

    // ribbons: what you just played, rising
    g.save(); g.beginPath(); g.rect(0, L.top, W, L.keyY - L.top); g.clip();
    for (i = a; i <= b; i++) if (WHITE[i] % 12 === 0) { g.fillStyle = '#f0e8da'; g.fillRect(X(i), L.top, 1, L.H); } // a hairline at every C
    var alive = false;
    ribbons = ribbons.filter(function (r) {
      var y1 = L.keyY - (r.t1 ? (t - r.t1) * SPEED : 0), y0 = L.keyY - (t - r.t0) * SPEED;
      if (y1 < L.top) return false;
      alive = true;
      var bl = BLACK[r.m % 12], w = ww * (bl ? .5 : .72), cx = X(AT[r.m], r.off) + ww / 2;
      g.globalAlpha = r.t1 ? .28 + .5 * Math.max(0, 1 - (t - r.t1)) : .88; g.fillStyle = r.c;
      rr(cx - w / 2, y0, w, Math.max(5, y1 - y0), 5); g.fill(); return true;
    });
    g.globalAlpha = 1;
    if (L.keyY - L.top >= 90) { var fade = g.createLinearGradient(0, L.top, 0, L.top + 74); fade.addColorStop(0, '#fffdf9'); fade.addColorStop(.5, 'rgba(255,253,249,.92)'); fade.addColorStop(1, 'rgba(255,253,249,0)'); g.fillStyle = fade; g.fillRect(0, L.top, W, 74); } // ribbons melt away before they reach the words
    g.restore();

    // what is sounding
    var held = Object.keys(down).map(Number).sort(function (p, q) { return p - q; });
    var small = L.keyY - L.top < 90;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    var info = band && band.caption() || pitchText(), title = inst.full + (small && info ? ' · ' + info : '');
    g.font = '700 14px "DM Sans", system-ui, sans-serif';
    if (small) { g.fillStyle = 'rgba(255,253,249,.9)'; rr(8, L.top + 1, g.measureText(title).width + 12, 21, 6); g.fill(); }
    g.fillStyle = accent; g.fillText(title, 14, L.top + 16);
    if (!small) { g.fillStyle = '#766a5d'; g.font = '500 13px "DM Sans", system-ui, sans-serif'; g.fillText(info || inst.note, 14, L.top + 34); }
    if (held.length) {
      g.textAlign = 'right'; g.fillStyle = '#1f1a16'; g.font = '600 ' + (small ? 20 : 32) + 'px Fraunces, Georgia, serif'; g.fillText(chord(held), W - 14, L.top + (small ? 18 : 28));
    }

    if (hintName) { g.textAlign = 'center'; g.fillStyle = hintInk(); g.font = '600 ' + (small ? 20 : 30) + 'px Fraunces, Georgia, serif'; g.fillText(hintName, W * .62, L.top + (small ? 18 : 28)); }

    // keys and slider only change when you press or slide, so keep a picture of them and reuse it while ribbons move
    var sig = [pos, vis, cv.width, cv.height, L.keyY, naming, accent, fontsIn, held, Object.keys(ringing), hintSig].join('|');
    if (sig !== layerSig) {
      layerSig = sig; if (layer.width !== cv.width || layer.height !== cv.height) { layer.width = cv.width; layer.height = cv.height; }
      var main = g; g = layerG; g.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); g.clearRect(0, 0, W, L.H);
      L.rows.forEach(drawKeys); drawSlider(); g = main;
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(layer, 0, 0);
    if (band) { g.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); band.strip(g, 0, L.keyY, W, accent); }
    return alive || held.length > 0;
  }

  function drawKeys(row) { // white keys, then black
    var W = L.W, ww = L.ww, off = row.off, y = row.y, H = y + L.keyH, p = pos + off, a = Math.floor(p), b = Math.min(N - 1, Math.ceil(p + vis)), i, m, x;
    for (i = a; i <= b; i++) {
      m = WHITE[i]; x = X(i, off); var on = down[m], rg = ringing[m];
      roundBottom(x + .5, y, ww - 1, L.keyH - 2, Math.min(8, ww * .16));
      g.fillStyle = '#fff'; g.fill();
      if (on || rg) { g.globalAlpha = on ? .3 : .12; g.fillStyle = accent; g.fill(); g.globalAlpha = 1; }
      g.strokeStyle = '#cdbfa8'; g.lineWidth = 1; g.stroke();
      if (hints[m] && !on) { g.globalAlpha = .3; g.fillStyle = hintInk(); g.fill(); g.globalAlpha = 1; }
      if (hints[m]) { g.beginPath(); g.arc(x + ww / 2, y + L.keyH * .72, Math.min(8, ww * .2), 0, 7); g.fillStyle = hintInk(); g.fill(); roundBottom(x + .5, y, ww - 1, L.keyH - 2, Math.min(8, ww * .16)); }
      if (!on) { g.fillStyle = 'rgba(120,95,60,.13)'; g.fillRect(x + 1.5, H - 9, ww - 3, 5); }
      if (naming !== 'off' && ww > 17) {
        var c = m % 12 === 0; g.textAlign = 'center';
        g.fillStyle = on ? accent : c ? '#1f1a16' : '#766a5d'; g.font = (c || on ? '700 ' : '500 ') + clamp(ww * .34, 10, 16) + 'px "DM Sans", system-ui, sans-serif';
        g.fillText(nm(m, c && naming === 'letters'), x + ww / 2, H - 20);
      }
    }
    var bw = ww * .6, bh = L.keyH * .61;
    for (i = a - 1; i <= b; i++) {
      m = WHITE[i] + 1; if (i < 0 || !BLACK[m % 12] || m > HIGH) continue;
      x = X(i + 1, off) - bw / 2; on = down[m]; rg = ringing[m];
      roundBottom(x, y, bw, bh, Math.min(6, bw * .18)); g.fillStyle = on ? accent : '#26211d'; g.fill();
      if (!on) { roundBottom(x + bw * .14, y, bw * .72, bh * .9, Math.min(5, bw * .14)); g.fillStyle = rg ? accent : '#3b342e'; g.fill(); }
      if (hints[m]) { g.beginPath(); g.arc(x + bw / 2, y + bh * .78, Math.min(7, bw * .26), 0, 7); g.fillStyle = on ? '#fff' : '#f0a92e'; g.fill(); }
      if (naming === 'sargam' && ww > 30) { g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '500 ' + clamp(ww * .26, 9, 13) + 'px "DM Sans", system-ui, sans-serif'; g.fillText(SARGAM[m % 12], x + bw / 2, y + bh - 12); }
    }
    g.fillStyle = accent; g.fillRect(0, y - 3, W, 3); // the felt strip
  }

  function hintInk() { return body.dataset.fam === 'reeds' ? '#0b6b82' : '#b8720a'; }
  function drawSlider() { // all 88 keys in miniature; the frame is what you see below
    var x0 = L.stripX, y = L.stripY, h = L.stripH, u = L.stripW / N, i;
    g.save(); rr(x0, y, L.stripW, h, 7); g.clip();
    g.fillStyle = '#fff'; g.fillRect(x0, y, L.stripW, h);
    for (i = 0; i < N; i++) {
      var m = WHITE[i];
      if (down[m] || ringing[m]) { g.fillStyle = accent; g.globalAlpha = .6; g.fillRect(x0 + i * u, y, u, h); g.globalAlpha = 1; }
      if (i) { g.fillStyle = '#e0d5c2'; g.fillRect(x0 + i * u, y, .75, h); }
    }
    for (i = 0; i < N - 1; i++) { var k = WHITE[i] + 1; if (BLACK[k % 12]) { g.fillStyle = down[k] ? accent : '#4a423a'; g.fillRect(x0 + (i + 1) * u - u * .3, y, u * .6, h * .56); } }
    var tx = x0 + pos * u, tw = span() * u;
    g.fillStyle = 'rgba(242,235,223,.74)'; g.fillRect(x0, y, tx - x0, h); g.fillRect(tx + tw, y, x0 + L.stripW - tx - tw, h);
    g.restore();
    rr(x0, y, L.stripW, h, 7); g.strokeStyle = '#d5c6ae'; g.lineWidth = 1; g.stroke();
    rr(tx, y - 3, tw, h + 6, 8); g.strokeStyle = accent; g.lineWidth = 3; g.stroke();
    var cx = tx + tw / 2, cy = y + h + 3; // grip
    rr(cx - 17, cy - 5, 34, 10, 5); g.fillStyle = accent; g.fill();
    g.fillStyle = '#fff'; [-5, 0, 5].forEach(function (d) { g.fillRect(cx + d - .5, cy - 2.5, 1.2, 5); });
  }

  var SHAPES = { '4,7': '', '3,7': 'm', '3,6': 'dim', '4,8': 'aug', '2,7': 'sus2', '5,7': 'sus4', '4,7,10': '7', '4,7,11': 'maj7', '3,7,10': 'm7', '3,6,10': 'm7♭5', '3,6,9': 'dim7', '4,7,9': '6', '3,7,9': 'm6', '7': '5' };
  function chord(ms) {
    if (naming === 'sargam') { var seen = {}; return ms.map(function (m) { return SARGAM[m % 12]; }).filter(function (s) { var n = !seen[s]; seen[s] = 1; return n; }).join(' '); }
    var pcs = []; ms.forEach(function (m) { if (pcs.indexOf(m % 12) < 0) pcs.push(m % 12); });
    if (pcs.length === 1) return LETTER[pcs[0]] + (ms.length === 1 ? Math.floor(ms[0] / 12) - 1 : '');
    for (var i = 0; i < pcs.length; i++) { // pcs[0] is the bass, so it gets first claim to be the root
      var s = SHAPES[pcs.filter(function (_, j) { return j !== i; }).map(function (p) { return (p - pcs[i] + 12) % 12; }).sort(function (p, q) { return p - q; }).join(',')];
      if (s !== undefined) return LETTER[pcs[i]] + s + (i ? ' / ' + LETTER[pcs[0]] : '');
    }
    return pcs.length > 5 ? pcs.length + ' notes' : pcs.map(function (p) { return LETTER[p]; }).join(' ');
  }

  var lastT = 0;
  function loop() {
    var t = now(), dt = Math.min(.05, t - lastT); lastT = t;
    if (glideTo !== null) { var d = glideTo - pos; if (Math.abs(d) < .01) { moveTo(glideTo); glideTo = null; } else moveTo(pos + d * (1 - Math.exp(-dt * 14))); }
    if (band && band.tick()) dirty = true; var changed = dirty; if (dirty) { dirty = false; if (draw(t)) dirty = true; }
    recorder.tick(changed);
    requestAnimationFrame(loop);
  }

  /* ---------- touch and mouse on the keys ---------- */
  function hit(x, y) {
    if (y < L.keyY) return null;
    var row = L.rows[L.rows.length > 1 && y >= L.rows[1].y ? 1 : 0], u = pos + row.off + x / L.ww, i = clamp(Math.floor(u), 0, N - 1);
    if (y < row.y + L.keyH * .61) {
      var e = Math.round(u), k = e > 0 && e < N ? WHITE[e - 1] + 1 : 0; // the crack between two whites
      if (k && BLACK[k % 12] && Math.abs(u - e) < .3 + Math.min(.1, 4 / L.ww)) return { m: k, v: .45 + .5 * (y - row.y) / (L.keyH * .61), off: row.off }; // a little wider than drawn
    }
    return { m: WHITE[i], v: clamp(.35 + .6 * (y - row.y) / L.keyH, .35, .95), off: row.off };
  }
  function at(e) { var r = cv.getBoundingClientRect(); if (rot) return { x: e.clientY - r.top, y: r.right - e.clientX }; return { x: e.clientX - r.left - cv.clientLeft, y: e.clientY - r.top }; }
  cv.addEventListener('pointerdown', function (e) {
    if (e.button > 0) return; e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (x) { }
    glideTo = null;
    var p = at(e), h = hit(p.x, p.y);
    if (h) { ptrs[e.pointerId] = { m: h.m, x: p.x, pos: pos }; claim(h.m); noteOn(h.m, h.v, h.off); }
    else ptrs[e.pointerId] = { pan: true, x: p.x, pos: pos };
  });
  var claims = {}; // two fingers can share a key; it stops when the last one leaves
  function claim(m) { claims[m] = (claims[m] || 0) + 1; }
  function unclaim(m) { if (--claims[m] <= 0) { delete claims[m]; noteOff(m); } }
  cv.addEventListener('pointermove', function (e) {
    var q = ptrs[e.pointerId]; if (!q) return; var p = at(e);
    if (q.pan) { moveTo(q.pos - (p.x - q.x) / L.ww); return; }
    if (q.pos !== pos) { if (Math.abs(p.x - q.x) < L.ww * .5) return; q.pos = pos; } // the keyboard slid under a held finger: keep that note
    q.x = p.x;
    var h = hit(p.x, Math.max(p.y, L.keyY));
    if (h && h.m !== q.m) { unclaim(q.m); q.m = h.m; claim(h.m); noteOn(h.m, h.v, h.off); }
  });
  function up(e) { var q = ptrs[e.pointerId]; if (!q) return; delete ptrs[e.pointerId]; if (!q.pan) unclaim(q.m); }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { cv.addEventListener(t, up); });
  box.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  box.addEventListener('touchstart', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false }); // no magnifier, no double-tap zoom
  box.addEventListener('wheel', function (e) { e.preventDefault(); var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; glideTo = null; moveTo(pos + d / L.ww * .8); }, { passive: false });

  /* ---------- the slider ---------- */
  var grab = null;
  slider.addEventListener('pointerdown', function (e) {
    e.preventDefault(); try { slider.setPointerCapture(e.pointerId); } catch (x) { }
    var u = L.stripW / N, x = at(e).x - L.stripX, k = x / u;
    if (k < pos - 1 || k > pos + span() + 1) { glide(k - span() / 2); grab = { x: x, pos: clamp(k - span() / 2, 0, N - span()) }; } // tapped far away: glide there
    else { glideTo = null; grab = { x: x, pos: pos }; }
  });
  slider.addEventListener('pointermove', function (e) {
    if (!grab) return; var x = at(e).x - L.stripX; if (glideTo !== null && Math.abs(x - grab.x) < 4) return;
    glideTo = null; moveTo(grab.pos + (x - grab.x) / (L.stripW / N));
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { slider.addEventListener(t, function () { grab = null; }); });

  /* ---------- computer keys ---------- */
  var ROW = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon'], keysHeld = {};
  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /INPUT|SELECT/.test(e.target.tagName) && !(e.target.id === 'pFine' && ROW.indexOf(e.code) >= 0)) return;
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); glide((glideTo === null ? pos : glideTo) + (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 7 : 1)); return; }
    if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); setSustain(!sustain); return; }
    var i = ROW.indexOf(e.code); if (i < 0) return;
    var c = WHITE.filter(function (m, k) { return m % 12 === 0 && k >= pos - .3; })[0] || 96; // starts at the first C you can see
    keysHeld[e.code] = c + i; claim(c + i); noteOn(c + i, .7);
  });
  window.addEventListener('keyup', function (e) { var m = keysHeld[e.code]; if (m) { delete keysHeld[e.code]; unclaim(m); } });
  window.addEventListener('blur', function () { for (var k in keysHeld) unclaim(keysHeld[k]); keysHeld = {}; });

  /* ---------- controls ---------- */
  var fam = inst.fam, lastIn = {};
  function paintPicker() {
    document.querySelectorAll('#tabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.fam === fam); });
    var c = $('#chips'); c.textContent = '';
    RV.LIST.filter(function (i) { return i.fam === fam; }).forEach(function (i) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = i.name; b.dataset.id = i.id; b.setAttribute('aria-pressed', i === inst);
      b.addEventListener('click', function () { choose(i); }); c.appendChild(b);
    });
  }
  function choose(i) {
    for (var k in down) noteOff(+k); if (sustain) { setSustain(false); setSustain(true); } // the old instrument falls silent
    var changed = i.fam !== fam || !$('#chips').children.length; inst = i; fam = i.fam; lastIn[fam] = i; store.set('inst', i.id);
    body.dataset.fam = fam; accent = getComputedStyle(body).getPropertyValue('--acc').trim() || accent;
    if (changed) { paintPicker(); $('#chips').scrollLeft = 0; } else document.querySelectorAll('#chips button, #pickList button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === i.id); });
    var act = $('#chips [aria-pressed="true"]'); if (act) $('#chips').scrollTo({ left: act.offsetLeft - $('#chips').clientWidth / 2 + act.offsetWidth / 2, behavior: changed ? 'auto' : 'smooth' });
    $('#pickName').textContent = i.fam === 'reeds' ? 'Harmonium ' + i.id.slice(-1) : i.name;
    if (V) V.prepare(i.id, midiAtCentre()); dirty = true;
  }
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () { if (b.dataset.fam === fam) return; choose(lastIn[b.dataset.fam] || RV.LIST.filter(function (i) { return i.fam === b.dataset.fam; }).slice(b.dataset.fam === 'reeds' ? 2 : 0)[0]); });
  });
  /* ---------- phone extras ---------- */
  var pickDlg = $('#pickDlg');
  [['piano', 'Piano'], ['strings', 'Strings'], ['reeds', 'Harmonium'], ['more', 'More']].forEach(function (f) {
    var s = document.createElement('section'), h = document.createElement('h3'), c = document.createElement('div'); h.textContent = f[1]; c.className = 'chips'; s.append(h, c); s.dataset.fam = f[0];
    RV.LIST.filter(function (i) { return i.fam === f[0]; }).forEach(function (i) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = i.name; b.dataset.id = i.id; b.addEventListener('click', function () { choose(i); pickDlg.close(); }); c.appendChild(b);
    });
    $('#pickList').appendChild(s);
  });
  $('#pick').addEventListener('click', function () { allOff(); document.querySelectorAll('#pickList button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === inst.id); }); pickDlg.showModal(); });
  $('#closePick').addEventListener('click', function () { pickDlg.close(); });
  pickDlg.addEventListener('click', function (e) { if (e.target === pickDlg) { var r = pickDlg.getBoundingClientRect(); if (e.clientY < r.top) pickDlg.close(); } });
  $('#alongRow').hidden = !session; $('#along').checked = along;
  $('#along').addEventListener('change', function () { along = this.checked; store.set('along', along ? '1' : '0'); setSession(); wake(); });
  function pitchBar(open) { $('#pitchBar').hidden = !open; $('#tools').hidden = open; body.classList.toggle('pitching', open); $('#pitch').setAttribute('aria-expanded', open); layout(); }
  $('#pitch').addEventListener('click', function () { pitchBar(true); }); $('#pDone').addEventListener('click', function () { pitchBar(false); });
  $('#pDown').addEventListener('click', function () { setPitch(semi - 1, fineC); }); $('#pUp').addEventListener('click', function () { setPitch(semi + 1, fineC); });
  $('#pReset').addEventListener('click', function () { setPitch(0, 0); });
  $('#pFine').addEventListener('input', function () { var v = +this.value; setPitch(semi, Math.abs(v) <= 2 ? 0 : v); }); // rests at 0
  paintPitch();
  function setHall(on) { reverb = on; PS.setReverb(on); store.set('hall', on ? '1' : '0'); $('#hall').setAttribute('aria-pressed', on); $('#hall2').checked = on; }
  $('#hall2').checked = reverb; $('#hall2').addEventListener('change', function () { setHall(this.checked); });
  function paintRows() { $('#rows').setAttribute('aria-pressed', rows === 2); $('#rows').textContent = rows === 2 ? 'On' : 'Off'; }
  $('#rows').addEventListener('click', function () { allOff(); rows = rows === 2 ? 1 : 2; store.set('rows', rows); paintRows(); layout(); }); paintRows();
  $('#turn').addEventListener('click', function () { allOff(); rot = !rot; layout(); });
  window.addEventListener('resize', function () { if (!tune.playing) allOff(); layout(); });

  $('#wide').addEventListener('click', function () { resize(-1); }); $('#narrow').addEventListener('click', function () { resize(1); });
  $('#sustain').addEventListener('click', function () { setSustain(!sustain); });
  $('#hall').addEventListener('click', function () { setHall(!reverb); });
  $('#hall').setAttribute('aria-pressed', reverb);
  function paintNames() { $('#names').textContent = $('#names2').textContent = { letters: 'C D E', sargam: 'Sa Re Ga', off: 'No names' }[naming]; dirty = true; }
  $('#names2').addEventListener('click', function () { $('#names').click(); });
  $('#names').addEventListener('click', function () { naming = NAMING[(NAMING.indexOf(naming) + 1) % 3]; store.set('names', naming); paintNames(); });
  var toastT; function toast(s, ms) { var el = $('#toast'); el.textContent = s; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, ms || 4200); }

  /* ---------- recorder ----------
     Keyboard video: the stage canvas is copied, frame by frame, to a second canvas of fixed size, and that one is filmed
     (so turning the phone mid-take can't break the file). Whole screen: the browser's own screen capture.
     Sound comes straight from the instruments in both cases, never through the microphone. */
  var MIMES = ['video/mp4;codecs=avc1.4D402A,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
  function clock(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  var recorder = (function () {
    var btn = $('#rec'), text = $('#recText'), what = $('#recWhat'), R = { live: false }, mr, chunks, vs, t0, secs = 0, film = null, fg, gap = 33, slow = 16, lastCopy = 0, lastTick = 0, takeNo = 0, busy = false;
    var ok = !!(window.MediaRecorder && cv.captureStream), canScreen = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !matchMedia('(pointer: coarse) and (hover: none)').matches;
    what.hidden = !(ok && canScreen); if (!ok) { btn.disabled = true; text.textContent = 'Can’t record here'; }
    $('#fine').textContent = canScreen
      ? 'Recordings stay on this device and disappear when you close the page, so download the ones you like.'
      : 'Phones don’t let a website film the whole screen, so the video shows the slider, the notes and the keys. On a phone, Share, then Save Video, puts it in your photos. Recordings disappear when you close the page.';
    function mime() { return MIMES.filter(function (m) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m); })[0] || ''; }

    function startFilm() {
      filming = true; layout(); draw(now()); // a slightly lighter picture while filming; the video is no sharper than this anyway
      var k = Math.min(1, 1280 / Math.max(cv.width, cv.height), 720 / Math.min(cv.width, cv.height));
      film = document.createElement('canvas'); film.width = Math.round(cv.width * k / 2) * 2; film.height = Math.round(cv.height * k / 2) * 2;
      fg = film.getContext('2d', { alpha: false }); copy(); gap = 33; slow = 16; lastCopy = lastTick = performance.now(); return film.captureStream();
    }
    function copy() {
      var k = Math.min(film.width / cv.width, film.height / cv.height), w = cv.width * k, h = cv.height * k;
      fg.fillStyle = '#faf6ef'; fg.fillRect(0, 0, film.width, film.height); fg.drawImage(cv, (film.width - w) / 2, (film.height - h) / 2, w, h);
    }
    function start() {
      wake(); if (!PS.recDest) { toast('This browser can’t record sound from the page.'); return; }
      if (!what.hidden && what.value === 'screen') {
        busy = true;
        navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include' })
          .then(function (s) { s.getVideoTracks()[0].addEventListener('ended', stop); go(s); })
          .catch(function (e) { toast(e && e.name === 'NotAllowedError' ? 'Screen recording was not allowed. “Keyboard” needs no permission.' : 'Could not capture the screen: ' + (e && e.message)); })
          .then(function () { busy = false; });
      } else go(startFilm());
    }
    function go(stream) {
      vs = stream; var type = mime(), o = { videoBitsPerSecond: 3.5e6, audioBitsPerSecond: 192e3 }; if (type) o.mimeType = type;
      var all = new MediaStream(vs.getVideoTracks().concat(PS.recDest.stream.getAudioTracks()));
      try { mr = new MediaRecorder(all, o); } catch (e) { try { mr = new MediaRecorder(all); } catch (e2) { tidy(); toast('Could not start recording: ' + e2.message); return; } }
      chunks = []; mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () { tidy(); R.live = false; paint(); if (chunks.length) addTake(new Blob(chunks, { type: mr.mimeType || type || 'video/webm' }), secs); else toast('That recording came out empty. Try again.'); };
      mr.start(1000); t0 = now(); secs = 0; R.live = true; dirty = true; paint();
    }
    function tidy() { if (vs) vs.getTracks().forEach(function (t) { t.stop(); }); vs = film = null; if (filming) { filming = false; layout(); } dirty = true; }
    function stop() { if (mr && mr.state !== 'inactive') mr.stop(); }
    function stopWord() { return body.classList.contains('phone') ? '' : 'Stop '; } // on a phone the square and the clock are enough
    function paint() { btn.setAttribute('aria-label', R.live ? 'Stop recording' : 'Record'); btn.classList.toggle('live', R.live); text.textContent = R.live ? stopWord() + '0:00' : 'Record'; what.disabled = R.live; }
    btn.addEventListener('click', function () { if (R.live) stop(); else if (!busy) start(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && R.live && film) { stop(); toast('Recording stopped when you left the page. It’s saved in Recordings.', 7000); } });
    // Playing comes first, filming second. Every filmed frame has to be copied and compressed, and your touches wait in the
    // same queue. So: film at most 30 pictures a second, a few when nothing moves, none in the instant a note starts,
    // and fewer still if the phone falls behind. The sound is recorded separately and never thins out.
    function film1(changed) {
      var t = performance.now(), d = t - lastTick; lastTick = t; if (d < 500) slow += (d - slow) * .06; // running average of the time between screen refreshes
      gap = slow > 34 ? Math.min(100, gap + 2) : slow < 24 ? Math.max(33, gap - .5) : gap;
      stale = stale || changed;
      if (t - lastCopy < (stale ? gap - 4 : 250) || (t - lastNote < 25 && t - lastCopy < 150)) return;
      lastCopy = t; stale = false; copy();
    }
    var stale = false;
    R.tick = function (changed) { if (!R.live) return; if (film) film1(changed); secs = now() - t0; var s = stopWord() + clock(secs); if (text.textContent !== s) text.textContent = s; };

    function addTake(blob, len) {
      var ext = blob.type.indexOf('mp4') >= 0 ? 'mp4' : 'webm', url = URL.createObjectURL(blob), card = document.createElement('div'), d = new Date(); card.className = 'take';
      card.innerHTML = '<video controls playsinline preload="metadata"></video><div class="meta"><input type="text" aria-label="Recording name"><small></small></div>' +
        '<div class="acts"><a class="btn">Download</a><button type="button" class="btn ghost share" hidden>Share</button><button type="button" class="btn danger del">Delete</button></div>';
      var v = card.querySelector('video'), name = card.querySelector('input'), a = card.querySelector('a'), sh = card.querySelector('.share');
      v.src = url;
      v.addEventListener('loadedmetadata', function () { if (v.duration === Infinity) { v.currentTime = 1e7; v.addEventListener('timeupdate', function f() { v.removeEventListener('timeupdate', f); v.currentTime = 0; }); } }, { once: true }); // WebM has no length written in it; this finds it
      name.value = inst.full.replace(',', '') + ' ' + (++takeNo) + ' ' + d.getDate() + ' ' + d.toLocaleString('en', { month: 'short' });
      card.querySelector('small').textContent = clock(len) + ' · ' + (blob.size / 1048576).toFixed(1) + ' MB · ' + ext.toUpperCase();
      function file() { return (name.value.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'music-room') + '.' + ext; }
      function saved() { card.classList.add('saved'); card.dataset.saved = '1'; }
      a.href = url; a.download = file(); name.addEventListener('input', function () { a.download = file(); }); a.addEventListener('click', saved);
      function asFile() { return new File([blob], file(), { type: blob.type.split(';')[0] }); }
      try { if (navigator.canShare && navigator.canShare({ files: [asFile()] })) { sh.hidden = false; sh.addEventListener('click', function () { navigator.share({ files: [asFile()] }).then(saved).catch(function () { }); }); } } catch (e) { }
      card.querySelector('.del').addEventListener('click', function () { if (!card.dataset.saved && !confirm('Delete this recording? It hasn’t been downloaded.')) return; URL.revokeObjectURL(url); card.remove(); });
      $('#takes').prepend(card); openTakes();
    }
    return R;
  })();

  var dlg = $('#takesDlg');
  function openTakes() { tune.stop(); allOff(); band.stop(); if (rot) { rot = false; layout(); } // videos and the clipper are easier upright
    if (!dlg.open) dlg.showModal(); }
  $('#openTakes').addEventListener('click', openTakes);
  $('#closeTakes').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) { var r = dlg.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) dlg.close(); } });
  dlg.addEventListener('close', function () { dlg.querySelectorAll('video').forEach(function (v) { v.pause(); }); });
  new MutationObserver(function () { var n = $('#takes').children.length; $('#takeCount').textContent = n; $('#takeCount').hidden = !n; $('#takesEmpty').hidden = !!n; }).observe($('#takes'), { childList: true });
  window.addEventListener('beforeunload', function (e) { if (recorder.live || document.querySelector('.take:not([data-saved])')) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- go ---------- */
  layout(); boot(); paintPicker(); choose(inst); paintNames();
  if (window.ResizeObserver) new ResizeObserver(function () { if (box.clientWidth !== L.W || box.clientHeight !== L.H) layout(); }).observe(box);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fontsIn = 1; dirty = true; });
  requestAnimationFrame(loop);
  window.__room = { get pos() { return pos; }, get vis() { return vis; }, get L() { return L; }, get span() { return span(); }, draw: draw, get down() { return Object.keys(down).map(Number); }, get V() { return V; }, get voices() { return voices.length; }, get band() { return band; }, get tune() { return tune; } }; // for tests
})();
