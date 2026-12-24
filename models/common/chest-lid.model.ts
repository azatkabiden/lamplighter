// Крышка сундука: бочонок из клёпок с золотыми обручами. Петля в нуле, крышка лежит к +Z: открыть это наклон −1,95 рад вокруг X.
import { at, box, define, M, node, poly, smax, type Part, type V3 } from '../kit/index.ts';
import { BRASS, GOLD, iron, rivet, wood } from './lib.ts';

const HX = 0.5, HZ = 0.33, RR = HZ - 0.012, N = 7, TONES = ['#8a5a36', '#7b4d30', '#966640'], Q = Math.PI / 2;
function parts(): Part[] {
  const p: Part[] = [];
  for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N - 0.5) * Math.PI * 0.98, w = RR * Math.tan((Math.PI * 0.98) / N / 2), X = M.euler([0, Math.cos(a) * (RR - 0.018), HZ + Math.sin(a) * (RR - 0.018)], [a, 0, 0]); p.push({ ...wood(poly([[1, 0, 0, HX - 0.012], [-1, 0, 0, HX - 0.012], [0, 0, 1, w - 0.002], [0, 0, -1, w - 0.002], [0, 1, 0, 0.018], [0, -1, 0, 0.018]] as unknown as V3[], 0.012, 0.6), X, { name: 'клёпка', col: TONES[i % 3], tris: 60 }), X: M.mul(X, M.euler([0, 0, 0], [0, 0, Q])) }); }
  for (const s of [-1, 1]) p.push(wood(node((x, y, z) => smax(smax(Math.hypot(y, z) - RR + 0.03, -y, 0.008), Math.abs(x) - 0.022, 0.01), [0, 0.12, 0], 0.36), M.euler([s * (HX - 0.045), 0, HZ]), { name: 'торец', tris: 100, col: TONES[1] }));
  for (const x of [-HX + 0.035, -0.21, 0.21, HX - 0.035]) { const e = Math.abs(x) > 0.3; p.push(iron(node((q, y, z) => smax(smax(Math.abs(Math.hypot(y, z) - RR - 0.01) - 0.0145, -y - 0.012, 0.006), Math.abs(q) - (e ? 0.05 : 0.036), 0.008), [0, 0.12, 0], 0.4), M.euler([x, 0, HZ]), { name: 'обруч', ...(e ? { col: GOLD } : {}), tris: 180, h: 0.0135 })); if (!e) for (const a of [-0.9, 0, 0.9]) p.push(rivet(M.euler([x, Math.cos(a) * (RR + 0.024), HZ + Math.sin(a) * (RR + 0.024)], [a, 0, 0]), 0.015, BRASS)); }
  p.push(iron(at(box(0.04, 0.06, 0.013, 0.01), [0, 0, 0]), M.euler([0, 0.02, 2 * HZ - 0.004]), { name: 'накладка', col: GOLD, tris: 60, loose: true }));
  return p;
}
export default define({ kind: 'prop', size: [1.02, 0.4, 0.7], slack: 0.06, tris: 2400, parts });
