// Общее для легендарного оружия: рукоять как у своего семейства (под неё вылеплены ладони и подобраны удары), живой свет, плоские фигуры.
import { at, ball, define, ell, node, prism, TAU, torus, U, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import type { Defined } from '../../kit/define.ts';
import { CHAIN } from '../../../src/view/hero/flail.ts';
import { brass, collar, gold, pommel, shaft } from '../../melee/parts.ts';

type Look = { wood?: string; leather?: string };
type Trim = Partial<Part>;
/** Рукояти семейств: длина, обмотка и кольца там же, где у обычной вещи. */
export const HAFT = {
  sword: (o: Look, t: Trim = gold) => [shaft(-0.17, 0.17, -0.155, 0.13, o), pommel(-0.185, t, 0.056), collar(0.128, t)].flat(),
  daggers: (o: Look, t: Trim = gold) => [shaft(-0.15, 0.16, -0.14, 0.12, o), pommel(-0.165, t, 0.05), collar(0.12, t)].flat(),
  hammer: (o: Look, t: Trim = gold) => [shaft(-0.17, 0.58, -0.17, 0.225, o), pommel(-0.185, t, 0.058), collar(0.225, t)].flat(),
  spear: (o: Look, t: Trim = gold) => [shaft(-0.38, 1.3, -0.15, 0.61, o), pommel(-0.39, t, 0.05), collar(-0.16, t), collar(0.62, t)].flat(),
  scythe: (o: Look, t: Trim = gold) => [shaft(-0.36, 1.32, -0.15, 0.59, o), pommel(-0.37, t, 0.05), collar(-0.16, t), collar(0.6, t)].flat(),
  axe: (o: Look, t: Trim = gold) => [shaft(-0.21, 0.76, -0.19, 0.19, o), pommel(-0.225, t, 0.056), collar(0.19, t)].flat(),
};
/** Живой свет вещи. */
export const lit = (n: Sdf, col: string, tris = 160, shine = 0.24): Part => ({ name: 'свет', n, mat: 'gem', col, shine, h: 0.0085, tris, wear: 0.004 });
/** Крупная грань: сталь, краска, камень. */
export const mass = (name: string, n: Sdf, col: string, tris: number, o: Partial<Part> = {}): Part => ({ name, n, mat: 'steel', col, h: 0.0115, tris, wear: 0.03, ...o });

type Flat = (x: number, y: number) => number;
/** Выпуклый многоугольник или звезда по точкам, обход против часовой стрелки: расстояние до края. */
export const shape = (p: readonly (readonly [number, number])[]): Flat => (x, y) => {
  let d = 1e9, inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[i], [bx, by] = p[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside ? -d : d;
};
/** Звезда: n лучей, R и r внешний и внутренний радиус, первый луч вверх. */
export const star = (x: number, y: number, n: number, R: number, r: number, ph = 0): Flat => shape(Array.from({ length: n * 2 }, (_, i) => { const a = ph + (i / (n * 2)) * TAU, q = i % 2 ? r : R; return [x + Math.sin(a) * q, y + Math.cos(a) * q] as const; }));
export const disc = (a: number, b: number, r: number): Flat => (x, y) => Math.hypot(x - a, y - b) - r;

const { top, step, links } = CHAIN;
/** Конец цепи: отсюда считается чаша. */
export const base = top + step * links;
const link = (y: number, turn: number): Sdf => at(node((x, q, z) => { const u = Math.max(0, Math.abs(q) - 0.014); return Math.hypot(Math.hypot(x, u) - 0.0215, z) - 0.0115; }, [0, 0, 0], 0.05), [0, y, 0], [0, turn, 0]);
/** Кадило: рукоять, цепь и крепление общие, чаша своя. Место чаши считается от конца цепи, середина на 0,15 дальше. */
export function flail(size: V3, o: Look, trim: Trim, bowl: (on: (n: Sdf) => Sdf) => Part[]): Defined {
  const on = (n: Sdf): Sdf => at(n, [0, base, 0]);
  return define({
    kind: 'weapon', size, bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }, ...Array.from({ length: links + 1 }, (_, i) => ({ name: i < links ? `chain${i}` : 'bowl', parent: i, at: [0, top + step * i, 0] as [number, number, number] }))],
    points: { grip: [0, 0, 0], hit: [0, base + 0.15, 0] },
    parts: () => [
      shaft(-0.16, 0.185, -0.145, 0.14, o), pommel(-0.175, trim, 0.05), collar(0.14, trim),
      { name: 'проушина', n: U(0.008, at(prism(0.045, 0.045, 0.026, 8, 0.008), [0, 0.165, 0]), at(torus(0.021, 0.0095), [0, 0.226, 0], [TAU / 4, 0, 0])), ...trim, h: 0.0085, tris: 200 },
      ...Array.from({ length: links }, (_, i): Part => ({ name: 'звено', n: U(0, link(top + step * (i + 0.27), (i % 2) * (TAU / 4) + TAU / 4), link(top + step * (i + 0.77), (i % 2) * (TAU / 4))), ...trim, bone: `chain${i}`, h: 0.0075, tris: 220, loose: true })),
      ...[{ name: 'крышка', n: on(U(0.01, at(prism(0.06, 0.035, 0.07, 8, 0.01), [0, -0.022, 0]), at(torus(0.02, 0.009), [0, -0.022, 0], [TAU / 4, 0, 0]))), ...trim, h: 0.0095, tris: 220 }, ...bowl(on)].map((p): Part => ({ ...p, bone: 'bowl', loose: true })),
    ],
  });
}
export { at, ball, brass, ell, gold, U };
