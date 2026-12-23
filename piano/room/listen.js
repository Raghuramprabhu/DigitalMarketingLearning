/* =====================================================================
   Music Room · turning sound into notes. Runs in a Web Worker.

   One voice (hum, whistle, sing, flute):
     1. pitch   every 10 ms: how far must the wave be shifted before it matches itself? That distance is one vibration. (YIN)
     2. path    a wave also matches itself after two or three vibrations, so keep several guesses and choose the smoothest road through them
     3. tuning  nobody hums at piano pitch: measure how far between the keys you sit, and slide the whole tune onto them
     4. notes   a voice glides and wobbles, a keyboard cannot. Jumping to a new key costs something, so only a real move pays for it.
                That cost is the "detail" slider.
   Full songs use Basic Pitch (Spotify, Apache 2.0); this file then turns its output into notes.
   ===================================================================== */
(function (root) {
  'use strict';
  var SR = 16000, HOP = 160, LO = 40, HI = 88; // E2 … E6, room for any voice or whistle an octave down

  function track(x) { // -> per 10 ms: { p: pitch in keys (or 0), e: loudness in dB }
    var minL = Math.floor(SR / 1500), maxL = Math.floor(SR / 70), W = 560, n = Math.max(0, Math.floor((x.length - W - maxL) / HOP)), i, l;
    // remove rumble: a voice has nothing useful below ~60 Hz
    var y = new Float32Array(x.length), px = 0, py = 0; for (i = 0; i < x.length; i++) { py = .977 * (py + x[i] - px); px = x[i]; y[i] = py; }
    var cand = [], en = new Float32Array(n), d = new Float32Array(maxL + 2), c = new Float32Array(maxL + 2);
    for (var f = 0; f < n; f++) {
      var o = f * HOP, e = 0, run = 0; for (i = 0; i < W; i++) e += y[o + i] * y[o + i]; en[f] = 10 * Math.log10(e / W + 1e-10);
      var list = []; cand.push(list); if (en[f] < -62) continue;
      c[0] = 1; for (l = 1; l <= maxL + 1; l++) { var s = 0; for (i = 0; i < W; i += 2) { var q = y[o + i] - y[o + i + l]; s += q * q; } d[l] = s; run += s; c[l] = run ? s * l / run : 1; }
      for (l = minL; l <= maxL; l++) if (c[l] < .45 && c[l] <= c[l - 1] && c[l] < c[l + 1]) {
        var a = c[l - 1], b = c[l], g = c[l + 1], sh = (a - g) / (2 * (a - 2 * b + g) || 1); list.push({ p: 69 + 12 * Math.log2(SR / (l + sh) / 440), k: b + .0006 * l * .25 });
      }
      list.sort(function (a, b) { return a.k - b.k; }); if (list.length > 5) list.length = 5;
    }
    var sorted = Array.from(en).sort(function (a, b) { return a - b; }), loud = sorted[Math.floor(n * .95)] || -60, quiet = sorted[Math.floor(n * .08)] || -90, gate = Math.max(loud - 32, Math.min(quiet + 9, loud - 14), -58);
    // one voice or a crowd? A single sound repeats itself almost perfectly; a mixture cannot.
    var loudN = 0, clearN = 0; for (f = 0; f < n; f++) if (en[f] > loud - 18) { loudN++; if (cand[f][0] && cand[f][0].k < .16) clearN++; }
    // smoothest road (state 0 = silence)
    var cost = [0], back = [], states = [[null]];
    for (f = 0; f < n; f++) {
      var st = [null].concat(en[f] > gate ? cand[f] : []), prev = states[f], nc = [], bk = [];
      st.forEach(function (s, j) {
        var best = 1e9, bi = 0; prev.forEach(function (r, k) { var t = s && r ? Math.min(1.2, Math.abs(s.p - r.p) * .22) : s || r ? .35 : 0, v = cost[k] + t; if (v < best) { best = v; bi = k; } });
        nc[j] = best + (s ? s.k * 1.6 : .42); bk[j] = bi;
      });
      cost = nc; back.push(bk); states.push(st);
    }
    var k = cost.indexOf(Math.min.apply(null, cost)), P = new Float32Array(n);
    for (f = n - 1; f >= 0; f--) { var s2 = states[f + 1][k]; P[f] = s2 ? s2.p : 0; k = back[f][k]; }
    return { p: P, e: en, gate: gate, clear: loudN ? clearN / loudN : 0 };
  }

  function offset(P) { // how far off the piano's grid you hum, in keys (-0.5 … 0.5); steady moments count, slides do not
    var a = 0, b = 0; for (var f = 3; f < P.length - 3; f++) if (P[f] && P[f - 3] && P[f + 3] && Math.abs(P[f + 3] - P[f - 3]) < .35) { a += Math.cos(2 * Math.PI * P[f]); b += Math.sin(2 * Math.PI * P[f]); }
    return Math.atan2(b, a) / (2 * Math.PI);
  }

  // detail 0 … 1. scale: twelve 0/1 flags to favour, or null
  function notesFrom(T, detail, scale) {
    var P = T.p, n = P.length, off = offset(P), S = HI - LO + 2, jump = 26 * Math.pow(.13, detail), i, f, k;
    // smooth over ±20 ms so a wobble is seen as its middle
    var Q = new Float32Array(n); for (f = 0; f < n; f++) if (P[f]) { var w = []; for (k = -2; k <= 2; k++) if (P[f + k]) w.push(P[f + k]); w.sort(function (a, b) { return a - b; }); Q[f] = w[w.length >> 1] - off; }
    var c = new Float32Array(S), bk = []; // state 0 = rest, s = key LO+s-1
    for (f = 0; f < n; f++) {
      var mi = 0; for (i = 1; i < S; i++) if (c[i] < c[mi]) mi = i;
      var nc = new Float32Array(S), b = new Uint8Array(S);
      for (i = 0; i < S; i++) {
        var stay = c[i], go = c[mi] + (i === 0 || mi === 0 ? jump * .4 : jump); b[i] = stay <= go ? i : mi; var v = Math.min(stay, go);
        if (i === 0) v += Q[f] ? 1.6 : 0; else if (!Q[f]) v += .9; else { var dd = Math.abs(Q[f] - (LO + i - 1)); v += Math.min(4, dd * dd * 2.4) + (scale && !scale[(LO + i - 1) % 12] ? .55 : 0); }
        nc[i] = v;
      }
      c = nc; bk.push(b);
    }
    var s = 0; for (i = 1; i < S; i++) if (c[i] < c[s]) s = i;
    var path = new Uint8Array(n); for (f = n - 1; f >= 0; f--) { path[f] = s; s = bk[f][s]; }
    // the same key sung twice ("da da") shows up only as a dip in loudness
    var e = T.e, out = [], st = 0;
    for (f = 1; f <= n; f++) {
      var cutHere = f === n || path[f] !== path[st];
      if (!cutHere && path[f] && f - st > 9 && f < n - 4) { var lo = 99; for (k = 1; k <= 7; k++) lo = Math.min(lo, e[f - k]); if (e[f + 1] - lo > 6 - detail * 2.5 && e[f + 1] > e[f - 1] && e[f] === Math.max.apply(null, [e[f], lo])) { var before = -99; for (k = 6; k <= 16; k++) if (f - k > st) before = Math.max(before, e[f - k]); if (before - lo > 4.5 - detail * 2) cutHere = true; } }
      if (cutHere) { if (path[st]) out.push({ m: LO + path[st] - 1, a: st, b: f }); st = f; }
    }
    // singers slide into notes: a very short key, joined to a neighbour one or two keys away, is the road and not a stop
    var brief = Math.round(21 - detail * 17);
    for (var pass = 0; pass < 3; pass++) for (i = 0; i < out.length; i++) {
      var o1 = out[i], pv = out[i - 1], nx = out[i + 1]; if (o1.b - o1.a >= brief) continue;
      var jn = nx && nx.a - o1.b < 3 && Math.abs(nx.m - o1.m) <= 2 && nx.m !== o1.m && nx.b - nx.a > o1.b - o1.a, jp = pv && o1.a - pv.b < 3 && Math.abs(pv.m - o1.m) <= 2 && pv.m !== o1.m && pv.b - pv.a > o1.b - o1.a;
      if (jn && (!jp || Math.abs(nx.m - o1.m) <= Math.abs(pv.m - o1.m))) { nx.a = o1.a; out.splice(i--, 1); } else if (jp) { pv.b = o1.b; out.splice(i--, 1); }
    }
    var min = Math.round(11 - detail * 6), peak = -99; out = out.filter(function (o) { var h = 0; for (k = o.a; k < o.b; k++) if (P[k]) h++; return o.b - o.a >= min && h > (o.b - o.a) * .4; });
    // one lone note an octave away from both its neighbours is a mishearing (a wave also fits itself at half speed)
    for (i = 1; i < out.length - 1; i++) [12, -12].forEach(function (oc) {
      var p0 = out[i - 1].m, n0 = out[i + 1].m, m0 = out[i].m; if (out[i].b - out[i].a < 45 && Math.min(Math.abs(m0 - p0), Math.abs(m0 - n0)) >= 8 && Math.max(Math.abs(m0 + oc - p0), Math.abs(m0 + oc - n0)) <= 5) out[i].m += oc;
    });
    out.forEach(function (o) { o.l = -99; for (k = o.a; k < o.b; k++) o.l = Math.max(o.l, e[k]); peak = Math.max(peak, o.l); });
    return { off: off, notes: out.map(function (o) { return { m: o.m, t: o.a / 100, d: (o.b - o.a) / 100, v: Math.max(.35, Math.min(.95, .85 + (o.l - peak) / 40)) }; }) };
  }

  // Basic Pitch gives, for each ~11.6 ms, how likely each of 88 keys is sounding and how likely it was just struck.
  function notesFromModel(F, O, detail, melody) { // F, O: Float32Array frames×88
    var n = F.length / 88, T = 256 / 22050, ot = .62 - .3 * detail, ft = .4 - .18 * detail, min = Math.round(14 - 8 * detail), left = F.slice(), ons = [], out = [], f, k;
    var at = function (A, f, k) { return f < 0 || f >= n || k < 0 || k > 87 ? 0 : A[f * 88 + k]; };
    for (f = 1; f < n - 1; f++) for (k = 0; k < 88; k++) { var v = at(O, f, k); if (v > ot && v >= at(O, f - 1, k) && v > at(O, f + 1, k)) ons.push([f, k, v]); }
    ons.reverse().forEach(function (o) { // latest first, so a repeated key ends where it is struck again
      var f = o[0], k = o[1], g = f + 1, miss = 0; while (g < n && miss < 9) { if (left[g * 88 + k] < ft) miss++; else miss = 0; g++; } g -= miss;
      if (g - f < min) return; var a = 0; for (var i = f; i < g; i++) { a += at(F, i, k); left[i * 88 + k] = 0; } out.push({ m: k + 21, a: f, b: g, s: a / (g - f) });
    });
    if (melody) out = topLine(F, O, detail, n);
    out.sort(function (a, b) { return a.a - b.a || b.m - a.m; });
    return { off: 0, notes: out.map(function (o) { return { m: o.m, t: o.a * T, d: (o.b - o.a) * T, v: Math.max(.3, Math.min(.95, .25 + o.s)) }; }) };
  }
  // one line through the crowd: the strongest key at each moment, preferring the singing range and small steps
  function topLine(F, O, detail, n, opt) {
    opt = opt || { lo: 48, low: .1, on: .7 - .3 * detail };
    var LOK = opt.lo - 21, HIK = 86 - 21, S = HIK - LOK + 2, c = new Float32Array(S), bk = [], jump = 9 * Math.pow(.25, detail), f, i, k;
    for (f = 0; f < n; f++) {
      var mi = 0; for (i = 1; i < S; i++) if (c[i] < c[mi]) mi = i; var nc = new Float32Array(S), b = new Uint8Array(S);
      for (i = 0; i < S; i++) {
        var from = i, best = c[i];
        if (i === 0 || mi === 0) { if (c[mi] + jump * .5 < best) { best = c[mi] + jump * .5; from = mi; } }
        for (k = Math.max(1, i - 12); i && k <= Math.min(S - 1, i + 12); k++) { var v = c[k] + jump * (.7 + Math.abs(k - i) * .05); if (k !== i && v < best) { best = v; from = k; } }
        b[i] = from; var p = i ? F[f * 88 + LOK + i - 1] : 0; nc[i] = best + (i ? 1 - p + (LOK + i - 1 + 21 < 55 ? opt.low : 0) - .004 * (i - 1) - .15 * (O[f * 88 + LOK + i - 1] > .4 ? 1 : 0) : .72 - .1 * detail + .0);
      }
      c = nc; bk.push(b);
    }
    var s = 0; for (i = 1; i < S; i++) if (c[i] < c[s]) s = i; var path = new Uint8Array(n); for (f = n - 1; f >= 0; f--) { path[f] = s; s = bk[f][s]; }
    var out = [], st = 0, min = Math.round(12 - 7 * detail);
    for (f = 1; f <= n; f++) { var key = path[st] && LOK + path[st] - 1, again = f < n && key && path[f] === path[st] && f - st > 8 && O[f * 88 + key] > opt.on && O[f * 88 + key] >= O[(f - 1) * 88 + key] && (f + 1 >= n || O[f * 88 + key] > O[(f + 1) * 88 + key]);
      if (f === n || path[f] !== path[st] || again) { if (path[st] && f - st >= min) { var a = 0; for (k = st; k < f; k++) a += F[k * 88 + key]; out.push({ m: key + 21, a: st, b: f, s: a / (f - st) }); } st = f; } }
    return out;
  }

  root.RoomListen = { SR: SR, topLine: topLine, track: track, notesFrom: notesFrom, notesFromModel: notesFromModel, offset: offset };
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    var kept = null;
    root.onmessage = function (e) {
      var q = e.data;
      if (q.x) kept = { t: track(q.x) }; if (q.F) kept = { F: q.F, O: q.O };
      if (kept) root.postMessage(Object.assign({ id: q.id, clear: kept.t ? kept.t.clear : null }, kept.t ? notesFrom(kept.t, q.detail, q.scale) : notesFromModel(kept.F, kept.O, q.detail, q.melody)));
    };
  }
  if (typeof module !== 'undefined') module.exports = root.RoomListen;
})(typeof self !== 'undefined' ? self : globalThis);
