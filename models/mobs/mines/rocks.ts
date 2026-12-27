// What mine dwellers are made of: boulders, crystals, hands on a shaft.
import { at, cone, fell, limb, M, poly, ss, tm, U, V, type Part, type Sdf, type Skin, type V3 } from '../../kit/index.ts';
import { chain, FUR } from '../common/beast.ts';

export const STONE = '#8f8ba0', GEM = '#b48cff', PALE = '#d9c4ff';
/** Faceted crystal: root, growth direction, length, thickness. */
export const gem = (p: V3, dir: V3, len: number, w = len * 0.17): Sdf => {
  const side = [0, 1, 2, 3, 4].map((k): V3 => [Math.cos(k * 1.2566), 0.16, Math.sin(k * 1.2566), w]);
  return tm(poly([...side, [0, -1, 0, len * 0.12], [0.9, 1, 0.3, len * 0.72], [-0.6, 1, -0.5, len * 0.78]], 0.012, len * 0.75, [0, len * 0.35, 0]), M.frame(p, dir, [0, 0.1, 1]));
};
/** Angular boulder, top hewn off. */
export const slab = (p: V3, r: V3, turn: V3, seed: number, n = 14): Sdf => at(fell(r[0], r[1], r[2], n, 0.03, seed, 0.35), p, turn);
/** Crystal paint: dark root, light tip, dir growth direction. */
export const tipped = (p: V3, dir: V3, len: number, low = '#6a4fc0', high = PALE) => { const d = V.norm(dir); return (x: number, y: number, z: number): V3 => { const t = ss(0, 1, V.dot(V.sub([x, y, z], p), d) / len); return V.mix(HEX(low), HEX(high), t); }; };
/** Cloth as a part: the third painting number is the distance to the cloth edge, keep it large, otherwise the back turns the hem color. */
export const cloth = { mat: 'cloth', paint: (x: number, y: number): V3 => [x, y, 7.9] } as const satisfies Partial<Part>;
const HEX = (h: string): V3 => { const n = parseInt(h.slice(1), 16), f = (v: number): number => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
/** Arm holding a shaft: shoulder and elbow are own, the fist rides bone gripL or gripR, the forearm reaches. d: where the shaft goes. */
export function haftArm(side: 'L' | 'R', sh: V3, el: V3, ha: V3, d: V3, r: V3, k: number, o: Partial<Part> & { fist?: string } = {}): Part[] {
  const base = chain('chest', [`arm.${side}`, sh, el, 0.1 * k], [`fore.${side}`, el, ha, 0.09 * k]), dir = V.norm(V.sub(ha, el)), L = V.len(V.sub(ha, el));
  const skin = (x: number, y: number, z: number): Skin => { const t = V.dot(V.sub([x, y, z], el), dir) / L; return t > 0.25 ? [`fore.${side}`, `grip${side}`, 1 - ss(0.25, 0.92, t)] : base(x, y, z); };
  const X = M.frame(ha, d, V.norm(V.sub(ha, el)), k);
  return [
    { name: 'arms', n: U(0.05 * k, limb(sh, el, r[0], r[1], 8, 0.04), limb(el, V.add(ha, V.mul(dir, -0.02)), r[1] * 1.05, r[2], 8, 0.04)), asym: true, mat: o.mat ?? 'skin', paint: o.paint, col: o.col ?? FUR.limb, h: 0.024 * k, facets: 84, bev: 0.018, cull: 0.06, skin },
    // fingers wrap the shaft
    { name: 'fists', n: tm(U(0.02, fell(0.13, 0.15, 0.12, 14, 0.03, 5), [-1.2, -0.4, 0.4, 1.2].map((i) => at(fell(0.075, 0.045, 0.06, 9, 0.018, 3), [0.03, i * 0.082, 0.11]))), X), X, asym: true, mat: 'skin', col: o.fist ?? '#6a5fa4', h: 0.0195 * k, facets: 90, bev: 0.012, cull: 0.04, bone: `grip${side}` },
  ];
}
/** Beard of stalactites. */
export const icicles = (list: readonly V3[], w: number): Sdf => U(0.03, list.map(([x, y, z, l]) => cone([x, y, z], [x * 0.92, y - l, z + 0.03], w, 0.016)));
