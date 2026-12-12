/* =====================================================================
   The Coach's Corner: drills from real Lichess London / Petrov games.
   Every position in coach-data.js was analysed offline by Stockfish:
   top 5 at depth 17, every legal move at depth 9, plus a null-move
   threat search. So no engine runs here: verdicts are instant.

   One drill = READ (who's better, why) → SCAN (are they threatening
   something?) → MOVE (top-5 check, hint + second try) → DEBRIEF.
   The notebook (localStorage) remembers how you read and move, and
   the coach builds the next set around your weak spots.
   ===================================================================== */
import { Chess } from './vendor/chess.js';

const D = window.COACH_DRILLS || [];
const BY = Object.fromEntries(D.map(d => [d.id, d]));
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- theme ---------- */
(function theme() {
  const b = $('#themebtn'); if (!b) return;
  const light = () => document.documentElement.getAttribute('data-theme') !== 'dark';
  const paint = () => { b.textContent = light() ? '☀️ Light' : '🌙 Dark'; };
  paint();
  b.addEventListener('click', () => { const t = light() ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('dml-theme', t); } catch (e) { } paint(); });
})();

/* ---------- notebook (per device) ---------- */
const KEY = 'dml-coach-v1';
function blankNB() { return { v: 1, att: {}, review: [], sessions: 0 }; }
let NB = (() => { try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) return x; } catch (e) { } return blankNB(); })();
function saveNB() { try { localStorage.setItem(KEY, JSON.stringify(NB)); } catch (e) { } }

/* ---------- evaluation bands (from your side) ---------- */
const BANDS = [
  { l: "They're winning", s: '≤ −2.2' }, { l: "They're better", s: '−0.7…−2.2' }, { l: 'Equal', s: '±0.7' },
  { l: "I'm better", s: '+0.7…+2.2' }, { l: "I'm winning", s: '≥ +2.2' }];
