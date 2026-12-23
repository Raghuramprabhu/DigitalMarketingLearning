/* =====================================================================
   ONE GRAIN: fifteen questions, one king, and rice that doubles on every
   square of the board. No server: questions sit in questions.js, ratings
   come straight from Lichess or Chess.com, progress stays on this device.
   ===================================================================== */
import { Chess } from '../vendor/chess.js';
import { createStage, CALM } from './stage.js?v=3';
import { TALES, ORDER } from './tales.js?v=2';

const Q = window.GRAIN, $ = s => document.querySelector(s), top = $('#top'), sky = $('#say'), tray = $('#tray'), stage = createStage($('#scene'));
const wait = ms => new Promise(r => setTimeout(r, CALM ? Math.min(ms, 80) : ms)), pick = a => a[Math.floor(Math.random() * a.length)], shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- the ladder: squares of the board, each one double the last ---------- */
const SQ = [1, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 46, 52, 58, 64], SAFE = [5, 10], LAST = 15, FREE = 11;
const LIKE = ['A single grain.', 'You could count these.', 'About a spoonful.', 'About a handful.', 'Nearly a kilo.', 'A small sack.', 'A cartload.', 'More than a truckload.', 'A whole rail wagon.', 'About 860 tonnes.', 'A ship full of rice.', 'About two days of rice for all of India.', "About five months of India's harvest.", "Nearly seven years of the world's rice.", "Over 400 years of the world's rice."];
const grains = r => r < 1 ? 0 : Math.pow(2, SQ[r - 1] - 1);
const fmt = n => { if (n < 1e6) return Math.round(n).toLocaleString('en-US'); const u = [[1e18, 'quintillion'], [1e15, 'quadrillion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']].find(x => n >= x[0]), v = n / u[0]; return (v < 10 ? v.toFixed(1) : Math.round(v)) + ' ' + u[1]; };
const word = n => n === 1 ? 'grain' : 'grains', lvl = r => r < 2 ? 0 : (r - 1) / 14, safeOf = r => SAFE.filter(s => s <= r).pop() || 0;

/* ---------- memory ---------- */
const KEY = 'dml-onegrain-v1'; let M = { v: 1, lvl: 0, via: '', mode: 'mid', snd: false, seen: [], best: 0, total: 0, games: 0, day: '', today: 0, met: false, tales: {} };
try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) Object.assign(M, x); } catch (e) { } const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { } };

/* ---------- sound, off until asked for ---------- */
const Snd = {
  ac: null, wake() { if (!M.snd) return; try { this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)(); this.ac.resume(); } catch (e) { } },
  t(f, d, type = 'sine', v = .15, at = 0, to = f) { if (!M.snd || !this.ac) return; const a = this.ac, s = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + d); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(a.destination); o.start(s); o.stop(s + d); },
  drum(at = 0, v = .5) { this.t(170, .28, 'sine', v, at, 62); this.t(420, .05, 'triangle', v * .3, at, 200); }, heart() { this.t(70, .16, 'sine', .55, 0, 42); this.t(62, .18, 'sine', .4, .2, 38); }, tap(n = 0) { this.t(560 + n * 60, .06, 'triangle', .12); }, wood() { this.t(240, .09, 'triangle', .4, 0, 120); },
  win(r) { [0, 4, 7, 12].forEach((s, i) => this.t(262 * Math.pow(2, (s + r % 5) / 12), .5, 'triangle', .13, i * .09)); this.drum(0); this.drum(.18, .35); this.drum(.36, .5); }, lose() { this.t(220, .9, 'sawtooth', .08, 0, 70); this.drum(.1, .6); },
  rice(sec = 1.4, v = .16) { if (!M.snd || !this.ac) return; const a = this.ac, n = Math.floor(a.sampleRate * sec), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() < .09 ? (Math.random() * 2 - 1) : 0) * Math.sin(Math.PI * i / n); const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'highpass'; f.frequency.value = 2600; g.gain.value = v * 4; s.connect(f).connect(g).connect(a.destination); s.start(); }
};
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };

/* ---------- interface pieces ---------- */
function say(html, cls = '') { sky.className = cls; sky.innerHTML = html; } const hush = () => { sky.classList.add('out'); };
function show(html, bare) { tray.className = bare ? 'bare' : ''; tray.innerHTML = html; void tray.offsetHeight; tray.classList.add('on'); fit(); } function hide() { tray.classList.remove('on'); }
function fit() { if (G && G.ask) stage.setInsets({ top: 84, bottom: Math.max(150, tray.offsetHeight) }); }
const press = map => new Promise(r => { tray.onclick = e => { const b = e.target.closest('[data-k]'); if (!b || b.disabled || (map && !map.includes(b.dataset.k))) return; Snd.tap(); tray.onclick = null; r(b.dataset.k); }; });
let shown = 0; function money(n) { const el = $('#num'); if (!el) return; const a = shown; shown = n; stage.tw(1300, t => { const v = a > 0 && n > 0 ? Math.exp(Math.log(a) + (Math.log(n) - Math.log(a)) * t) : a + (n - a) * t; el.innerHTML = `${fmt(t >= 1 ? n : v)}<small>${word(n)}</small>`; }); }
function drawTop() {
  const r = G.r; top.innerHTML = `<div class="row"><div id="num">${fmt(shown)}<small>${word(shown)}</small></div>${G.r > 1 && !G.over ? '<button type="button" id="leave">Take the rice</button>' : ''}</div><div id="seeds" role="img" aria-label="Question ${r} of 15">${SQ.map((_, i) => `<i class="${SAFE.includes(i + 1) ? 'safe ' : ''}${i + 1 < r ? 'won' : i + 1 === r && !G.over ? 'now' : ''}"></i>`).join('')}</div>`; top.classList.add('on'); const l = $('#leave'); if (l) l.onclick = () => G.leave && G.leave();
}

