/* =====================================================================
   Music Room · note renderer (runs in a Web Worker, so playing never stutters)

   Struck and plucked notes are calculated once, from physics, then replayed.
   A string is a stack of partials. For each partial we decide three things:
     - its pitch      (stiff strings push high partials slightly sharp)
     - its loudness   (where the hammer or finger hits, how hard the hammer is, what the wooden body likes)
     - its decay      (high partials die first; two strings per note drift apart and "bloom")
   No sample files. One note is rendered for every 3 semitones; the page shifts by at most a semitone or two.

   in : { id, notes:[midi…], sr }     out: { id, midi, data:Float32Array }
   ===================================================================== */
(function (root) {
  'use strict';
  var BLOCK = 64;

  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function cents(c) { return Math.pow(2, c / 1200); }
  // resonances of a wooden body: [[Hz, gain, width in octaves], …] on top of a flat 1
  function body(list) {
    return function (f) {
      var g = 1;
      for (var i = 0; i < list.length; i++) { var d = Math.log2(f / list[i][0]) / list[i][2]; g += list[i][1] * Math.exp(-d * d); }
      return g;
    };
  }
  var BODY = {
    board: body([[110, .5, .5], [230, .4, .5], [480, .3, .6]]),
    upright: body([[180, .8, .4], [420, .9, .35], [1100, .7, .4]]),
    guitar: body([[105, 1.4, .25], [205, 1.3, .25], [400, .7, .35], [2600, .5, .6]]),
    violin: body([[280, 1.2, .2], [460, 1.4, .25], [1000, .5, .4], [2700, 1.2, .5]]),
    gourd: body([[160, .8, .4], [380, .6, .4], [2200, .8, .7]])
  };

  /* ---------- struck strings: the pianos, santoor ---------- */
  function struck(p) {
    return function (m, f0, sr, rnd) {
      var B = Math.exp(.0926 * m - 13.64) + Math.exp(-.0847 * m - 5.82); // stiffness of a real grand's strings
      B *= .4 * (p.stiff || 1); // softened: we tune in plain equal steps, without a piano tuner's stretch
      var fix = 1 / Math.sqrt(1 + B), out = [], nyq = sr * .45;
      var fc = p.fc * Math.pow(f0 / 261.6, .35), tau0 = Math.max(.22, Math.min(5.5, p.tau * Math.pow(2, -(m - 40) / 18)));
      var strings = m < 34 ? 1 : 2;
      var split = []; for (var s = 0; s < strings; s++) split.push(strings === 1 ? 0 : (s ? 1 : -1) * p.detune * (.8 + .4 * rnd()));
      for (var n = 1; n <= 64; n++) {
        var f = n * f0 * Math.sqrt(1 + B * n * n) * fix; if (f > nyq) break;
        var a = (Math.abs(Math.sin(Math.PI * n * p.strike)) + .06) / (1 + Math.pow(f / fc, 2)) * p.body(f) * (f * f / (f * f + 55 * 55));
        if (n > 1 && p.odd) a *= n % 2 ? 1 : p.odd;
        var tau = tau0 / (1 + p.damp * (n - 1));
        for (s = 0; s < strings; s++) out.push({ f: f * cents(split[s]), a: a / strings * (.9 + .2 * rnd()), t1: tau * .28, t2: tau * 1.35, mix: p.fast });
      }
      return out;
    };
  }
  /* ---------- plucked strings ---------- */
  function plucked(p) {
    return function (m, f0, sr, rnd) {
      var out = [], nyq = sr * .45, tau0 = Math.max(p.min || .15, p.tau * Math.pow(2, -(m - 48) / 20)), B = p.stiff || 2e-5;
      for (var n = 1; n <= (p.max || 48); n++) {
        var f = n * f0 * Math.sqrt((1 + B * n * n) / (1 + B)); if (f > nyq) break;
        var a = (Math.abs(Math.sin(Math.PI * n * p.pick)) + .05) / Math.pow(n, p.tilt) * p.body(f);
        var tau = tau0 / (1 + p.damp * Math.pow(f / 1000, 1.3) + p.damp * .15 * (n - 1));
        var part = { f: f, a: a, t1: tau * .5, t2: tau * 1.2, mix: .35 };
        if (p.jawari) part.jaw = Math.log(n);
        out.push(part);
        if (p.pair) out.push({ f: f * cents(p.pair * (.8 + .4 * rnd())), a: a * .7, t1: tau * .5, t2: tau * 1.2, mix: .35, jaw: part.jaw });
      }
      if (p.sympathetic) [1, 1.5, 2, 3].forEach(function (k, i) { // the thin strings underneath, set ringing by the one you plucked
        out.push({ f: f0 * k * cents(3 * (rnd() - .5)), a: p.sympathetic / (i + 1), t1: 1.6, t2: 2.2, mix: .5, rise: .25 });
      });
      return out;
    };
  }
  function bars(ratios) { // tuned metal tines / bars
    return function (m, f0, sr) {
      return ratios.map(function (r) { return { f: f0 * r[0], a: r[1], t1: r[2] * Math.pow(2, -(m - 60) / 24) * .5, t2: r[2] * Math.pow(2, -(m - 60) / 24), mix: .3 }; })
        .filter(function (p) { return p.f < sr * .45; });
    };
  }

  var SPEC = {
    grand:       { parts: struck({ fc: 1000, tau: 4.6, damp: .16, detune: .55, strike: .121, fast: .62, body: BODY.board }), atk: .0015, knock: .10, thump: .16, max: 7 },
    bright:      { parts: struck({ fc: 2500, tau: 4.2, damp: .12, detune: .8, strike: .108, fast: .66, body: BODY.board }), atk: .0008, knock: .16, thump: .10, max: 7 },
    felt:        { parts: struck({ fc: 380, tau: 3.0, damp: .3, detune: .5, strike: .13, fast: .5, body: BODY.board }), atk: .007, knock: .09, thump: .4, max: 5.5 },
    honky:       { parts: struck({ fc: 1700, tau: 2.6, damp: .18, detune: 11, strike: .118, fast: .55, body: BODY.upright, stiff: 2 }), atk: .001, knock: .2, thump: .12, max: 5 },
    electric:    { parts: bars([[1, 1, 3.2], [2, .34, 1.5], [3, .16, .9], [4, .07, .6], [5, .035, .4], [6.27, .16, .16], [14.2, .07, .06]]), atk: .002, knock: .02, thump: .08, max: 6 },
    harpsichord: { parts: plucked({ pick: .13, tilt: .45, tau: 1.5, damp: .22, body: BODY.upright, max: 60 }), atk: .0005, knock: .14, thump: .02, max: 4.5 },
    guitar:      { parts: plucked({ pick: .19, tilt: 1.15, tau: 1.8, damp: .75, body: BODY.guitar }), atk: .0015, knock: .07, thump: .12, max: 5 },
    sitar:       { parts: plucked({ pick: .07, tilt: .55, tau: 2.0, damp: .1, body: BODY.gourd, jawari: 1, sympathetic: .5, max: 40 }), atk: .0008, knock: .10, thump: .03, max: 6, jaw: [18, 3, .8] },
    veena:       { parts: plucked({ pick: .12, tilt: .95, tau: 2.6, damp: .16, body: BODY.gourd, jawari: 1, max: 32 }), atk: .002, knock: .05, thump: .10, max: 6.5, jaw: [9, 2.5, .6] },
    tanpura:     { parts: plucked({ pick: .11, tilt: .5, tau: 4.2, damp: .07, body: BODY.gourd, jawari: 1, max: 36 }), atk: .012, knock: .01, thump: .02, max: 8, jaw: [16, 4, 1.6] },
    santoor:     { parts: plucked({ pick: .17, tilt: .7, tau: 1.7, damp: .13, body: BODY.board, stiff: 9e-5, pair: 5 }), atk: .0008, knock: .15, thump: .05, max: 4.5 },
    pizzicato:   { parts: plucked({ pick: .22, tilt: 1.25, tau: .34, min: .07, damp: .5, body: BODY.violin }), atk: .002, knock: .05, thump: .18, max: 2 },
    musicbox:    { parts: bars([[1, 1, 1.5], [2.756, .28, .5], [5.404, .12, .2]]), atk: .0008, knock: .05, thump: 0, max: 4 }
  };

  function render(id, m, sr) {
    var S = SPEC[id], f0 = hz(m), rnd = rng(m * 7919 + id.length * 104729 + id.charCodeAt(0)), parts = S.parts(m, f0, sr, rnd);
    var top = 0; parts.forEach(function (p) { if (p.a > top) top = p.a; });
    // how long until the slowest partial is 60 dB down
    var life = 0; parts.forEach(function (p) { var l = Math.log(Math.max(1, p.a / top * 1000)) * p.t2; if (l > life) life = l; });
    var len = Math.ceil(sr * Math.min(S.max, life + .05) / BLOCK) * BLOCK, out = new Float32Array(len), T = BLOCK / sr;

    parts.forEach(function (p) {
      var w = 2 * Math.PI * p.f / sr, cr = Math.cos(w), ci = Math.sin(w), ph = rnd() * .6, x = Math.cos(ph), y = Math.sin(ph);
      var k1 = Math.exp(-T / p.t1), k2 = Math.exp(-T / p.t2), e1 = p.a * p.mix, e2 = p.a * (1 - p.mix), floor = top * 1e-4;
      var g = amp(0), t = 0;
      function amp(t) {
        var v = e1 + e2;
        if (p.rise) v *= 1 - Math.exp(-t / p.rise);
        if (p.jaw !== undefined && S.jaw) { // the curved bridge (jawari): a bright band that slides down through the overtones
          var c = Math.log(S.jaw[1] + (S.jaw[0] - S.jaw[1]) * Math.exp(-t / S.jaw[2])), d = (p.jaw - c) / .55;
          v *= .3 + 1.5 * Math.exp(-d * d);
        }
        return v;
      }
      for (var i = 0; i < len; i += BLOCK) {
        if (e1 + e2 < floor) { for (var q = 0; q < BLOCK; q++) { out[i + q] += y * g * (1 - q / BLOCK); var z = x * cr - y * ci; y = x * ci + y * cr; x = z; } break; }
        e1 *= k1; e2 *= k2; t += T;
        var g2 = amp(t), dg = (g2 - g) / BLOCK;
        for (var j = 0; j < BLOCK; j++) { out[i + j] += y * g; g += dg; var nx = x * cr - y * ci; y = x * ci + y * cr; x = nx; }
        g = g2;
      }
    });

    // attack ramp (a soft felt hammer takes longer to leave the string)
    var an = Math.max(2, Math.floor(S.atk * sr)); for (var i = 0; i < an; i++) out[i] *= i / an;
    // measure, so every note on every instrument arrives equally loud
    var win = Math.min(len, Math.floor(sr * .35)), e = 0, pk = 0;
    for (i = 0; i < win; i++) e += out[i] * out[i];
    var rms = Math.sqrt(e / win) || 1;
    // hammer/finger noise and the thump of the wood
    var lp = 0, kc = 1 - Math.exp(-2 * Math.PI * Math.min(sr * .3, 900 + f0 * 2) / sr), nn = Math.min(len, Math.floor(sr * .12));
    for (i = 0; i < nn; i++) {
      var tt = i / sr; lp += kc * (rnd() * 2 - 1 - lp);
      out[i] += rms * (S.knock * 6 * lp * Math.exp(-tt / .008) + S.thump * 1.6 * Math.exp(-tt / .03) * (1 - Math.exp(-tt / .001)) * (Math.sin(tt * 2 * Math.PI * 92) + .6 * Math.sin(tt * 2 * Math.PI * 171)));
    }
    var fade = Math.min(len, Math.floor(sr * .06)); for (i = 0; i < fade; i++) out[len - 1 - i] *= i / fade;
    var tilt = m > 72 ? Math.pow(2, -(m - 72) / 40) : 1; // the ear is keener up there
    var gain = .16 * tilt / rms;
    for (i = 0; i < len; i++) { var a = Math.abs(out[i]); if (a > pk) pk = a; }
    if (pk * gain > .95) gain = .95 / pk;
    for (i = 0; i < len; i++) out[i] *= gain;
    return out;
  }

  root.RoomRender = { render: render, SPEC: SPEC, hz: hz };
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    var job = 0;
    root.onmessage = function (e) {
      var q = e.data.notes.slice(), id = e.data.id, sr = e.data.sr, my = ++job;
      (function next() { // one note at a time, so switching instruments interrupts the queue
        if (my !== job || !q.length) return;
        var m = q.shift(), d = render(id, m, sr);
        root.postMessage({ id: id, midi: m, data: d }, [d.buffer]);
        setTimeout(next, 0);
      })();
    };
  }
  if (typeof module !== 'undefined') module.exports = root.RoomRender;
})(typeof self !== 'undefined' ? self : globalThis);
