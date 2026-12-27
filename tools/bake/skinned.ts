// Model points on bones: for pose checks without rendering.
import { UNIT, type Model } from '../../src/view/render/model.ts';
import { RIG } from '../../src/view/hero/body.ts';

/** Position, normal, two bones and first weight. at and n: where they are this frame, in hero axes. */
export type Cloud = { count: number; p: Float32Array; pn: Float32Array; bones: Uint8Array; w: Float32Array; at: Float32Array; n: Float32Array };
export type Vertex = { x: number; y: number; z: number; nx: number; ny: number; nz: number; a: string; b: string; /** Weight of bone a. */ w: number; mat: number };
/** Collect vertices passing the filter; every: take every n-th. */
export function cloud(m: Model, pick: (v: Vertex) => boolean = () => true, every = 1): Cloud {
  const p: number[] = [], pn: number[] = [], bones: number[] = [], w: number[] = [];
  let k = 0;
  for (const g of Object.values(m.lods[0])) for (let i = 0; i < g.position.length / 4; i++) {
    const s = g.skin, q = i * 4, v: Vertex = { x: g.position[q] * UNIT, y: g.position[q + 1] * UNIT, z: g.position[q + 2] * UNIT, nx: g.normal[q] / 127, ny: g.normal[q + 1] / 127, nz: g.normal[q + 2] / 127, a: s ? RIG.bones[s[q]].name : '', b: s ? RIG.bones[s[q + 1]].name : '', w: s ? s[q + 2] / 255 : 1, mat: g.bake[q + 3] };
    if (!pick(v) || k++ % every) continue;
    p.push(v.x, v.y, v.z); pn.push(v.nx, v.ny, v.nz); bones.push(s ? s[q] : 0, s ? s[q + 1] : 0); w.push(v.w);
  }
  const n = w.length;
  return { count: n, p: Float32Array.from(p), pn: Float32Array.from(pn), bones: Uint8Array.from(bones), w: Float32Array.from(w), at: new Float32Array(n * 3), n: new Float32Array(n * 3) };
}
/** Place points by bones. */
export function pose(c: Cloud, w: ArrayLike<number>, normals = false): void {
  const R = RIG.rest;
  for (let i = 0; i < c.count; i++) for (let r = 0; r < 3; r++) {
    const q = i * 3, k = c.w[i]; let v = 0, m = 0;
    for (let e = 0; e < 2; e++) {
      const u = e ? 1 - k : k; if (u <= 0) continue;
      const b = c.bones[i * 2 + e], t = b * 12 + r * 4, l = b * 3;
      v += u * (w[t] * (c.p[q] - R[l]) + w[t + 1] * (c.p[q + 1] - R[l + 1]) + w[t + 2] * (c.p[q + 2] - R[l + 2]) + w[t + 3]);
      if (normals) m += u * (w[t] * c.pn[q] + w[t + 1] * c.pn[q + 1] + w[t + 2] * c.pn[q + 2]);
    }
    c.at[q + r] = v; if (normals) c.n[q + r] = m;
  }
}
/** Indices of the k nearest b points for each a point at rest, closer than far. */
export function near(a: Cloud, b: Cloud, k: number, far: number): Int32Array {
  const out = new Int32Array(a.count * k).fill(-1);
  for (let i = 0; i < a.count; i++) {
    const d: [number, number][] = [];
    for (let j = 0; j < b.count; j++) { const l = Math.hypot(a.p[i * 3] - b.p[j * 3], a.p[i * 3 + 1] - b.p[j * 3 + 1], a.p[i * 3 + 2] - b.p[j * 3 + 2]); if (l < far) d.push([l, j]); }
    d.sort((x, y) => x[0] - y[0]); for (let e = 0; e < Math.min(k, d.length); e++) out[i * k + e] = d[e][1];
  }
  return out;
}
