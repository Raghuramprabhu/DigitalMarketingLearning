/* Music Room · Hum: a hum or a short clip in, notes on the keyboard out. Nothing leaves the device. */
(function () {
  'use strict';
  window.RoomTune = function (api) {
    var $ = function (s) { return document.querySelector(s); }, dlg = $('#tuneDlg'), ac = api.ac, VER = '?v=20261223g';
    var MAXHUM = 60, CLIP = 30, CROWD = .65;
    var clip = null, kind = 'voice', notes = [], off = 0, worker = null, ask = 0, busy = false, cancel = false, job = 0;
    var saved = []; try { saved = JSON.parse(api.store.get('tunes', '[]')); } catch (e) { }

    /* ---------- remembering: what you played on the keys, until you pause for a while ---------- */
    var log = [], open = {};
    function mark(m, v) { if (play) return; var t = clock(), last = 0; log.forEach(function (n) { last = Math.max(last, n.d ? n.t + n.d : t); }); if (log.length && t - last > 7) log = []; if (log.length > 700) log.shift(); var n = { m: m, t: t, d: 0, v: v }; log.push(n); open[m] = n; }
    function unmark(m) { var n = open[m]; if (n) { n.d = Math.max(.06, clock() - n.t); delete open[m]; } }
    function takeLog() {
      stop(); clip = null; kind = 'voice'; job++; ask++; busy = false; lead = 0; var t0 = log[0].t;
      notes = log.map(function (n) { return { m: n.m, t: n.t - t0, d: n.d || .3, v: n.v }; }); fresh(); paint(); say(notes.length + ' notes from your playing. Pick a mood below for chords.');
    }

    /* ---------- hearing ---------- */
    var mic = null;
    function say(s) { $('#tSay').textContent = s; }
    function meter() { if (!mic) return; mic.an.getFloatTimeDomainData(mic.buf); var e = 0; mic.buf.forEach(function (v) { e += v * v; }); $('#tLevel').style.transform = 'scaleX(' + Math.max(.01, Math.min(1, (10 * Math.log10(e / mic.buf.length + 1e-9) + 60) / 50)) + ')'; var s = (performance.now() - mic.t0) / 1000; $('#tHum span').textContent = 'Stop ' + Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); if (s > MAXHUM) endMic(); else requestAnimationFrame(meter); }
    function startMic() {
      if (!navigator.mediaDevices || !window.MediaRecorder) { say('This browser can’t use the microphone here. You can still choose a file.'); return; }
      stop(); api.quiet(); api.bandStop(); api.wake(); api.session('play-and-record'); busy = true; paint();
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (st) {
        var type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0], mr = new MediaRecorder(st, type ? { mimeType: type } : {}), parts = [];
        var src = ac.createMediaStreamSource(st), an = ac.createAnalyser(); an.fftSize = 1024; src.connect(an);
        mr.ondataavailable = function (e) { if (e.data.size) parts.push(e.data); };
        mr.onstop = function () { src.disconnect(); st.getTracks().forEach(function (t) { t.stop(); }); api.session(); var wall = mic ? ((mic.t1 || performance.now()) - mic.t0) / 1000 : 0; mic = null; paint();
          if (ac.suspend) ac.suspend().then(function () { return ac.resume(); }).catch(function () { }); // iPhone: make the sound clock settle again after the microphone
          if (!dlg.open) { busy = false; paint(); return; } new Blob(parts, { type: mr.mimeType }).arrayBuffer().then(function (b) { load(b, 'voice', wall, true); }); };
        mic = { mr: mr, an: an, buf: new Float32Array(1024), t0: performance.now() }; mr.onstart = function () { if (mic) mic.t0 = performance.now(); }; mr.start(); busy = false; say('Listening. “Da da da” works better than one long “mmm”.'); paint(); meter();
      }).catch(function (e) { api.session(); busy = false; mic = null; paint(); say(e && e.name === 'NotAllowedError' ? 'The microphone is blocked for this site. Allow it in your browser’s site settings, or choose a file.' : 'Could not open the microphone. You can choose a file instead.'); });
    }
    function endMic() { if (mic && mic.mr.state !== 'inactive') { mic.t1 = performance.now(); mic.mr.stop(); } }

    // A phone sometimes labels a recording with the wrong sample rate: 20 seconds of song come back as 40, an octave low.
    // We know how long you really recorded, so any stretch can be measured and undone.
    function stretch(got, wall) {
      if (!(wall > 3)) return 1; var r = got / wall; if (r > .93 && r < 1.07) return 1;
      [2, .5, 3, 1 / 3, 1.5, 2 / 3, 48 / 44.1, 44.1 / 48, 44.1 / 24, 44.1 / 16, 44.1 / 32].forEach(function (x) { if (Math.abs(r / x - 1) < .035) r = x; }); return r;
    }
    function load(buf, k, wall, hummed) {
      busy = true; cancel = false; paint(); say('Opening the sound…');
      return new Promise(function (ok, no) { var p = ac.decodeAudioData(buf, ok, no); if (p && p.catch) p.catch(no); }).then(function (a) {
        clip = { a: a, from: 0, hummed: !!hummed, judge: true, rate: hummed ? stretch(a.duration, wall) : 1 }; $('#tFrom').max = Math.max(0, Math.floor(a.duration - 5)); $('#tFrom').value = 0; kind = k; return analyse();
      }).catch(function (e) { busy = false; paint(); say('I couldn’t open that file. MP3, M4A and WAV work best.'); });
    }
    // one channel, one loudness, the sample rate the listener wants
    function prepare(sr) {
      var a = clip.a, from = clip.from, len = Math.min(clip.hummed ? MAXHUM + 1 : CLIP, a.duration / clip.rate - from), oc = new OfflineAudioContext(1, Math.max(1, Math.ceil(len * sr)), sr), s = oc.createBufferSource();
      s.buffer = a; s.playbackRate.value = clip.rate; s.connect(oc.destination); s.start(0, from * clip.rate, len * clip.rate);
      return oc.startRendering().then(function (r) { var x = r.getChannelData(0).slice(), pk = 0, i; for (i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i])); if (pk > .001) for (i = 0; i < x.length; i++) x[i] *= .7 / pk; return pk > .001 ? x : null; });
    }
    function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
    function analyse() {
      var my = ++job; stop(); busy = true; cancel = false; notes = []; paint(); say(kind === 'voice' ? 'Finding the notes…' : 'Loading the song listener (about 2 MB, once)…');
      if (!worker) { worker = new Worker('listen.js' + VER); worker.onmessage = function (e) { if (e.data.id !== ask) return; got(e.data); }; worker.onerror = function () { busy = false; paint(); say('Something went wrong while listening. Please try again.'); }; }
      var fail = function (e) { if (my !== job) return; busy = false; paint(); say(e === 'silent' ? 'That clip is silent. Try again, closer to the phone.' : 'The song listener couldn’t start here. Try “One voice”, or check your connection.'); };
      if (kind === 'voice') return prepare(16000).then(function (x) { if (!x) throw 'silent'; if (my === job) send({ x: x }); }).catch(fail);
      return (window.RoomSongEar ? Promise.resolve() : script('songear/songear.js' + VER)).then(function () { return prepare(22050); }).then(function (x) {
        if (!x) throw 'silent'; return window.RoomSongEar.run(x, new URL('songear/', location.href).href, function (p) { if (my === job) say('Listening to the song… ' + Math.round(p * 100) + '%'); }, function () { return cancel || my !== job; });
      }).then(function (r) { if (my !== job) return; if (!r) { busy = false; paint(); say('Stopped.'); return; } send({ F: r.F, O: r.O }); }).catch(fail);
    }
    function flags() { if (!$('#tTidy').checked) return null; var f = api.scaleOf(notes); return f; }
    function send(extra) { ask++; worker.postMessage(Object.assign({ id: ask, detail: $('#tDetail').value / 100, melody: kind === 'melody', scale: kind === 'voice' ? flags() : null }, extra || {})); }
    var shiftOct = 0, lead = 0;
    function got(r) {
      if (clip && clip.judge && kind === 'voice') { clip.judge = false; if (r.clear < CROWD) { kind = 'melody'; analyse(); return; } } // sounds like a full song: hand it to the bigger ear
      busy = false; notes = r.notes; off = r.off; shiftOct = 0;
      if ($('#tTidy').checked && kind === 'voice' && !r.tidied && notes.length && !got.again) { got.again = true; send(); return; } got.again = false; // first hear it plainly, then again knowing its scale
      if (notes.length) { var t0 = lead = notes[0].t; notes.forEach(function (n) { n.t -= t0; }); }
      var octs = notes.map(function (n) { return n.m; }).sort(function (a, b) { return a - b; }), mid = octs[octs.length >> 1]; if (mid < 52) oct(1); // low hums sit better one octave up
      fresh(); paint(); say(!notes.length ? 'I couldn’t find clear notes. Try “da da da”, a little louder, away from noise.' : notes.length + ' notes found. Tap one below to remove it.');
    }

    /* ---------- the picture ---------- */
    var cv = $('#tRoll'), g = cv.getContext('2d'), box = {};
    function roll() {
      if (!dlg.open || !notes.length) return; var W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1); if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      if (chords.length) { H -= 20; } var lo = 200, hi = 0, end = 0; notes.forEach(function (n) { lo = Math.min(lo, n.m); hi = Math.max(hi, n.m); end = Math.max(end, n.t + n.d); }); lo -= 2; hi += 2; var h = H / (hi - lo + 1), w = (W - 12) / end;
      box = { lo: lo, hi: hi, h: h, w: w };
      for (var m = lo; m <= hi; m++) if (m % 12 === 0) { g.fillStyle = '#e6dccb'; g.fillRect(0, (hi - m + 1) * h - .5, W, 1); g.fillStyle = '#766a5d'; g.font = '500 11px "DM Sans", sans-serif'; g.fillText('C' + (m / 12 - 1), 3, (hi - m + 1) * h - 3); }
      notes.forEach(function (n) { g.globalAlpha = n.x ? .15 : .45 + .5 * n.v; g.fillStyle = api.accent(); g.fillRect(6 + n.t * w, (hi - n.m) * h + 1, Math.max(3, n.d * w - 1.5), Math.max(3, h - 2)); }); g.globalAlpha = 1;
      var free = -9; g.font = '700 12px "DM Sans", sans-serif'; chords.forEach(function (c, i) { var x = 6 + c.t * w, s = RC.name(c), tw = g.measureText(s).width; g.fillStyle = i === picked ? '#f2ebdf' : i % 2 ? '#faf6ef' : '#fffdf9'; g.fillRect(x, H, c.d * w, 20); g.fillStyle = '#d5c6ae'; g.fillRect(x, 0, 1, H + 20); if (x > free && tw + 5 < Math.max(c.d * w, 34)) { g.fillStyle = '#1f1a16'; g.fillText(s, x + 4, H + 14); free = x + tw + 6; } });
    }
    cv.addEventListener('click', function (e) {
      if (!notes.length) return; var x = e.offsetX, y = e.offsetY, best = null, bd = 18; // offset coordinates also hold when the page is turned
      notes.forEach(function (n) { var x0 = 6 + n.t * box.w, x1 = x0 + n.d * box.w, dx = Math.max(x0 - x, 0, x - x1), dy = Math.abs((box.hi - n.m + .5) * box.h - y), d = dx + dy; if (d < bd) { bd = d; best = n; } });
      if (best) { best.x = !best.x; if (mood) suggest(); roll(); }
    });
    function oct(d) { if (notes.every(function (n) { return n.m + 12 * d >= 21 && n.m + 12 * d <= 108; })) { notes.forEach(function (n) { n.m += 12 * d; }); shiftOct += d; } }

    /* ---------- chords ---------- */
    var RC = window.RoomChords, strikeChord = RC.player(ac, api.out), mood = '', version = 0, chords = [], slots = [], homeIs = null, picked = -1;
    var FEEL = { safe: 'safe', tender: 'tender', uneasy: 'suspense', smoky: 'jazzy', grand: 'cinematic', rooted: 'raga-safe' };
    var SAY = { simple: 'The three or four chords most songs live on.', warm: 'Softer, richer chords. Good for bhajans, lullabies and slow love songs.', suspense: 'Chords that refuse to settle, and an ending left hanging.', jazz: 'Late-night colours, each chord leaning into the next.', epic: 'Big film-score moves, with a few chords borrowed from outside your scale.', raga: 'Only notes from your own scale, so nothing foreign enters.' };
    function fresh() { mood = ''; chords = []; slots = []; picked = -1; version = 0; $('#cKey').value = ''; paintChords(); }
    function alive() { return notes.filter(function (n) { return !n.x; }).sort(function (a, b) { return a.t - b.t; }); }
    function keyChoice() { var v = $('#cKey').value; if (!v) return null; var a = v.split(' '); return { sa: +a[0], scale: a[1], set: a[1] === 'minor' ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11] }; }
    function suggest() {
      var a = alive(); picked = -1; if (!mood || a.length < 3) { chords = []; paintChords(); return; }
      homeIs = keyChoice() || RC.home(a, window.RoomBand.SCALES); var p = RC.places(a, +$('#cPace').value); slots = p.slots; chords = RC.harmonise(slots, homeIs, mood, version); paintChords();
    }
    function paintChords() {
      document.querySelectorAll('#cMood button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === mood); }); $('#cBox').hidden = !chords.length; roll(); if (!chords.length) return;
      $('#cHint').textContent = SAY[mood] + ' Tap any chord to hear it and try others.';
      $('#cKey').options[0].textContent = 'Auto: ' + RC.NAME[homeIs.sa] + (RC.minor(homeIs.set) ? ' minor' : ' major');
      var st = $('#cStrip'), x = st.scrollLeft; st.textContent = ''; chords.forEach(function (c, i) { var b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.textContent = RC.name(c); s.textContent = Math.floor(c.t / 60) + ':' + String(Math.floor(c.t % 60)).padStart(2, '0'); b.appendChild(s); b.setAttribute('aria-pressed', i === picked); b.addEventListener('click', function () { picked = i; paintChords(); taste(i); }); st.appendChild(b); }); st.scrollLeft = x;
      $('#cAlt').hidden = picked < 0; if (picked < 0) return;
      $('#cAltLab').textContent = 'Instead of ' + RC.name(chords[picked]) + ' here, try:'; var al = $('#cAlts'); al.textContent = '';
      RC.choices(slots, homeIs, picked, chords).forEach(function (o) { var b = document.createElement('button'), s = document.createElement('small'), cur = chords[picked]; b.type = 'button'; b.textContent = RC.name(o); s.textContent = FEEL[o.feel]; b.appendChild(s); b.setAttribute('aria-pressed', cur.r === o.r && cur.q === o.q); b.addEventListener('click', function () { chords[picked] = { r: o.r, q: o.q, t: cur.t, d: cur.d }; paintChords(); taste(picked); }); al.appendChild(b); });
    }
    function taste(i) { // just this place: your notes there, with the chord
      var c = chords[i], a = alive().filter(function (n) { return n.t > c.t - .1 && n.t < c.t + c.d - .05; }).map(function (n) { return { m: n.m, t: Math.max(0, n.t - c.t), d: Math.min(n.d, c.d), v: n.v }; });
      start(a, 1, false, [{ r: c.r, q: c.q, t: 0, d: Math.max(1.2, c.d) }], true);
    }
    [['', 'None'], ['simple', 'Simple'], ['warm', 'Warm'], ['suspense', 'Suspense'], ['jazz', 'Jazzy'], ['epic', 'Cinematic'], ['raga', 'Raga-safe']].forEach(function (m) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.v = m[0]; b.textContent = m[1]; b.setAttribute('aria-pressed', !m[0]); b.addEventListener('click', function () { stop(); mood = m[0]; version = 0; suggest(); if (mood && !chords.length) say('I need at least three notes to suggest chords.'); }); $('#cMood').appendChild(b);
    });
    (function () { var s = $('#cKey'), add = function (v, t) { var o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); }; add('', 'Auto'); ['major', 'minor'].forEach(function (k) { RC.NAME.forEach(function (n, i) { add(i + ' ' + k, n + ' ' + k); }); }); })();
    $('#cAgain').addEventListener('click', function () { stop(); version++; suggest(); }); $('#cPace').addEventListener('change', suggest); $('#cKey').addEventListener('change', suggest);

    /* ---------- playing: through the real keyboard, so the keys move and a recording can film them ---------- */
    var play = null, tick;
    function clock() { return performance.now() / 1000; } // the real clock, not the sound card's: that one can run slow after the microphone
    function start(list, speed, under, cs, stay) {
      stop(); api.quiet(); api.wake(); var q = list.filter(function (n) { return !n.x; }).slice().sort(function (a, b) { return a.t - b.t; }); if (!q.length && !(cs && cs.length)) return;
      if (dlg.open && !stay) dlg.close(); play = { q: q, i: 0, on: [], t0: clock() + (stay ? .06 : .5), s: speed, c: cs || [], ci: 0, stay: stay, prev: null };
      if (under) { var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = clip.a; s.playbackRate.value = clip.rate; g.gain.value = .4; s.connect(g); g.connect(ac.destination); s.start(ac.currentTime + .5, (clip.from + lead) * clip.rate); play.under = s; } if (q.length) api.show(q[0].m, range(q, 0)); tick = setInterval(step, 12); face();
    }
    function range(q, t) { var a = 200, b = 0; q.forEach(function (n) { if (n.t >= t && n.t < t + 3.5) { a = Math.min(a, n.m); b = Math.max(b, n.m); } }); if (play && play.up) { var lo = Math.min(a, play.up[0]), hi = Math.max(b, play.up[play.up.length - 1]); if (api.fits(lo, hi)) return [lo, hi]; } return [a, b]; }
    function step() {
      if (!play) return; var t = (clock() - play.t0) * play.s, i;
      for (i = play.on.length - 1; i >= 0; i--) if (t >= play.on[i].e) { api.off(play.on[i].m); play.on.splice(i, 1); }
      if (play.ring && t >= play.ringEnd) { play.ring(); play.ring = null; api.hint(null); }
      while (play.ci < play.c.length && play.c[play.ci].t <= t) {
        var c = play.c[play.ci++], top = 90; if (t - c.t > c.d) continue; play.q.forEach(function (n) { if (n.t >= c.t - .1 && n.t < c.t + c.d) top = Math.min(top, n.m); });
        var v = RC.voice(c, play.prev, top); play.prev = play.up = v.upper; if (play.ring) play.ring(); play.ring = strikeChord(v, $('#cSound').value, $('#cVol').value / 60, api.cents(), c.d / play.s); play.ringEnd = c.t + c.d + .02; api.hint([v.bass].concat(v.upper), RC.name(c)); var nq = play.q[Math.min(play.i, play.q.length - 1)]; if (nq) api.show(nq.m, range(play.q, c.t));
      }
      while (play.i < play.q.length && play.q[play.i].t <= t) {
        var n = play.q[play.i++]; if (t - n.t > .5) continue;
        for (i = play.on.length - 1; i >= 0; i--) if (play.on[i].m === n.m) { api.off(n.m); play.on.splice(i, 1); }
        api.show(n.m, range(play.q, n.t)); api.on(n.m, n.v); play.on.push({ m: n.m, e: n.t + Math.max(.09, n.d - .02) });
      }
      if (play.i >= play.q.length && !play.on.length && play.ci >= play.c.length && !play.ring) stop();
    }
    function stop() { if (!play) return; clearInterval(tick); play.on.forEach(function (o) { api.off(o.m); }); if (play.under) try { play.under.stop(); } catch (e) { } if (play.ring) play.ring(); api.hint(null); play = null; face(); }
    function face() { var on = play && !play.stay; $('#hum').textContent = on ? 'Stop' : 'Tune'; $('#hum').setAttribute('aria-pressed', !!on); }

    /* ---------- the sheet ---------- */
    function paint() {
      $('#tHum').classList.toggle('on', !!mic); if (!mic) $('#tHum span').textContent = 'Hum'; $('#tHum').disabled = busy; $('#tFile').disabled = busy || !!mic; $('#tPickLab').classList.toggle('dis', busy || !!mic);
      $('#tLevelBox').hidden = !mic; $('#tSampleRow').hidden = busy || !!mic; $('#tCancel').hidden = !(busy && kind !== 'voice' && clip);
      $('#tKindBox').hidden = !clip || !!mic; document.querySelectorAll('#tKind button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === kind); b.disabled = busy; });
      $('#tFromBox').hidden = !clip || !!mic || clip.hummed || clip.a.duration <= CLIP + 1; if (clip) { var f = +$('#tFrom').value; $('#tFromLab').textContent = 'Which ' + CLIP + ' seconds: from ' + Math.floor(f / 60) + ':' + String(f % 60).padStart(2, '0'); } $('#tFrom').disabled = busy;
      $('#tResult').hidden = !notes.length || busy || !!mic; $('#tTidyBox').hidden = kind !== 'voice'; $('#tOrig').hidden = $('#tDetailBox').hidden = $('#tUnderBox').hidden = !clip; if (!clip) $('#tTidyBox').hidden = true;
      $('#tJust').textContent = log.length > 2 ? 'Use what I just played (' + log.length + ' notes)' : 'Use what I just played'; $('#tJust').disabled = log.length < 3 || busy || !!mic; if (!$('#tResult').hidden) roll(); list();
    }
    function list() {
      var ul = $('#tList'); ul.textContent = ''; $('#tSavedBox').hidden = !saved.length;
      saved.forEach(function (s, i) {
        var li = document.createElement('li'), p = document.createElement('button'), d = document.createElement('button'); p.type = d.type = 'button'; p.className = 'tn'; p.textContent = s.name; p.setAttribute('aria-label', 'Play ' + s.name); d.className = 'tool'; d.textContent = 'Delete';
        var un = function () { return s.n.map(function (a) { return { m: a[0], t: a[1], d: a[2], v: a[3] }; }); }, uc = function () { return (s.c || []).map(function (a) { return { r: a[0], q: a[1], t: a[2], d: a[3] }; }); };
        p.addEventListener('click', function () { start(un(), 1, false, uc()); }); var o = document.createElement('button'); o.type = 'button'; o.className = 'tool'; o.textContent = 'Open';
        o.addEventListener('click', function () { stop(); clip = null; notes = un(); fresh(); $('#tSpeed').value = 100; $('#tSpeedLab').textContent = 'Speed 100%'; if (s.c && s.c.length) { mood = s.k || 'simple'; suggest(); chords = uc(); if (chords.length !== slots.length) slots = chords.map(function (c) { return RC.places(alive(), 2).slots.filter(function (q) { return q.t + q.d > c.t + .05; })[0]; }); } paint(); paintChords(); dlg.scrollTop = 0; say(s.name + ' is open.'); });
        d.addEventListener('click', function () { if (!confirm('Delete “' + s.name + '”?')) return; saved.splice(i, 1); keep(); list(); }); li.append(p, o, d); ul.appendChild(li);
      });
    }
    function keep() { api.store.set('tunes', JSON.stringify(saved)); }
    $('#hum').addEventListener('click', function () { if (play) { stop(); return; } if (!notes.length && log.length > 2) { api.quiet(); dlg.showModal(); takeLog(); return; } api.quiet(); dlg.showModal(); paint(); });
    $('#closeTune').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('close', function () { if (play && play.stay) stop(); endMic(); if (busy) { cancel = true; job++; ask++; busy = false; } if (orig) quietOrig(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) { var r = dlg.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) dlg.close(); } });
    $('#tHum').addEventListener('click', function () { if (mic) endMic(); else startMic(); });
    $('#tFile').addEventListener('change', function () {
      var f = this.files[0]; this.value = ''; if (!f) return; if (f.size > 30e6) { say('That file is over 30 MB. Please use a shorter one.'); return; } api.wake(); api.bandStop(); stop(); clip = null; notes = [];
      f.arrayBuffer().then(function (b) { return load(b, 'voice', 0, false); });
    });
    $('#tSample').addEventListener('click', function () {
      if (busy || mic) return; api.wake(); api.bandStop(); stop(); clip = null; notes = []; busy = true; paint(); say('Fetching Jingle Bells…');
      fetch('samples/jingle-bells.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return load(b, 'voice', 0, false); }).catch(function () { busy = false; paint(); say('Could not fetch the sample. Check your connection.'); });
    });
    $('#tCancel').addEventListener('click', function () { cancel = true; });
    $('#tKind').addEventListener('click', function (e) { var v = e.target.dataset.v; if (!v || v === kind || busy) return; var both = v !== 'voice' && kind !== 'voice'; kind = v; clip.judge = false; if (both && notes.length) { send(); paint(); } else analyse(); });
    $('#tFrom').addEventListener('input', paint); $('#tFrom').addEventListener('change', function () { clip.from = +this.value; analyse(); });
    $('#tDetail').addEventListener('change', function () { send(); }); $('#tTidy').addEventListener('change', function () { got.again = false; send(); });
    $('#tUp').addEventListener('click', function () { oct(1); roll(); }); $('#tDown').addEventListener('click', function () { oct(-1); roll(); });
    $('#tSpeed').addEventListener('input', function () { $('#tSpeedLab').textContent = 'Speed ' + this.value + '%'; });
    $('#tPlay').addEventListener('click', function () { var sp = $('#tSpeed').value / 100; start(notes, sp, sp === 1 && clip && $('#tUnder').checked, chords); });
    $('#tJust').addEventListener('click', takeLog);
    var orig = null; function quietOrig() { var o = orig; orig = null; if (o) try { o.stop(); } catch (e) { } $('#tOrig').textContent = 'Hear the original'; }
    $('#tOrig').addEventListener('click', function () { if (orig) { quietOrig(); return; } api.wake(); var s = ac.createBufferSource(); s.buffer = clip.a; s.playbackRate.value = clip.rate; s.connect(ac.destination); s.start(0, clip.from * clip.rate, (clip.hummed ? MAXHUM : CLIP) * clip.rate); orig = s; s.onended = function () { if (orig === s) quietOrig(); }; this.textContent = 'Stop the original'; });
    $('#tSave').addEventListener('click', function () {
      var d = new Date(), r2 = function (x) { return Math.round(x * 100) / 100; }, sp = $('#tSpeed').value / 100, name = prompt('Name this tune', 'Tune ' + (saved.length + 1) + ', ' + d.getDate() + ' ' + d.toLocaleString('en', { month: 'short' })); if (name === null) return;
      saved.unshift({ name: name.trim() || 'Tune', n: notes.filter(function (n) { return !n.x; }).map(function (n) { return [n.m, r2(n.t / sp), r2(n.d / sp), r2(n.v)]; }), c: chords.map(function (c) { return [c.r, c.q, r2(c.t / sp), r2(c.d / sp)]; }), k: mood }); if (saved.length > 30) saved.pop(); keep(); list(); say('Saved.');
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { stop(); endMic(); } });
    if (!window.Worker) $('#hum').hidden = true;
    return { stop: stop, mark: mark, unmark: unmark, get chords() { return chords; }, get log() { return log; }, get playing() { return !!play; }, get notes() { return notes; }, load: load };
  };
})();
