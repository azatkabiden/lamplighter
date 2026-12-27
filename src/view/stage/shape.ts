// Model silhouette: the scene uses it to know an item covers the hero. Measured from the mesh, nothing to set by hand.
import type { Blocker } from '../camera/index.ts';
import { UNIT, type Model } from '../render/model.ts';

/** All sizes in model meters, middle at (cx, cz). A segment ±x or ±z runs along the long side. */
export interface Shape { cx: number; cz: number; x: number; z: number; r: number; top: number; /** Fraction r on each level bottom to top. */ wide: readonly number[] }

const FLOORS = 10;
/** Branch tips are sparse: silhouette slightly narrower than the farthest points. */
const TIPS = 0.92;
const known = new WeakMap<Model, Shape>();

export function shapeOf(model: Model): Shape {
  const old = known.get(model);
  if (old) return old;
  const lod = model.lods[Math.min(1, model.lods.length - 1)], groups = [lod?.solid, lod?.leaf].filter((g) => g !== undefined);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = 0;
  for (const { position: p } of groups) for (let i = 0; i < p.length; i += 4) {
    x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); top = Math.max(top, p[i + 1]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]);
  }
  const none = x1 < x0, hx = none ? 0 : ((x1 - x0) / 2) * UNIT, hz = none ? 0 : ((z1 - z0) / 2) * UNIT, cx = none ? 0 : ((x0 + x1) / 2) * UNIT, cz = none ? 0 : ((z0 + z1) / 2) * UNIT;
  const x = hx > hz * 1.35 ? hx - hz : 0, z = hz > hx * 1.35 ? hz - hx : 0, rows = new Array<number>(FLOORS).fill(0);
  top *= UNIT;
  const away = (p: Int16Array, i: number): number => Math.hypot(Math.max(0, Math.abs(p[i] * UNIT - cx) - x), Math.max(0, Math.abs(p[i + 2] * UNIT - cz) - z));
  const floor = (y: number): number => Math.min(FLOORS - 1, Math.max(0, Math.floor((y / top) * FLOORS)));
  if (top > 0) for (const { position: p, index } of groups) for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) {
    // an edge goes through levels entirely: a trunk has points only at bottom and top
    let a = index[t + k] * 4, b = index[t + ((k + 1) % 3)] * 4;
    if (p[a + 1] > p[b + 1]) [a, b] = [b, a];
    const ya = p[a + 1] * UNIT, yb = p[b + 1] * UNIT, ra = away(p, a), rb = away(p, b), from = floor(ya), to = floor(yb);
    for (let f = from; f <= to; f++) {
      const u = to === from ? 0 : Math.min(1, Math.max(0, (((f + 0.5) * top) / FLOORS - ya) / (yb - ya)));
      rows[f] = Math.max(rows[f], from === to ? Math.max(ra, rb) : f === from ? ra : f === to ? rb : ra + (rb - ra) * u);
    }
  }
  const r = Math.max(0.01, ...rows), shape = { cx, cz, x, z, r: r * TIPS, top, wide: rows.map((v) => v / r) };
  known.set(model, shape);
  return shape;
}

/** An item below a meter and thinner than a palm doesn't hide the hero. */
export const hides = (s: Shape, size: number): boolean => s.top * size > 1 && s.r * size > 0.12;

/** Obstacle from a model placed at (x, z) rotated turn. y: how much the model is raised. long: own half-length along X if the item is assembled from copies. */
export function blockerOf(s: Shape, id: number, x: number, z: number, turn: number, size: number, y = 0, long = s.x * size): Blocker {
  const c = Math.cos(turn), n = Math.sin(turn), mx = x + (s.cx * c + s.cz * n) * size, mz = z + (s.cz * c - s.cx * n) * size, dx = long * c + s.z * size * n, dz = s.z * size * c - long * n;
  return { id, x: mx - dx, z: mz - dz, x2: mx + dx, z2: mz + dz, r: s.r * size, y0: y, y1: y + s.top * size, wide: s.wide };
}