const band = cp => cp <= -220 ? 0 : cp < -70 ? 1 : cp <= 70 ? 2 : cp < 220 ? 3 : 4;
const BAND_CP = [-400, -145, 0, 145, 400];
const meterPos = cp => 50 + 50 * (2 / (1 + Math.exp(-cp / 230)) - 1);
const fmt = cp => (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1);
const PH = { opening: 'Opening', middlegame: 'Middlegame', endgame: 'Endgame' };
const KIND = { london: 'London', petrov: 'Petrov' };
const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/* ---------- small chess helpers ---------- */
const toMove = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
function legalUci(fen) { return new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')); }
function sanOf(fen, u) { try { return new Chess(fen).move(toMove(u)).san; } catch (e) { return u; } }
function fenAfter(fen, u) { const c = new Chess(fen); c.move(toMove(u)); return c.fen(); }
function moveInfo(fen, u) {
  const c = new Chess(fen); const p = c.get(u.slice(0, 2)); let m; try { m = c.move(toMove(u)); } catch (e) { return {}; }
  return { piece: p && p.type, cap: m.captured, chk: /[+#]/.test(m.san), castle: /O-O/.test(m.san), promo: !!m.promotion, to: m.to, from: m.from, san: m.san };
}
function lineText(fen, sans, max = 8) {
  const parts = fen.split(' '); let n = +parts[5], w = parts[1] === 'w', out = [];
  sans.slice(0, max).forEach((s, i) => {
    if (w) out.push(n + '.' + s); else out.push(i === 0 ? n + '…' + s : s);
    if (!w) n++; w = !w;
  });
  return out.join(' ');
}
function counts(fen) {
  const c = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const ch of fen.split(' ')[0]) { if (/[pnbrq]/i.test(ch)) { const s = ch === ch.toUpperCase() ? 'w' : 'b'; c[s][ch.toLowerCase()]++; } }
  return c;
}

/* ---------- engine-derived facts about a drill ---------- */
function bestCp(x) { const t = x.top[0]; return t.m ? (t.m > 0 ? 3000 : -3000) : t.cp; }
function cpOf(x, u) {
  const i = x.top.findIndex(t => t.u === u);
  if (i >= 0) return { cp: x.top[i].m ? (x.top[i].m > 0 ? 3000 : -3000) : x.top[i].cp, rank: i + 1 };
  let cp = x.all[u]; const floor = x.top[x.top.length - 1].cp;
  if (cp == null) cp = floor - 150;
  return { cp: Math.min(cp, floor - 1), rank: 0 };
}
function who(x, side) { const m = x.m || {}; return side === 'w' ? `${m.w} (${m.wr})` : `${m.b} (${m.br})`; }
const heroName = x => x.mine ? 'you' : who(x, x.side);
const oppSide = x => x.side === 'w' ? 'b' : 'w';
const colorName = s => s === 'w' ? 'White' : 'Black';

/* What the position is "about" — used both to check your why-chips and to explain the engine's verdict. */
function factors(x) {
  const h = x.f.h, o = x.f.o, out = [];
  const md = h.mat - o.mat;
  if (md !== 0) {
    const c = counts(x.fen), me = c[x.side], th = c[oppSide(x)], bits = [];
    ['q', 'r', 'b', 'n', 'p'].forEach(p => { const d = me[p] - th[p]; if (d) bits.push(`${d > 0 ? '+' : '−'}${Math.abs(d)} ${PIECE[p]}${Math.abs(d) > 1 ? 's' : ''}`); });
    out.push({ k: 'mat', sign: Math.sign(md), w: Math.min(3, Math.abs(md)), t: `Material: you're ${md > 0 ? 'up' : 'down'} ${Math.abs(md)} (${bits.join(', ')}).` });
  }
  const danger = (s, ph) => (3 - Math.min(3, s.ks[0])) + s.ks[1] * 1.2 + s.ks[2] * 0.6 + (ph !== 'endgame' && !s.ks[3] && !s.ks[4] ? 1.5 : 0);
  if (x.ph !== 'endgame') {
    const dh = danger(h, x.ph), dop = danger(o, x.ph), dd = dop - dh;
    if (Math.abs(dd) >= 1.5) {
      const weak = dd > 0 ? o : h, whose = dd > 0 ? 'Their' : 'Your';
      const why = [];
      if (weak.ks[1]) why.push(`${weak.ks[1]} attacker${weak.ks[1] > 1 ? 's' : ''} near it`);
      if (weak.ks[0] < 2) why.push('thin pawn cover');
      if (weak.ks[2] >= 2) why.push('open files around it');
      if (!weak.ks[3] && !weak.ks[4]) why.push("it can't castle any more");
      out.push({ k: 'king', sign: Math.sign(dd), w: Math.min(3, Math.abs(dd) / 1.5), t: `King safety: ${whose.toLowerCase()} king on ${weak.ksq} is the shakier one${why.length ? ' (' + why.join(', ') + ')' : ''}.` });
    }
  }
  const mob = h.mob - o.mob, und = o.undev - h.undev;
  if (Math.abs(mob) >= 9 || (x.ph === 'opening' && Math.abs(und) >= 2)) {
    const s = Math.abs(mob) >= 9 ? Math.sign(mob) : Math.sign(und);
    const bits = [];
    if (Math.abs(mob) >= 9) bits.push(`${s > 0 ? 'your' : 'their'} pieces have ${Math.abs(mob)} more moves available`);
    if (Math.abs(und) >= 2) bits.push(`${und > 0 ? 'they' : 'you'} still have ${Math.max(o.undev, h.undev)} minor pieces at home`);
    out.push({ k: 'act', sign: s, w: 1, t: `Activity: ${bits.join('; ')}.` });
  }
  const ps = (s) => s.pass.length * (x.ph === 'endgame' ? 1.4 : 0.7) - s.iso * 0.4 - s.dbl * 0.3;
  const pd = ps(h) - ps(o);
  if (Math.abs(pd) >= 0.9 || (x.ph === 'endgame' && (h.pass.length || o.pass.length) && h.pass.length !== o.pass.length)) {
    const bits = [];
    if (h.pass.length) bits.push(`your passed pawn${h.pass.length > 1 ? 's' : ''} on ${h.pass.join(', ')}`);
    if (o.pass.length) bits.push(`their passed pawn${o.pass.length > 1 ? 's' : ''} on ${o.pass.join(', ')}`);
    if (h.iso + h.dbl > o.iso + o.dbl) bits.push('your weaker pawn structure (isolated/doubled)');
    if (o.iso + o.dbl > h.iso + h.dbl) bits.push('their weaker pawn structure (isolated/doubled)');
    out.push({ k: 'pawns', sign: Math.sign(pd) || 0, w: 1, t: `Pawns: ${bits.join('; ') || 'structure matters here'}.` });
  }
  const t0 = x.top[0];
  const tac = [];
  if (t0.sw >= 2) tac.push(`the best line wins material for you (about ${t0.sw} point${t0.sw > 1 ? 's' : ''})`);
  if (o.loose.length) tac.push(`their ${o.loose.slice(0, 2).join(' and ')} ${o.loose.length > 1 ? 'are' : 'is'} loose`);
  if (x.thr) tac.push(`they threaten ${x.thr.s}`);
  if (h.loose.length && !x.thr) tac.push(`your ${h.loose.slice(0, 2).join(' and ')} ${h.loose.length > 1 ? 'are' : 'is'} hanging`);
  if (tac.length) out.push({ k: 'tac', sign: (t0.sw >= 2 || o.loose.length) ? 1 : -1, w: 2, t: `Tactics: ${tac.join('; ')}.` });
  return out;
}
const WHY = [
  { k: 'mat', l: '⚖️ Material' }, { k: 'king', l: '👑 King safety' }, { k: 'act', l: '🏃 Activity' },
  { k: 'pawns', l: '♟ Pawns' }, { k: 'tac', l: '⚡ Tactic / threat' }];

/* ---------- the notebook's view of you ---------- */
function stats() {
  const s = { n: 0, ev: { opening: [0, 0], middlegame: [0, 0], endgame: [0, 0] }, bias: [], mv: { opening: [0, 0, 0], middlegame: [0, 0, 0], endgame: [0, 0, 0] },
    kind: { london: [0, 0], petrov: [0, 0] }, scan: [0, 0], scanMissThreat: 0, seen: 0 };
  Object.entries(NB.att).forEach(([id, arr]) => {
    const x = BY[id]; if (!x || !arr.length) return; s.seen++;
    arr.forEach(a => {
      s.n++;
      s.ev[x.ph][1]++; if (a.ev === 0) s.ev[x.ph][0]++;
      if (a.evd != null) s.bias.push(a.evd);
      s.mv[x.ph][2]++; if (a.mv > 0) s.mv[x.ph][1]++; if (a.mv === 1) s.mv[x.ph][0]++;
      s.kind[x.k][1]++; if (a.mv > 0) s.kind[x.k][0]++;
      if (a.sc != null) { s.scan[1]++; if (a.sc) s.scan[0]++; if (!a.sc && x.thr) s.scanMissThreat++; }
    });
  });
  const recent = s.bias.slice(-15);
  s.biasAvg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
  return s;
}
const pct = (a) => a[a.length - 1] ? Math.round(100 * a[0] / a[a.length - 1]) : null;
function tendencies(st) {
  const t = [];
  if (st.bias.length >= 4 && st.biasAvg >= 0.45) t.push({ k: 'opt', t: "You read positions as better for you than they are. Before calling it, ask: what's actually loose on MY side?" });
  if (st.bias.length >= 4 && st.biasAvg <= -0.45) t.push({ k: 'pes', t: "You're harder on your position than the engine is. Trust the material count and your active pieces more." });
  if (st.scan[1] >= 4 && st.scanMissThreat >= 2 && st.scanMissThreat / st.scan[1] > 0.25) t.push({ k: 'scan', t: `You've missed ${st.scanMissThreat} real threats. Make "what does their last move want?" a reflex.` });
  const ph = ['opening', 'middlegame', 'endgame'].map(p => ({ p, a: st.mv[p][2] >= 3 ? st.mv[p][1] / st.mv[p][2] : null })).filter(x => x.a != null).sort((a, b) => a.a - b.a);
  if (ph.length >= 2 && ph[0].a < ph[ph.length - 1].a - 0.2) t.push({ k: 'weak-' + ph[0].p, t: `Your ${ph[0].p} moves (${Math.round(ph[0].a * 100)}% top-5) trail your ${ph[ph.length - 1].p} (${Math.round(ph[ph.length - 1].a * 100)}%). I'll feed you more ${ph[0].p}s.` });
  return t;
}

/* ---------- session building: the coach picks ---------- */
const S = { phase: 'coach', kind: 'both', queue: [], idx: 0, res: [], x: null, step: null, read: null, why: new Set(), tries: 0, firstRank: null, scan: null, lineTimer: null };
function pool() { return D.filter(x => S.kind === 'both' || x.k === S.kind); }
function seenCount(id) { return (NB.att[id] || []).length; }
function lastGood(id) { const a = NB.att[id]; return a && a.length && a[a.length - 1].mv > 0 && a[a.length - 1].ev <= 1; }
function buildSession() {
  const P = pool(); const st = stats(); const N = 10;
  let want;
  if (S.phase !== 'coach') want = { [S.phase]: N };
  else {
    const w = {};
    ['opening', 'middlegame', 'endgame'].forEach(p => {
      const mv = st.mv[p][2] ? st.mv[p][1] / st.mv[p][2] : 0.5, ev = st.ev[p][1] ? st.ev[p][0] / st.ev[p][1] : 0.5;
      w[p] = 0.6 + (1 - mv) + (1 - ev) * 0.7;
    });
    const tot = w.opening + w.middlegame + w.endgame; want = {};
    let left = N;
    ['middlegame', 'endgame', 'opening'].forEach((p, i) => { want[p] = i < 2 ? Math.max(2, Math.round(N * w[p] / tot)) : 0; left -= want[p]; });
    want.opening = Math.max(2, left);
  }
  const chosen = [];
  // spaced review first: drills you missed last time (that match the filters)
  const rev = NB.review.filter(id => BY[id] && P.includes(BY[id]) && (S.phase === 'coach' || BY[id].ph === S.phase)).slice(0, 3);
  rev.forEach(id => { chosen.push({ id, review: true }); if (want[BY[id].ph]) want[BY[id].ph]--; });
  Object.entries(want).forEach(([ph, n]) => {
    const cand = shuffle(P.filter(x => x.ph === ph && !chosen.some(c => c.id === x.id)));
    // unseen first, then ones you got wrong, then the rest
    cand.sort((a, b) => (seenCount(a.id) > 0) - (seenCount(b.id) > 0) || lastGood(a.id) - lastGood(b.id));
    // keep variety of drill types
    const out = [], byT = {};
    for (const x of cand) { if (out.length >= n) break; const k = x.t; if ((byT[k] || 0) >= Math.ceil(n / 2) && cand.length > n * 2) continue; byT[k] = (byT[k] || 0) + 1; out.push({ id: x.id }); }
    chosen.push(...out);
  });
  const reviews = chosen.filter(c => c.review), rest = shuffle(chosen.filter(c => !c.review));
  // interleave: never three of a phase in a row if avoidable
  const ord = [];
  while (rest.length) {
    const prev = ord.slice(-2).map(c => BY[c.id].ph); let i = rest.findIndex(c => !(prev.length === 2 && prev[0] === prev[1] && BY[c.id].ph === prev[0]));
    if (i < 0) i = 0; ord.push(rest.splice(i, 1)[0]);
  }
  reviews.forEach((r, i) => ord.splice(Math.min(ord.length, 1 + i * 3), 0, r));
  S.queue = ord; S.idx = 0; S.res = [];
}

/* ---------- board ---------- */
const board = new window.MiniBoard($('#board'), { orientation: 'w', onMove: u => onMove(u) });

function renderHist(x) {
  let h = '';
  x.hist.forEach((s, i) => {
    const ply = x.h0 + i, n = Math.floor(ply / 2) + 1;
    if (ply % 2 === 0) h += `<span class="no">${n}.</span>`; else if (i === 0) h += `<span class="no">${n}…</span>`;
    h += `<span class="m${i === x.hist.length - 1 ? ' last' : ''}">${esc(s)}</span> `;
  });
  $('#hist').innerHTML = h || '<span class="dim">Starting position</span>';
}
function renderProgress() {
  $('#progress').innerHTML = S.queue.map((c, i) => {
    const r = S.res[i]; const cls = i === S.idx && !r ? 'now' : r ? (r.good ? 'done' : 'miss') : '';
    return `<i class="${cls}"></i>`;
  }).join('');
}

/* ---------- the flow ---------- */
const flow = () => $('#flow');
function say(html, step, av = '🧑‍🏫') {
  const d = document.createElement('div'); d.className = 'coach pop';
  d.innerHTML = `<div class="av">${av}</div><div class="say">${step ? `<span class="step">${step}</span>` : ''}${html}</div>`;
  flow().appendChild(d); return d;
}
function add(html) { const d = document.createElement('div'); d.innerHTML = html; while (d.firstChild) flow().appendChild(d.firstChild); return flow().lastElementChild; }
function scrollFlow() { const el = flow().lastElementChild; if (el && window.innerWidth < 820) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
function ctrl(id, show) { $(id).hidden = !show; }

function startDrill() {
  clearInterval(S.lineTimer);
  if (S.idx >= S.queue.length) return endSession();
  const c = S.queue[S.idx], x = BY[c.id]; S.x = x; S.c = c;
  S.read = null; S.why = new Set(); S.tries = 0; S.firstRank = null; S.scan = null; S.step = 'read';
  board.disable(); board.setOrientation(x.side); board.setMarks([]); board.setArrows([]);
  const lu = x.last; board.setFen(x.fen, lu ? [lu.slice(0, 2), lu.slice(2, 4)] : null);
  renderHist(x); renderProgress();
  $('#chips').innerHTML = `<span class="chip ph-${x.ph}">${PH[x.ph]}</span><span class="chip">${KIND[x.k]} · you're ${colorName(x.side)}</span>` +
    (x.mine ? '<span class="chip review">Your own game</span>' : '') + (c.review ? '<span class="chip review">Review</span>' : '') +
    `<span class="chip">${S.idx + 1} / ${S.queue.length}</span>`;
  const mvNo = Math.floor(x.ply / 2) + 1;
  $('#dTitle').textContent = (x.m && x.m.op) || KIND[x.k];
  $('#dSrc').textContent = `Move ${mvNo} · ${x.sp} · ${x.m ? `${x.m.w} (${x.m.wr}) vs ${x.m.b} (${x.m.br})` : ''}`;
  ['#btnLine', '#btnReset', '#btnNext', '#lnkGame', '#lnkAna'].forEach(i => ctrl(i, false));
  flow().innerHTML = '';
  askRead();
}

function opener(x) {
  const st = stats(), t = tendencies(st), last = x.hist[x.hist.length - 1];
  const bits = [];
  if (S.c.review) bits.push("You've seen this one before and it got away. Fresh eyes.");
  else if (x.mine) bits.push(`This is from <b>your own game</b> against ${esc(x.side === 'w' ? x.m.b : x.m.w)}. Read it like it's someone else's.`);
  if (last) bits.push(`${colorName(oppSide(x))} just played <b>${esc(last)}</b>.`);
  const opt = t.find(z => z.k === 'opt'), pes = t.find(z => z.k === 'pes');
  if (opt && Math.random() < 0.6) bits.push('<i>Reminder: lately you rate positions too kindly. Be strict.</i>');
  else if (pes && Math.random() < 0.6) bits.push("<i>Reminder: lately you've been too gloomy. Count what you actually have.</i>");
  return bits.join(' ');
}

/* STEP 1 — READ */
function askRead() {
  const x = S.x;
  say(`${opener(x)} Before you touch a piece: <b>who's better here, and why?</b>`, 'Step 1 · Read the position');
  const ch = add(`<div class="choices five" id="readBtns">${BANDS.map((b, i) => `<button type="button" data-i="${i}">${b.l}<small>${b.s}</small></button>`).join('')}</div>
    <div class="why" id="whyBtns"><span class="why-l">Because of… (optional, up to 2)</span>${WHY.map(w => `<button type="button" data-k="${w.k}">${w.l}</button>`).join('')}</div>
    <div class="ctrls" style="margin:6px 0"><button type="button" class="main" id="btnRead" disabled>Check my read</button></div>`);
  $('#readBtns').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    S.read = +b.dataset.i; $('#readBtns').querySelectorAll('button').forEach(z => z.classList.toggle('pick', z === b)); $('#btnRead').disabled = false;
  });
  $('#whyBtns').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const k = b.dataset.k;
    if (S.why.has(k)) S.why.delete(k); else { if (S.why.size >= 2) return; S.why.add(k); }
    b.classList.toggle('pick', S.why.has(k));
  });
  $('#btnRead').addEventListener('click', checkRead);
}