/* ---------- choosing questions ---------- */
let G = null;
function draw(r, pool, used) {
  const want = M.lvl - 430 + r * 68, list = pool.filter(q => !used.has(q.id)).sort((a, b) => (Math.abs(a.r - want) + (M.seen.includes(a.id) ? 260 : 0)) - (Math.abs(b.r - want) + (M.seen.includes(b.id) ? 260 : 0))), q = pick(list.slice(0, 5)); used.add(q.id); return q;
}
const after = (fen, u) => { const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return c.fen(); }, legal = fen => new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to), san = (fen, u) => new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }).san;
const side = q => q.fen.split(' ')[1], NAME = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };
const right = (q, u) => { if (u.slice(0, 4) === q.sol[0].slice(0, 4)) return true; const c = new Chess(q.fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: 'q' }); return c.isCheckmate(); };

/* ---------- why a move fails, and what the board says about it ---------- */
let MORE = null; const more = () => MORE || (MORE = fetch('more.json?v=2').then(r => r.json()).catch(() => { MORE = null; return {}; })); // every other legal move, only needed on the free rungs
async function fail(q, u) { const w = q.w.find(z => z.u.slice(0, 4) === u.slice(0, 4)); if (w) return { y: w.y, l: w.l }; const m = ((await more())[q.id] || {})[u.slice(0, 4)]; return m ? { y: m[0], l: m[1] ? m[1].split(' ') : [] } : { y: 'It lets the moment pass.', l: [] }; }
let reel = 0; async function replay(q, moves, first = 'pick') { const me = ++reel; stage.setPosition(q.fen, side(q), false); stage.arrow([{ u: moves[0], k: first }]); await wait(520); let f = q.fen; for (let i = 0; i < moves.length; i++) { if (me !== reel) return; const nf = after(f, moves[i]); stage.arrow(); await stage.move(moves[i], nf, { ms: 620, slam: i === 1 && first !== 'you' }); if (me !== reel) return; Snd.wood(); f = nf; await wait(560); } }
/* All four moves, each with its own small story. Tap one and the board acts it out. */
async function others(q, on, done) {
  const best = q.sol[0], ws = q.w.map(w => ({ u: w.u, s: w.s })); if (on && !right(q, on) && !ws.some(w => w.u.slice(0, 4) === on.slice(0, 4))) { ws.pop(); ws.push({ u: on, s: san(q.fen, on) }); } const L = [{ u: best, s: q.bs }, ...ws]; let cur = L[0]; G.ask = true; if (stage.view() !== 'think') { stage.setPosition(q.fen, side(q), false); show('<p class="ask">Look again.</p>'); await stage.go('think', 1300); }
  for (; ;) { const ok = cur.u === best, x = ok ? { y: q.y } : await fail(q, cur.u); show(`<p class="lab">Tap a move to hear what happens</p><div class="four" style="margin-top:0">${L.map((o, i) => `<button type="button" class="tile ${o.u === best ? 'yes' : 'no'}${o === cur ? ' on' : ''}" style="animation:none" data-k="m${i}" aria-pressed="${o === cur}">${o.s}</button>`).join('')}</div><p class="tale short">${x.y}</p><div class="act"><button type="button" class="slab" data-k="n">${done}</button></div>`); replay(q, ok ? q.sol.slice(0, 5) : [cur.u, ...x.l], ok ? 'you' : 'pick'); const k = await press(); if (k === 'n') { reel++; return; } cur = L[+k[1]]; }
}

/* ---------- tales: each land opens one and holds the ending back ---------- */
async function travel(id) { const set = TALES[id].set || id; if (stage.land() === set) return; const f = $('#fold'); f.classList.add('on'); await wait(330); stage.setLand(set); await wait(120); f.classList.remove('on'); }
async function tell(id, part, last) {
  const t = TALES[id], B = part === 'end' ? t.end.concat(`<i>${t.note}</i>`) : t.open; G && (G.ask = false); hide(); top.classList.remove('on'); hush(); stage.king.lean(0); await travel(id); stage.go('tale', part === 'end' ? 1300 : 1700); await wait(500);
  for (let i = 0; i < B.length; i++) {
    if (!i) { say(part === 'end' ? `<h2 class="sm">How it ended</h2><p class="sub">${t.title}</p>` : `<h2>${t.land}</h2><p class="sub"><b>${t.title}</b><br>${t.at}</p>`); Snd.drum(0, .35); Snd.drum(.22, .2); } if (i === B.length - 1) stage.king.nod(); else stage.king.lean(i ? .5 : 0, 900);
    show(`<p class="tale" style="--i:${i}">${B[i]}</p><div class="beats" aria-hidden="true">${B.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div><button type="button" class="slab" style="${i ? 'animation:none' : ''}" data-k="n">${i < B.length - 1 ? 'Go on' : last}</button>${i < B.length - 1 ? '<button type="button" class="plain" data-k="s">Skip the story</button>' : ''}`); if (await press() === 's') break;
  }
  M.tales[id] = Math.max(M.tales[id] || 0, part === 'end' ? 2 : 1); save(); stage.king.lean(0); hush(); hide();
}
async function chapter(n) {
  if (n in G.told) return; G.told[n] = 1; const id = G.path[n]; if (M.tales[id] === 2) { hide(); hush(); await travel(id); stage.go('tale', 1400); say(`<h2>${TALES[id].land}</h2><p class="sub"><b>${TALES[id].title}</b><br>You know how this one ends.</p>`); Snd.drum(0, .35); await wait(2300); return; }
  await tell(id, 'open', 'Play for the ending');
}
async function shelf() {
  for (; ;) {
    const n = ORDER.filter(k => M.tales[k] === 2).length; hush(); stage.go('tale', 1400); say(`<h2 class="sm">Tales</h2><p class="sub">${n} of ${ORDER.length} endings heard</p>`);
    show(`<div class="shelf">${ORDER.map(k => { const t = TALES[k], v = M.tales[k] || 0; return `<button type="button" data-k="${k}"${v ? '' : ' disabled'}><b>${t.land}</b><span>${v ? t.title : 'Not told yet'}</span><small>${v === 2 ? 'Read' : v ? 'Ending locked' : ''}</small></button>`; }).join('')}</div><button type="button" class="slab" data-k="x">Back</button>`); tray.querySelector('.shelf').scrollTop = 0;
    const k = await press(); if (k === 'x') return; const v = M.tales[k]; await tell(k, 'open', v === 2 ? 'And then?' : 'Win it to hear the ending'); if (v === 2) await tell(k, 'end', 'Back to the shelf');
  }
}

