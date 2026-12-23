/* =====================================================================
   Music Room · instruments.
   Two kinds:
     - struck / plucked: calculated by render.js in a worker, replayed here
     - blown / bowed (harmonium, violin, flute, organ): made live, because they last as long as you hold the key
   RoomVoices.create(audioContext, outputNode) -> { play(id, midi, vel, t) -> {release(t), kill(t)}, prepare(id, centreMidi), onready }
   ===================================================================== */
(function () {
  'use strict';
  var LIST = [
    { id: 'grand', fam: 'piano', name: 'Grand', full: 'Grand piano', note: 'Balanced concert sound', rel: .09 },
    { id: 'bright', fam: 'piano', name: 'Bright', full: 'Bright piano', note: 'Hard hammers, cuts through', rel: .08 },
    { id: 'felt', fam: 'piano', name: 'Felt', full: 'Felt piano', note: 'Soft, close, late at night', rel: .14 },
    { id: 'honky', fam: 'piano', name: 'Honky-tonk', full: 'Honky-tonk piano', note: 'Strings 22 cents apart, on purpose', rel: .08 },
    { id: 'electric', fam: 'piano', name: 'Electric', full: 'Electric piano', note: 'Hammers on metal tines', rel: .1 },
    { id: 'harpsichord', fam: 'piano', name: 'Harpsichord', full: 'Harpsichord', note: 'Plucks its strings, never hits them', rel: .06 },

    { id: 'violin', fam: 'strings', name: 'Violin', full: 'Violin', note: 'Bowed: hold the key', live: 1 },
    { id: 'cello', fam: 'strings', name: 'Cello', full: 'Cello', note: 'Bowed: hold the key', live: 1 },
    { id: 'ensemble', fam: 'strings', name: 'Orchestra', full: 'String orchestra', note: 'Many bows at once', live: 1 },
    { id: 'pizzicato', fam: 'strings', name: 'Pizzicato', full: 'Pizzicato strings', note: 'Violin, plucked with a finger', rel: .2 },
    { id: 'guitar', fam: 'strings', name: 'Guitar', full: 'Acoustic guitar', note: 'Plucked nylon and steel', rel: .16 },
    { id: 'sitar', fam: 'strings', name: 'Sitar', full: 'Sitar', note: 'Curved bridge makes it buzz', rel: .9 },
    { id: 'veena', fam: 'strings', name: 'Veena', full: 'Veena', note: 'Deeper and rounder than sitar', rel: .8 },
    { id: 'santoor', fam: 'strings', name: 'Santoor', full: 'Santoor', note: 'Struck with light mallets', rel: 1.2 },

    { id: 'reed1', fam: 'reeds', name: '1 reed', full: 'Harmonium, single reed', note: 'Male', live: 1 },
    { id: 'reed2', fam: 'reeds', name: '2 reeds', full: 'Harmonium, double reed', note: 'Bass + Male', live: 1 },
    { id: 'reed3', fam: 'reeds', name: '3 reeds', full: 'Harmonium, triple reed', note: 'Bass + Male + Female', live: 1 },

    { id: 'flute', fam: 'more', name: 'Bansuri', full: 'Bansuri flute', note: 'Hold the key: one long breath', live: 1 },
    { id: 'organ', fam: 'more', name: 'Organ', full: 'Pipe organ', note: 'Three ranks of pipes', live: 1 },
    { id: 'musicbox', fam: 'more', name: 'Music box', full: 'Music box', note: 'Tiny steel comb', rel: 1.5 }
  ];
  var BY = {}; LIST.forEach(function (i) { BY[i.id] = i; });
  var SR = 32000, KEEP = 3; // calculated instruments kept in memory
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function fixedRandom(n) { var x = Math.sin(n * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; } // same reed, same tiny error, every time

  function create(ac, dest) {
    var bank = {}, recent = [], worker = null, waves = {}, buses = {}, api, noise;

    /* ---------- calculated notes ---------- */
    try {
      worker = new Worker('render.js?v=20261223f');
      worker.onmessage = function (e) {
        var b = bank[e.data.id]; if (!b) return;
        b[e.data.midi] = e.data.data; b.n++;
        if (api.onready) api.onready(e.data.id, b.n / b.total);
      };
    } catch (e) { worker = null; }
    function prepare(id, centre) {
      var I = BY[id]; if (!I || I.live || !worker) return;
      recent = [id].concat(recent.filter(function (x) { return x !== id; }));
      while (recent.length > KEEP) delete bank[recent.pop()];
      var b = bank[id] || (bank[id] = { n: 0, total: 29 }), need = [];
      for (var m = 22; m <= 106; m += 3) if (!b[m]) need.push(m);
      need.sort(function (x, y) { return Math.abs(x - centre) - Math.abs(y - centre); }); // the keys in front of you first
      worker.postMessage({ id: id, notes: need, sr: SR }); // also cancels the previous instrument's queue
    }
    function nearest(id, m) {
      var b = bank[id], best = null, bd = 99; if (!b) return null;
      for (var k = 22; k <= 106; k += 3) if (b[k] && Math.abs(k - m) < bd) { bd = Math.abs(k - m); best = k; }
      if (best === null) return null;
      if (!(b[best] instanceof AudioBuffer)) {
        var d = b[best], buf = ac.createBuffer(1, d.length, SR); buf.getChannelData(0).set(d); b[best] = buf;
      }
      return { buf: b[best], rate: Math.pow(2, (m - best) / 12) };
    }

    /* ---------- building blocks ---------- */
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    (function () { var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; })();
    function wave(key, n, amp) {
      if (waves[key]) return waves[key];
      var im = new Float32Array(n + 1), re = new Float32Array(n + 1); for (var i = 1; i <= n; i++) im[i] = amp(i);
      return (waves[key] = ac.createPeriodicWave(re, im));
    }
    // One shared chain per instrument: the wooden body does not change from note to note.
    function bus(id, peaks, gain) {
      if (buses[id]) return buses[id];
      var inp = ac.createGain(), node = inp;
      peaks.forEach(function (p) {
        var f = ac.createBiquadFilter(); f.type = p[3] || 'peaking'; f.frequency.value = p[0]; f.gain.value = p[1]; f.Q.value = p[2]; node.connect(f); node = f;
      });
      inp.gain.value = gain; node.connect(dest); return (buses[id] = inp);
    }
    function osc(w, f, t, det) { var o = ac.createOscillator(); if (typeof w === 'string') o.type = w; else { o.setPeriodicWave(w); o._tone = true; } o.frequency.value = f; o.detune.value = det || 0; o.start(t); return o; }
    function gain(v) { var g = ac.createGain(); g.gain.value = v; return g; }
    function filt(type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = Math.min(f, ac.sampleRate * .45); b.Q.value = q == null ? .5 : q; return b; }
    function air(t, f, q, level, to) { var n = ac.createBufferSource(), b = filt('bandpass', f, q), g = gain(level); n.buffer = noise; n.loop = true; n.connect(b); b.connect(g); g.connect(to); n.start(t, Math.random()); return n; }
    function lfo(t, rate, depth, params, delay) {
      var o = osc('sine', rate, t), g = gain(0); g.gain.setValueAtTime(0, t);
      if (delay) { g.gain.setValueAtTime(0, t + delay); g.gain.linearRampToValueAtTime(depth, t + delay + .45); } else g.gain.setValueAtTime(depth, t);
      o.connect(g); params.forEach(function (p) { g.connect(p); }); return o;
    }
    function off(param, t, tc) {
      if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
      else { var v = param.value; param.cancelScheduledValues(t); param.setValueAtTime(v, t); }
      param.setTargetAtTime(0, t, tc);
    }
    var cents = 0; // the pitch changer, set for the note being built
    function handle(env, nodes, rel) {
      // One steady "voltage" per note, added to the pitch of everything that sings in it. Turn it and a held note glides.
      var base = Math.round(cents / 100) * 100, bend = ac.createConstantSource ? ac.createConstantSource() : null;
      if (bend) { bend.offset.value = cents - base; nodes.forEach(function (n) { if (n._tone && n.detune) bend.connect(n.detune); }); bend.start(); nodes = nodes.concat(bend); }
      function end(t, tc) { t = Math.max(t, ac.currentTime); off(env.gain, t, tc); nodes.forEach(function (n) { try { n.stop(t + tc * 8 + .02); } catch (e) { } }); }
      nodes[0].onended = function () { env.disconnect(); };
      return { tune: function (c) { if (bend) bend.offset.setTargetAtTime(c - base, ac.currentTime, .012); }, release: function (t) { end(t, rel); }, kill: function (t) { end(t, .012); } };
    }

    /* ---------- live instruments ---------- */
    // Harmonium. A brass tongue swings through a slot and chops the air: a train of sharp puffs, so its overtones barely fade.
    // Every reed bank has its own size, so its own colour and its own time to "speak" (big bass reeds are slowest).
    var REEDS = {
      bass:   { oct: .5, amp: .78, speak: .10, cut: 9, w: function () { return wave('rb', 30, function (n) { return Math.pow(n, -.8) * (n === 1 ? .7 : 1); }); } },
      male:   { oct: 1, amp: 1, speak: .055, cut: 8, w: function () { return wave('rm', 26, function (n) { return Math.pow(n, -.75) * (n === 1 ? .8 : n < 7 ? 1.2 : 1); }); } },
      female: { oct: 2, amp: .5, speak: .03, cut: 6, w: function () { return wave('rf', 14, function (n) { return Math.pow(n, -1); }); } }
    };
    function harmonium(names) {
      return function (m, vel, t) {
        var f = hz(m), box = bus('box', [[420, 3, .9], [1350, 5, 1.1], [2900, 4, 1.4], [6500, -9, .7, 'highshelf']], .135);
        var env = gain(0), pump = gain(1), nodes = [], power = 0;
        names.forEach(function (nm, i) {
          var r = REEDS[nm], fr = f * r.oct, o = osc(r.w(), fr, t, fixedRandom(m * 3 + i) * 2.5), lp = filt('lowpass', Math.min(fr * r.cut, 7500), .3), g = gain(0);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(r.amp * .45, t + r.speak * .4); g.gain.linearRampToValueAtTime(r.amp, t + r.speak);
          o.detune.setValueAtTime(-14, t); o.detune.linearRampToValueAtTime(fixedRandom(m * 3 + i) * 2.5, t + r.speak * 1.4); // a reed starts a touch flat
          o.connect(lp); lp.connect(g); g.connect(env); nodes.push(o); power += r.amp * r.amp;
        });
        nodes.push(air(t, Math.min(f * 4, 5000), .7, .035, env));
        env.connect(pump); pump.connect(box);
        nodes.push(lfo(t, .42 + .1 * Math.random(), .07, [pump.gain])); // the hand on the bellows
        env.gain.setValueAtTime((.5 + .35 * vel) / Math.pow(power, .42), t);
        return handle(env, nodes, .035);
      };
    }
    // Bowed strings: the bow grabs and slips once per cycle, which makes a sawtooth. The body then colours it.
    function bowed(o) {
      return function (m, vel, t) {
        var f = hz(m), b = bus(o.id, o.body, o.gain), env = gain(0), lp = filt('lowpass', Math.min(f * o.cut + 900, 9000), .3), nodes = [], det = [];
        var w = wave('saw', 32, function (n) { return Math.pow(n, -1.05); });
        o.players.forEach(function (c) { var s = osc(w, f, t, c), g = gain(1 / Math.sqrt(o.players.length)); s.connect(g); g.connect(lp); nodes.push(s); det.push(s); });
        if (o.players.length > 1) det.forEach(function (s) { nodes.push(lfo(t, 4.4 + Math.random() * 1.6, 7, [s.detune])); });
        else nodes.push(lfo(t, o.vib, o.depth, [det[0].detune], .28)); // vibrato arrives late, as a player's would
        nodes.push(air(t, 2600, .6, o.players.length > 1 ? .01 : .02, lp));
        lp.connect(env); env.connect(b);
        var peak = .4 + .45 * vel;
        env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(peak * .8, t + o.atk); env.gain.linearRampToValueAtTime(peak, t + o.atk * 3);
        return handle(env, nodes, o.rel);
      };
    }
    var LIVE = {
      reed1: harmonium(['male']), reed2: harmonium(['bass', 'male']), reed3: harmonium(['bass', 'male', 'female']),
      violin: bowed({ id: 'violin', body: [[280, 4, 2], [470, 5, 2], [1100, -3, 1], [2700, 6, 1.2], [6000, -8, .7, 'highshelf']], gain: .14, players: [0], vib: 5.7, depth: 15, cut: 7, atk: .06, rel: .08 }),
      cello: bowed({ id: 'cello', body: [[110, 4, 2], [220, 5, 1.8], [600, 3, 1.2], [1700, 2, 1], [3500, -12, .7, 'highshelf']], gain: .13, players: [0], vib: 5, depth: 12, cut: 5, atk: .08, rel: .1 }),
      ensemble: bowed({ id: 'ensemble', body: [[300, 3, 1.2], [900, 1, 1], [2600, 3, 1], [5000, -9, .7, 'highshelf']], gain: .17, players: [-11, -4, 3, 10], cut: 5, atk: .12, rel: .28 }),
      flute: function (m, vel, t) {
        var f = hz(m), b = bus('flute', [[900, 2, .8]], .1), env = gain(0), nodes = [];
        var o = osc(wave('fl', 6, function (n) { return [0, 1, .28, .14, .04, .025, .01][n]; }), f, t);
        o.connect(env); nodes.push(o, lfo(t, 5, 11, [o.detune], .35), lfo(t, 5, .05, [env.gain], .35));
        nodes.push(air(t, f * 2, 1.2, .16, env), air(t, 5200, .5, .03, env));
        env.connect(b);
        var pk = .6 + .4 * vel; env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(pk * 1.1, t + .055); env.gain.linearRampToValueAtTime(pk, t + .16);
        return handle(env, nodes, .05);
      },
      organ: function (m, vel, t) {
        var f = hz(m), b = bus('organ', [[7000, -6, .7, 'highshelf']], .1), env = gain(0), nodes = [];
        var w = wave('or', 10, function (n) { return [0, 1, .5, .3, .2, .1, .08, .05, .04, .02, .02][n]; });
        [[.5, .45, 0], [1, 1, 1.5], [2, .5, -1.5]].forEach(function (r) { var o = osc(w, f * r[0], t, r[2]), g = gain(r[1]); o.connect(g); g.connect(env); nodes.push(o); });
        nodes.push(air(t, Math.min(f * 3, 6000), 1, .04, env)); env.connect(b);
        env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(.8, t + .03);
        return handle(env, nodes, .05);
      }
    };

    function play(id, m, vel, t, shift) {
      cents = shift || 0; m += Math.round(cents / 100); // whole steps use the true note, so a violin stays a violin; only the remainder is bent
      t = t == null ? ac.currentTime : t;
      if (LIVE[id]) return LIVE[id](m, vel, t);
      var n = nearest(id, m); if (!n) return null; // still calculating (first instant only)
      var s = ac.createBufferSource(), lp = filt('lowpass', 700 + hz(m) * 2 + 15000 * vel * vel, .2), g = gain(0);
      s.buffer = n.buf; s.playbackRate.value = n.rate; if (s.detune) s._tone = true; else s.playbackRate.value *= Math.pow(2, (cents - Math.round(cents / 100) * 100) / 1200); s.connect(lp); lp.connect(g);
      if (ac.createStereoPanner) { var p = ac.createStereoPanner(); p.pan.value = Math.max(-.35, Math.min(.35, (m - 62) / 80)); g.connect(p); p.connect(dest); } else g.connect(dest);
      g.gain.setValueAtTime(.54 * (.3 + .8 * vel), t); s.start(t);
      var undamped = BY[id].fam === 'piano' && id !== 'electric' && m >= 89; // a real piano has no dampers on its top strings
      return handle(g, [s], undamped ? 1.2 : BY[id].rel);
    }
    return (api = { play: play, prepare: prepare, isReady: function (id, m) { return !!LIVE[id] || !!nearest(id, m); }, _bank: bank, _inject: function (id, m, d) { (bank[id] = bank[id] || { n: 0, total: 29 })[m] = d; } });
  }
  window.RoomVoices = { LIST: LIST, BY: BY, create: create };
})();