function checkRead() {
  const x = S.x, cp = bestCp(x), eb = band(cp), yb = S.read, d = yb - eb;
  $('#readBtns').querySelectorAll('button').forEach(b => { b.disabled = true; const i = +b.dataset.i; if (i === eb) b.classList.add('right'); else if (i === yb) b.classList.add('wrong'); });
  $('#whyBtns').querySelectorAll('button').forEach(b => b.disabled = true);
  $('#btnRead').parentElement.remove();
  S.evScore = d === 0 ? 0 : Math.abs(d) === 1 ? 1 : 2; S.evd = d;
  const fs = factors(x).sort((a, b) => b.w - a.w);
  const keys = new Set(fs.map(f => f.k));
  const hitWhy = [...S.why].filter(k => keys.has(k)), missWhy = [...S.why].filter(k => !keys.has(k));
  const lbl = k => WHY.find(w => w.k === k).l;
  let v;
  if (d === 0) v = `<b>Spot on.</b> Stockfish says ${fmt(cp)} for you: <b>${BANDS[eb].l.replace("I'm", "you're")}</b>.`;
  else if (Math.abs(d) === 1) v = `<b>Close.</b> You said ${BANDS[yb].l.toLowerCase()}; Stockfish says ${fmt(cp)}, which is <b>${BANDS[eb].l.replace("I'm", "you're").toLowerCase()}</b>.`;
  else v = `<b>Not quite.</b> You said ${BANDS[yb].l.toLowerCase()}, but Stockfish says ${fmt(cp)}: <b>${BANDS[eb].l.replace("I'm", "you're").toLowerCase()}</b>. ${d > 0 ? 'You were too optimistic.' : 'You were too pessimistic.'}`;
  add(`<div class="verdict ${d === 0 ? 'win' : Math.abs(d) === 1 ? 'ok' : 'no'}">${v}
    <div class="meter"><span>them</span><span class="bar"><i class="eng" style="left:${meterPos(cp)}%" title="Stockfish"></i><i class="you" style="left:${meterPos(BAND_CP[yb])}%" title="You"></i></span><span>you</span></div>
    <div class="dim" style="font-size:12.5px"><span style="color:var(--ink)">▮</span> Stockfish · <span style="color:var(--teal)">▮</span> your read</div></div>`);
  // explain
  const md = x.f.h.mat - x.f.o.mat;
  let read = fs.length ? `<ul class="read">${fs.slice(0, 4).map(f => `<li data-i="${f.sign > 0 ? '🟢' : f.sign < 0 ? '🔴' : '⚪'}">${esc(f.t)}</li>`).join('')}</ul>` : '<p style="margin:4px 0">Nothing dramatic: material is level, both kings are fine, nobody is hanging anything. Positions like this are about <b>plans</b>, not tactics.</p>';
  let twist = '';
  if (md >= 2 && eb <= 2) twist = `Notice the twist: you're <b>up material</b>, yet it's only ${BANDS[eb].l.toLowerCase().replace("i'm", "you're")}. Something on the board is paying them back. Look at the red lines above.`;
  else if (md <= -2 && eb >= 2) twist = `The twist: you're <b>down material</b> and still ${eb === 2 ? 'level' : 'better'}. That's compensation, and it's real only if you use it now.`;
  else if (md === 0 && Math.abs(cp) >= 150 && x.top[0].sw >= 2) twist = `Material is level <b>for now</b>, but Stockfish's best line wins ${x.top[0].sw} point${x.top[0].sw > 1 ? 's' : ''}. The evaluation already counts a tactic you haven't played yet.`;
  let whyNote = '';
  if (S.why.size) {
    if (hitWhy.length) whyNote += `Your reasons: ${hitWhy.map(lbl).join(' and ')}, ✅ that's really what this position is about. `;
    if (missWhy.length) whyNote += `${missWhy.map(lbl).join(' and ')}: not the big factor here. `;
    const top = fs[0]; if (top && !S.why.has(top.k)) whyNote += `The biggest factor is <b>${lbl(top.k)}</b>.`;
  }
  say(`Here's how I read it:${read}${twist ? `<p style="margin:6px 0 0">${twist}</p>` : ''}${whyNote ? `<p style="margin:6px 0 0">${whyNote}</p>` : ''}`, 'Coach reads it');
  askScan();
}

