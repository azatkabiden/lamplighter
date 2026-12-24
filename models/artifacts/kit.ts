// Детали артефактов. Вещь держат левой рукой за ручку: ось Y, ладонь в нуле, радиус общий с рукоятью оружия. +Y у большого пальца, тело вещи обычно у мизинца, как у склянки.
import { GRIP_R } from '../../src/view/hero/rig.ts';
import { K } from '../hero/palette.ts';
import { at, cone, define, node, prism, smax, TAU, U, type Part, type Sdf, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';

export { GRIP_R, K };
export const gold = { mat: 'metal', col: K.gold, wear: 0.012 } as const, brass = { mat: 'metal', col: K.brass, wear: 0.012 } as const, iron = { mat: 'steel', col: '#77809a', wear: 0.014 } as const, wood = { mat: 'wood', col: '#8a5a34' } as const;
/** Ручка от a до b: дерево или металл ровно в кулак. */
export const handle = (a: number, b: number, o: Partial<Part> = wood, r = GRIP_R): Part => ({ name: 'ручка', n: cone([0, a, 0], [0, b, 0], r, r), h: 0.0115, tris: 150, ...o });
/** Стержень под обмоткой тоньше кулака: иначе две поверхности спорят. */
export const THIN = GRIP_R - 0.007;
/** Верёвочная или кожаная обмотка поверх стержня THIN, в кулак. */
export const wound = (a: number, b: number, col: string = K.leaL): Part => ({
  name: 'обмотка', n: at(node((x, y, z) => { const f = (((y / 0.036 + Math.atan2(x, z) / TAU) % 1) + 1) % 1; return smax(Math.hypot(x, z) - (GRIP_R - 0.005) - 0.005 * Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)), Math.abs(y) - (b - a) / 2, 0.006) * 0.8; }, [0, 0, 0], (b - a) / 2 + 0.04), [0, (a + b) / 2, 0]),
  mat: 'leather', col, h: 0.0095, tris: 260,
});
/** Обод: сплошная шайба, середина спрятана в вещи. Так он вдвое дешевле кольца и не рвётся. */
const hoop = (y: number, r: number, t: number): Sdf => at(prism(t * 2.2, r + t, r + t, 20, 0.007), [0, y - t * 1.1, 0]);
export const bands = (list: readonly (readonly [number, number])[], o: Partial<Part> = gold, t = 0.012): Part => ({ name: 'ободья', n: U(0, list.map(([y, r]) => hoop(y, r, t))), h: 0.011, tris: list.reduce((a, [, r]) => a + Math.round(80 + r * 700), 0), ...o });
export const band = (y: number, r: number, o: Partial<Part> = gold, t = 0.012): Part => bands([[y, r]], o, t);
/** Плоская вещь (зеркало, барабан, перо) лепится лицом к Z, а в кулаке повёрнута лицом вперёд. */
export const faced = (p: readonly Part[]): Part[] => p.map((q) => ({ ...q, n: at(q.n!, [0, 0, 0], [0, Math.PI / 2, 0]) }));
/** Паспорт вещи в руке. */
export const held = (size: V3, parts: () => (Part | Part[])[], tris = 2400): Defined => define({ kind: 'weapon', size, tris, bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }], points: { grip: [0, 0, 0] }, parts: () => parts().map((p) => (Array.isArray(p) ? p : [p])) });
