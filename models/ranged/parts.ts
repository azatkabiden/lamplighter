// Ranged weapon parts. Bow and projectiles are built to the sizes in src/view/hero/bow.ts: the game draws the string there.
import { BOW } from '../../src/view/hero/bow.ts';
import { at, ball, cone, fell, node, prism, smax, torus, tube, U, type Part, type Sdf, type V3 } from '../kit/index.ts';
import { brass, dark, gold, iron, K } from '../melee/parts.ts';

export { K };
/** A rare item is darker, with gold and fire; a common one of wood and iron. */
export const trim = (rare: boolean): Partial<Part> => (rare ? gold : brass);
export const metal = (rare: boolean): Partial<Part> => (rare ? { ...dark, col: '#5f6a86' } : { ...iron, col: '#8791a3' });
/** Round shaft along Y with a palm swell exactly to the shared radius. */
export const rod = (a: number, b: number, r: number, k = 0.008): Sdf => at(prism(b - a, r, r, 14, k), [0, a, 0]);

/** Flat bow limb: a ribbon through points [x, y], width w along z and thickness t taper to the end. */
export function limb(p: readonly (readonly [number, number])[], w: readonly [number, number], t: readonly [number, number]): Sdf {
  const n = p.length - 1, c: V3 = [(p[0][0] + p[n][0]) / 2, (p[0][1] + p[n][1]) / 2, 0], r = Math.hypot(p[n][0] - p[0][0], p[n][1] - p[0][1]) / 2 + 0.09;
  return node((x, y, z) => {
    let d = 9, u = 0;
    for (let i = 0; i < n; i++) { const [ax, ay] = p[i], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, q = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), e = Math.hypot(x - ax - dx * q, y - ay - dy * q); if (e < d) { d = e; u = (i + q) / n; } }
    return smax(d - (t[0] + (t[1] - t[0]) * u), Math.abs(z) - (w[0] + (w[1] - w[0]) * u), 0.008) * 0.9;
  }, c, r);
}
/** Arrow along +Z: nock at zero. */
export function arrow(long: number, bone?: string, turn: (n: Sdf) => Sdf = (n) => n): Part[] {
  const own = bone ? { bone, loose: true } : {}, feather = (a: number): Sdf => at(node((x, y, z) => smax(smax(Math.abs(x) - 0.0065, y - 0.012 - 0.036 * Math.min(1, Math.max(0, (0.19 - z) / 0.09)), 0.003), smax(Math.abs(z - 0.11) - 0.08, -y, 0.003), 0.003), [0, 0.02, 0.11], 0.1), [0, 0, 0], [0, 0, a]);
  return [
    { name: 'pike', n: turn(cone([0, 0, 0.005], [0, 0, long - 0.06], 0.0125, 0.0125)), mat: 'wood', col: '#a87b4a', h: 0.0075, tris: 90, ...own },
    { name: 'spearhead', n: turn(U(0.004, at(prism(0.1, 0.03, 0.002, 4, 0.002, { sx: 1, sz: 0.5 }), [0, 0, long - 0.08], [Math.PI / 2, 0, 0]), cone([0, 0, long - 0.11], [0, 0, long - 0.05], 0.017, 0.017))), ...iron, col: '#a9b3c4', h: 0.0075, tris: 110, ...own },
    { name: 'fletching', n: turn(U(0, [0, 2.094, 4.189].map(feather))), mat: 'cloth', col: '#c8452c', h: 0.0055, tris: 200, ...own },
  ];
}
/** Round bomb with the fuse up along Y, middle at zero. */
export const bomb = (r: number, bone?: string, put: (n: Sdf) => Sdf = (n) => n): Part[] => {
  const own = bone ? { bone, loose: true } : {};
  return [
    { name: 'bomb', n: put(at(fell(r, r, r, 26, 0.012, 7), [0, 0, 0])), ...dark, col: '#474c63', h: 0.0115, tris: 320, wear: 0.02, ...own },
    { name: 'neck opening', n: put(U(0.004, at(prism(0.045, 0.035, 0.03, 8, 0.006), [0, r * 0.86, 0]), at(torus(r * 0.97, 0.012, 0.016, 0.004), [0, 0, 0]))), ...brass, h: 0.009, tris: 230, ...own },
    { name: 'wick', n: put(tube([[0, r + 0.02, 0], [0.015, r + 0.06, 0], [0.045, r + 0.085, 0.01]], 0.0085)), mat: 'cloth', col: '#d8c39a', h: 0.0065, tris: 70, ...own },
    { name: 'spark', n: put(at(ball(0.02), [0.048, r + 0.088, 0.01])), mat: 'gem', col: '#ffb040', shine: 0.9, h: 0.0085, tris: 50, ...own },
  ];
};
/** Disc ring: rim of radius R in the XZ plane, blade outside. fist: angle where the rim is round for the fist. */
export function hoop(rare: boolean, fist?: number): { rim: Sdf; edge: Sdf; glow: Sdf; studs: Sdf } {
  const R = DISC, near = (x: number, z: number): number => { if (fist === undefined) return 0; const a = Math.atan2(z, x) - fist, d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return 1 - Math.min(1, Math.max(0, (d - 0.4) / 0.4)); };
  return {
    rim: node((x, y, z) => { const g = near(x, z), q = Math.hypot(x, z) - R; return Math.hypot(q, y / (0.85 + 0.15 * g)) - (0.022 + 0.0065 * g); }, [0, 0, 0], R + 0.04),
    edge: node((x, y, z) => { const q = Math.hypot(x, z) - R, a = Math.atan2(z, x) * (rare ? 8 : 6), w = 0.062 + (rare ? 0.02 * Math.max(0, Math.sin(a)) : 0.012 * Math.abs(Math.sin(a / 2))); return smax(smax(Math.abs(y) - 0.0055 - Math.max(0, 0.05 - q) * 0.2, q - w, 0.003), smax(-q + 0.004, near(x, z) * 0.2 - 0.02 - 0.0, 0.002), 0.003) * 0.8; }, [0, 0, 0], R + 0.09),
    // glowing insert between rim and blade, broken at the fist
    glow: node((x, y, z) => { const q = Math.hypot(x, z) - R - 0.031; return smax(Math.hypot(q, y) - 0.0155, near(x, z) * 0.2 - 0.03, 0.006) * 0.8; }, [0, 0, 0], R + 0.06),
    studs: U(0, Array.from({ length: rare ? 4 : 3 }, (_, i) => { const n = rare ? 4 : 3, a = (fist ?? 0) + Math.PI / n + (i / n) * Math.PI * 2; return at(fell(0.032, 0.03, 0.032, 14, 0.006, 3), [Math.cos(a) * R, 0, Math.sin(a) * R]); })),
  };
}
/** Disc rim radius, m. */
export const DISC = 0.19;
export { BOW };