/* STEP 2 — SCAN */
function askScan() {
  S.step = 'scan';
  say(`Imagine it's <b>their</b> move again. <b>Are they threatening something serious?</b> (Something that would cost you about 1.5 pawns or more if you ignored it.)`, 'Step 2 · Blunder check');
  add(`<div class="choices" style="grid-template-columns:1fr 1fr" id="scanBtns"><button type="button" data-v="1">⚠️ Yes, there's a threat</button><button type="button" data-v="0">🕊 No, I'm free to play</button></div>`);
  $('#scanBtns').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const yes = b.dataset.v === '1', x = S.x, real = !!x.thr; S.scan = yes === real;
    $('#scanBtns').querySelectorAll('button').forEach(z => { z.disabled = true; if ((z.dataset.v === '1') === real) z.classList.add('right'); else z.classList.add('wrong'); });
    if (real) {
      const tu = x.thr.u; board.setArrows([{ u: tu, k: 'b' }]);
      const tSan = x.thr.s;
      say(`${S.scan ? '<b>Right.</b>' : '<b>There is one.</b>'} If you passed, they'd play <b>${esc(tSan)}</b> (red arrow), and that swings about <b>${(x.thr.c / 100).toFixed(1)}</b> pawns their way. Your move has to deal with it, or hit harder.`, null, S.scan ? '✅' : '⚠️');
    } else {
      say(S.scan ? "<b>Correct.</b> No big threat, so you get to choose: improve a piece, start a plan, or strike if something's loose." : "<b>Actually, nothing serious.</b> Their last move doesn't threaten anything big. Being too cautious costs time too: here you're free to play.", null, S.scan ? '✅' : '🕊');
    }
    askMove();
  });
  scrollFlow();
}

