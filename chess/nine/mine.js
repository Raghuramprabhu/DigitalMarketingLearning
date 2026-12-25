/* Your own games, read on your own phone. Chess.com's public games come straight to this page, Stockfish runs here, nothing is sent anywhere else. */
import { Chess } from '../vendor/chess.js';
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, W = c => 1 / (1 + Math.exp(-.00368208 * c));
export class Engine {
  constructor() { this.q = []; this.w = new Worker('../vendor/stockfish-18-lite-single.js'); this.ready = new Promise((r, x) => { this.up = r; this.w.onerror = x; }); this.w.onmessage = e => this.line(typeof e.data === 'string' ? e.data : ''); this.w.postMessage('uci'); this.w.postMessage('isready'); }
  line(s) {
    if (s === 'readyok') return this.up(); const j = this.cur; if (!j) return; const m = s.match(/multipv (\d+) .*?score (cp|mate) (-?\d+).*? pv (.+)/) || (j.n === 1 && s.match(/(?:())score (cp|mate) (-?\d+).*? pv (.+)/));
    if (m) { const v = +m[3], cp = m[2] === 'cp' ? v : v > 0 ? 10000 - v : -10000 - v; j.r[(+m[1] || 1) - 1] = { cp, pv: m[4].trim().split(/\s+/) }; } else if (s.startsWith('bestmove')) { this.cur = null; j.done(j.r); this.next(); }
  }
  go(fen, how, n = 1) { return new Promise(done => { this.q.push({ fen, how, n, r: [], done }); this.next(); }); }
  next() { if (this.cur || !this.q.length) return; const j = this.cur = this.q.shift(); this.w.postMessage('setoption name MultiPV value ' + j.n); this.w.postMessage('position fen ' + j.fen); this.w.postMessage('go ' + j.how); }
  stop() { this.w.terminate(); }
}
/* ---------- fetching ---------- */
export async function fromChesscom(user, max = 5) {
  const u = encodeURIComponent(user.trim().toLowerCase()), d = new Date(); let out = [];
  for (let k = 0; k < 3 && out.length < max; k++) {
    const m = new Date(d.getFullYear(), d.getMonth() - k, 1), r = await fetch(`https://api.chess.com/pub/player/${u}/games/${m.getFullYear()}/${String(m.getMonth() + 1).padStart(2, '0')}`); if (r.status === 404) { const p = await fetch(`https://api.chess.com/pub/player/${u}`); if (p.status === 404) throw new Error('nobody'); continue; } if (!r.ok) throw new Error('busy');
    const g = (await r.json()).games || []; out = out.concat(g.filter(x => x.rules === 'chess' && x.time_class === 'rapid' && x.pgn).reverse().map(x => ({ pgn: x.pgn, me: x.white.username.toLowerCase() === user.trim().toLowerCase() ? 'w' : 'b', t: x.end_time * 1000 })));
  } return out.slice(0, max);
}
/* ---------- reading one game ---------- */
const npm = c => c.board().flat().reduce((s, p) => s + (p && p.type !== 'p' ? V[p.type] : 0), 0), sq = u => [u.slice(0, 2), u.slice(2, 4)];
const at = (c, u) => c.moves({ verbose: true }).find(m => m.from + m.to === u.slice(0, 4)), NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export async function read(games, tick) {
  const e = new Engine(); await e.ready; const found = [];
  try {
    for (let gi = 0; gi < games.length; gi++) {
      const g = games[gi], c = new Chess(); try { c.loadPgn(g.pgn); } catch (x) { continue; } const H = c.history({ verbose: true }); if (H.length < 16) continue; const F = [H[0].before, ...H.map(h => h.after)], ev = [];
      for (let i = 0; i < F.length; i++) { const q = new Chess(F[i]); if (q.isGameOver()) { ev.push(q.isCheckmate() ? { cp: -10000, pv: [] } : { cp: 0, pv: [] }); continue; } const r = (await e.go(F[i], 'nodes 24000'))[0] || { cp: 0, pv: [] }; ev.push(r); tick && tick(gi, games.length, i / F.length); }
      const drop = i => W(ev[i].cp) - W(-ev[i + 1].cp);
      for (let i = 8; i < H.length; i++) { if (H[i].color !== g.me) continue; const a = W(ev[i].cp), d = drop(i); if (d < .18 || a < .22) continue; found.push({ i, gi, d, gift: i > 0 && drop(i - 1) >= .18, H, F, ev, t: g.t }); }
    }
    found.sort((a, b) => b.d - a.d); const out = [];
    for (const m of found) {
      if (out.length >= 6) break; const f = m.F[m.i], r = await e.go(f, 'movetime 700', 4); tick && tick(-1, 6, out.length); if (!r[0]) continue; const top = r[0].cp, ok = r.filter(x => x && W(top) - W(x.cp) <= .05).map(x => x.pv[0]), was = m.H[m.i].from + m.H[m.i].to; if (ok.some(u => u.slice(0, 4) === was)) continue;
      const c = new Chess(f), n = npm(c), z = new Chess(m.H[m.i].after), rep = z.isGameOver() ? null : (await e.go(m.H[m.i].after, 'movetime 300'))[0], ru = rep && rep.pv[0], rm = ru && at(z, ru); let k = 9, tap = null;
      const best = at(c, ok[0]); if (m.gift && best && best.captured) { k = 2; tap = [best.to]; } else if (rm && rm.captured && rm.to !== m.H[m.i].to && V[rm.captured] >= 3) { k = 1; const pass = f.split(' '); pass[1] = pass[1] === 'w' ? 'b' : 'w'; pass[3] = '-'; let live = false; if (!c.isCheck()) try { live = !!at(new Chess(pass.join(' ')), ru); } catch (x) { } if (live) tap = [rm.to]; } else if (n <= 3) k = 8; else if (n <= 14 && /r/i.test(f.split(' ')[0]) && !/q/i.test(f.split(' ')[0])) k = 7; else if (rm && rm.san.includes('+')) k = 3; else if (n > 26) k = 3;
      const y = `You played <b>${m.H[m.i].san}</b>. ` + (rm ? rm.san.includes('#') ? `Then ${rm.san} is mate.` : rm.captured ? `Then ${rm.san} takes your ${NAME[rm.captured]}.` : `Then ${rm.san} turns the game his way.` : 'It let the game slip.');
      out.push({ id: 'me' + m.t + '-' + m.i, mine: 1, k, prev: m.H[m.i - 1].before, last: m.H[m.i - 1].from + m.H[m.i - 1].to, fen: f, sol: [ok[0]], ok, tap, was, wasY: y, line: rep ? rep.pv.slice(0, 2) : [], n: Math.floor(m.i / 2) + 1, t: m.t, y: `${at(c, ok[0]).san} was the move${ok.length > 1 ? `, or ${at(c, ok[1]).san}` : ''}. Say out loud what it does that your move didn't.` });
    } return out;
  } finally { e.stop(); }
}
