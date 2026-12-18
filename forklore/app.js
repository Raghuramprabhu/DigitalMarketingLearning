(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const PEOPLE = window.FK_PEOPLE, SQUARES = window.FK_SQUARES, GUESS = window.FK_GUESS, SAYS = window.FK_SAYS;
  const SCENES = window.FK_SCENES, CAMEO = window.FK_CAMEO;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  $('#defs').insertAdjacentHTML('beforeend', window.FK_PIECES);

  const store = {
    get() { try { return JSON.parse(localStorage.getItem('forklore-read') || '{}'); } catch (e) { return {}; } },
    set(v) { try { localStorage.setItem('forklore-read', JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  /* ---------- board drawing, shared by the home board and the puzzles ---------- */
  const art = inner => `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;
  const xy = (sq, flip) => { const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1; return flip ? [7 - f, r] : [f, 7 - r]; };
  const put = (el, sq, flip) => { const [x, y] = xy(sq, flip); el.style.left = x * 12.5 + '%'; el.style.top = y * 12.5 + '%'; };
  function grid(el, flip, label) {
    let h = '';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const sq = 'abcdefgh'[flip ? 7 - x : x] + (flip ? y + 1 : 8 - y);
      h += `<button class="sq${(x + y) % 2 ? ' d' : ''}" data-sq="${sq}" aria-label="${label(sq)}"></button>`;
    }
    el.innerHTML = h;
  }
  const cell = (el, sq) => $(`[data-sq="${sq}"]`, el);
  function pieceEl(ch) {
    const d = document.createElement('div');
    d.className = 'pc ' + (ch === ch.toUpperCase() ? 'w' : 'b');
    d.innerHTML = `<svg viewBox="0 0 100 100"><use href="#p${ch.toUpperCase()}"/></svg>`;
    return d;
  }
  function parse(fen) {
    const m = {};
    fen.split('/').forEach((row, r) => { let f = 0; for (const c of row) { if (+c) f += +c; else { m['abcdefgh'[f] + (8 - r)] = c; f++; } } });
    return m;
  }
  function setPos(el, fen, flip, mv) {
    el.querySelectorAll('.pc').forEach(p => p.remove());
    const m = parse(fen);
    for (const sq in m) {
      const p = pieceEl(m[sq]); p.dataset.at = sq; put(p, sq, flip); el.appendChild(p);
      if (mv && sq === mv.slice(2, 4) && !calm) {
        const a = xy(mv.slice(0, 2), flip), b = xy(sq, flip);
        p.style.zIndex = 6;
        p.animate([{ transform: `translate(${(a[0] - b[0]) * 100}%,${(a[1] - b[1]) * 100}%)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,.9,.4,1)' });
      }
    }
    el.querySelectorAll('.last').forEach(s => s.classList.remove('last'));
    if (mv) [mv.slice(0, 2), mv.slice(2, 4)].forEach(s => cell(el, s).classList.add('last'));
    return m;
  }

  /* ---------- home ---------- */
  const board = $('#board'), say = $('#say');
  const HOMES = { d8: ['R', 'morphy'], d2: ['K', 'khan'], h7: ['Q', 'menchik'], f4: ['n', 'tal'] };
  grid(board, false, sq => SQUARES[sq] ? `${sq}, ${PEOPLE[SQUARES[sq].h].name}` : `${sq}, nobody yet`);
  for (const sq in HOMES) { const p = pieceEl(HOMES[sq][0]); put(p, sq); board.appendChild(p); cell(board, sq).classList.add('lit'); }
  const fork = document.createElement('div');
  fork.className = 'fk'; fork.innerHTML = '<svg viewBox="0 0 100 100"><use href="#fk"/></svg>';
  board.appendChild(fork);
  let at = 'c4', busy = false; put(fork, at);

  // shortest knight route, so he really does only walk in L-shapes
  function route(a, b) {
    const seen = { [a]: null }, q = [a];
    while (q.length) {
      const s = q.shift(); if (s === b) break;
      const f = s.charCodeAt(0), r = +s[1];
      for (const [x, y] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) {
        const n = String.fromCharCode(f + x) + (r + y);
        if (/^[a-h][1-8]$/.test(n) && !(n in seen)) { seen[n] = s; q.push(n); }
      }
    }
    const p = []; for (let s = b; s; s = seen[s]) p.unshift(s); return p;
  }
  async function walk(to) {
    const path = route(at, to);
    for (let i = 1; i < path.length; i++) {
      const a = xy(path[i - 1]), b = xy(path[i]); put(fork, path[i]);
      const dx = (a[0] - b[0]) * 100, dy = (a[1] - b[1]) * 100, longX = Math.abs(dx) > Math.abs(dy);
      if (!calm) await fork.animate([{ transform: `translate(${dx}%,${dy}%)` }, { transform: longX ? `translate(0,${dy}%) translateY(-26%)` : `translate(${dx}%,0) translateY(-26%)`, offset: .62 }, { transform: 'none' }], { duration: 250, easing: 'ease-out' }).finished;
    }
    at = to;
  }
  const VERB = { pawn: 'pushed a pawn to', knight: 'jumped a knight to', bishop: 'slid a bishop to', rook: 'drove a rook to', queen: 'sent the queen to', king: 'walked the king to' };
  function fact(sq) {
    const s = SQUARES[sq], p = PEOPLE[s.h], last = p.name.split(' ').pop();
    const v = s.x ? `captured on ${sq} with ${({ pawn: 'a pawn', knight: 'a knight', bishop: 'a bishop', rook: 'a rook', queen: 'the queen', king: 'the king' })[s.p]}` : `${VERB[s.p]} ${sq}`;
    return `In ${s.y}, ${last} ${v}${s.m ? '. Checkmate' : s.c ? ', with check' : ''}. Across the board: ${s.o}.`;
  }
  board.addEventListener('click', async e => {
    const b = e.target.closest('.sq'); if (!b || busy) return;
    busy = true; const sq = b.dataset.sq;
    try {
      await walk(sq);
      if (SQUARES[sq]) { say.textContent = fact(sq); await wait(140); openCard(SQUARES[sq].h, sq); }
      else say.textContent = pick(SAYS.empty);
    } finally { busy = false; }
  });
  function cast() {
    const read = store.get();
    $('#cast').innerHTML = Object.entries(PEOPLE).map(([k, p]) => `<button data-who="${k}"><svg viewBox="60 20 280 280" aria-hidden="true">${CAMEO[k]()}</svg><span>${p.name}<small>${read[k] ? 'Story read' : p.years}</small></span></button>`).join('');
  }
  $('#cast').addEventListener('click', e => { const b = e.target.closest('button'); if (b) openCard(b.dataset.who, null, b); });
  cast();

  /* ---------- card ---------- */
  const sheet = $('#sheet'), card = $('.card'); let opener = null;
  function openCard(who, sq, from) {
    const p = PEOPLE[who]; opener = from || (sq && cell(board, sq));
    card.dataset.who = who;
    card.innerHTML = `<button class="ic x" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <figure class="cameo">${p.photo ? `<img src="${p.photo.src}" alt="${p.name}"><figcaption>${p.photo.credit}</figcaption>` : art(CAMEO[who]())}</figure>
      <h2 id="cname">${p.name}</h2><p class="when">${p.years}. ${p.from}.</p>${sq ? `<p class="fact">${fact(sq)}</p>` : ''}
      <blockquote>${p.quote}</blockquote><p class="by">${p.by}</p>
      <button class="go">Learn about ${p.his === 'her' ? 'her' : 'him'}, and from ${p.his === 'her' ? 'her' : 'him'}</button>`;
    sheet.hidden = false; card.scrollTop = 0; $('.go', card).focus({ preventScroll: true });
    $('.go', card).onclick = () => { closeCard(); location.hash = who; };
    $('.x', card).onclick = closeCard;
  }
  function closeCard() { sheet.hidden = true; if (opener) opener.focus({ preventScroll: true }); }
  sheet.addEventListener('click', e => { if (e.target === sheet) closeCard(); });

  /* ---------- story ---------- */
  const story = $('#story'), stage = $('#stage');
  let who = null, page = 0, shown = 0, first = 0, total = 0, run = 0;
  const narrator = t => `<div class="nar"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#fk"/></svg><span>${t}</span></div>`;

  function openStory(w) {
    who = w; page = 0; first = 0;
    total = PEOPLE[w].pages.reduce((n, p) => n + (p.guess ? (p.then ? 2 : 1) : 0), 0);
    story.dataset.who = w; story.hidden = false; document.body.style.overflow = 'hidden';
    document.documentElement.style.background = getComputedStyle(story).backgroundColor;
    draw();
  }
  function closeStory() {
    run++; who = null; story.hidden = true; stage.innerHTML = ''; document.body.style.overflow = ''; document.documentElement.style.background = '';
    cast();
  }
  function draw() {
    run++;
    const pages = PEOPLE[who].pages;
    $('#prog').innerHTML = pages.concat(0).map((_, i) => `<i class="${i <= page ? 'on' : ''}"></i>`).join('');
    stage.scrollTop = 0;
    if (page >= pages.length) return drawEnd();
    const pg = pages[page];
    if (pg.guess) return drawGuess(pg);
    shown = 0;
    stage.innerHTML = `<button class="page ${pg.panels.length === 1 ? 'solo' : ''}" aria-label="Show the next panel">${pg.panels.map(([s, cap, b]) =>
      `<span class="panel" aria-hidden="true"><span class="cap">${cap}</span><span class="art">${art(SCENES[s]())}${b ? `<span class="bub ${b.tail}" style="left:${b.x}%;top:${b.y}%">${b.t}</span>` : ''}</span></span>`).join('')}${pg.knight ? narrator(pg.knight) : ''}</button><div class="next" aria-hidden="true">Tap to go on</div>`;
    const btn = $('.page', stage); btn.onclick = step; btn.focus({ preventScroll: true });
    step();
  }
  function step() {
    const ps = stage.querySelectorAll('.panel');
    if (shown < ps.length) {
      const p = ps[shown++]; p.classList.add('in'); p.removeAttribute('aria-hidden');
      if (p.querySelector('.bub')) { const b = p.querySelector('.bub'); b.replaceWith(b.cloneNode(true)); }
    } else turn(1);
  }
  function turn(d) {
    if (page + d < 0) return history.back();
    page += d; draw();
  }
  $('#back').onclick = () => turn(-1);
  $('#close').onclick = () => { location.hash = ''; };

  /* ---------- guess the move ---------- */
  function drawGuess(pg) {
    const my = run, key = pg.guess, P = PEOPLE[who];
    let g = GUESS[key], flip = g.turn === 'b', tries = 0, hints = 0, sel = null, pos, live = true, hs = pg.hints;
    stage.innerHTML = `<div class="guess"><h2>${pg.title}</h2><p class="ask">${pg.ask}</p>
      <div class="frame"><div class="board"></div></div><div class="line" role="status"></div>
      <div class="told" role="status" aria-live="polite">${narrator('Tap a piece, then tap where it goes.')}</div>
      <div class="btns"><button class="h">Give me a hint</button><button class="s">Show me</button></div></div>`;
    const bd = $('.board', stage), line = $('.line', stage), told = t => { $('.told span', stage).textContent = t; };
    const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
    grid(bd, flip, sq => sq);
    function load() {
      pos = setPos(bd, g.fen, flip, g.last);
      bd.querySelectorAll('.sq').forEach(s => { const c = pos[s.dataset.sq]; s.setAttribute('aria-label', s.dataset.sq + (c ? `, ${c === c.toUpperCase() ? 'white' : 'black'} ${names[c.toLowerCase()]}` : '')); });
    }
    load();
    const clear = () => bd.querySelectorAll('.sel,.can,.cap,.hint').forEach(s => s.classList.remove('sel', 'can', 'cap', 'hint'));
    const mine = c => c && (g.turn === 'w') === (c === c.toUpperCase());
    function select(sq) {
      clear(); sel = sq; cell(bd, sq).classList.add('sel');
      (g.legal[sq] || []).forEach(t => cell(bd, t).classList.add('can', ...(pos[t] ? ['cap'] : [])));
      if (!g.legal[sq]) told('That one can’t move right now.');
    }
    bd.onclick = e => {
      const b = e.target.closest('.sq'); if (!b || !live) return; const sq = b.dataset.sq;
      if (mine(pos[sq])) return sel === sq ? (clear(), sel = null) : select(sq);
      if (!sel) { if (pos[sq]) told(SAYS.turn); return; }
      if (!(g.legal[sel] || []).includes(sq)) { clear(); sel = null; return; }
      const mv = sel + sq; clear(); sel = null;
      if (mv === g.ans) return solve(tries === 0 && hints === 0);
      tries++; told((pg.near && pg.near[mv]) || pick(SAYS.wrong));
      bd.parentNode.classList.remove('shake'); void bd.offsetWidth; bd.parentNode.classList.add('shake');
    };
    $('.h', stage).onclick = () => {
      if (!live) return; clear(); sel = null;
      told(hs[Math.min(hints, hs.length - 1)]);
      cell(bd, hints ? g.ans.slice(2) : g.ans.slice(0, 2)).classList.add('hint'); hints++;
    };
    $('.s', stage).onclick = () => live && solve(false);

    async function solve(clean) {
      live = false; clear(); if (clean) first++;
      $('.btns', stage).hidden = true; line.innerHTML = '';
      const add = (san, i) => { line.innerHTML += `<span>${san}</span>`; };
      setPos(bd, g.seq[0][0], flip, g.seq[0][1]); add(g.seq[0][2]);
      boom(bd, g.san); told(clean ? pick(SAYS.right) : `${P.name.split(' ').pop()} played ${g.san}.`);
      await wait(1250);
      for (let i = 1; i < g.seq.length; i++) {
        if (run !== my) return;
        setPos(bd, g.seq[i][0], flip, g.seq[i][1]); add(g.seq[i][2]); await wait(780);
      }
      if (run !== my) return;
      if (pg.then && g !== GUESS[pg.then]) {
        g = GUESS[pg.then]; hs = pg.hints2; tries = hints = 0; load(); live = true; line.innerHTML = '';
        $('.ask', stage).textContent = pg.mid; told('One move left.'); $('.btns', stage).hidden = false; return;
      }
      told(pg.won);
      const b = $('.btns', stage); b.hidden = false; b.innerHTML = '<button class="go">Go on</button>'; b.firstChild.onclick = () => turn(1);
      b.firstChild.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    }
  }
  function boom(bd, t) {
    const pts = Array.from({ length: 28 }, (_, i) => { const r = i % 2 ? 62 : 92 + (i % 4) * 5, a = i / 28 * Math.PI * 2; return `${(Math.cos(a) * r * 1.35).toFixed(0)},${(Math.sin(a) * r).toFixed(0)}`; }).join(' ');
    const d = document.createElement('div'); d.className = 'boom';
    d.innerHTML = `<svg viewBox="-140 -110 280 220"><polygon points="${pts}" fill="#F0AE35" stroke="#3B2314" stroke-width="6" stroke-linejoin="round"/><text y="17" text-anchor="middle" font-size="46" font-weight="700" font-family="Balsamiq Sans" fill="#3B2314">${t}</text></svg>`;
    bd.appendChild(d); setTimeout(() => d.remove(), 1250);
  }

  function drawEnd() {
    const p = PEOPLE[who], read = store.get(); read[who] = 1; store.set(read);
    const next = Object.keys(PEOPLE).find(k => !read[k]);
    stage.innerHTML = `<div class="end"><h2>Take this with you</h2>
      ${p.steal.map(([h, t]) => `<div class="tip"><b>${h}</b>${t}</div>`).join('')}
      ${narrator(first === total ? `You found all ${total} moves first time. Are you ${p.name.split(' ').pop()}?` : first ? `You found ${first} of ${total} moves first time. I’m impressed.` : `${total} moves, and you saw every one of them up close. That’s how it starts.`)}
      <button class="go">${next ? `Next: ${PEOPLE[next].name}` : 'Back to the board'}</button>${next ? '<button class="alt">Back to the board</button>' : ''}</div>`;
    $('.go', stage).onclick = () => { location.hash = next || ''; };
    if (next) $('.alt', stage).onclick = () => { location.hash = ''; };
  }

  function nav() { const h = location.hash.slice(1); if (PEOPLE[h]) openStory(h); else if (who) closeStory(); }
  addEventListener('hashchange', nav); nav();
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!sheet.hidden) closeCard(); else if (who) location.hash = ''; }
    if (who && e.key === 'ArrowRight' && $('.page', stage)) step();
    if (who && e.key === 'ArrowLeft') turn(-1);
  });
})();