/* STEP 3 — MOVE */
function moveBrief() {
  const x = S.x, eb = band(bestCp(x)), d = S.evScore;
  const pre = d === 2 ? "Your read was off, so let me reset the picture first: " : d === 0 ? 'Good read. Now prove it. ' : '';
  let task;
  if (eb === 4) task = "You're <b>winning</b>: look for the most forcing move (checks, captures, threats) or the cleanest way to cash in.";
  else if (eb === 3) task = "You're <b>better</b>: find the move that keeps or grows the edge. No need to rush.";
  else if (eb === 2) task = x.thr ? "It's <b>equal</b>, but there's a threat: find the move that handles it and still does something useful." : "It's <b>equal</b>: find the move that improves your position the most.";
  else if (eb === 1) task = "You're <b>worse</b>: find the most stubborn move. Don't make it easy for them.";
  else task = "You're <b>in trouble</b>: find the move that makes it hardest for them, the best practical chance.";
  return pre + task;
}
function askMove() {
  S.step = 'move';
  say(`${moveBrief()} <b>Your move:</b> tap a piece, then its square.`, 'Step 3 · Find the move');
  board.enable(legalUci(S.x.fen));
  scrollFlow();
}

function hintFor(x) {
  const best = x.top[0], mi = moveInfo(x.fen, best.u);
  const marks = [];
  let t;
  if (S.evScore === 2) {
    const f = factors(x).sort((a, b) => b.w - a.w)[0];
    t = f ? `Start from the real story of the position: ${esc(f.t.split(':')[0].toLowerCase())}. ` : '';
  } else t = '';
  if (mi.chk) t += 'There is a <b>check</b> that works.';
  else if (mi.cap) t += `There is a <b>capture</b> that works: something of theirs on the board can be taken.`;
  else if (x.thr && (best.u.slice(0, 2) === x.thr.u.slice(2, 4) || best.u.slice(2, 4) === x.thr.u.slice(2, 4) || best.u.slice(2, 4) === x.thr.u.slice(0, 2)))
    t += `The best move <b>deals with ${esc(x.thr.s)}</b> directly.`;
  else if (mi.castle) t += 'Your king wants to get safe.';
  else t += `The best move is a <b>${PIECE[mi.piece]}</b> move (highlighted).`;
  if (!mi.castle) marks.push({ sq: best.u.slice(0, 2), cls: 'hint' });
  return { t, marks };
}

