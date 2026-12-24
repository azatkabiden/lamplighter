// Дорожки из плитняка: от площади к каждому порогу. Место [17, 11].
import { curve, define, rng, V, type Part, type V3 } from '../kit/index.ts';
import { Bunch, linear } from '../common/lib.ts';
import { flag, PAVE, paving } from './kit.ts';
/** Точки в клетках лагеря. */
const WAYS: readonly (readonly (readonly [number, number])[])[] = [
  [[18.2, 12.8], [17.4, 11.2], [18.4, 9.2], [19.3, 7.6]], [[17.4, 11.2], [15.6, 11.3], [14.1, 10.6]], 
];
/** Плитки кладём по кривой со смещением: крупные и мелкие вперемешку. */
export function pave(b: Bunch, way: readonly (readonly [number, number])[], from: readonly [number, number], R: ReturnType<typeof rng>): void {
  const P = curve(way.map(([x, z]): V3 => [x - from[0], 0, z - from[1]]), 60); let d = 9, side = 1;
  for (let i = 1; i < P.length; i++) { d += V.len(V.sub(P[i], P[i - 1])); if (d < 0.36) continue; d = 0; side = -side; const t = V.norm(V.sub(P[i], P[i - 1])), k = side * R.r(0.24, 0.34); flag(P[i][0] - t[2] * k, P[i][2] + t[0] * k, R.r(0.27, 0.36), R.r(0.035, 0.055), R, linear(R.pick(PAVE)), b); if (R() < 0.45) flag(P[i][0] + t[2] * k * 1.6, P[i][2] - t[0] * k * 1.6, R.r(0.12, 0.18), 0.035, R, linear(R.pick(PAVE)), b); }
}
export default define({ kind: 'house', size: [6, 0.1, 6], slack: 8, tris: 12000, options: { ground: -0.3 }, parts(): Part[] { const R = rng(7), b = new Bunch(); for (const w of WAYS) pave(b, w, [17, 11], R); return [paving(b)]; } });
