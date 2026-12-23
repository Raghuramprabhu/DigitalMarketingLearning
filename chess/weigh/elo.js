/* The maths behind The Weighing. Pure functions, no page needed, so it can be simulated in node.

   1. Elo's one idea: strength is only visible in comparisons. Against something rated d, a player of strength s
      succeeds with chance 1 / (1 + 10^((d - s) / 400)).
   2. Every Lichess puzzle already has such a rating, earned against real solvers. So a puzzle is a known weight.
   3. Start by believing almost anything. After each answer, multiply the belief in every strength by how likely that
      strength was to give that answer. What survives is the estimate, and its width is the honest doubt.
   4. Puzzle strength is not game strength. The step between them is measured, not assumed: 1,115 Lichess players with a
      settled puzzle rating and a settled rapid rating (fitted December 2026). */
export const FIT = { a: .707, b: 325, sd: 209, n: 1115, r: .76 };
const LO = 300, STEP = 10, N = 281, at = i => LO + i * STEP, SLIP = .03, LUCK = .02;
export const chance = (d, s) => LUCK + (1 - SLIP - LUCK) / (1 + Math.pow(10, (d - s) / 400));
const norm = a => { const t = a.reduce((x, y) => x + y, 0); return a.map(x => x / t); };
const bell = (m, sd) => norm(Array.from({ length: N }, (_, i) => Math.exp(-.5 * ((at(i) - m) / sd) ** 2)));
const stat = p => { const m = p.reduce((s, x, i) => s + x * at(i), 0); return { m, sd: Math.sqrt(p.reduce((s, x, i) => s + x * (at(i) - m) ** 2, 0)) }; };
export const start = () => bell(1600, 420);
export const update = (p, d, ok) => norm(p.map((x, i) => { const c = chance(d, at(i)); return x * (ok ? c : 1 - c); }));
export const read = p => { const s = stat(p), m = FIT.a * s.m + FIT.b, sd = Math.hypot(FIT.sd, FIT.a * s.sd); return { puzzle: s.m, doubt: s.sd, mid: m, sd, lo: m - sd, hi: m + sd, top: m + 1.2816 * sd }; };
/* One skill at a time: start from the overall strength and let that skill's own answers pull it away. */
export const skill = (overall, log) => stat(log.reduce((p, x) => update(p, x.r, x.ok), bell(overall.puzzle, Math.hypot(140, overall.doubt * .5))));
/* Next weight: near the current estimate, a touch lighter, so a little more than half are solved. */
export function next(pool, used, p, area, first) { const want = (first || stat(p).m) - 40, L = pool.filter(q => q.a === area && !used.has(q.id)).sort((a, b) => Math.abs(a.r - want) - Math.abs(b.r - want)).slice(0, 5); return L[Math.floor(Math.random() * L.length)]; }
/* Lichess to Chess.com rapid and FIDE: NoseKnowsAll's 2024 converter (Lichess classical column; rapid sits about 35 below it). */
const T = [[1250, 550], [1310, 650], [1370, 750], [1435, 850], [1500, 950], [1550, 1050], [1600, 1150, 1400], [1665, 1250, 1450], [1730, 1350, 1500], [1795, 1450, 1550], [1850, 1550, 1600], [1910, 1650, 1650], [1970, 1750, 1700], [2030, 1850, 1750], [2090, 1950, 1800], [2150, 2050, 1850], [2225, 2165, 1910], [2310, 2275, 2000], [2370, 2360, 2100], [2410, 2425, 2200], [2440, 2485, 2300], [2470, 2550, 2400]];
const lin = (x, i, j, col) => T[i][col] + (x - T[i][0]) / (T[j][0] - T[i][0]) * (T[j][col] - T[i][col]);
export function elsewhere(rapid) { const x = rapid + 35, f = col => { const R = T.map((_, i) => i).filter(i => T[i][col] != null); if (x < T[R[0]][0]) return null; for (let k = 1; k < R.length; k++) if (x <= T[R[k]][0]) return lin(x, R[k - 1], R[k], col); return T[R[R.length - 1]][col]; }; return { cc: f(1), fide: f(2) }; }
export const fromChesscom = cc => { for (let i = 1; i < T.length; i++) if (cc <= T[i][1]) return T[i - 1][0] + (cc - T[i - 1][1]) / (T[i][1] - T[i - 1][1]) * (T[i][0] - T[i - 1][0]) - 35; return 2435; };
