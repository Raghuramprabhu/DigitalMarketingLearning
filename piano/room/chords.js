/* =====================================================================
   Music Room · the harmony brain: a tune in, chords out, in several moods.

   1. pulse    where would you tap your foot? (follows a player who speeds up and slows down)
   2. places   group taps so a chord may change on the strong ones
   3. choice   every chord is judged three ways: does it hug the notes you played, does it suit the mood, does it
               follow naturally from the chord before? The best whole journey wins, not the best single step.
   Notes: [{ m: key, t: seconds, d: seconds }]. Chord: { r: root 0-11, q: quality, t, d }
   ===================================================================== */
(function (root) {
  'use strict';
  var NAME = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var Q = { maj: [[0, 4, 7], ''], min: [[0, 3, 7], 'm'], dim: [[0, 3, 6], 'dim'], aug: [[0, 4, 8], 'aug'], sus4: [[0, 5, 7], 'sus4'], sus2: [[0, 2, 7], 'sus2'], five: [[0, 7], '5'],
    dom7: [[0, 4, 7, 10], '7'], maj7: [[0, 4, 7, 11], 'maj7'], m7: [[0, 3, 7, 10], 'm7'], hdim: [[0, 3, 6, 10], 'm7♭5'], dim7: [[0, 3, 6, 9], 'dim7'], add9: [[0, 4, 7, 2], 'add9'], madd9: [[0, 3, 7, 2], 'm(add9)'],
    six: [[0, 4, 7, 9], '6'], dom9: [[0, 4, 10, 2], '9'], m9: [[0, 3, 10, 2], 'm9'], sus7: [[0, 5, 7, 10], '7sus4'], mmaj: [[0, 3, 7, 11], 'm(maj7)'] };
  function name(c) { return NAME[c.r] + Q[c.q][1]; }

  // With the whole tune in hand we can be surer of home than a live ear: people start near it and nearly always finish on it.
  function home(notes, scales) {
    var w = new Float64Array(12), i, tot = 0; notes.forEach(function (n) { var d = Math.min(1.5, n.d) + .1; w[(n.m % 12 + 12) % 12] += d; tot += d; }); for (i = 0; i < 12; i++) w[i] /= tot || 1;
    var end = 0; notes.forEach(function (n) { end = Math.max(end, n.t); }); var last = notes.filter(function (n) { return n.t > end - .06; }).reduce(function (a, b) { return b.m < a.m ? b : a; }).m % 12, first = notes[0].m % 12, best = null, bp = -99;
    for (var sa = 0; sa < 12; sa++) scales.forEach(function (S) {
      var ins = 0, miss = 0; S.set.forEach(function (k) { var v = w[(sa + k) % 12]; ins += v; if (v < .004) miss++; }); var third = w[(sa + (S.set.indexOf(4) >= 0 ? 4 : 3)) % 12];
      var p = ins - 2.6 * (1 - ins) + .5 * w[sa] + .3 * w[(sa + 7) % 12] + .2 * third + (last === sa ? .42 : last === (sa + 7) % 12 || last === (sa + 4) % 12 ? .05 : 0) + (first === sa ? .12 : first === (sa + 7) % 12 ? .05 : 0) - .06 * miss + S.prior;
      if (p > bp) { bp = p; best = { sa: sa, scale: S.id, set: S.set }; }
    });
    return best;
  }

  /* ---------- pulse ---------- */
  function pulse(notes) {
    var end = 0; notes.forEach(function (n) { end = Math.max(end, n.t + n.d); });
    var H = .02, N = Math.ceil((end + 1) / H), on = new Float32Array(N), i;
    notes.forEach(function (n, k) { // an onset matters more when the note is long: that is where feet land
      var nx = notes[k + 1], ioi = nx ? Math.min(2, nx.t - n.t) : n.d, w = .5 + Math.min(1, Math.max(ioi, n.d * .8)); for (var j = -3; j <= 3; j++) { var q = Math.round(n.t / H) + j; if (q >= 0 && q < N) on[q] += w * Math.exp(-j * j / 3); }
    });
    var best = 0, P = 25; // period in steps
    for (var p = 16; p <= 60; p++) { // 50 … 185 taps a minute
      var s = 0, e = 0; for (i = 0; i + p < N; i++) { s += on[i] * (on[i + p] + .5 * (on[i + 2 * p] || 0) + .3 * (on[i + 4 * p] || 0)); }
      s *= Math.exp(-.5 * Math.pow(Math.log2(p * H / .55) / .8, 2)); if (s > best) { best = s; P = p; }
    }
    // follow the player: each tap leans on the one before, but may stretch a little
    var C = new Float32Array(N), B = new Int32Array(N).fill(-1);
    for (i = 0; i < N; i++) { var bv = 0, bj = -1; for (var j2 = Math.max(0, i - Math.round(P * 1.5)); j2 <= i - Math.round(P * .67); j2++) { var l = Math.log((i - j2) / P), v = C[j2] - 14 * l * l; if (v > bv) { bv = v; bj = j2; } } C[i] = on[i] + bv; B[i] = bj; }
    var last = N - 1; for (i = Math.max(0, N - Math.round(P * 1.6)); i < N; i++) if (C[i] > C[last]) last = i;
    var beats = []; for (i = last; i >= 0; i = B[i]) beats.unshift(i * H); while (beats.length && beats[0] > P * H * .6) beats.unshift(beats[0] - P * H); if (beats.length && beats[0] > .1) beats.unshift(Math.max(0, beats[0] - P * H));
    while (beats[beats.length - 1] < end - P * H * .4) beats.push(beats[beats.length - 1] + P * H);
    return { beats: beats, period: P * H, end: end };
  }
  // size: seconds a chord should roughly last
  function places(notes, size) {
    var p = pulse(notes), b = p.beats, best = -9, K = 4, off = 0;
    function strength(t) { var s = 0; notes.forEach(function (n, k) { var x = Math.abs(n.t - t); if (x < .12) { var nx = notes[k + 1]; s = Math.max(s, .4 + Math.min(1.2, nx ? nx.t - n.t : n.d)); } }); return s; }
    var st = b.map(strength);
    [1, 2, 3, 4, 6, 8].forEach(function (k) {
      var len = k * p.period, fit = Math.log2(len / size); if (Math.abs(fit) > .8) return;
      for (var o = 0; o < k; o++) { var s = 0, c = 0; for (var i = o; i < b.length; i += k) { s += st[i]; c++; } var v = s / Math.max(1, c) - .35 * Math.abs(fit) - (k % 3 ? 0 : .12) + (o === 0 || b[o] >= notes[0].t - .1 && b[o] <= notes[0].t + .1 ? .12 : 0); if (v > best) { best = v; K = k; off = o; } }
    });
    var cuts = [0]; for (var i = off; i < b.length; i += K) if (b[i] > .15) cuts.push(b[i]); cuts.push(p.end);
    var out = []; for (i = 0; i + 1 < cuts.length; i++) if (cuts[i + 1] - cuts[i] > .05) out.push({ t: cuts[i], d: cuts[i + 1] - cuts[i] });
    if (out.length > 1 && out[out.length - 1].d < size * .35) { out[out.length - 2].d += out[out.length - 1].d; out.pop(); }
    if (out.length > 1 && out[0].d < size * .3) out[0].up = true; // a pick-up: the notes before the first strong beat
    out.forEach(function (s) {
      s.w = new Float64Array(12); var tot = 0; notes.forEach(function (n) { var a = Math.max(n.t + .04, s.t), z = Math.min(n.t + n.d, s.t + s.d), x = z - a; if (x > .03) { var g = Math.min(x, 1.5) * (Math.abs(n.t - s.t) < .13 ? 2.1 : 1); s.w[((n.m % 12) + 12) % 12] += g; tot += g; } }); if (tot) for (var k = 0; k < 12; k++) s.w[k] /= tot; s.full = tot > 0;
    });
    return { slots: out, period: p.period };
  }

  /* ---------- moods: which chords each one reaches for. Degrees count keys above home. ---------- */
  var TASTE = {
    simple: { name: 'Simple', feel: 'safe', move: -.42,
      M: [[0, 'maj', .5], [5, 'maj', .36], [7, 'maj', .36], [9, 'min', .12], [2, 'min', .1]], m: [[0, 'min', .5], [5, 'min', .34], [7, 'maj', .32], [7, 'min', .16], [8, 'maj', .16], [3, 'maj', .16], [10, 'maj', .16]] },
    warm: { name: 'Warm', feel: 'tender', move: .12,
      M: [[0, 'add9', .36], [0, 'maj7', .3], [9, 'm7', .46], [5, 'maj7', .44], [5, 'add9', .34], [2, 'm7', .36], [4, 'm7', .34], [7, 'sus4', .22], [7, 'maj', .26], [5, 'min', .1]],
      m: [[0, 'madd9', .4], [0, 'm7', .36], [8, 'maj7', .46], [3, 'maj7', .4], [5, 'm7', .36], [10, 'maj', .3], [7, 'm7', .28], [7, 'sus4', .2]] },
    suspense: { name: 'Suspense', feel: 'uneasy', move: .16, open: true,
      M: [[0, 'sus4', .34], [0, 'min', .34], [5, 'min', .5], [8, 'maj', .5], [1, 'maj', .42], [7, 'sus7', .44], [11, 'dim7', .46], [6, 'dim7', .36], [2, 'hdim', .4], [0, 'aug', .32], [3, 'dim7', .3], [0, 'sus2', .3], [9, 'sus2', .3]],
      m: [[0, 'sus2', .36], [0, 'min', .3], [0, 'mmaj', .36], [8, 'maj', .44], [1, 'maj', .46], [7, 'sus7', .42], [11, 'dim7', .5], [2, 'hdim', .44], [6, 'dim7', .36], [5, 'min', .34], [8, 'aug', .3], [7, 'dom7', .3]] },
    jazz: { name: 'Jazzy', feel: 'smoky', move: .14, fifths: .3,
      M: [[0, 'maj7', .4], [0, 'six', .34], [2, 'm9', .42], [2, 'm7', .4], [7, 'dom9', .4], [7, 'dom7', .4], [9, 'm7', .34], [9, 'dom7', .3], [4, 'm7', .32], [5, 'maj7', .32], [0, 'dom7', .24], [2, 'dom7', .24], [4, 'dom7', .24], [11, 'hdim', .24], [1, 'dom7', .16], [5, 'm7', .18]],
      m: [[0, 'm7', .4], [0, 'm9', .4], [2, 'hdim', .44], [7, 'dom7', .46], [5, 'm7', .38], [10, 'dom7', .34], [3, 'maj7', .36], [8, 'maj7', .34], [0, 'dom7', .2], [1, 'dom7', .16]] },
    epic: { name: 'Cinematic', feel: 'grand', move: .16, thirds: .16,
      M: [[0, 'maj', .34], [9, 'min', .46], [5, 'maj', .42], [7, 'maj', .34], [10, 'maj', .36], [8, 'maj', .36], [4, 'min', .3], [0, 'five', .28], [3, 'maj', .26], [5, 'sus2', .3]],
      m: [[0, 'min', .42], [8, 'maj', .46], [3, 'maj', .42], [10, 'maj', .44], [5, 'min', .32], [0, 'five', .3], [8, 'sus2', .26], [7, 'min', .22]] },
    raga: { name: 'Raga-safe', feel: 'rooted', strict: true, move: -.2 } // built from your scale alone, home drone always near
  };
  var MOODS = ['simple', 'warm', 'suspense', 'jazz', 'epic', 'raga'];

  function minor(set) { return set.indexOf(3) >= 0 && set.indexOf(4) < 0; }
  function menu(mood, sa, set) {
    var T = TASTE[mood], out = [];
    if (mood === 'raga') { for (var d = 0; d < 12; d++) if (set.indexOf(d) >= 0) ['five', 'maj', 'min', 'sus4', 'sus2'].forEach(function (q) { if (Q[q][0].every(function (k) { return set.indexOf((d + k) % 12) >= 0; })) out.push({ r: (sa + d) % 12, q: q, p: (d === 0 ? .55 : d === 7 ? .34 : d === 5 ? .32 : .16) + (q === 'five' ? .02 : q === 'maj' || q === 'min' ? .06 : 0) }); }); return out; }
    (minor(set) ? T.m : T.M).forEach(function (c) { out.push({ r: (sa + c[0]) % 12, q: c[1], p: c[2] }); }); return out;
  }
  // how well a chord hugs the notes sung over it
  function hug(c, w, sa, set) {
    var iv = Q[c.q][0], s = 0;
    for (var k = 0; k < 12; k++) if (w[k]) {
      var rel = (k - c.r + 12) % 12, i = iv.indexOf(rel); if (i >= 0) { s += w[k] * (i === 0 ? .95 : i < 3 ? 1 : .8); continue; }
      var rub = iv.indexOf((rel + 11) % 12) >= 0; s += w[k] * (rub ? -.95 : set.indexOf((k - sa + 12) % 12) >= 0 ? -.3 : -.5); // a note one key above a chord note grates
    }
    return s;
  }
  function step(T, a, b) {
    if (a.r === b.r && a.q === b.q) return -T.move; var up = (b.r - a.r + 12) % 12;
    return up === 5 ? .16 + (T.fifths || 0) : up === 7 ? .1 : up === 3 || up === 4 || up === 8 || up === 9 ? .07 + (T.thirds || 0) : up === 0 ? -.03 : up === 6 ? -.12 : .07;
  }
  function noise(seed) { var s = seed * 7919 + 17; return function () { s = s * 16807 % 2147483647; return s / 2147483647; }; }

  function harmonise(slots, home, mood, version) {
    var T = TASTE[mood], set = home.set, sa = home.sa, L = menu(mood, sa, set), R = noise((version || 0) + 1), M = slots.length, C = [], B = [], i;
    if (!L.length) L = menu('simple', sa, set);
    if (version) L.forEach(function (c) { c.p += (R() - .5) * .55; }); // "another version": the same taste on a different day
    for (i = 0; i < M; i++) {
      var s = slots[i]; C.push([]); B.push([]);
      L.forEach(function (c, j) {
        var v = c.p + 1.7 * hug(c, s.w, sa, set) * (s.full ? 1 : 0), deg = (c.r - sa + 12) % 12;
        if (i === 0 || (i === 1 && slots[0].up)) v += deg === 0 ? .75 : 0;
        if (i === M - 1) v += T.open ? (deg === 7 || deg === 8 || deg === 1 || deg === 11 ? .45 : deg === 0 && c.q !== 'min' ? .1 : 0) : deg === 0 ? .9 : 0;
        if (i === M - 2 && !T.open && deg === 7) v += .45;
        var b = 0, bj = 0; if (i) { b = -1e9; L.forEach(function (a, k) { var x = C[i - 1][k] + step(T, a, c); if (x > b) { b = x; bj = k; } }); }
        C[i][j] = v + b; B[i][j] = bj;
      });
    }
    if (!M) return []; var j = 0; C[M - 1].forEach(function (v, k) { if (v > C[M - 1][j]) j = k; });
    var out = []; for (i = M - 1; i >= 0; i--) { out[i] = { r: L[j].r, q: L[j].q, t: slots[i].t, d: slots[i].d }; j = B[i][j]; }
    return out;
  }
  // for one place in the song: the best choice each mood would make there, given its neighbours
  function choices(slots, home, i, chosen) {
    var seen = {}, out = [];
    MOODS.forEach(function (mood) {
      var T = TASTE[mood], L = menu(mood, home.sa, home.set).map(function (c) { return { r: c.r, q: c.q, s: c.p + 1.7 * hug(c, slots[i].w, home.sa, home.set) + (chosen[i - 1] ? step(T, chosen[i - 1], c) : 0) + (chosen[i + 1] ? step(T, c, chosen[i + 1]) : 0) }; }).sort(function (a, b) { return b.s - a.s; }), n = 0;
      for (var k = 0; k < L.length && n < (mood === 'suspense' ? 3 : 2); k++) { var id = L[k].r + L[k].q; if (seen[id]) continue; if (n && L[k].s < L[0].s - 1.1) break; seen[id] = 1; out.push({ r: L[k].r, q: L[k].q, feel: T.feel, mood: mood }); n++; }
    });
    return out;
  }
  // place the notes so each chord moves as little as possible from the last, below the tune
  function voice(c, prev, top) {
    var iv = Q[c.q][0], bass = 36 + ((c.r - 36) % 12 + 12) % 12, hi = Math.max(60, Math.min(69, (top || 72) - 1)), best = null, bs = 1e9, pcs = iv.map(function (k) { return (c.r + k) % 12; });
    if (pcs.length === 4) pcs = pcs.slice(1); // four-note colours: the bass already has the root
    for (var lo = 50; lo <= 57; lo++) {
      var ns = pcs.map(function (p) { return lo + ((p - lo) % 12 + 12) % 12; }).sort(function (a, b) { return a - b; }), cost = 0;
      ns.forEach(function (n, i) { cost += prev && prev[i] !== undefined ? Math.abs(n - prev[i]) : Math.abs(n - 57) * .5; if (n > hi) cost += 2 * (n - hi); }); if (ns[1] - ns[0] < 2) cost += 2;
      if (cost < bs) { bs = cost; best = ns; }
    }
    return { bass: bass, upper: best };
  }
  // two gentle sounds to sit under a tune. strike() returns a function that lets the chord go.
  function player(ac, out) {
    var waves = {}; function wave(k, a) { return waves[k] || (waves[k] = ac.createPeriodicWave(new Float32Array(a.length), new Float32Array(a))); }
    return function (v, sound, vol, cents, hold) {
      var t = ac.currentTime + .005, g = ac.createGain(), lp = ac.createBiquadFilter(), os = [], keys = [v.bass].concat(v.upper), str = sound === 'strings'; g.gain.value = vol; lp.type = 'lowpass'; lp.frequency.value = str ? 2200 : 3200; lp.connect(g); g.connect(out);
      keys.forEach(function (m, i) {
        var o = ac.createOscillator(), e = ac.createGain(), lv = (i ? .085 : .14) * (str ? .8 : 1.15), at = t + (str ? 0 : i * .012);
        o.setPeriodicWave(str ? wave('s', [0, 1, .5, .33, .25, .2, .16, .12, .1]) : wave('k', [0, 1, .28, .1, .07, .02])); o.frequency.value = 440 * Math.pow(2, (m - 69 + cents / 100) / 12); o.detune.value = str ? (i % 2 ? 5 : -5) : 0;
        e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(lv, at + (str ? .16 : .008)); if (!str) e.gain.setTargetAtTime(lv * .18, at + .02, .9);
        if (!str && i && hold > 1.7) { var again = at + hold / 2; e.gain.setTargetAtTime(lv * .75, again, .006); e.gain.setTargetAtTime(lv * .14, again + .04, .8); } // a long chord is touched twice
        o.connect(e); e.connect(lp); o.start(at); os.push(o);
      });
      os[0].onended = function () { g.disconnect(); };
      return function () { var n = ac.currentTime; g.gain.setTargetAtTime(0, n, .07); os.forEach(function (o) { try { o.stop(n + .6); } catch (e) { } }); };
    };
  }
  root.RoomChords = { player: player, home: home, places: places, harmonise: harmonise, choices: choices, voice: voice, name: name, Q: Q, NAME: NAME, MOODS: MOODS, TASTE: TASTE, minor: minor, pulse: pulse };
  if (typeof module !== 'undefined') module.exports = root.RoomChords;
})(typeof self !== 'undefined' ? self : globalThis);