/* ---------- arriving ---------- */
async function home() {
  G = null; reel++; top.classList.remove('on'); stage.setLand('india'); stage.rain(false); stage.setLevel(0); stage.king.lean(0); const d = pick(Q.mid.filter(q => side(q) === 'w')); stage.setPosition(d.fen, 'w', false); stage.go('far', 1600);
  say('<h1><span>One</span><span>Grain</span></h1>');
  show(`<p class="ask" style="margin-bottom:12px">Sit across from a king. Find the move, and he <b>doubles your rice</b>. Win three squares, and he <b>tells you how the story ends</b>.</p><button type="button" class="slab" data-k="sit">Take your seat</button><div class="links"><button type="button" class="plain" data-k="tales">Tales</button><a class="plain" href="../weigh/">My rating</a><button type="button" class="plain" data-k="snd">${M.snd ? 'Sound is on' : 'Sound is off'}</button></div>`);
  for (; ;) { const k = await press(); if (k === 'snd') { M.snd = !M.snd; save(); Snd.wake(); Snd.drum(); Snd.drum(.2); tray.querySelector('[data-k=snd]').textContent = M.snd ? 'Sound is on' : 'Sound is off'; continue; } if (k === 'tales') { await shelf(); return home(); } return seat(); }
}
async function seat(note) {
  hush(); hide(); Snd.wood(); stage.go('seat', 2100); await wait(1500); const known = M.lvl > 0;
  const modes = () => `<div class="modes"><button type="button" data-k="mid" aria-pressed="${M.mode === 'mid'}">Middlegame<small>Look first, then choose</small></button><button type="button" data-k="puz" aria-pressed="${M.mode === 'puz'}">Puzzles<small>Straight to the move</small></button></div>`;
  let change = !known;
  for (; ;) {
    say(change ? '<h2 class="sm">How strong are you?</h2>' : `<h2 class="sm">The king is waiting.</h2><p class="sub">${M.via === 'weighing' ? 'The ladder is set to your weighing.' : M.via ? `The ladder is set to your ${M.via} rating.` : 'The ladder is set to your level.'}</p>`);
    show(modes() + (note ? `<p class="lab" role="alert">${note}</p>` : '') + (change ? `<button type="button" class="slab" data-k="li">Log in with Lichess</button><form class="who"><input id="cc" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Chess.com username" aria-label="Chess.com username"><button type="button" data-k="cc">Go</button></form><p class="lab">Or just tell the king</p><div class="four three" style="margin:0 0 8px"><button type="button" class="tile" data-k="l1" style="--i:0">New</button><button type="button" class="tile" data-k="l2" style="--i:1">Club</button><button type="button" class="tile" data-k="l3" style="--i:2">Strong</button></div>` : '<button type="button" class="slab" data-k="go">Start with one grain</button><button type="button" class="plain" data-k="ch">Change my level</button>'));
    const f = tray.querySelector('form'); if (f) f.onsubmit = e => { e.preventDefault(); tray.querySelector('[data-k=cc]').click(); }; const k = await press(); note = '';
    if (k === 'mid' || k === 'puz') { M.mode = k; save(); continue; } if (k === 'ch') { change = true; continue; }
    if (k === 'li') { try { await login(); } catch (e) { note = "Couldn't reach Lichess. Try again, or pick a level."; } continue; }
    if (k === 'cc') { const u = $('#cc').value.trim(); if (!u) { note = 'Type your Chess.com username first.'; continue; } try { await chesscom(u); } catch (e) { note = e.message === 'none' ? 'No rapid or blitz rating there yet. Pick a level.' : "Couldn't find that player. Check the spelling."; continue; } return play(); }
    if (k[0] === 'l') { M.lvl = { l1: 800, l2: 1350, l3: 1850 }[k]; M.via = ''; save(); } return play();
  }
}

