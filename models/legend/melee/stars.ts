// Constellation star: hangs on the censer chain and flies around the hero by itself.
import { cone, fell, TAU, tube, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { at, ball, gold, lit, mass } from './deck.ts';

const LIGHT = '#a9c6ff';
/** Icosahedron vertices: poles on the chain axis, so the top ray goes into the mount. */
const rings = [0.46, -0.46].flatMap((y, k) => Array.from({ length: 5 }, (_, i): V3 => { const a = ((i + k * 0.5) / 5) * TAU, r = Math.sqrt(1 - y * y); return [Math.sin(a) * r, y, Math.cos(a) * r]; }));
const dirs: V3[] = [...rings, [0, 1, 0]];
export function stars(C: V3, on: (n: Sdf) => Sdf): Part[] {
  const tip = (d: V3, r: number): V3 => V.add(C, V.mul(d, r));
  return [
    mass('kernel', on(at(fell(0.105, 0.105, 0.105, 30, 0.008, 4, 0.12), C)), '#2f3c78', 420, { asym: true }),
    mass('rays', on(U(0.008, ...dirs.map((d) => cone(tip(d, 0.07), tip(d, 0.172), 0.05, 0.012)))), '#4a5aa6', 1000, { asym: true, h: 0.0095 }),
    { ...lit(on(U(0, ...dirs.map((d) => at(ball(0.0195), tip(d, 0.176))))), LIGHT, 700, 0.43), asym: true },
    { name: 'threads', n: on(U(0.002, ...[0, 1, 2, 3, 4].flatMap((i) => [tube([tip(rings[i], 0.165), tip(rings[(i + 1) % 5], 0.165)], 0.0078), tube([tip(rings[i], 0.165), tip(rings[5 + i], 0.165)], 0.0078)]))), ...gold, h: 0.007, tris: 820, asym: true },
  ];
}