function onMove(u) {
  if (S.step !== 'move') return;
  const x = S.x; S.tries++;
  board.disable();
  const r = cpOf(x, u), best = bestCp(x), loss = best - r.cp, san = sanOf(x.fen, u);
  board.setFen(fenAfter(x.fen, u), [u.slice(0, 2), u.slice(2, 4)]);
  if (S.firstRank == null) { S.firstRank = r.rank; S.firstLoss = loss; S.firstU = u; }
  S.lastU = u;
  if (r.rank) {
    const joint = r.rank > 1 && loss <= 15;
    const msg = r.rank === 1 ? `<b>${esc(san)}</b> is Stockfish's <b>#1</b> move. ${fmt(r.cp)}.`
      : `<b>${esc(san)}</b> is in the top 5: Stockfish's <b>#${r.rank}</b> (${fmt(r.cp)}${joint ? ', practically as good as #1' : `, ${(loss / 100).toFixed(1)} behind #1`}).`;
    add(`<div class="verdict ${r.rank === 1 || joint ? 'win' : 'ok'}">✅ ${msg}${S.tries > 1 ? ' Found it on the second try.' : ''}</div>`);
    return debrief();
  }
  if (S.tries === 1) {
    const mild = loss < 60;
    add(`<div class="verdict ${mild ? 'ok' : 'no'}">${mild ? '🟡' : '❌'} <b>${esc(san)}</b> isn't in the top 5 (${fmt(r.cp)}, ${(loss / 100).toFixed(1)} worse than the best).${mild ? " Playable, but there's something better." : ''}</div>`);
    const h = hintFor(x);
    say(`${h.t} <b>One more try.</b>`, 'Hint', '💡');
    setTimeout(() => { board.setFen(x.fen, x.last ? [x.last.slice(0, 2), x.last.slice(2, 4)] : null); board.setMarks(h.marks); board.enable(legalUci(x.fen)); }, 650);
    scrollFlow(); return;
  }
  add(`<div class="verdict no">❌ <b>${esc(san)}</b> isn't in the top 5 either (${fmt(r.cp)}). Let's look at what works.</div>`);
  debrief();
}

/* STEP 4 — DEBRIEF */
function lessons(x) {
  const out = [], best = moveInfo(x.fen, x.top[0].u), eb = band(bestCp(x));
  if (x.thr && S.scan === false) out.push(['Blunder check', `Their last move had a point: ${x.thr.s}. Before every move, ask "what does their move want?" It takes three seconds and saves games.`]);
  if (eb >= 3 && (best.chk || best.cap) && S.firstRank !== 1) out.push(['Cash in', 'When you are better, look at forcing moves first: checks, captures, threats. Advantages fade if you play slow moves.']);
  if (x.t === 'punish') out.push(['Punish the gift', `Their last move (${x.hist[x.hist.length - 1]}) was a mistake. When a club player's move looks odd, assume it is, and look for what it allows.`]);
  if (x.ph === 'endgame' && best.piece === 'k') out.push(['King up', 'In the endgame the king is a fighting piece. Walk it toward the action.']);
  if (x.ph === 'endgame' && best.piece === 'p' && x.f.h.pass.includes(best.from)) out.push(['Push the passer', 'Passed pawns must be pushed: every square forward ties down more of their pieces.']);
  if (x.ph === 'endgame' && best.piece === 'r' && !best.cap) out.push(['Active rook', 'Rooks belong behind passed pawns or on the 7th rank. An active rook is often worth a pawn.']);
  if (eb === 2 && !best.cap && !best.chk && !x.thr && out.length < 2) out.push(['Quiet strength', "With no tactics around, improve your worst-placed piece. Ask: which piece is doing the least?"]);
  if (eb <= 1 && out.length < 2) out.push(['Defend stubbornly', "When worse, don't hope: find the move that creates the most problems, even if it doesn't 'solve' everything."]);
  if (x.k === 'london' && x.ph === 'opening' && out.length < 2) {
    const s = best.san || '';
    if (/^(c3|h3|Nbd2|Nd2|Bd3|e3|Ngf3|Nf3|O-O)/.test(s)) out.push(['London setup', `${s} is part of the standard London plan: d4, Bf4, e3, Nf3, c3, Bd3, Nbd2, h3 when needed. Play the plan, then look for the moment it breaks.`]);
  }
  if (x.k === 'petrov' && x.ph === 'opening' && out.length < 2) out.push(['Petrov rhythm', 'In the Petrov, Black stays solid: develop, castle, challenge the centre with ...d5 or ...c5, and only then look for activity.']);
  return out.slice(0, 2);
}