/* ---------- ratings: rapid first, then blitz ---------- */
const HERE = location.origin + location.pathname, CID = 'one-grain.' + location.hostname, b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const clamp = r => Math.max(650, Math.min(2200, Math.round(r)));
async function login() { const v = b64(crypto.getRandomValues(new Uint8Array(48))), st = b64(crypto.getRandomValues(new Uint8Array(12))), ch = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))); sessionStorage.setItem('grain-pkce', JSON.stringify({ v, st })); location.href = 'https://lichess.org/oauth?' + new URLSearchParams({ response_type: 'code', client_id: CID, redirect_uri: HERE, code_challenge_method: 'S256', code_challenge: ch, state: st }); await new Promise(() => { }); }
async function back() {
  const p = new URLSearchParams(location.search); if (!p.has('code') && !p.has('error')) return null; history.replaceState(null, '', HERE); let k = null; try { k = JSON.parse(sessionStorage.getItem('grain-pkce')); sessionStorage.removeItem('grain-pkce'); } catch (e) { }
  if (p.has('error') || !k || k.st !== p.get('state')) return 'Lichess login was cancelled. Try again, or pick a level.';
  try {
    const t = await fetch('https://lichess.org/api/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: p.get('code'), code_verifier: k.v, redirect_uri: HERE, client_id: CID }) }).then(r => r.ok ? r.json() : Promise.reject()), H = { headers: { Authorization: 'Bearer ' + t.access_token } };
    const a = await fetch('https://lichess.org/api/account', H).then(r => r.ok ? r.json() : Promise.reject()); fetch('https://lichess.org/api/token', { method: 'DELETE', ...H }).catch(() => { }); // one look at the rating, then the key is thrown away
    const f = a.perfs || {}, g = f.rapid && f.rapid.games ? ['rapid', f.rapid.rating] : f.blitz && f.blitz.games ? ['blitz', f.blitz.rating] : null; if (!g) return 'No rapid or blitz games there yet. Pick a level.'; M.lvl = clamp(g[1]); M.via = 'Lichess ' + g[0]; save(); return '';
  } catch (e) { return "Lichess didn't answer. Try again, or pick a level."; }
}
async function chesscom(u) { const r = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(u.toLowerCase())}/stats`); if (!r.ok) throw new Error('404'); const s = await r.json(), g = s.chess_rapid && s.chess_rapid.last ? ['rapid', s.chess_rapid.last.rating] : s.chess_blitz && s.chess_blitz.last ? ['blitz', s.chess_blitz.last.rating] : null; if (!g) throw new Error('none'); M.lvl = clamp(g[1] + Math.max(60, Math.min(300, 300 - (g[1] - 800) * .17))); M.via = 'Chess.com ' + g[0]; save(); } // Lichess numbers run higher

/* ---------- a game ---------- */
const LIFE = { ghost: ['Ghost', 'See what the real player did here. Trust them?', '<path d="M5 21V10a7 7 0 0114 0v11l-3-2-2 2-2-2-2 2-2-2z"/><path d="M9.500 10v.5M14.500 10v.5"/>'], swap: ['Swap', "Walk round to the king's chair and see what he would play.", '<path d="M4 8h14l-4-4M20 16H6l4 4"/>'], whisper: ['Whisper', 'One piece glows. It may be the one that moves, or the one that falls.', '<path d="M4 10v4h4l5 4V6L8 10zM17 9c1.300 1.800 1.300 4.200 0 6"/>'], halve: ['Halve', 'Drop one square, and two wrong moves disappear.', '<path d="M12 3v18M5 8v8M19 8v8"/>'] };
const QUIP = ['Hmm. Again.', 'Lucky.', 'Pour it.', 'You were counting.', 'My poor storehouse.', 'Who taught you?', 'One more. Surely not.', 'The cook will be upset.'];
async function play() {
  Snd.wake(); const now = new Date().toDateString(); if (M.day !== now) { M.day = now; M.today = 0; } M.today++; M.games++; save();
  const rest = ORDER.slice(1), fresh = shuffle(rest.filter(k => M.tales[k] !== 2)), old = shuffle(rest.filter(k => M.tales[k] === 2)), four = fresh.concat(old).slice(0, 4).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  G = { r: 1, used: new Set(), life: { ghost: 1, swap: 1, whisper: 1, halve: 1 }, over: false, ask: false, path: ['india', ...four], told: {}, ended: {} }; shown = 0; reel++; stage.setLevel(0); hide(); await chapter(0); stage.go('seat', 900);
  if (!M.met) { M.met = true; save(); for (const [a, b] of [['Your turn.', 'Every square you win, I double your rice.'], ['One mistake,', 'and it pours away. Unless you leave in time.']]) { say(`<h2>${a}</h2><p class="sub">${b}</p>`); stage.king.nod(); Snd.drum(0, .3); await wait(2300); } }
  for (; G.r <= LAST; G.r++) { const c = Math.floor((G.r - 1) / 3); await chapter(c); if (G.r >= 9) more(); const res = await rung(); if (res !== 'won') return; const e = Math.floor((G.r - 1) / 3); if (G.r % 3 === 0 && !G.ended[e]) { G.ended[e] = 1; if (M.tales[G.path[e]] !== 2) await tell(G.path[e], 'end', G.r === LAST ? 'Count my rice' : 'Travel on'); } if (G.r === LAST) return finish('all'); if (SAFE.includes(G.r)) await sideBet(); }
}
async function rung() {
  const r = G.r, q = G.q = draw(r, M.mode === 'mid' ? Q.mid : Q.puz, G.used); M.seen = [q.id].concat(M.seen.filter(z => z !== q.id)).slice(0, 220); save(); G.ask = false; hide(); top.classList.remove('on'); stage.king.lean(0);
  if (stage.view() !== 'seat') stage.go('seat', 1200); say(`<h2>${fmt(grains(r))}</h2><p class="sub">${word(grains(r)) === 'grain' ? 'grain' : 'grains'}, on square ${SQ[r - 1]}. ${LIKE[r - 1]}${SAFE.includes(r) ? ' <b>Safe once you have it.</b>' : r === FREE ? ' <b>No more options. You play the move.</b>' : ''}</p>`); Snd.drum(0, .35); stage.setPosition(q.prev, side(q)); await wait(r < 3 ? 2300 : 2000);
  hush(); G.ask = true; drawTop(); show(`<p class="ask">You're <b>${side(q) === 'w' ? 'White' : 'Black'}</b>. Watch his last move.</p>`); stage.go('think', 1300); await wait(1500); await stage.move(q.last, q.fen); Snd.wood(); await wait(450);
  G.opts = shuffle([{ u: q.sol[0], s: q.bs }, ...q.w.map(w => ({ u: w.u, s: w.s, w }))]); G.free = r >= FREE; G.struck = new Set();
  if (M.mode === 'mid') await see(q); const u = await choose(q); if (u === 'left') return 'left'; return reveal(q, u);
}

