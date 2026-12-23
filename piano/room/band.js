/* =====================================================================
   Music Room · the accompanist: drums, tanpura, chords, and an ear for your scale.

   One idea keeps it small: every hand drum and every drum kit has the same five gestures
       L low, left ringing    D low, choked    H high and sharp    R high, ringing    T a tick
   so a rhythm is a grid of those five, and any rhythm can be played on any drum.
   RoomBand.create(audioContext, mainOutput) -> { start, stop, hear, unhear, … }
   ===================================================================== */
(function (root) {
  'use strict';
  var ROWS = ['L', 'D', 'H', 'R', 'T'];

  /* ---------- rhythms ---------- */
  // Indian ones are written as they are spoken. "|" = section, [a b] = strokes sharing one beat, "-" = silence.
  var BOL = { dha: 'LH', dhin: 'LR', dhi: 'LR', na: 'H', ta: 'H', nam: 'H', tin: 'R', tu: 'R', ti: 'T', te: 'T', ra: 'T', mi: 'T', ki: 'D', ge: 'L', thom: 'L', tha: 'D', ka: 'D', ke: 'D', kat: 'D', din: 'R' };
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function spoken(s) {
    var groups = s.split('|').map(function (x) { return x.trim().match(/\[[^\]]*\]|\S+/g) || []; }), beats = [].concat.apply([], groups), sub = 1;
    beats = beats.map(function (b) { var p = b.replace(/[\[\]]/g, '').trim().split(/\s+/); sub = sub * p.length / gcd(sub, p.length); return p; });
    if (sub === 1) sub = 2; // room to add in-between strokes
    var r = blank(beats.length, sub);
    beats.forEach(function (p, b) { p.forEach(function (w, k) { (BOL[w.toLowerCase()] || '').split('').forEach(function (c) { r[c][b * sub + k * sub / p.length] = b === 0 && k === 0 ? 2 : 1; }); }); });
    return { groups: groups.map(function (x) { return x.length; }), sub: sub, rows: r };
  }
  function blank(beats, sub) { var r = {}; ROWS.forEach(function (c) { r[c] = new Array(beats * sub).fill(0); }); return r; }
  function grid(groups, sub, o) { // Western ones are drawn: x = hit, X = accent
    var n = groups.reduce(function (a, b) { return a + b; }), r = blank(n, sub);
    for (var c in o) o[c].replace(/[| ]/g, '').split('').forEach(function (ch, i) { r[c][i] = ch === 'X' ? 2 : ch === 'x' ? 1 : 0; });
    return { groups: groups, sub: sub, rows: r };
  }
  var RHYTHMS = [
    ['keherwa', 'H', 'Keherwa · 8', 92, spoken('Dha Ge Na Ti | Na Ka Dhi Na')],
    ['bhajani', 'H', 'Bhajani · 8', 72, spoken('Dhin [Na Dhin] [- Dhin] Na | Dhin [Na Tin] [- Tin] Na')],
    ['dadra', 'H', 'Dadra · 6', 104, spoken('Dha Dhin Na | Dha Tin Na')],
    ['rupak', 'H', 'Rupak · 7', 96, spoken('Tin Tin Na | Dhi Na | Dhi Na')],
    ['jhaptal', 'H', 'Jhaptal · 10', 92, spoken('Dhi Na | Dhi Dhi Na | Ti Na | Dhi Dhi Na')],
    ['ektal', 'H', 'Ektal · 12', 80, spoken('Dhin Dhin | [Dha Ge] [Ti Ra Ki Ta] | Tu Na | Kat Ta | [Dha Ge] [Ti Ra Ki Ta] | Dhin Na')],
    ['deepchandi', 'H', 'Deepchandi · 14', 76, spoken('Dha Dhin - | Dha Dha Tin - | Ta Tin - | Dha Dha Dhin -')],
    ['teental', 'H', 'Teental · 16', 100, spoken('Dha Dhin Dhin Dha | Dha Dhin Dhin Dha | Dha Tin Tin Ta | Ta Dhin Dhin Dha')],
    ['adi', 'C', 'Adi · 4+2+2', 80, spoken('[Thom Din] [Din Nam] [Tha Din] [Din Nam] | [Thom Din] [Din Nam] | [Tha Ka Din Nam] [Thom Ki Ta Nam]')],
    ['rupakam', 'C', 'Rupakam · 2+4', 88, spoken('[Thom Din] [Din Nam] | [Thom -] [Tha Din] [- Din] [Tha Nam]')],
    ['misra', 'C', 'Misra Chapu · 3+2+2', 168, spoken('Thom Ki Ta | Din Nam | Din Nam')],
    ['khanda', 'C', 'Khanda Chapu · 2+3', 160, spoken('Thom Nam | Din Ki Nam')],
    ['tisra', 'C', 'Tisra · 3', 132, spoken('Thom Din Nam')],
    ['rock', 'W', 'Pop rock · 4/4', 100, grid([4], 2, { L: 'X...x...', H: '..X...X.', T: 'xxxxxxxx' })],
    ['ballad', 'W', 'Slow ballad · 4/4', 70, grid([4], 4, { L: 'X.....x.x.......', H: '....X.......X...', T: 'x.x.x.x.x.x.x.x.' })],
    ['dance', 'W', 'Dance · 4/4', 120, grid([4], 2, { L: 'XxX.XxX.'.replace(/x/g, '.'), H: '..x...x.', R: '.x.x.x.x' })],
    ['hiphop', 'W', 'Hip-hop · 4/4', 86, grid([4], 4, { L: 'X..x..x...x.....', H: '....X.......X...', T: 'x.x.x.x.x.x.x.xx' })],
    ['shuffle', 'W', 'Shuffle · 4/4', 112, grid([4], 3, { L: 'X.....x.....', H: '...X.....X..', T: 'x.xx.xx.xx.x' })],
    ['bossa', 'W', 'Bossa nova · 4/4', 124, grid([4, 4], 2, { L: 'X..xx..xx..xx..x', D: 'x..x..x...x..x..', T: 'xxxxxxxxxxxxxxxx' })],
    ['reggae', 'W', 'Reggae · 4/4', 76, grid([4], 2, { L: '....X...', H: '....x...', T: 'xxxxxxx.', R: '.......x' })],
    ['waltz', 'W', 'Waltz · 3/4', 108, grid([3], 2, { L: 'X.....', H: '..x.x.', T: 'x.x.x.' })],
    ['six8', 'W', 'Slow 6/8', 58, grid([2], 3, { L: 'X....x', H: '...X..', T: 'xxxxxx' })],
    ['five4', 'W', 'Five · 5/4', 140, grid([3, 2], 2, { L: 'X..x..x...', H: '....x...X.', T: 'xxxxxxxxxx' })]
  ].map(function (r) { return { id: r[0], sys: r[1], name: r[2], bpm: r[3], pat: r[4] }; });

  function copy(p) { return JSON.parse(JSON.stringify(p)); }
  function beatsOf(p) { return p.groups.reduce(function (a, b) { return a + b; }, 0); }
  function reshape(p, groups, sub) { // new length or finer grid, keeping what is already there at the same musical moment
    var n = groups.reduce(function (a, b) { return a + b; }), r = blank(n, sub);
    ROWS.forEach(function (c) { p.rows[c].forEach(function (v, i) { var j = Math.round(i / p.sub * sub); if (v && j < n * sub) r[c][j] = Math.max(r[c][j], v); }); });
    return { groups: groups, sub: sub, rows: r };
  }

  /* ---------- drums, calculated once ---------- */
  var SKIN = [1, 1.59, 2.14, 2.3, 2.65], SYAHI = [1, 2, 3, 4, 5]; // a bare skin's overtones clash; the black patch on a tabla or mridangam pulls them into tune
  // each stroke: [pitch, ratios, loudness, decay seconds, glide]; noise: [type, Hz, loudness, seconds]. pitch 0 = tuned to Sa.
  var KITS = {
    tabla: { name: 'Tabla', labels: ['Ge', 'Ka', 'Na', 'Tin', 'Ti'], s: {
      L: [98, [1, 1.5, 2], [.8, .15, .1], [.9, .35, .25], 1.22], Ln: ['lp', 500, .3, .02], D: [160, [1, 1.7], [.3, .1], [.05, .03]], Dn: ['lp', 900, .8, .045],
      H: [0, SYAHI, [.55, .35, .28, .16, .08], [.45, .3, .2, .14, .09]], Hn: ['bp', 3500, .4, .02], R: [0, SYAHI, [.65, .24, .1, .04, .02], [.85, .42, .22, .12, .08]], Rn: ['bp', 2500, .16, .015], T: [0, [1, 3], [.2, .1], [.05, .03]], Tn: ['bp', 1800, .7, .035] } },
    mridangam: { name: 'Mridangam', labels: ['Thom', 'Tha', 'Nam', 'Din', 'Ki'], s: {
      L: [82, [1, 1.6, 2.2], [.85, .2, .08], [.6, .25, .15], 1.06], Ln: ['lp', 420, .4, .025], D: [135, [1, 1.6], [.45, .15], [.07, .04]], Dn: ['lp', 1100, .7, .04],
      H: [0, SYAHI, [.12, .55, .4, .2, .12], [.3, .42, .3, .2, .12]], Hn: ['bp', 3200, .5, .018], R: [0, SYAHI, [.7, .3, .1, .04, 0], [.7, .4, .2, .1, .1]], Rn: ['bp', 1500, .3, .025], T: [0, [1.5, 3.1], [.15, .1], [.04, .03]], Tn: ['bp', 2300, .8, .03] } },
    dholak: { name: 'Dholak', labels: ['Ge', 'Ka', 'Na', 'Tin', 'Ti'], s: {
      L: [78, [1, 1.59, 2.14], [.85, .2, .1], [.7, .3, .2], 1.35], Ln: ['lp', 400, .4, .03], D: [120, [1, 1.59], [.3, .12], [.06, .04]], Dn: ['lp', 700, .9, .06],
      H: [330, SKIN, [.5, .3, .22, .18, .1], [.22, .14, .1, .08, .06]], Hn: ['bp', 2800, .6, .03], R: [290, SKIN, [.6, .25, .15, .1, .05], [.4, .2, .12, .09, .06]], Rn: ['bp', 2000, .25, .02], T: [330, [1, 2.14], [.15, .08], [.04, .03]], Tn: ['bp', 2200, .8, .04] } },
    kit: { name: 'Drum kit', labels: ['Kick', 'Tom', 'Snare', 'Open hat', 'Hi-hat'], s: {
      L: [112, [1, 1.5], [1, .12], [.26, .06], .42], Ln: ['bp', 2600, .25, .006], D: [118, SKIN, [.7, .22, .1, .05, .03], [.32, .16, .1, .06, .05], .8], Dn: ['lp', 900, .3, .02],
      H: [190, [1, 1.75, 2.4], [.45, .25, .1], [.11, .08, .05], .9], Hn: ['hp', 1700, .8, .13], R: [5200, [1, 1.34, 1.71, 2.13], [.05, .05, .04, .03], [.3, .26, .22, .18]], Rn: ['hp', 7000, .7, .28], T: [5600, [1, 1.31, 1.73], [.05, .04, .03], [.03, .03, .02]], Tn: ['hp', 7600, .7, .035] } }
  };
  var LEVEL = { tabla: { L: .5, D: .3, H: .36, R: .36, T: .2 }, mridangam: { L: .5, D: .34, H: .36, R: .36, T: .2 }, dholak: { L: .52, D: .32, H: .32, R: .32, T: .2 }, kit: { L: .6, D: .4, H: .42, R: .16, T: .14 } };
  var SA0 = 62; // tuned heads are calculated at this note and shifted to your Sa

  function strike(kit, c, sr) {
    var S = KITS[kit].s, p = S[c], nz = S[c + 'n'], f0 = p[0] || 440 * Math.pow(2, (SA0 - 69) / 12), dur = Math.min(1.6, Math.max.apply(null, p[3].concat(nz[3])) * 2 + .03), n = Math.ceil(dur * sr), out = new Float32Array(n), i;
    p[1].forEach(function (r, k) {
      if (!p[2][k]) return;
      var ph = 0, a = p[2][k], tau = p[3][k] / 2.3, gl = p[4] || 1, tg = gl < 1 ? .03 : .11;
      for (i = 0; i < n; i++) { var t = i / sr, f = f0 * r * (gl < 1 ? gl + (1 - gl) * Math.exp(-t / tg) : 1 + (gl - 1) * (1 - Math.exp(-t / tg))); ph += 2 * Math.PI * f / sr; out[i] += Math.sin(ph) * a * Math.exp(-t / tau) * Math.min(1, t / .0015); }
    });
    // filtered noise: the slap of a finger, the wires of a snare, the fizz of a cymbal
    var w = 2 * Math.PI * nz[1] / sr, q = .8, al = Math.sin(w) / (2 * q), cw = Math.cos(w), b0, b1, b2, a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al, x1 = 0, x2 = 0, y1 = 0, y2 = 0, seed = 7 + c.charCodeAt(0) * 31;
    if (nz[0] === 'lp') { b1 = 1 - cw; b0 = b2 = b1 / 2; } else if (nz[0] === 'hp') { b1 = -(1 + cw); b0 = b2 = -b1 / 2; } else { b0 = al; b1 = 0; b2 = -al; }
    for (i = 0; i < n; i++) {
      seed = (seed * 16807) % 2147483647; var x = seed / 1073741823.5 - 1, y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y;
      out[i] += y * nz[2] * Math.exp(-i / sr / (nz[3] / 1.6)) * Math.min(1, i / 20);
    }
    var pk = 0; for (i = 0; i < n; i++) pk = Math.max(pk, Math.abs(out[i]));
    for (i = 0; i < n; i++) out[i] *= .95 / pk * Math.min(1, (n - i) / 400);
    return out;
  }

  /* ---------- the ear ---------- */
  var SCALES = [ // steps from Sa, Western, Carnatic, Hindustani, head start (common scales win a tie)
    ['major', [0, 2, 4, 5, 7, 9, 11], 'major', 'Shankarabharanam', 'Bilawal', .13], ['minor', [0, 2, 3, 5, 7, 8, 10], 'minor', 'Natabhairavi', 'Asavari', .05],
    ['harm', [0, 2, 3, 5, 7, 8, 11], 'harmonic minor', 'Keeravani', 'Kirwani', -.05], ['lydian', [0, 2, 4, 6, 7, 9, 11], 'Lydian', 'Kalyani', 'Kalyan (Yaman)', -.02],
    ['mixo', [0, 2, 4, 5, 7, 9, 10], 'Mixolydian', 'Harikambhoji', 'Khamaj', 0], ['dorian', [0, 2, 3, 5, 7, 9, 10], 'Dorian', 'Kharaharapriya', 'Kafi', 0],
    ['phryg', [0, 1, 3, 5, 7, 8, 10], 'Phrygian', 'Hanumatodi', 'Bhairavi', -.12], ['bhairav', [0, 1, 4, 5, 7, 8, 11], 'double harmonic', 'Mayamalavagowla', 'Bhairav', .02],
    ['majpent', [0, 2, 4, 7, 9], 'major pentatonic', 'Mohanam', 'Bhupali', .04], ['minpent', [0, 3, 5, 7, 10], 'minor pentatonic', 'Suddha Dhanyasi', 'Dhani', .03],
    ['malkauns', [0, 3, 5, 8, 10], 'minor pentatonic, flat 6', 'Hindolam', 'Malkauns', -.08], ['durga', [0, 2, 5, 7, 9], 'suspended pentatonic', 'Suddha Saveri', 'Durga', -.06],
    ['hamsa', [0, 2, 4, 7, 11], 'major pentatonic, 7th', 'Hamsadhwani', 'Hamsadhwani', 0]
  ].map(function (s) { return { id: s[0], set: s[1], W: s[2], C: s[3], H: s[4], prior: s[5] }; });
  var SCALE = {}; SCALES.forEach(function (s) { SCALE[s.id] = s; });

  function createEar() {
    var w, ends, count, first, heldAt, lastOff, lastM, lastDur, cur, rival, rivalN, rivalT;
    function reset() { w = new Float64Array(12); ends = new Float64Array(12); count = 0; first = -1; heldAt = {}; lastOff = -9; lastM = -1; lastDur = 0; cur = null; rival = ''; rivalN = 0; }
    reset();
    function best(t, fixSa, fixScale) {
      var W = Array.from(w), i, sum = 0, es = 0;
      for (var m in heldAt) W[m % 12] += Math.min(2, t - heldAt[m]);
      var E = Array.from(ends), rest = lastM; for (m in heldAt) if (t - heldAt[m] > .9) rest = +m;
      if (rest >= 0 && (rest !== lastM || lastDur > .9 || t - lastOff > .7)) E[rest % 12] += 1.2; // the note you are resting on now: the strongest clue to home
      for (i = 0; i < 12; i++) { sum += W[i]; es += E[i]; }
      if (!sum) return null;
      var out = [];
      for (var sa = 0; sa < 12; sa++) {
        if (fixSa >= 0 && sa !== fixSa) continue;
        SCALES.forEach(function (S) {
          if (fixScale && S.id !== fixScale) return;
          var ins = 0, missing = 0; S.set.forEach(function (k) { var v = W[(sa + k) % 12] / sum; ins += v; if (v < .004) missing++; });
          var p = ins - 2.6 * (1 - ins) + .8 * W[sa] / sum + .3 * W[(sa + 7) % 12] / sum + (es ? .6 * E[sa] / es : 0) + (first === sa ? .11 : 0) + (sa === 0 ? .03 : 0) - .07 * missing + S.prior;
          out.push({ sa: sa, scale: S.id, p: p });
        });
      }
      out.sort(function (a, b) { return b.p - a.p; }); return out;
    }
    return {
      reset: reset,
      on: function (m, t) {
        if (lastM >= 0 && t - lastOff > .7) ends[lastM % 12] += 1; // a breath: the note you rested on is a clue to home
        else if (lastM >= 0 && lastDur > .9) ends[lastM % 12] += .5;
        for (var i = 0; i < 12; i++) { w[i] *= .975; ends[i] *= .985; }
        if (first < 0) first = m % 12; heldAt[m] = t; count++; w[m % 12] += .2;
      },
      off: function (m, t) { if (!(m in heldAt)) return; lastDur = t - heldAt[m]; w[m % 12] += Math.min(2, lastDur); delete heldAt[m]; lastOff = t; lastM = m; },
      // -> { sa, scale } or null while there is too little to go on. Slow to change its mind, like a good accompanist.
      listen: function (t, fixSa, fixScale) {
        if (fixSa >= 0 && fixScale) return (cur = { sa: fixSa, scale: fixScale });
        var kinds = 0; w.forEach(function (v) { if (v > .15) kinds++; });
        if (fixSa < 0 && !cur && (count < 5 || kinds < 3)) return null;
        var b = best(t, fixSa, fixScale); if (!b) return fixSa >= 0 ? { sa: fixSa, scale: fixScale || 'major' } : null;
        if (cur && ((fixSa >= 0 && cur.sa !== fixSa) || (fixScale && cur.scale !== fixScale))) cur = null;
        if (!cur) return (cur = b[0]);
        var mine = b.filter(function (x) { return x.sa === cur.sa && x.scale === cur.scale; })[0], key = b[0].sa + b[0].scale;
        if (b[0] !== mine && b[0].p - mine.p > .04) {
          if (rival !== key) { rival = key; rivalN = count; rivalT = t; }
          if (count - rivalN >= (count < 14 ? 2 : 4) || t - rivalT > .7) { cur = b[0]; rival = ''; } // convincing for a few notes, or for a whole second
        } else rival = '';
        return cur;
      }
    };
  }

  /* ---------- chords that agree with your melody ---------- */
  var PARENT = { majpent: 'major', minpent: 'minor', malkauns: 'minor', durga: 'major', hamsa: 'major' };
  function chooseChord(scale, sa, weights, prev) { // -> { root, third }
    var set = SCALE[PARENT[scale] || scale].set, bestC = null, bp = -9, LIKE = { 0: .5, 5: .32, 7: .34, 9: .25, 8: .2, 3: .2, 10: .15, 2: .1 };
    set.forEach(function (d) {
      var has = function (k) { return set.indexOf((d + k) % 12) >= 0; }; if (!has(7) || !(has(4) || has(3))) return;
      var third = has(4) ? 4 : 3, p = (LIKE[d] || 0);
      for (var k = 0; k < 12; k++) { var rel = (k - sa - d + 24) % 12, v = weights[k]; p += v * (rel === 0 ? 1.1 : rel === third ? 1.15 : rel === 7 ? .9 : -.7); }
      if (prev && prev.root === (sa + d) % 12) p -= .12; // a little restlessness
      if (p > bp) { bp = p; bestC = { root: (sa + d) % 12, third: third }; }
    });
    return bestC;
  }

  /* ---------- the player ---------- */
  function create(ac, dest) {
    var bus = ac.createGain(), drums = ac.createGain(), back = ac.createGain(), limit = ac.createWaveShaper(), curve = new Float32Array(1024);
    for (var i = 0; i < 1024; i++) { var x = i / 1023 * 2 - 1; curve[i] = Math.tanh(1.2 * x) / 1.2; } limit.curve = curve;
    drums.connect(bus); back.connect(bus); bus.connect(limit);
    var ear = createEar(), hits = {}, tan = {}, worker = null, B, timer = null, nextT = 0, step = 0, dNext = 0, dStep = 0, hist = [], pad = null, chord = null, recent = [], heldNow = {}, shiftC = 0;

    B = { playing: false, pat: null, bpm: 90, kit: 'tabla', backing: 'tanpura', fixSa: -1, fixScale: '', found: null, onscale: null, ear: ear };
    function hitBuf(kit, c) { var k = kit + c; if (hits[k]) return hits[k]; var d = strike(kit, c, 44100), b = ac.createBuffer(1, d.length, 44100); b.getChannelData(0).set(d); return (hits[k] = b); }
    function saNear(lo) { var sa = (B.found ? B.found.sa : 0) + Math.round(shiftC / 100); return lo + (((sa - lo) % 12) + 12) % 12; } // the Sa you actually hear, at or above lo
    function fine() { return shiftC - Math.round(shiftC / 100) * 100; }
    function hit(c, v, t) {
      var s = ac.createBufferSource(), g = ac.createGain(), tuned = !KITS[B.kit].s[c][0];
      s.buffer = hitBuf(B.kit, c); if (tuned) s.playbackRate.value = Math.pow(2, (saNear(57) - SA0 + fine() / 100) / 12);
      g.gain.value = LEVEL[B.kit][c] * (v > 1 ? 1.15 : .8); s.connect(g); g.connect(drums); s.start(t); s.onended = function () { g.disconnect(); };
    }

    // Tanpura: Pa, Sa, Sa, low Sa, round and round. Strings are calculated in a worker at your exact Sa.
    try { worker = new Worker('render.js?v=20261223d'); worker.onmessage = function (e) { var b = ac.createBuffer(1, e.data.data.length, 32000); b.getChannelData(0).set(e.data.data); tan[e.data.midi] = b; }; } catch (e) { }
    var asked = '';
    function strings() { var sa = saNear(48), hasPa = !B.found || SCALE[B.found.scale].set.indexOf(7) >= 0; return [sa - 12 + (hasPa ? 7 : 5), sa, sa, sa - 12]; } // no Pa in Hindolam: use Ma
    function askStrings() {
      if (!worker || !B.found) return; var need = strings().filter(function (m, i, a) { return !tan[m] && a.indexOf(m) === i; }), k = need.join();
      if (!need.length || k === asked) return; asked = k; if (Object.keys(tan).length > 9) tan = {};
      worker.postMessage({ id: 'tanpura', notes: need, sr: 32000 });
    }
    function pluck(m, t) {
      var b = tan[m]; if (!b) return; var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = Math.pow(2, fine() / 1200);
      g.gain.value = .34; s.connect(g); g.connect(back); s.start(t); s.onended = function () { g.disconnect(); };
    }

    // Chords: a soft pad, changed at each section
    var padWave = null;
    function chordAt(t) {
      if (!B.found) return; var W = new Float64Array(12), now = ac.currentTime;
      recent.forEach(function (n) { W[n.m % 12] += .5 * Math.exp(-(now - n.t) / .8); }); for (var m in heldNow) W[m % 12] += 1;
      var c = chooseChord(B.found.scale, B.found.sa, W, chord); if (!c) return;
      if (pad && chord && c.root === chord.root && c.third === chord.third) return;
      hush(t); chord = c;
      var r = (c.root + Math.round(shiftC / 100) + 120) % 12, notes = [40 + ((r - 40) % 12 + 12) % 12]; // bass root, then the triad gathered around middle C
      [0, c.third, 7].forEach(function (k) { notes.push(55 + ((r + k - 55) % 12 + 12) % 12); });
      if (!padWave) padWave = ac.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, .35, .22, .08, .06, .02]));
      var g = ac.createGain(), os = notes.map(function (m, i) { var o = ac.createOscillator(), l = ac.createGain(); o.setPeriodicWave(padWave); o.frequency.value = 440 * Math.pow(2, (m - 69) / 12); o.detune.value = fine() + (i % 2 ? 4 : -4); l.gain.value = i ? .075 : .11; o.connect(l); l.connect(g); o.start(t); return o; });
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .12); g.gain.setTargetAtTime(.6, t + .12, 1.2); g.connect(back);
      os[0].onended = function () { g.disconnect(); }; pad = { g: g, os: os };
    }
    function hush(t) { if (!pad) return; var p = pad; pad = null; if (p.g.gain.cancelAndHoldAtTime) p.g.gain.cancelAndHoldAtTime(t); else p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(0, t, .12); p.os.forEach(function (o) { o.stop(t + 1); }); }

    function rescale() {
      var f = ear.listen(ac.currentTime, B.fixSa, B.fixScale), k = f && f.sa + f.scale, was = B.found && B.found.sa + B.found.scale;
      if (k !== was) { B.found = f && { sa: f.sa, scale: f.scale }; if (B.onscale) B.onscale(); }
      if (B.playing && B.backing === 'tanpura') askStrings();
    }
    // Look a quarter of a second ahead and book strokes on the audio clock, so a busy screen can never shake the beat.
    function tick() {
      var now = ac.currentTime; rescale();
      if (nextT < now - .3) nextT = now + .05; // the phone slept: pick up again rather than rush
      if (dNext < now - .3) dNext = now + .05;
      var P = B.pat, n = beatsOf(P) * P.sub, starts = {}, s = 0; P.groups.forEach(function (g) { starts[s] = 1; s += g; });
      while (nextT < now + .25) {
        step %= n; var beat = Math.floor(step / P.sub), on = step % P.sub === 0;
        if (B.backing === 'chords' && on && starts[beat]) chordAt(nextT);
        ROWS.forEach(function (c) { var v = P.rows[c][step]; if (v) hit(c, v, nextT + (step ? Math.random() * .004 : 0)); });
        hist.push({ i: step, beat: beat, t: nextT }); if (hist.length > 80) hist.shift();
        step++; nextT += 60 / B.bpm / P.sub;
      }
      while (dNext < now + .25) { if (B.backing === 'tanpura' && B.found) { pluck(strings()[dStep % 4], dNext); dStep++; dNext += dStep % 4 ? .82 : 1.15; } else { dNext += .2; dStep = 0; } }
    }
    B.route = function (inRecording) { limit.disconnect(); limit.connect(inRecording ? dest : ac.destination); };
    B.volumes = function (d, b) { drums.gain.setTargetAtTime(d, ac.currentTime, .03); back.gain.setTargetAtTime(b, ac.currentTime, .03); };
    B.start = function () { if (B.playing) return; B.playing = true; bus.gain.cancelScheduledValues(0); bus.gain.value = 1; step = dStep = 0; hist = []; ROWS.forEach(function (c) { hitBuf(B.kit, c); }); nextT = ac.currentTime + .12; dNext = nextT; rescale(); tick(); timer = setInterval(tick, 40); };
    B.stop = function () { if (!B.playing) return; B.playing = false; clearInterval(timer); hush(ac.currentTime); chord = null; bus.gain.setTargetAtTime(0, ac.currentTime, .12); };
    B.hear = function (m) { heldNow[m] = 1; recent.push({ m: m, t: ac.currentTime }); if (recent.length > 12) recent.shift(); ear.on(m, ac.currentTime); };
    B.unhear = function (m) { delete heldNow[m]; ear.off(m, ac.currentTime); };
    B.setShift = function (c) { shiftC = c; chord = B.playing ? null : chord; if (B.playing) { if (pad) { hush(ac.currentTime); if (B.backing === 'chords') chordAt(ac.currentTime + .02); } askStrings(); } };
    B.setBacking = function (b) { B.backing = b; hush(ac.currentTime); chord = null; asked = ''; if (B.playing) rescale(); };
    B.fix = function (sa, scale) { B.fixSa = sa; B.fixScale = scale; ear_forget(); };
    function ear_forget() { asked = ''; chord = null; if (B.fixSa < 0 && !B.fixScale) { ear.reset(); B.found = null; if (B.onscale) B.onscale(); } rescale(); }
    B.relisten = ear_forget; B.resync = function () { step = 0; };
    B.taste = function (c) { hit(c, 1, ac.currentTime); }; // one stroke, now
    B.preload = function () { ROWS.forEach(function (c) { hitBuf(B.kit, c); }); };
    // where the music is right now, as heard: { i, beat }
    B.where = function () { if (!B.playing) return null; var t = ac.currentTime - (ac.outputLatency || 0), w = null; for (var i = 0; i < hist.length; i++) if (hist[i].t <= t) w = hist[i]; else break; return w; };
    B.nearestStep = function () { var t = ac.currentTime - (ac.outputLatency || 0), best = null, d = 9; hist.forEach(function (h) { if (Math.abs(h.t - t) < d) { d = Math.abs(h.t - t); best = h.i; } }); return best; };
    B.debug = function () { return { chord: chord, tan: Object.keys(tan), strings: strings() }; };
    return B;
  }

  root.RoomBand = { create: create, createEar: createEar, RHYTHMS: RHYTHMS, KITS: KITS, ROWS: ROWS, SCALES: SCALES, SCALE: SCALE, copy: copy, blank: blank, reshape: reshape, beatsOf: beatsOf, strike: strike, chooseChord: chooseChord };
  if (typeof module !== 'undefined') module.exports = root.RoomBand;
})(typeof self !== 'undefined' ? self : globalThis);
