// Rough item from HOLDS[…].body segments: without a model the kind's stance and motions can already be checked.
import { UNIT, type Model } from '../../src/view/render/model.ts';
import type { Hold } from '../../src/view/hero/holds.ts';

/** Faceted tubes along segments: only points and faces, for checks, not display. */
export function rough(hold: Hold): Model | null {
  const pos: number[] = [], index: number[] = [], ring = 8, rows = 14;
  for (const [a, b, r] of hold.body) {
    const d = [0, 1, 2].map((k) => b[k] - a[k]), l = Math.hypot(...d) || 1, y = d.map((v) => v / l), far = Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const cross = (p: number[], q: number[]): number[] => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], x0 = cross(y, far), n = Math.hypot(...x0), x = x0.map((v) => v / n), z = cross(x, y), from = pos.length / 4;
    for (let i = 0; i <= rows; i++) for (let j = 0; j < ring; j++) { const w = (j / ring) * Math.PI * 2, t = i / rows; for (let k = 0; k < 3; k++) pos.push(Math.round((a[k] + d[k] * t + (x[k] * Math.cos(w) + z[k] * Math.sin(w)) * r) / UNIT)); pos.push(0); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < ring; j++) { const p = from + i * ring + j, q = from + i * ring + ((j + 1) % ring); index.push(p, q, p + ring, q, q + ring, p + ring); }
  }
  if (!index.length) return null;
  const n = pos.length / 4;
  return { lods: [{ solid: { position: Int16Array.from(pos), normal: new Int8Array(n * 4), color: new Uint8Array(n * 4), bake: new Uint8Array(n * 4), paint: new Int16Array(n * 4), index: Uint16Array.from(index) } }], radius: 2 };
}