/* Look first: a clean look earns help with the move */
async function see(q) {
  const kinds = []; if (q.thr && q.thr.big) kinds.push('thr', 'thr'); if (q.loose.length && q.loose.length < 9) kinds.push('loose'); if (q.ck.length) kinds.push('ck'); if (q.cp >= 170 || q.cp <= -110 || Math.abs(q.cp) <= 45) kinds.push('ev'); if (!kinds.length) return; let k = pick(kinds); if (k === G.lastKind && new Set(kinds).size > 1) k = pick(kinds.filter(z => z !== k)); G.lastKind = k; let ok, text;
  if (k === 'ev') { show('<p class="ask">First, look. <b>Who is better?</b></p><div class="four three"><button type="button" class="tile" data-k="1" style="--i:0">Me</button><button type="button" class="tile" data-k="0" style="--i:1">Even</button><button type="button" class="tile" data-k="-1" style="--i:2">Him</button></div>'); const a = +await press(), t = q.cp >= 170 ? 1 : q.cp <= -110 ? -1 : 0; ok = a === t; text = t === 1 ? 'You are, with the right move.' : t === 0 ? "It's level, with the right move." : 'He is. You are fighting back.'; }
  else {
    show(`<p class="ask">First, look. ${k === 'thr' ? `If you did nothing, <b>which square would he hit?</b>` : k === 'loose' ? 'Tap <b>any piece or pawn with no defender</b>.' : 'Tap <b>a piece of yours that can give check</b>.'}</p>`);
    const s = await new Promise(res => { stage.onSquare = s => { if (k !== 'thr' && !stage.code(s)) return; stage.onSquare = null; res(s); }; }), good = k === 'thr' ? [q.thr.u.slice(2, 4)] : k === 'loose' ? q.loose : [...new Set(q.ck.map(c => c.slice(0, 2)))]; ok = good.includes(s); stage.mark(ok ? 'good' : 'bad', [s]); if (ok) stage.hop(s); else { stage.wob(s); await wait(350); stage.mark('good', good); }
    if (k === 'thr') { stage.arrow([{ u: q.thr.u, k: 'them' }]); text = `He wants ${q.thr.s}.`; } else if (k === 'ck') { stage.arrow(q.ck.slice(0, 4).map(u => ({ u, k: 'you' }))); text = ok ? 'A check is always worth a look.' : 'These could give check.'; } else text = ok ? 'Nobody guards it.' : 'These had no defender.';
  }
  if (ok) { Snd.t(660, .12, 'triangle', .14); Snd.t(990, .2, 'triangle', .12, .09); } else Snd.t(150, .2, 'triangle', .25); buzz(ok ? 12 : 30);
  let gift = ''; if (ok) { G.sharp = (G.sharp || 0) + 1; if (G.free) gift = ' Three pieces will glow. One of them moves.'; else { const w = pick(G.opts.filter(o => o.w)); G.struck.add(w.u); gift = `</p><p class="tale short">Cross out <b>${w.s}</b>. ${w.w.y}`; } }
  show(`<p class="ask"><b>${ok ? 'Good eyes.' : 'Not this time.'}</b> ${text}${gift}</p><div class="act" style="margin-top:12px"><button type="button" class="slab" data-k="n">Now the move</button></div>`); await press(); ['good', 'bad'].forEach(z => stage.mark(z)); stage.arrow(); if (ok && G.free) glow(q);
}
function glow(q) { const f = [...new Set([q.sol[0], ...q.w.map(w => w.u), ...legal(q.fen)].map(u => u.slice(0, 2)))].slice(0, 3); stage.mark('hint', f); }

