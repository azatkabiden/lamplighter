// Censer: short handle, chain of bones and a bowl. In the model's rest everything stands straight up along Y: the game swings the chain (src/view/hero/flail.ts).
import { at, ball, define, ell, fell, node, prism, sub, TAU, torus, tube, U, type Part, type Sdf } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { CHAIN } from '../../src/view/hero/flail.ts';
import { brass, collar, dark, EMBER, gold, iron, pommel, shaft } from './parts.ts';

const { top, step, links } = CHAIN, base = top + step * links;
const link = (y: number, turn: number): Sdf => at(node((x, q, z) => { const u = Math.max(0, Math.abs(q) - 0.014); return Math.hypot(Math.hypot(x, u) - 0.0215, z) - 0.0115; }, [0, 0, 0], 0.05), [0, y, 0], [0, turn, 0]);
/** Bowl: y from the chain mount, the bottom farthest from the hand. */
export function thurible(rare: boolean): Defined {
  const metal = rare ? { ...dark, col: '#5f6a86' } : { ...iron, col: '#7f899b' }, trim = rare ? gold : brass, on = (n: Sdf): Sdf => at(n, [0, base, 0]), N = rare ? 8 : 6;
  // slits around: the coal shows inside
  const holes = Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU; return at(ell(rare ? 0.03 : 0.024, rare ? 0.055 : 0.042, 0.08), [Math.sin(a) * 0.13, 0.15, Math.cos(a) * 0.13], [0, a, 0]); });
  const bowl: Part[] = [
    { name: 'charcoal', n: on(at(fell(0.108, 0.1, 0.108, 18, 0.02, 4), [0, 0.15, 0])), mat: 'gem', col: EMBER, shine: 0.45, h: 0.0125, tris: 160 },
    { name: 'bowl', n: on(sub(0.008, at(ell(0.14, 0.135, 0.14), [0, 0.15, 0]), at(ball(0.115), [0, 0.15, 0]), ...holes)), ...metal, h: 0.0105, tris: 1300, wear: 0.026, cull: false },
    { name: 'rim', n: on(U(0.004, at(torus(0.075, 0.014, 0.012, 0.005), [0, 0.035, 0]), at(torus(0.073, 0.015, 0.013, 0.005), [0, 0.27, 0]))), ...trim, h: 0.0095, tris: 320 },
    { name: 'lid', n: on(U(0.01, at(prism(0.06, 0.035, 0.08, 8, 0.01), [0, -0.022, 0]), at(torus(0.02, 0.009), [0, -0.022, 0], [TAU / 4, 0, 0]))), ...trim, h: 0.0095, tris: 260 },
    { name: 'riverbed', n: on(at(fell(0.045, 0.04, 0.045, 14, 0.01, 2), [0, 0.29, 0])), ...trim, h: 0.0095, tris: 120 },
  ];
  if (rare) bowl.push({ name: 'rays', n: on(U(0.006, Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * TAU, s = Math.sin(a), c = Math.cos(a); return tube([[s * 0.132, 0.15, c * 0.132], [s * 0.17, 0.165, c * 0.17], [s * 0.2, 0.2, c * 0.2]], [0.022, 0.015, 0.005], 0.006); }))), ...gold, h: 0.0095, tris: 480 });
  return define({
    kind: 'weapon', size: rare ? [0.37, 1.27, 0.37] : [0.28, 1.27, 0.28], bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }, ...Array.from({ length: links + 1 }, (_, i) => ({ name: i < links ? `chain${i}` : 'bowl', parent: i, at: [0, top + step * i, 0] as [number, number, number] }))],
    points: { grip: [0, 0, 0], hit: [0, base + 0.15, 0] },
    parts: () => [
      shaft(-0.16, 0.185, -0.145, 0.14, rare ? { wood: '#5b3a2a', leather: '#7a2f2a' } : {}), pommel(-0.175, trim, 0.05), collar(0.14, trim),
      { name: 'axe eye', n: U(0.008, at(prism(0.045, 0.045, 0.026, 8, 0.008), [0, 0.165, 0]), at(torus(0.021, 0.0095), [0, 0.226, 0], [TAU / 4, 0, 0])), ...trim, h: 0.0085, tris: 220 },
      ...Array.from({ length: links }, (_, i): Part => ({ name: 'link', n: U(0, link(top + step * (i + 0.27), (i % 2) * (TAU / 4) + TAU / 4), link(top + step * (i + 0.77), (i % 2) * (TAU / 4))), ...trim, bone: `chain${i}`, h: 0.0075, tris: 260, loose: true })),
      bowl.map((p): Part => ({ ...p, bone: 'bowl', loose: true })),
    ],
  });
}
