/* clip.js — cut a part of a recorded take into a new take.

   An add-on: load it after piano.js on any piano page. It needs nothing from piano.js or the sound
   engine. It only watches the takes list (#takes) and adds a "✂ Clip" button to every take card.

   How a clip is made (first principles): a phone browser can't cut a video file in place without a
   heavy video library. It *can* play a video and record what it plays. So the clipper plays only the
   part you chose, frame by frame onto a hidden canvas, sends the take's own sound to the recorder too,
   and records that. The clip takes as long to make as it lasts, and the sound in it is the take's sound,
   not a new rendering.

   The waveform comes from decoding the take's audio, so you can see where you played and where the
   silence is. "Trim silence" uses it to find the first and last note. */
(function () {
  'use strict';
  var list = document.getElementById('takes');
  if (!list) return;
  if (!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream)) return; // no recorder = no clipper

  var MIN_LEN = 0.3; // seconds: the shortest clip allowed
  var MIME_CANDIDATES = [ // same order as the main recorder: MP4 plays everywhere (WhatsApp, iPhone)
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2',
    'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'
  ];
  function pickMime() {
    if (!MediaRecorder.isTypeSupported) return '';
    for (var i = 0; i < MIME_CANDIDATES.length; i++) if (MediaRecorder.isTypeSupported(MIME_CANDIDATES[i])) return MIME_CANDIDATES[i];
    return '';
  }

  var AC = null; // the clipper's own audio context, separate from the piano's
  function audioCtx() {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }

  function fmt(t) { // 0:07.4
    t = Math.max(0, t);
    var m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }
  function fmtSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB'; }
  function once(el, ev) { return new Promise(function (res) { el.addEventListener(ev, res, { once: true }); }); }

  injectStyles();

  // every take card, now and later, gets a ✂ Clip button
  function enhance(card) {
    if (!card.classList || !card.classList.contains('take') || card.querySelector('.clip-open')) return;
    var acts = card.querySelector('.acts'); if (!acts) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn small ghost clip-open'; b.textContent = '✂ Clip';
    b.addEventListener('click', function () { openClipper(card, b); });
    acts.insertBefore(b, acts.querySelector('.del'));
  }
  Array.prototype.forEach.call(list.children, enhance);
  new MutationObserver(function (muts) {
    muts.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, enhance); });
  }).observe(list, { childList: true });

  /* ---------------- the clipper panel ---------------- */
  function openClipper(card, openBtn) {
    if (card.querySelector('.clip')) { card.querySelector('.clip').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    openBtn.hidden = true;
    var video = card.querySelector('video');
    var panel = document.createElement('div');
    panel.className = 'clip';
    panel.innerHTML =
      '<div class="clip-wave" aria-label="The take, left to right. Drag the two handles to choose the part to keep.">' +
        '<canvas></canvas><div class="clip-dim l"></div><div class="clip-dim r"></div>' +
        '<div class="clip-h s" role="slider" aria-label="Clip start" tabindex="0"><i></i></div>' +
        '<div class="clip-h e" role="slider" aria-label="Clip end" tabindex="0"><i></i></div>' +
        '<div class="clip-ph"></div>' +
      '</div>' +
      '<div class="clip-times"><span>Start <b class="ts">0:00.0</b></span><span class="clip-len">…</span><span>End <b class="te">…</b></span></div>' +
      '<div class="clip-row">' +
        '<button type="button" class="btn small ghost set-s" title="Start the clip where the video is now">⟦ Start here</button>' +
        '<button type="button" class="btn small ghost play">▶ Play part</button>' +
        '<button type="button" class="btn small ghost set-e" title="End the clip where the video is now">End here ⟧</button>' +
      '</div>' +
      '<div class="clip-row">' +
        '<button type="button" class="btn small ghost auto" hidden title="Cut the quiet bits before your first note and after your last">✨ Trim silence</button>' +
        '<button type="button" class="btn small go">✂ Make clip</button>' +
        '<button type="button" class="btn small ghost close">Close</button>' +
      '</div>' +
      '<div class="clip-prog" hidden><div class="bar"><i></i></div><span class="txt">Cutting…</span><button type="button" class="btn small ghost cancel">Cancel</button></div>' +
      '<p class="clip-hint">Drag the two handles, or play the video and tap <b>Start here</b> / <b>End here</b>. Tap the waveform to jump there. Your full take stays as it is; the clip is added as a new take.</p>';
    card.querySelector('.acts').after(panel);
    panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

    var wave = panel.querySelector('.clip-wave'), cvs = wave.querySelector('canvas');
    var hS = wave.querySelector('.clip-h.s'), hE = wave.querySelector('.clip-h.e'), ph = wave.querySelector('.clip-ph');
    var dimL = wave.querySelector('.clip-dim.l'), dimR = wave.querySelector('.clip-dim.r');
    var tsEl = panel.querySelector('.ts'), teEl = panel.querySelector('.te'), lenEl = panel.querySelector('.clip-len');
    var playBtn = panel.querySelector('.play'), goBtn = panel.querySelector('.go'), autoBtn = panel.querySelector('.auto');
    var prog = panel.querySelector('.clip-prog'), progBar = prog.querySelector('i'), progTxt = prog.querySelector('.txt');

    var st = { dur: 0, s: 0, e: 0, peaks: null, sr: 0, audio: null, playingPart: false, busy: false, closed: false };

    function paintSel() {
      if (!st.dur) return;
      var a = st.s / st.dur * 100, b = st.e / st.dur * 100;
      hS.style.left = a + '%'; hE.style.left = b + '%';
      dimL.style.width = a + '%'; dimR.style.left = b + '%'; dimR.style.width = (100 - b) + '%';
      tsEl.textContent = fmt(st.s); teEl.textContent = fmt(st.e);
      lenEl.textContent = (st.e - st.s).toFixed(1) + ' s';
      hS.setAttribute('aria-valuetext', fmt(st.s)); hE.setAttribute('aria-valuetext', fmt(st.e));
    }
    function paintPh() {
      if (!st.dur) return;
      ph.style.left = Math.min(100, video.currentTime / st.dur * 100) + '%';
    }
    function drawWave() {
      var r = wave.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      if (!r.width) return;
      cvs.width = Math.round(r.width * dpr); cvs.height = Math.round(r.height * dpr);
      var g = cvs.getContext('2d'), W = cvs.width, H = cvs.height, mid = H / 2;
      g.clearRect(0, 0, W, H);
      var css = getComputedStyle(panel);
      g.fillStyle = css.getPropertyValue('--clip-wave').trim() || '#4fd1c5';
      if (!st.audio) { g.fillRect(0, mid - 1, W, 2); return; } // no waveform available: a plain line
      var ch0 = st.audio.getChannelData(0), ch1 = st.audio.numberOfChannels > 1 ? st.audio.getChannelData(1) : null;
      var n = ch0.length, per = Math.max(1, Math.floor(n / W)), max = 0, cols = [];
      for (var x = 0; x < W; x++) {
        var lo = x * per, hi = Math.min(n, lo + per), pk = 0;
        for (var i = lo; i < hi; i += 4) { var v = Math.abs(ch0[i]); if (ch1) v = Math.max(v, Math.abs(ch1[i])); if (v > pk) pk = v; }
        cols.push(pk); if (pk > max) max = pk;
      }
      var k = max > 0 ? (H * 0.46) / max : 0;
      for (x = 0; x < W; x++) { var h = Math.max(1, cols[x] * k); g.fillRect(x, mid - h, 1, h * 2); }
    }

    function setS(t) { st.s = Math.max(0, Math.min(t, st.e - MIN_LEN)); paintSel(); }
    function setE(t) { st.e = Math.min(st.dur, Math.max(t, st.s + MIN_LEN)); paintSel(); }

    // ---- learn the take's length and decode its sound for the waveform ----
    function knownDuration() {
      return new Promise(function (res) {
        var tries = 0;
        (function poll() {
          if (isFinite(video.duration) && video.duration > 0) return res(video.duration);
          if (++tries > 60) return res(0);
          setTimeout(poll, 100);
        })();
      });
    }
    var src = video.currentSrc || video.src;
    var decodeP = fetch(src).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
      return new Promise(function (res) { // callback form: older Safari has no promise form
        try { audioCtx().decodeAudioData(buf, res, function () { res(null); }); } catch (e) { res(null); }
      });
    }).catch(function () { return null; });

    Promise.all([decodeP, knownDuration()]).then(function (r) {
      if (st.closed) return;
      st.audio = r[0];
      st.dur = r[1] || (st.audio ? st.audio.duration : 0);
      if (!st.dur) { lenEl.textContent = 'Can’t read this take’s length'; goBtn.disabled = true; return; }
      st.s = 0; st.e = st.dur;
      autoBtn.hidden = !st.audio;
      drawWave(); paintSel(); paintPh();
    });

    // ---- handles: drag (mouse or finger); arrow keys nudge by 0.1 s ----
    function timeAt(clientX) {
      var r = wave.getBoundingClientRect();
      return Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * st.dur;
    }
    [hS, hE].forEach(function (h) {
      var isStart = h === hS;
      h.addEventListener('pointerdown', function (e) {
        if (!st.dur || st.busy) return;
        e.preventDefault(); e.stopPropagation();
        h.setPointerCapture(e.pointerId); h.classList.add('drag');
        stopPart(); video.pause();
      });
      h.addEventListener('pointermove', function (e) {
        if (!h.hasPointerCapture(e.pointerId)) return;
        var t = timeAt(e.clientX);
        if (isStart) setS(t); else setE(t);
        video.currentTime = isStart ? st.s : st.e; // see the frame you're cutting at
      });
      function up(e) { if (h.hasPointerCapture(e.pointerId)) h.releasePointerCapture(e.pointerId); h.classList.remove('drag'); }
      h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
      h.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowLeft' ? -0.1 : e.key === 'ArrowRight' ? 0.1 : 0;
        if (!d || st.busy) return;
        e.preventDefault(); e.stopPropagation(); // don't let the piano shift octaves
        if (isStart) { setS(st.s + d); video.currentTime = st.s; } else { setE(st.e + d); video.currentTime = st.e; }
      });
    });
    wave.addEventListener('pointerdown', function (e) { // tap anywhere else = jump the video there
      if (!st.dur || st.busy || e.target.closest('.clip-h')) return;
      stopPart(); video.currentTime = timeAt(e.clientX); paintPh();
    });

    // ---- buttons ----
    panel.querySelector('.set-s').addEventListener('click', function () { if (st.dur && !st.busy) setS(video.currentTime); });
    panel.querySelector('.set-e').addEventListener('click', function () { if (st.dur && !st.busy) setE(video.currentTime); });
    autoBtn.addEventListener('click', function () {
      if (!st.audio || st.busy) return;
      var t = findSound(st.audio);
      if (!t) { lenEl.textContent = 'No notes found'; return; }
      st.s = Math.max(0, t[0] - 0.25);            // a breath before the first note
      st.e = Math.min(st.dur, t[1] + 0.8);        // and let the last note ring out
      if (st.e - st.s < MIN_LEN) st.e = Math.min(st.dur, st.s + MIN_LEN);
      paintSel(); video.currentTime = st.s; paintPh();
    });
    playBtn.addEventListener('click', function () {
      if (!st.dur || st.busy) return;
      if (st.playingPart) { stopPart(); video.pause(); return; }
      st.playingPart = true; playBtn.textContent = '⏸ Stop';
      video.currentTime = st.s; video.play().catch(function () { stopPart(); });
    });
    function stopPart() { st.playingPart = false; playBtn.textContent = '▶ Play part'; }
    video.addEventListener('pause', function () { if (st.playingPart && !st.busy) stopPart(); });

    // keep the playhead moving and stop "Play part" at the end handle
    (function tick() {
      if (st.closed) return;
      paintPh();
      if (st.playingPart && video.currentTime >= st.e) { video.pause(); stopPart(); video.currentTime = st.e; }
      requestAnimationFrame(tick);
    })();
    var ro = window.ResizeObserver ? new ResizeObserver(function () { drawWave(); }) : null;
    if (ro) ro.observe(wave);

    panel.querySelector('.close').addEventListener('click', close);
    function close() {
      if (st.busy) return;
      st.closed = true; stopPart(); if (ro) ro.disconnect();
      panel.remove(); openBtn.hidden = false;
    }

    // ---- make the clip ----
    var job = null;
    goBtn.addEventListener('click', function () {
      if (!st.dur || st.busy) return;
      st.busy = true; stopPart(); panel.classList.add('busy');
      prog.hidden = false; progBar.style.width = '0%'; progTxt.textContent = 'Cutting… it plays the part once while it records';
      job = cut(video, st.s, st.e, function (p) {
        progBar.style.width = Math.round(p * 100) + '%';
        progTxt.textContent = 'Cutting… ' + Math.round(p * 100) + '% · keep this page open';
      });
      job.promise.then(function (blob) {
        addClipTake(card, blob, st.s, st.e);
        progTxt.textContent = 'Done: the clip is added as a new take.';
        progBar.style.width = '100%';
      }).catch(function (err) {
        progTxt.textContent = err && err.message === 'cancelled' ? 'Cancelled.' : 'Couldn’t make the clip: ' + (err && err.message || err);
      }).then(function () {
        st.busy = false; job = null; panel.classList.remove('busy');
        setTimeout(function () { if (!st.busy) prog.hidden = true; }, 3500);
      });
    });
    prog.querySelector('.cancel').addEventListener('click', function () { if (job) job.cancel(); });
  }

  // first and last moment that is clearly louder than the background hiss
  function findSound(buf) {
    var ch = buf.getChannelData(0), n = ch.length, peak = 0, i;
    for (i = 0; i < n; i += 8) { var a = Math.abs(ch[i]); if (a > peak) peak = a; }
    if (peak < 0.003) return null;
    var thr = Math.max(0.004, peak * 0.06), first = -1, last = -1;
    for (i = 0; i < n; i += 4) if (Math.abs(ch[i]) > thr) { first = i; break; }
    for (i = n - 1; i >= 0; i -= 4) if (Math.abs(ch[i]) > thr) { last = i; break; }
    if (first < 0) return null;
    return [first / buf.sampleRate, last / buf.sampleRate];
  }

  /* Re-record [s, e] of the take shown in `video`: picture via a canvas, sound via the clipper's own
     audio context. Returns { promise: Promise<Blob>, cancel() }. */
  function cut(video, s, e, onProgress) {
    var cancelled = false, cleanup = [];
    var p = new Promise(function (resolve, reject) {
      var ac = audioCtx();
      if (!video._clipSource) { // a media element can be wired into audio only once; keep it audible
        video._clipSource = ac.createMediaElementSource(video);
        video._clipSource.connect(ac.destination);
      }
      var dest = ac.createMediaStreamDestination();
      video._clipSource.connect(dest);
      cleanup.push(function () { try { video._clipSource.disconnect(dest); } catch (x) { } });

      var w = video.videoWidth || 1280, h = video.videoHeight || 720;
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d');
      var vs = c.captureStream(30);
      cleanup.push(function () { vs.getTracks().forEach(function (t) { t.stop(); }); });

      var was = { muted: video.muted, volume: video.volume, controls: video.controls, rate: video.playbackRate };
      video.muted = false; video.volume = 1; video.playbackRate = 1; video.controls = false; // a muted preview would record silence
      cleanup.push(function () { video.muted = was.muted; video.volume = was.volume; video.controls = was.controls; video.playbackRate = was.rate; });

      var mime = pickMime(), opts = { videoBitsPerSecond: 6000000, audioBitsPerSecond: 160000 };
      if (mime) opts.mimeType = mime;
      var stream = new MediaStream(vs.getVideoTracks().concat(dest.stream.getAudioTracks()));
      var mr;
      try { mr = new MediaRecorder(stream, opts); } catch (x) { try { mr = new MediaRecorder(stream); } catch (x2) { done(x2); return; } }
      var chunks = [];
      mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
      mr.onstop = function () {
        if (cancelled) return done(new Error('cancelled'));
        done(null, new Blob(chunks, { type: mr.mimeType || mime || 'video/webm' }));
      };

      function done(err, blob) {
        video.pause();
        cleanup.forEach(function (f) { f(); }); cleanup = [];
        if (err) reject(err); else resolve(blob);
      }

      video.pause();
      video.currentTime = s;
      Promise.race([once(video, 'seeked'), new Promise(function (r) { setTimeout(r, 1500); })]).then(function () {
        if (cancelled) return done(new Error('cancelled'));
        g.drawImage(video, 0, 0, w, h); // the first frame is ready before recording starts
        mr.start(500);
        return video.play();
      }).then(function () {
        (function frame() {
          if (cancelled) { if (mr.state !== 'inactive') mr.stop(); return; }
          g.drawImage(video, 0, 0, w, h);
          var t = video.currentTime;
          onProgress(Math.max(0, Math.min(1, (t - s) / (e - s))));
          if (t >= e || video.ended) { video.pause(); if (mr.state !== 'inactive') mr.stop(); return; }
          requestAnimationFrame(frame);
        })();
      }).catch(function (x) { if (mr.state !== 'inactive') { cancelled = true; mr.stop(); } else done(x); });
    });
    return { promise: p, cancel: function () { cancelled = true; } };
  }

  /* A new take card for the clip, built like the recorder's own cards (same buttons, same look). */
  var clipNo = 0;
  function addClipTake(srcCard, blob, s, e) {
    clipNo++;
    var ext = blob.type.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    var url = URL.createObjectURL(blob);
    var srcName = (srcCard.querySelector('.meta input') || {}).value || 'piano-take';
    var card = document.createElement('div'); card.className = 'take clip-made';
    card.innerHTML =
      '<video controls playsinline preload="metadata"></video>' +
      '<div class="meta"><input type="text" aria-label="Take name"><small></small></div>' +
      '<div class="acts"><a class="btn small">⬇ Download</a><button type="button" class="btn small ghost share" hidden>↗ Share</button><button type="button" class="btn small danger del">🗑 Delete</button></div>';
    var video = card.querySelector('video'), nameIn = card.querySelector('input'), a = card.querySelector('a');
    video.src = url;
    video.addEventListener('loadedmetadata', function () { // WebM: make the preview seekable
      if (video.duration === Infinity) { video.currentTime = 1e7; video.addEventListener('timeupdate', function t1() { video.removeEventListener('timeupdate', t1); video.currentTime = 0; }); }
    }, { once: true });
    nameIn.value = srcName + '_clip' + (clipNo > 1 ? '-' + clipNo : '');
    card.querySelector('small').textContent = (e - s).toFixed(1) + ' s · ' + fmtSize(blob.size) + ' · ' + ext.toUpperCase() + ' · from ' + fmt(s) + '–' + fmt(e);
    function fileName() { return (nameIn.value.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'piano-clip') + '.' + ext; }
    a.href = url; a.download = fileName();
    nameIn.addEventListener('input', function () { a.download = fileName(); });
    a.addEventListener('click', function () { card.classList.add('saved'); card.dataset.saved = '1'; });
    var sh = card.querySelector('.share');
    try {
      var probe = new File([blob], fileName(), { type: blob.type.split(';')[0] });
      if (navigator.canShare && navigator.canShare({ files: [probe] })) {
        sh.hidden = false;
        sh.addEventListener('click', function () {
          var f = new File([blob], fileName(), { type: blob.type.split(';')[0] });
          navigator.share({ files: [f], title: nameIn.value }).then(function () { card.classList.add('saved'); card.dataset.saved = '1'; }).catch(function () { });
        });
      }
    } catch (x) { }
    card.querySelector('.del').addEventListener('click', function () {
      if (!card.dataset.saved && !confirm('Delete this clip? It hasn’t been downloaded.')) return;
      URL.revokeObjectURL(url); card.remove();
    });
    list.insertBefore(card, srcCard); // right above the take it came from
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function injectStyles() {
    var css =
      '.clip{--clip-wave:var(--teal,#0b7285);padding:4px 12px 12px;border-top:1px dashed var(--line2,#d5c6ae);display:flex;flex-direction:column;gap:8px}' +
      '.clip-wave{position:relative;height:64px;margin:10px 9px 0;border-radius:8px;background:var(--card,#fff);border:1px solid var(--line,#e6dccb);touch-action:none;cursor:pointer;user-select:none;-webkit-user-select:none}' +
      '.clip-wave canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:8px}' +
      '.clip-dim{position:absolute;top:0;bottom:0;background:var(--bg2,#f2ebdf);opacity:.78;pointer-events:none}' +
      '.clip-dim.l{left:0;border-radius:8px 0 0 8px}.clip-dim.r{border-radius:0 8px 8px 0}' +
      '.clip-ph{position:absolute;top:-4px;bottom:-4px;width:2px;margin-left:-1px;background:var(--red,#d6336c);pointer-events:none}' +
      '.clip-h{position:absolute;top:-8px;bottom:-8px;width:30px;margin-left:-15px;display:flex;justify-content:center;cursor:ew-resize;touch-action:none;z-index:2;outline:none}' +
      '.clip-h i{width:6px;border-radius:3px;background:var(--gold,#a8650a);box-shadow:0 0 0 2px var(--card,#fff)}' +
      '.clip-h.drag i,.clip-h:focus-visible i{width:8px}' +
      '.clip-times{display:flex;justify-content:space-between;font:500 12px var(--font-mono,monospace);color:var(--soft,#5c524a);padding:0 2px}' +
      '.clip-times b{color:var(--ink,#1f1a16)}.clip-len{color:var(--gold,#a8650a);font-weight:700}' +
      '.clip-row{display:flex;gap:6px;flex-wrap:wrap}.clip-row .btn{flex:1 1 auto;justify-content:center}' +
      '.clip.busy .clip-row .btn:not(.cancel),.clip.busy .clip-h{opacity:.45;pointer-events:none}' +
      '.clip-prog{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
      '.clip-prog .bar{flex:1 1 100%;height:6px;border-radius:3px;background:var(--line,#e6dccb);overflow:hidden}' +
      '.clip-prog .bar i{display:block;height:100%;width:0;background:var(--gold,#a8650a);transition:width .2s}' +
      '.clip-prog .txt{flex:1;font:600 12.5px var(--font-body,sans-serif);color:var(--soft,#5c524a)}' +
      '.clip-hint{margin:0;font:400 12px/1.45 var(--font-body,sans-serif);color:var(--dim,#8b7f72)}' +
      '.take.clip-made{border-color:var(--gold,#a8650a)}';
    var el = document.createElement('style'); el.textContent = css; document.head.appendChild(el);
  }
})();