function debrief() {
  S.step = 'debrief';
  const x = S.x, best = bestCp(x), gmU = x.gm && x.gm.uci;
  const gmR = gmU ? cpOf(x, gmU) : null;
  board.setMarks([]);
  // top 5
  const youU = S.lastU, firstU = S.firstU;
  let html = '<ul class="top5" id="top5">';
  x.top.forEach((t, i) => {
    const isYou = t.u === youU || t.u === firstU, isGame = t.u === gmU;
    html += `<li class="r${i + 1}" data-u="${t.u}"><div class="lh"><span class="rk">#${i + 1}</span><b class="mv">${esc(t.s)}</b>${isYou ? '<span class="tag you">you</span>' : ''}${isGame ? `<span class="tag game">${x.mine ? 'you in the game' : 'game'}</span>` : ''}<span class="ev">${fmt(t.cp)}</span></div><div class="pv">${esc(lineText(x.fen, t.pv))}</div></li>`;
  });
  html += '</ul>';
  say(`Stockfish's top five. <b>Tap any line</b> to see it on the board.${html}`, 'Debrief');
  $('#top5').addEventListener('click', e => {
    const li = e.target.closest('li'); if (!li) return; const t = x.top.find(z => z.u === li.dataset.u);
    $('#top5').querySelectorAll('li').forEach(z => z.classList.toggle('sel', z === li));
    clearInterval(S.lineTimer); board.setFen(x.fen, x.last ? [x.last.slice(0, 2), x.last.slice(2, 4)] : null);
    board.setArrows([{ u: t.u, k: 'a' }].concat(t.pvu[1] ? [{ u: t.pvu[1], k: 'b' }] : []));
  });
  board.setFen(x.fen, x.last ? [x.last.slice(0, 2), x.last.slice(2, 4)] : null);
  board.setArrows([{ u: x.top[0].u, k: 'a' }]);

  // the real game
  if (gmU) {
    const p = x.mine ? 'You' : esc(heroName(x));
    const gl = best - gmR.cp;
    let g = `In the real game, ${p} played <b>${esc(x.gm.san)}</b> (${fmt(gmR.cp)}${gmR.rank ? `, engine #${gmR.rank}` : ''}).`;
    if (x.t === 'missed' || gl >= 100) g += ` That cost about <b>${(gl / 100).toFixed(1)}</b> pawns, which is exactly why this position is in your drill set.`;
    else if (x.t === 'punish' && gmR.rank) g += ' They took the gift.';
    else if (x.t === 'punish') g += ' They let the gift slide.';
    else if (gmR.rank === 1) g += ' Spot on.';
    if (S.firstU === gmU) g += ` <i>You chose the same move.</i>`;
    if (x.m) g += ` <span class="dim">Result: ${x.m.res === 'draw' ? 'draw' : (x.m.res === 'white') === (x.side === 'w') ? `${x.mine ? 'you' : 'the ' + KIND[x.k] + ' player'} won` : `${x.mine ? 'you' : 'the ' + KIND[x.k] + ' player'} lost`}.</span>`;
    say(g, 'What happened at the board', '♟');
  }
  // what club players play here
  if (x.freq && x.n) {
    const tot = Object.values(x.freq).reduce((a, b) => a + b, 0);
    const rows = Object.entries(x.freq).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([s, n]) => {
      let u = null; try { const c = new Chess(x.fen); const m = c.move(s); u = m.from + m.to + (m.promotion || ''); } catch (e) { }
      const r = u ? cpOf(x, u) : null, bad = r && best - r.cp >= 80;
      return `<div class="row${bad ? ' badm' : ''}"><span style="min-width:52px">${esc(s)}</span><span class="b" style="width:${Math.max(6, 160 * n / tot)}px"></span><span>${n}×</span><span class="dim">${r ? fmt(r.cp) : ''}${bad ? ' ⚠' : ''}</span></div>`;
    }).join('');
    say(`This exact position came up <b>${x.n}</b> times in the games I collected. What club players chose:<div class="freq">${rows}</div><span class="dim" style="font-size:13px">Red = costs 0.8+ compared with the best move.</span>`, 'At your level', '📊');
  }
  // lesson
  const ls = lessons(x);
  if (ls.length) add(ls.map(([t, b]) => `<div class="card-idea"><span class="t">Remember · ${esc(t)}</span>${esc(b)}</div>`).join(''));

  // record
  const good = S.firstRank > 0 && S.evScore <= 1;
  const rec = { t: Date.now(), ev: S.evScore, evd: S.evd, sc: S.scan, mv: S.firstRank || 0, tries: S.tries, loss: Math.round(S.firstLoss || 0) };
  (NB.att[x.id] = NB.att[x.id] || []).push(rec);
  NB.review = NB.review.filter(id => id !== x.id);
  if (!good) NB.review.push(x.id);
  if (NB.review.length > 40) NB.review = NB.review.slice(-40);
  saveNB();
  S.res[S.idx] = { good, id: x.id, ev: S.evScore, mv: S.firstRank || 0, sc: S.scan, ph: x.ph, evd: S.evd };

  // the coach adapts the rest of this set
  let adapt = '';
  if (!good && !S.c.review && !S.c.again && S.queue.length < 14) {
    const sim = shuffle(pool().filter(z => z.ph === x.ph && z.t === x.t && z.id !== x.id && !S.queue.some(q => q.id === z.id)))
      .sort((a, b) => (seenCount(a.id) > 0) - (seenCount(b.id) > 0))[0];
    if (sim) { S.queue.splice(S.idx + 1, 0, { id: sim.id, similar: true }); adapt = `Next up: a <b>similar ${x.ph}</b> position, so the idea sticks while it's fresh.`; }
    const back = Math.min(S.queue.length, S.idx + 5);
    S.queue.splice(back, 0, { id: x.id, review: true, again: true });
    adapt += ` And this one comes back in a few drills.`;
  } else if (good && S.c.review) adapt = 'You fixed it. Off the review list. ✅';
  if (adapt) say(adapt, null, '🧭');
  renderProgress();
  ctrl('#btnLine', true); ctrl('#btnReset', false); ctrl('#btnNext', true);
  const L = $('#lnkGame'); L.href = `https://lichess.org/${x.g}${x.side === 'b' ? '/black' : ''}#${x.ply}`; ctrl('#lnkGame', true);
  const A = $('#lnkAna'); A.href = `https://lichess.org/analysis/standard/${x.fen.replace(/ /g, '_')}?color=${x.side === 'w' ? 'white' : 'black'}`; ctrl('#lnkAna', true);
  $('#btnNext').textContent = S.idx + 1 >= S.queue.length ? 'Finish the set ▶' : 'Next drill ▶';
  scrollFlow();
}

function watchLine() {
  const x = S.x, t = x.top[0]; clearInterval(S.lineTimer);
  board.setArrows([]); let fen = x.fen; board.setFen(fen, x.last ? [x.last.slice(0, 2), x.last.slice(2, 4)] : null);
  let i = 0; ctrl('#btnReset', true);
  S.lineTimer = setInterval(() => {
    if (i >= t.pvu.length) { clearInterval(S.lineTimer); return; }
    const u = t.pvu[i++]; let nf; try { nf = fenAfter(fen, u); } catch (e) { clearInterval(S.lineTimer); return; }
    board.play(u, nf); fen = nf;
  }, 900);
}
function resetPos() {
  clearInterval(S.lineTimer); const x = S.x;
  board.setFen(x.fen, x.last ? [x.last.slice(0, 2), x.last.slice(2, 4)] : null); board.setArrows([{ u: x.top[0].u, k: 'a' }]);
}