/* Then choose. Holding the button is the point of no return. */
function choose(q, idle) {
  return new Promise(res => {
    let sel = null, done = false; const leg = legal(q.fen), fin = u => { if (done) return; done = true; stage.onSquare = stage.onDrop = null; G.leave = null; stage.ghost(); stage.arrow(); ['sel', 'dot', 'hint', 'good'].forEach(k => stage.mark(k)); tray.onclick = null; res(u); };
    const line = G.free ? 'Find the move and <b>play it on the board</b>.' : idle ? 'The rice is yours. <b>What would you have played?</b>' : `${side(q) === 'w' ? 'White' : 'Black'} to move. <b>What do you play?</b>`;
    const paint = (msg = line) => {
      const nm = sel && san(q.fen, sel); show(`<p class="ask">${msg}</p>${G.free ? '<div style="height:12px"></div>' : `<div class="four">${G.opts.map((o, i) => `<button type="button" class="tile${o.u === sel ? ' on' : sel ? ' dim' : ''}${G.struck.has(o.u) ? ' gone' : ''}" style="--i:${i}${G.dealt ? ';animation:none' : ''}" data-o="${o.u}" aria-pressed="${o.u === sel}"${G.struck.has(o.u) ? ' disabled' : ''}>${o.s}</button>`).join('')}</div>`}<div class="act">${sel ? `<button type="button" class="slab hold" id="lock"><i class="fill"></i><span>Hold to ${idle ? 'try' : 'lock'} ${nm}</span></button>` : idle ? '<button type="button" class="slab pale" data-skip="1">Skip it</button>' : `<div class="life">${Object.entries(LIFE).map(([k, l]) => `<button type="button" data-l="${k}"${G.life[k] && !(k === 'halve' && G.r < 2) ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true">${l[2]}</svg>${l[0]}${G.life[k] > 1 ? `<em>×${G.life[k]}</em>` : ''}</button>`).join('')}</div>`}</div>`); G.dealt = true; const b = $('#lock'); if (b) hold(b, () => fin(sel));
    };
    const choose1 = u => { sel = sel === u ? null : u; Snd.tap(2); stage.mark('sel'); stage.mark('dot'); stage.ghost(sel); stage.arrow(sel ? [{ u: sel, k: 'pick' }] : []); paint(); };
    G.dealt = false; paint();
    let from = null; stage.onSquare = s => { if (!G.free) return false; if (from && leg.includes(from + s)) { const u = from + s; from = null; sel = null; choose1(u); return false; } const c = stage.code(s), own = c && c[0] === side(q) && leg.some(u => u.startsWith(s)); from = own ? s : null; if (own && sel) { sel = null; stage.ghost(); stage.arrow(); paint(); } stage.mark('sel', own ? [s] : []); stage.mark('dot', own ? [...new Set(leg.filter(u => u.startsWith(s)).map(u => u.slice(2, 4)))] : []); return own; }; stage.onDrop = (a, b) => { if (b && leg.includes(a + b)) { from = null; sel = null; choose1(a + b); } };
    tray.onclick = async e => { const o = e.target.closest('[data-o]'), l = e.target.closest('[data-l]'); if (e.target.closest('[data-skip]')) return fin(null); if (o && !o.disabled) return choose1(o.dataset.o); if (l && !l.disabled) { const keep = tray.onclick, k = l.dataset.l; show(`<p class="ask"><b>${LIFE[k][0]}.</b> ${LIFE[k][1]}</p><div class="pair" style="margin-top:14px"><button type="button" class="slab" data-k="y">Use it</button><button type="button" class="slab ink" data-k="n">Keep it</button></div>`); const a = await press(); tray.onclick = keep; if (a === 'y') { G.life[k]--; paint(await useLife(k, q)); } else paint(); } };
    G.leave = idle ? null : async () => { const keep = tray.onclick; const n = grains(G.r - 1); show(`<p class="ask">Leave with <b>${fmt(n)} ${word(n)}</b>? The king stops doubling.</p><div class="pair" style="margin-top:14px"><button type="button" class="slab" data-k="y">Take the rice</button><button type="button" class="slab ink" data-k="n">Keep playing</button></div>`); const a = await press(); tray.onclick = keep; if (a === 'n') return paint(); fin('left'); walk(q); };
  });
}
function hold(b, ok) {
  const need = CALM ? 350 : 950, fill = b.querySelector('.fill'); let t0 = 0, raf = 0, beat = 0; const stop = () => { if (!t0) return; t0 = 0; cancelAnimationFrame(raf); fill.style.transition = 'transform .25s'; fill.style.transform = 'scaleX(0)'; stage.king.lean(0, 400); };
  const run = n => { if (!t0) return; const k = Math.min(1, (n - t0) / need); fill.style.transform = `scaleX(${k})`; if (n - beat > 330 - k * 130) { beat = n; Snd.heart(); buzz(10); } if (k >= 1) { t0 = 0; buzz(40); Snd.drum(0, .6); ok(); } else raf = requestAnimationFrame(run); }, startIt = () => { if (t0) return; t0 = performance.now(); fill.style.transition = 'none'; stage.king.lean(1, need); raf = requestAnimationFrame(run); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (z) { } startIt(); }); b.addEventListener('pointerup', stop); b.addEventListener('pointercancel', stop); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); startIt(); } }); b.addEventListener('keyup', stop);
}
async function useLife(k, q) {
  Snd.t(500, .3, 'sine', .15, 0, 900);
  if (k === 'ghost') { if (!q.gm) return 'The game ended here. <b>The ghost has nothing to say.</b>'; stage.arrow([{ u: q.gm, k: 'pick' }]); return `In the real game, they played <b>${q.gs}</b>. Trust them?`; }
  if (k === 'whisper') { const t = q.sol[0].slice(2, 4), f = q.sol[0].slice(0, 2), s = stage.code(t) && Math.random() < .5 ? t : f; stage.mark('hint', [s]); stage.hop(s); return `<b>This ${NAME[stage.code(s)[1]]}</b> matters. It may move, or it may fall.`; }
  if (k === 'swap') { hide(); say(''); await stage.go('swap', 1700); if (q.thr) { stage.arrow([{ u: q.thr.u, k: 'them' }]); show(`<p class="ask">From his chair. If you pass, he plays <b>${q.thr.s}</b>.</p><div style="margin-top:12px"><button type="button" class="slab" data-k="b">Back to my seat</button></div>`); } else show('<p class="ask">You are in <b>check</b>. That is all he sees.</p><div style="margin-top:12px"><button type="button" class="slab" data-k="b">Back to my seat</button></div>'); const kp = tray.onclick; await press(); tray.onclick = kp; stage.arrow(); stage.go('think', 1500); return q.thr ? `He wants <b>${q.thr.s}</b>. What do you play?` : undefined; }
  G.r--; money(grains(G.r - 1)); stage.riceTo(lvl(G.r - 1), 900); drawTop(); if (G.free) { G.free = false; G.dealt = false; return 'One square down. <b>The four moves are back.</b>'; } const w = shuffle(G.opts.filter(o => o.w && !G.struck.has(o.u))); const cut = w.slice(0, Math.max(1, w.length - 1)); cut.forEach(o => G.struck.add(o.u));
  show(`<p class="ask">${cut.length > 1 ? 'Two wrong moves are' : 'One wrong move is'} gone.</p>${cut.map(o => `<p class="tale short"><b>${o.s}</b> ${o.w.y}</p>`).join('')}<div class="act"><button type="button" class="slab" data-k="b">Back to the board</button></div>`); const kq = tray.onclick; await press(); tray.onclick = kq; return 'One square down. <b>What do you play?</b>';
}

