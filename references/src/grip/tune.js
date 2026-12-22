// Подбор: немного сдвигает вещи и корпус вокруг задуманной позы, пока решение не войдёт в пределы. bun tune.js поза [размах]
import { POSE, grips } from '../F1/a2/hero.js';
import { checkGrip } from './index.js';
const n = process.argv[2], amp = +(process.argv[3] ?? 0.1), T0 = Date.now(), lim = +(process.argv[4] ?? 25) * 1000; let s = 7; const R = () => { s = (s * 16807) % 2147483647; return (s / 2147483647) * 2 - 1; };
const ev = (P) => { const g = grips(P), c = checkGrip(g.sol, g.env), H = Object.values(g.sol.hands); const it = Object.values(c.items).reduce((a, i) => a + Math.max(0, 12 - i.доТела) + Math.max(0, 5 - i.доРуки), 0); return { c, g, v: H.reduce((a, h) => a + h.cost + 60 * h.hit, 0) + it * 0.25 + c.errors.length * 5 }; };
const P0 = POSE[n]; let best = P0, b = ev(P0); const show = (t) => { console.log(t, b.v.toFixed(2), b.c.ok ? 'ГОДНО' : b.c.errors.join('; ')); console.log(JSON.stringify(b.c.hands)); console.log(JSON.stringify(b.c.items)); }; show('до');
const jit = (a, k) => a && a.map((v) => +(v + R() * k).toFixed(3)); let k = 1, bad = 0;
if (amp) while (Date.now() - T0 < lim) { const f = amp * k * (0.2 + Math.abs(R())), P = { ...best }; for (const q of ['R', 'L']) if (P[q] && !P[q].with) P[q] = { ...P[q], at: jit(P[q].at, f), dir: jit(P[q].dir, f * 1.6), face: jit(P[q].face, f * 1.6) };
  let pen = 0; for (const q of ['R', 'L']) if (P[q]?.at) for (let i = 0; i < 3; i++) pen += Math.max(0, Math.abs(P[q].at[i] - P0[q].at[i]) - amp) * 100 + Math.max(0, Math.abs(P[q].dir[i] - P0[q].dir[i]) - amp * 2.5) * 40; const e = ev(P); e.v += pen; if (e.v < b.v) { best = P; b = e; bad = 0; } else if (++bad > 25) { bad = 0; k = Math.max(0.08, k * 0.7); } }
show('после'); for (const q of ['R', 'L']) if (best[q]) console.log(q + ': ' + JSON.stringify(best[q]).replace(/"(\w+)":/g, ' $1:').replace(/"/g, "'"));