/* ---------- end of set ---------- */
function endSession() {
  NB.sessions++; saveNB();
  const R = S.res.filter(Boolean), n = R.length;
  const ev = R.filter(r => r.ev === 0).length, evc = R.filter(r => r.ev <= 1).length, mv = R.filter(r => r.mv > 0).length, m1 = R.filter(r => r.mv === 1).length;
  const scN = R.filter(r => r.sc != null).length, sc = R.filter(r => r.sc).length;
  const bias = n ? R.reduce((a, r) => a + r.evd, 0) / n : 0;
  const byPh = {}; R.forEach(r => { byPh[r.ph] = byPh[r.ph] || [0, 0]; byPh[r.ph][1]++; if (r.mv > 0) byPh[r.ph][0]++; });
  const weakest = Object.entries(byPh).filter(([, v]) => v[1] >= 2).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1])[0];
  let notes = [];
  if (bias >= 0.4) notes.push("You were <b>optimistic</b> in your reads this set. Next set, I'll keep asking you to name what's weak on your side first.");
  else if (bias <= -0.4) notes.push("You were <b>pessimistic</b> in your reads. Your positions were better than you thought. Trust the count.");
  else notes.push('Your reads were <b>balanced</b>: no strong lean either way.');
  if (scN && sc / scN < 0.7) notes.push(`Blunder check: ${sc}/${scN}. That's the cheapest rating points you'll ever earn. Keep asking "what does their move want?"`);
  if (weakest && weakest[1][0] / weakest[1][1] < 0.6) notes.push(`Your weakest phase this set: <b>${weakest[0]}</b> (${weakest[1][0]}/${weakest[1][1]} top-5). The next coach's-choice set will lean that way.`);
  flow().innerHTML = '';
  board.disable(); board.setArrows([]); board.setMarks([]);
  $('#chips').innerHTML = '<span class="chip">Set complete</span>';
  $('#dTitle').textContent = 'Debrief: this set'; $('#dSrc').textContent = `${n} drills`;
  ['#btnLine', '#btnReset', '#lnkGame', '#lnkAna'].forEach(i => ctrl(i, false));
  add(`<div class="summary"><h3>${mv >= n * 0.7 ? 'Strong set.' : mv >= n * 0.4 ? 'Solid work.' : 'Tough set, good training.'}</h3>
    <div class="nb" style="grid-template-columns:repeat(3,1fr);margin-top:6px">
      <div class="box"><h4>Reads</h4><table><tr><td>Exact</td><td>${ev}/${n}</td></tr><tr><td>Within one band</td><td>${evc}/${n}</td></tr></table></div>
      <div class="box"><h4>Moves</h4><table><tr><td>Top 5, first try</td><td>${mv}/${n}</td></tr><tr><td>Engine #1</td><td>${m1}/${n}</td></tr></table></div>
      <div class="box"><h4>Blunder check</h4><table><tr><td>Correct</td><td>${sc}/${scN}</td></tr></table></div>
    </div></div>`);
  say(notes.join('<br>'), "Coach's notes", '🧭');
  $('#btnNext').textContent = 'Next set ▶'; ctrl('#btnNext', true);
  S.idx = S.queue.length; S.ended = true;
  renderNotebook();
}

/* ---------- notebook view ---------- */
function renderNotebook() {
  const st = stats(), t = tendencies(st);
  const row = (l, a) => `<tr><td>${l}</td><td>${a[a.length - 1] ? `${pct(a)}% <span class="dim">(${a[a.length - 1]})</span>` : '<span class="dim">–</span>'}</td></tr>`;
  const biasTxt = st.bias.length < 4 ? '<span class="dim">not enough reads yet</span>' : st.biasAvg >= 0.3 ? 'leans optimistic' : st.biasAvg <= -0.3 ? 'leans pessimistic' : 'balanced';
  $('#nb').innerHTML = `
    <div class="box"><h4>Reading positions</h4><table>${row('Opening', st.ev.opening)}${row('Middlegame', st.ev.middlegame)}${row('Endgame', st.ev.endgame)}<tr><td>Your lean</td><td>${biasTxt}</td></tr>${row('Blunder check', st.scan)}</table></div>
    <div class="box"><h4>Finding moves (top 5)</h4><table>${row('Opening', st.mv.opening.slice(1))}${row('Middlegame', st.mv.middlegame.slice(1))}${row('Endgame', st.mv.endgame.slice(1))}${row('London', st.kind.london)}${row('Petrov', st.kind.petrov)}</table></div>
    <div class="box"><h4>Coach's notes</h4><ul>${t.length ? t.map(z => `<li>${esc(z.t)}</li>`).join('') : '<li>Do a few drills and I’ll start spotting patterns in how you think.</li>'}
      <li>${st.seen} of ${D.length} positions seen · ${NB.review.length} waiting for review · ${NB.sessions} set${NB.sessions === 1 ? '' : 's'} finished</li></ul></div>`;
}

/* ---------- wiring ---------- */
$('#btnNext').addEventListener('click', () => {
  if (S.ended) { S.ended = false; buildSession(); return startDrill(); }
  S.idx++; startDrill();
});
$('#btnLine').addEventListener('click', watchLine);
$('#btnReset').addEventListener('click', resetPos);
$('#btnWipe').addEventListener('click', () => { if (!confirmWipe()) return; NB = blankNB(); saveNB(); renderNotebook(); });
function confirmWipe() {
  const b = $('#btnWipe');
  if (b.dataset.arm) { delete b.dataset.arm; b.textContent = 'Reset my notebook'; return true; }
  b.dataset.arm = '1'; b.textContent = 'Tap again to wipe everything'; setTimeout(() => { delete b.dataset.arm; b.textContent = 'Reset my notebook'; }, 3000); return false;
}
function seg(id, attr, key) {
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $(id).querySelectorAll('button').forEach(z => z.classList.toggle('on', z === b));
    S[key] = b.dataset[attr]; S.ended = false; buildSession(); startDrill();
  });
}
seg('#phaseBtns', 'p', 'phase'); seg('#kindBtns', 'k', 'kind');

buildSession(); startDrill(); renderNotebook();