/* The wait is the best part, so it grows with the stakes. */
async function reveal(q, u) {
  const r = G.r, ok = right(q, u), t = 700 + r * 130; G.ask = false; hide(); top.classList.remove('on'); stage.king.look(0, -1); stage.king.lean(1, 900); await stage.go('duel', 1250); say(`<h2 class="sm">${san(q.fen, u)}.</h2><p class="sub">${pick(['Are you sure?', 'He looks at the board.', 'He says nothing.', 'He strokes his moustache.'])}</p>`, 'beat'); sky.style.setProperty('--bt', Math.max(.55, 1 - r * .03) + 's');
  const until = performance.now() + t; while (performance.now() < until) { Snd.heart(); buzz(8); await wait(Math.max(420, 900 - r * 32)); } hush(); await stage.move(u, after(q.fen, u), { ms: 900, slam: true }); Snd.wood(); Snd.drum(0, .7); buzz(ok ? 25 : 80); await wait(220);
  if (ok) return won(q, u); return lost(q, u);
}
async function won(q, u) {
  const r = G.r, n = grains(r); stage.king.look(0, 0); stage.king.lean(-.7, 500); stage.king.nod(); say(`<h2>${r === LAST ? 'Everything.' : pick(['Yes.', 'Yes!', 'Correct.'])}</h2>`); Snd.win(r); await wait(650);
  stage.go('rice', 1500); stage.pour([1, 8, 70, 170, 300, 400, 480, 540][r - 1] || 620, r < 3 ? .5 : 1.5); Snd.rice(r < 3 ? .5 : 2.2); stage.riceTo(lvl(r), 2100); await wait(500); shown = grains(r - 1);
  say(`<h2 id="cnt"></h2><p class="sub">${LIKE[r - 1]}</p>`); const el = $('#cnt'), a = Math.max(.5, grains(r - 1)); await stage.tw(1700, k => { el.innerHTML = fmt(k >= 1 ? n : Math.exp(Math.log(a) + (Math.log(n) - Math.log(a)) * k)); }); shown = n; if (r > M.best) { M.best = r; save(); } if (r === LAST) return 'won'; await wait(250); const safe = SAFE.includes(r);
  show(`<p class="ask"><b>${q.bs}</b></p><p class="tale short">${q.y}</p><div class="act"><button type="button" class="slab" data-k="n">Double it</button></div><button type="button" class="plain" data-k="o">Why not the others?</button>${safe ? '<p class="lab" style="margin:8px 0 0"><b>This rice is safe now.</b> Nobody can pour it away.</p>' : r % 3 === 2 ? `<p class="lab" style="margin:8px 0 0">“${pick(QUIP)}”</p>` : ''}`); if (await press() === 'o') { hush(); await others(q, null, 'Double it'); G.ask = false; } return 'won';
}
async function lost(q, u) {
  const r = G.r, keep = safeOf(r - 1), had = grains(r - 1); G.over = true; stage.king.look(0, 0); stage.king.lean(.4); Snd.lose(); say(`<h2>No.</h2>`); await wait(800); stage.go('rice', 1100); await wait(600);
  if (r - 1 > keep) { stage.burst(460); Snd.rice(1.6, .22); stage.riceTo(lvl(keep), 1300); say('<h2 id="cnt"></h2>'); const el = $('#cnt'), n = grains(keep); await stage.tw(1500, k => { el.innerHTML = fmt(k >= 1 ? n : Math.exp(Math.log(had) * (1 - k) + Math.log(Math.max(1, n)) * k)); }); } await wait(500);
  await explain(q, u); finish('lost', keep); return 'lost';
}
/* First what your move ran into, acted out. Then the four moves to compare. */
async function explain(q, u) {
  hush(); const x = await fail(q, u); stage.setPosition(q.fen, side(q), false); G.ask = true; show('<p class="ask">Look again.</p>'); await stage.go('think', 1300); show(`<p class="ask"><b>${san(q.fen, u)}</b></p><p class="tale short">${x.y}</p><div class="act"><button type="button" class="slab" data-k="n">Show me the move</button></div>`); replay(q, [u, ...x.l]); await press(); reel++; await wait(120); await others(q, u, 'Count my rice');
}
async function walk(q) {
  G.over = true; const n = G.r - 1; drawTop(); G.free = false; stage.arrow(); const u = await choose(q, true); let msg = ''; if (u) { const ok = right(q, u); await stage.move(u, after(q.fen, u), { ms: 700, slam: true }); Snd.drum(); msg = ok ? `You had it. ${q.y}` : 'Good call. That was wrong, and you kept your rice.'; show(`<p class="ask"><b>${ok ? 'Yes.' : 'No.'}</b> ${msg}</p><div class="act" style="margin-top:12px"><button type="button" class="slab" data-k="n">${ok ? 'Count my rice' : 'Show me the move'}</button></div>`); await press(); if (!ok) await explain(q, u); } finish('walk', n);
}
async function finish(how, keep = LAST) {
  G.over = true; G.ask = false; const n = grains(keep), cut = Object.keys(G.told).map(c => G.path[c]).filter(k => M.tales[k] === 1).pop(); reel++; M.total += n; save(); hide(); top.classList.remove('on'); stage.king.lean(0); if (how === 'all') { stage.rain(true); Snd.win(4); } stage.go(keep >= 6 ? 'land' : 'tale', 2400); stage.riceTo(lvl(keep), 1200); await wait(900);
  say(`<h2>${n ? fmt(n) : 'Nothing.'}</h2><p class="sub">${n ? `${word(n)}. ${LIKE[keep - 1]}` : 'Not even the first grain. The king is very pleased.'}</p>`); if (how === 'all') { await wait(2200); stage.tw(4000, () => { }).then(() => stage.rain(false)); }
  const tired = M.today >= 3; show(`${how === 'all' ? '<p class="ask" style="margin-bottom:10px"><b>All 64 squares.</b> The king has no rice left on Earth.</p>' : ''}<div class="tot" style="border:0"><span>Your storehouse</span><b>${fmt(M.total)}</b></div><div class="tot"><span>Furthest square</span><b>${M.best ? SQ[M.best - 1] : 0} of 64</b></div>${cut ? `<p class="tale short">${TALES[cut].land}'s story stops here, before the ending. Win its third square to hear it.</p>` : ''}${tired ? '<p class="why" style="margin:8px 0 12px">That\'s three games today. Your rice will keep until tomorrow.</p>' : ''}<div class="pair" style="margin-top:8px"><button type="button" class="slab${tired ? ' ink' : ''}" data-k="a">Play again</button><button type="button" class="slab ${tired ? '' : 'ink'}" data-k="h">Leave the table</button></div>`);
  const k = await press(); stage.rain(false); if (k === 'h') return home(); hush(); stage.setLevel(0); return play();
}

/* The king's side bet: judge one position, for a lifeline */
async function sideBet() {
  const have = Object.values(G.life).reduce((a, b) => a + b, 0); if (!have) return; const pool = Q.mid.filter(q => !G.used.has(q.id) && (q.cp >= 220 || q.cp <= -110 || Math.abs(q.cp) <= 45)); if (!pool.length) return; hide(); stage.king.lean(.8); await stage.go('seat', 1200); say('<h2 class="sm">A side bet?</h2><p class="sub">Judge one position. Right, and you gain a lifeline. Wrong, and I take one.</p>'); show('<div class="pair"><button type="button" class="slab" data-k="y">I\'ll bet</button><button type="button" class="slab ink" data-k="n">No, thank you</button></div>'); if (await press() === 'n') { stage.king.lean(0); return; }
  const band = pick([1, 0, -1]), cls = q => q.cp >= 220 ? 1 : q.cp <= -110 ? -1 : 0, q = pick(pool.filter(z => cls(z) === band).length ? pool.filter(z => cls(z) === band) : pool); G.used.add(q.id); hush(); stage.setPosition(q.fen, side(q)); G.ask = true; show(`<p class="ask">You're <b>${side(q) === 'w' ? 'White' : 'Black'}</b>, and it's your move. <b>Who is better?</b></p><div class="four three"><button type="button" class="tile" data-k="1" style="--i:0">Me</button><button type="button" class="tile" data-k="0" style="--i:1">Even</button><button type="button" class="tile" data-k="-1" style="--i:2">Him</button></div>`); stage.go('think', 1400);
  const a = +await press(), t = cls(q), ok = a === t, ks = Object.keys(LIFE), k = ok ? pick(ks) : pick(ks.filter(z => G.life[z])); G.life[k] += ok ? 1 : -1; if (ok) Snd.win(1); else Snd.lose(); stage.arrow([{ u: q.sol[0], k: 'you' }]); show(`<p class="ask"><b>${ok ? 'Right.' : 'No.'}</b> ${t === 1 ? `You are, because of ${q.bs}.` : t === 0 ? `Level, if you find ${q.bs}.` : `He is, even after ${q.bs}.`} ${q.y}</p><p class="ask" style="margin-top:8px">${ok ? `You gain <b>${LIFE[k][0]}</b>.` : `I'll take <b>${LIFE[k][0]}</b>.`}</p><div class="act" style="margin-top:12px"><button type="button" class="slab" data-k="n">Back to the ladder</button></div>`); await press(); stage.arrow(); G.ask = false;
}

addEventListener('resize', fit); addEventListener('pointerdown', () => Snd.wake(), { passive: true }); document.addEventListener('gesturestart', e => e.preventDefault());
window.__grain = { stage, tell, others, Q, get G() { return G; }, M };
(async () => { const b = await back(); if (b === null) return home(); stage.setPosition(Q.mid[0].fen, side(Q.mid[0]), false); return seat(b); })();
