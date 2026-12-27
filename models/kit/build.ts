// Model build from parts: mesh, occlusion, edges, gaps, color, bones. Also checks that nothing floats and there are no holes.
import { GLOW, MAT, PAINT_PERIOD, UNIT, type Bone, type Group, type GroupName, type Lod, type Model } from '../../src/view/render/model.ts';
import { clamp, hex, M, V, type Frame, type V3 } from './math.ts';
import { decimate, surface } from './mesh.ts';
import { flip, node, U, type Sdf } from './sdf.ts';
import type { Mesh } from './sheet.ts';

export type MatName = keyof typeof MAT;
/** '#rrggbb', a linear color or a function of position: (x, y, z, upward tilt, vertex index). */
export type Color = string | V3 | ((x: number, y: number, z: number, up: number, i: number) => V3);
/** Two bones and the weight of the first. */
export type Skin = readonly [string, string, number];

/** Model part: shape n or ready mesh, material and color. The rest is optional. */
export type Part = {
  /** Name for reports and checks. */
  name?: string;
  n?: Sdf; mesh?: Mesh;
  mat?: MatName; col?: Color;
  /** Grid step, m: 0.01 small, 0.02 normal, 0.04 large. */
  h?: number;
  /** How many triangles to keep. */
  tris?: number;
  /** Hewn shape: this many flat faces, each with bevel bev; 0 without a bevel, 7 times cheaper. */
  facets?: number; bev?: number;
  /** Worn edge width, m. */
  wear?: number;
  /** Part axes: the painting follows them. Usually the same Frame that places the shape. */
  X?: Frame;
  /** Own painting in meters. local: coordinates in X axes without offset (needed by the hero's handiwork). */
  paint?: (x: number, y: number, z: number) => V3; local?: boolean;
  /** Painting offset: differs between neighboring stones and boards. */
  seed?: number;
  group?: GroupName;
  /** Self-lit, receives no light. */
  glow?: keyof typeof GLOW;
  /** Emission on top of normal light, 0…1 (1 is ×4). */
  shine?: number;
  /** How much moss is allowed, 0…1. Default 1 for stone. */
  moss?: number;
  /** Wind sway at the point, m. */
  sway?: (x: number, y: number, z: number) => number;
  bone?: string; skin?: (x: number, y: number, z: number) => Skin;
  /** Add a reflection across x = 0; bones with ".L" become ".R". The cheapest way to symmetry. */
  mirror?: boolean;
  /** Remove the unseen deeper than this, m; false keeps it. */
  cull?: number | false;
  noAO?: boolean;
  /** Invisible: only occludes neighbors. tag: does not occlude parts with the same tag. */
  ghost?: boolean; tag?: string;
  /** Smooth normals over a radius, m, and by how much: for face and cloth. */
  soft?: readonly [number, number];
  /** Smile for the skin material, 0…1. */
  smile?: number;
  /** Do not check: loose may float (a light), asym need not be symmetric, tuck is cloth tucked inside. */
  loose?: boolean; asym?: boolean; tuck?: boolean;
};
export type BuildOptions = {
  /** Occlusion range multiplier: 1 small thing, 1.2 house, 1.7 giant. */
  ao?: number;
  /** Ground height: the bottom darkens from it. */
  ground?: number;
  bones?: readonly Bone[];
  /** Model is symmetric in x: check it. */
  symmetric?: boolean;
  /** Triangle count multiplier. */
  detail?: number;
};
export type Built = { lod: Lod; parts: { name: string; tris: number }[]; issues: string[] };

type Raw = { pos: number[]; nor: number[]; col: number[]; bake: number[]; paint: number[]; sway: number[]; moss: number[]; shine: number[]; skin: number[]; idx: number[] };
const raw = (): Raw => ({ pos: [], nor: [], col: [], bake: [], paint: [], sway: [], moss: [], shine: [], skin: [], idx: [] });
const FAR = (): number => 1e6;
const at3 = (a: ArrayLike<number>, i: number): number[] => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
const union = (l: Sdf[]): Sdf['f'] => (l.length ? U(0, l).f : FAR);
const swapSide = (b: string): string => (b.endsWith('.L') ? b.slice(0, -2) + '.R' : b.endsWith('.R') ? b.slice(0, -2) + '.L' : b);

function ballOf(m: Mesh): Sdf {
  const n = m.pos.length / 3, c = [0, 0, 0];
  for (let i = 0; i < m.pos.length; i++) c[i % 3] += m.pos[i] / n;
  let r = 0;
  for (let i = 0; i < n; i++) r = Math.max(r, V.len(V.sub(at3(m.pos, i), c)));
  return node(FAR, c, r);
}

export function build(list: (Part | Part[])[], o: BuildOptions = {}): Built {
  const parts = list.flat(), groups: Partial<Record<GroupName, Raw>> = {}, issues: string[] = [], stat: Built['parts'] = [], aoK = o.ao ?? 1, ground = o.ground ?? -1e9;
  const boneId = new Map(o.bones?.map((b, i) => [b.name, i]));
  const nodeOf = parts.map((p) => p.n ?? ballOf(p.mesh!)), nameOf = (p: Part): string => p.name ?? p.mat ?? '?';
  type Solid = { p: Part; n: Sdf };
  const solid: Solid[] = parts.flatMap((p) => (!p.n || p.noAO ? [] : p.mirror ? [{ p, n: p.n }, { p: { ...p }, n: flip(p.n) }] : [{ p, n: p.n }]));
  const near = (n: Sdf, reach: number, skip: (s: Solid) => boolean): Sdf[] => solid.filter((s) => !skip(s) && V.len(V.sub(s.n.c, n.c)) < s.n.r + n.r + reach).map((s) => s.n);
  const points: number[][] = []; // vertices of each part: for checking joints

  parts.forEach((p, index) => {
    points.push([]);
    if (p.ghost) return;
    const n = nodeOf[index], h = p.h ?? 0.02, F = n.f, own = near(n, 0.35 * aoK, (s) => s.p === p || !!(s.p.ghost && s.p.tag === p.tag)), others = union(own), hard = union(near(n, 0, (s) => s.p === p || !!s.p.ghost));
    const g = (groups[p.group ?? 'solid'] ??= raw()), first = g.pos.length / 3, tri0 = g.idx.length, mat = p.glow ? MAT.glow : MAT[p.mat ?? 'plain'];
    const col = p.col ?? '#ffffff', cf = typeof col === 'function' ? col : null, cc = cf ? null : typeof col === 'string' ? hex(col) : (col as V3), sd = p.seed ?? index * 1.37, shift = p.paint || p.local || p.mesh ? [0, 0] : [(sd * 3.1) % PAINT_PERIOD, (sd * 1.7) % PAINT_PERIOD];
    const bone = (b: string): number => { const i = boneId.get(b); if (i === undefined) throw new Error(`${nameOf(p)}: no bone “${b}”`); return i; };
    const emit = (x: number, y: number, z: number, nx: number, ny: number, nz: number, ao: number, edge: number, gap: number, uv?: V3): number => {
      const c = cf ? cf(x, y, z, ny, g.pos.length / 3 - first) : cc!, u = uv ?? (p.paint ? p.paint(x, y, z) : p.X ? M.inv(p.X, x, y, z) : [x, y, z]);
      g.pos.push(x, y, z); g.nor.push(nx, ny, nz); g.col.push(c[0], c[1], c[2]);
      g.bake.push(ao, edge, p.glow ? GLOW[p.glow] / 255 : mat === MAT.skin ? (p.smile ?? 0) : gap, mat);
      g.paint.push(u[0] + shift[0], u[1] + shift[1], u[2]);
      g.sway.push(p.sway ? p.sway(x, y, z) : 0); g.moss.push(p.moss ?? (mat === MAT.stone ? 1 : 0)); g.shine.push(p.shine ?? 0);
      if (o.bones) { const s = p.skin ? p.skin(x, y, z) : ([p.bone ?? o.bones[0].name, p.bone ?? o.bones[0].name, 1] as const); g.skin.push(bone(s[0]), bone(s[1]), clamp(s[2])); }
      return g.pos.length / 3 - 1;
    };
    if (p.mesh) fromMesh(p.mesh); else fromShape();
    points[index] = g.pos.slice(first * 3);
    check(g, first, tri0);
    wrapPaint(g, first);
    if (p.mirror) twin(g, first, tri0);
    stat.push({ name: nameOf(p), tris: (g.idx.length - tri0) / 3 });

    /** Ready mesh: occlusion from neighbors plus its own. */
    function fromMesh(m: Mesh): void {
      const HS = [0.03, 0.07, 0.14, 0.26];
      let deep = 0, deepest = 0;
      for (let i = 0; i < m.pos.length / 3; i++) {
        const [x, y, z] = at3(m.pos, i), [a, b, c] = at3(m.nor, i);
        let oc = 0;
        if (!p.noAO) for (const l0 of HS) { const l = l0 * aoK; oc += 0.25 * clamp(1 - Math.min(others(x + a * l, y + b * l, z + c * l), y + b * l - ground) / l, 0, 1.2); }
        emit(x, y, z, a, b, c, clamp((1 - oc * 1.05) * m.ao[i]), m.edge[i], m.gap[i], p.paint ? undefined : at3(m.paint, i));
        const d = hard(x, y, z);
        if (d < -0.004) { deep++; deepest = Math.min(deepest, d); }
      }
      if (p.mat === 'cloth' && !p.tuck && deep) issues.push(`${nameOf(p)}: fabric inside the body, points ${deep}, deepest ${(-deepest * 1000).toFixed(0)} mm`);
      for (let t = 0; t < m.idx.length; t += 3) { // match winding with normals, otherwise the face is invisible
        let [i, j, k] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]];
        const a = at3(m.pos, i), c = V.cross(V.sub(at3(m.pos, j), a), V.sub(at3(m.pos, k), a)), q = V.add(V.add(at3(m.nor, i), at3(m.nor, j)), at3(m.nor, k));
        if (V.dot(c, q) < 0) [j, k] = [k, j];
        g.idx.push(first + i, first + j, first + k);
      }
    }

    function fromShape(): void {
      let { P, T } = surface(n, h);
      const nv = P.length / 3, w = p.wear ?? 0.035, e = h * 0.4;
      if (!T.length) { issues.push(`${nameOf(p)}: empty part, step ${h} is too coarse or the shape is outside its sphere`); return; }
      if (p.cull !== false && hard !== FAR) { const inside = new Uint8Array(nv), lim = -(p.cull ?? h * 0.8); for (let i = 0; i < nv; i++) inside[i] = hard(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) < lim ? 1 : 0; const Q: number[] = []; for (let t = 0; t < T.length; t += 3) if (!(inside[T[t]] && inside[T[t + 1]] && inside[T[t + 2]])) Q.push(T[t], T[t + 1], T[t + 2]); T = Int32Array.from(Q); if (!T.length) return; }
      const D = (x: number, y: number, z: number): number => Math.min(F(x, y, z), others(x, y, z), y - ground), HS = [0.02, 0.05, 0.11, 0.2, 0.34], WS = [0.16, 0.22, 0.24, 0.22, 0.16];
      const occ = (x: number, y: number, z: number, a: V3): number => { if (p.noAO) return 1; let oc = 0; for (let q = 0; q < 5; q++) { const l = HS[q] * aoK + h * 0.3; oc += WS[q] * clamp(1 - D(x + a[0] * l, y + a[1] * l, z + a[2] * l) / l, 0, 1.25); } return clamp(1 - oc * 1.15); };
      const grad = (x: number, y: number, z: number, s: number): number[] => V.norm([F(x + s, y, z) - F(x - s, y, z), F(x, y + s, z) - F(x, y - s, z), F(x, y, z + s) - F(x, y, z - s)]);
      const N = new Float32Array(nv * 3), A = new Float64Array(nv * 2), B = new Float32Array(nv * 3), used = new Uint8Array(nv);
      for (const t of T) used[t] = 1;
      for (let i = 0; i < nv; i++) if (used[i]) {
        const [x, y, z] = at3(P, i);
        let a = grad(x, y, z, e);
        if (p.soft) a = V.norm(V.mix(a, grad(x, y, z, p.soft[0]), p.soft[1]));
        N.set(a, i * 3);
        if (p.facets) continue;
        const t = V.norm(V.cross(a, Math.abs(a[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0])), b = V.cross(a, t);
        let c = 0;
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c += F(x + (t[0] * u + b[0] * v) * w, y + (t[1] * u + b[1] * v) * w, z + (t[2] * u + b[2] * v) * w);
        c /= 4 * w;
        B[i * 3] = occ(x, y, z, a); B[i * 3 + 1] = clamp((c - 0.045) * 5.5); B[i * 3 + 2] = clamp(-c * 6);
        A[i * 2] = B[i * 3 + 1] * w * 0.55; A[i * 2 + 1] = B[i * 3] * w * 0.8;
      }
      const d = decimate(P, T, A, Math.round((p.facets ?? p.tris ?? 1e9) * (o.detail ?? 1)), p.facets ? 0 : 2e-11, p.facets ? 0.05 : 0.35, (x, y, z) => hard(x, y, z) < h * 0.1);
      if (p.facets) chop(d.keep.map((v) => at3(P, v)), d.keep.map((v) => at3(N, v)), d.T, occ);
      else {
        for (const v of d.keep) emit(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], N[v * 3], N[v * 3 + 1], N[v * 3 + 2], B[v * 3], B[v * 3 + 1], B[v * 3 + 2]);
        for (const t of d.T) g.idx.push(first + t);
      }
      holes(d.keep.map((v) => at3(P, v)), d.T);
    }

    /** Hewn part: each face has a flat middle and a bevel toward neighbors. */
    function chop(Vt: number[][], vn: number[][], T: number[], occ: (x: number, y: number, z: number, a: V3) => number): void {
      const m = T.length / 3, nv = Vt.length, fn: number[][] = [], ct: number[][] = [], ar: number[] = [], em = new Map<number, number[]>(), ao = new Map<number, number>(), bev = p.bev ?? 0.012;
      for (let t = 0; t < m; t++) {
        const [i, j, k] = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], c = V.cross(V.sub(Vt[j], Vt[i]), V.sub(Vt[k], Vt[i]));
        ar.push(V.len(c) / 2); fn.push(V.norm(c)); ct.push(V.mul(V.add(V.add(Vt[i], Vt[j]), Vt[k]), 1 / 3));
        for (const [u, v] of [[i, j], [j, k], [k, i]]) { const q = u < v ? u * nv + v : v * nv + u, l = em.get(q); if (l) l.push(t); else em.set(q, [t]); }
      }
      for (let t = 0; t < m; t++) {
        if (ar[t] < 1e-9) continue;
        const id = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], C = id.map((i) => Vt[i]), n0 = fn[t], L = [0, 1, 2].map((i) => V.len(V.sub(C[(i + 1) % 3], C[(i + 2) % 3]))), w1 = Math.min(bev, ((2 * ar[t]) / (L[0] + L[1] + L[2])) * 0.6), bc = L.map((l) => (w1 * l) / (2 * ar[t]));
        const iv = [0, 1, 2].map((i) => { const j = (i + 1) % 3, k = (i + 2) % 3, q = V.add(V.add(V.mul(C[i], 1 - bc[j] - bc[k]), V.mul(C[j], bc[j])), V.mul(C[k], bc[k])); return emit(q[0], q[1], q[2], n0[0], n0[1], n0[2], occ(q[0], q[1], q[2], n0), 0, 0); });
        g.idx.push(...iv);
        if (bev === 0) continue; // flat faces without bevel: cheap for fur and far parts
        for (let k = 0; k < 3; k++) {
          const i = (k + 1) % 3, j = (k + 2) % 3, u = id[i], v = id[j], q = u < v ? u * nv + v : v * nv + u, other = em.get(q)!.find((z) => z !== t);
          let ne = n0, edge = 0.6, gap = 0;
          if (other !== undefined) { const an = Math.acos(clamp(V.dot(n0, fn[other]), -1, 1)), out = V.dot(n0, V.sub(ct[other], ct[t])) < 0; if (an >= 0.05 && an < 2.9) ne = V.norm(V.add(n0, fn[other])); edge = out ? clamp((an - 0.12) * 1.5) : 0; gap = out ? 0 : clamp(an * 1.2); }
          const corner = (c: number): number => { const key = q * 4 + (c === u ? 0 : 1), P = Vt[c]; let a = ao.get(key); if (a === undefined) ao.set(key, (a = occ(P[0], P[1], P[2], vn[c]))); return emit(P[0], P[1], P[2], ne[0], ne[1], ne[2], a, edge, gap); };
          const a = corner(u), b = corner(v);
          g.idx.push(a, b, iv[j], a, iv[j], iv[i]);
        }
      }
    }

    /** An open edge is allowed only where a neighbor covers it. */
    function holes(P: number[][], T: number[]): void {
      const nv = P.length, open = new Set<number>();
      for (let t = 0; t < T.length; t += 3) for (let c = 0; c < 3; c++) { const u = T[t + c], v = T[t + ((c + 1) % 3)], k = u < v ? u * nv + v : v * nv + u; if (!open.delete(k)) open.add(k); }
      let bad = 0, where: number[] = [];
      for (const k of open) { const q = V.mix(P[Math.floor(k / nv)], P[k % nv], 0.5); if (hard(q[0], q[1], q[2]) > h * 1.3) { bad++; where = q; } }
      if (bad) issues.push(`${nameOf(p)}: a hole, open edges ${bad}, around ${where.map((v) => v.toFixed(2)).join(', ')}`);
    }
    function check(q: Raw, v0: number, t0: number): void {
      let wrong = 0, count = 0, where: number[] = [];
      for (let t = t0; t < q.idx.length; t += 3) {
        const [i, j, k] = [q.idx[t], q.idx[t + 1], q.idx[t + 2]], a = at3(q.pos, i), c = V.cross(V.sub(at3(q.pos, j), a), V.sub(at3(q.pos, k), a)), nn = V.add(V.add(at3(q.nor, i), at3(q.nor, j)), at3(q.nor, k));
        count++;
        if (V.dot(V.norm(c), V.norm(nn)) < -0.25 && V.len(c) > 2e-6) { wrong++; where = a; }
      }
      if (wrong > Math.max(4, count * 0.01)) issues.push(`${nameOf(p)}: inverted faces ${wrong} of ${count}, around ${where.map((v) => v.toFixed(2)).join(', ')}`);
      for (let i = v0 * 3; i < q.pos.length; i++) if (!Number.isFinite(q.pos[i]) || !Number.isFinite(q.nor[i])) { issues.push(`${nameOf(p)}: not a number in the vertices`); break; }
    }
    function twin(q: Raw, v0: number, t0: number): void {
      const v1 = q.pos.length / 3, t1 = q.idx.length, d = v1 - v0;
      for (let i = v0; i < v1; i++) {
        q.pos.push(-q.pos[i * 3], q.pos[i * 3 + 1], q.pos[i * 3 + 2]); q.nor.push(-q.nor[i * 3], q.nor[i * 3 + 1], q.nor[i * 3 + 2]);
        for (const k of ['col', 'paint'] as const) q[k].push(...at3(q[k], i));
        q.bake.push(...q.bake.slice(i * 4, i * 4 + 4));
        for (const k of ['sway', 'moss', 'shine'] as const) q[k].push(q[k][i]);
        if (o.bones) q.skin.push(...[0, 1].map((k) => bone(swapSide(o.bones![q.skin[i * 3 + k]].name))), q.skin[i * 3 + 2]);
      }
      for (let t = t0; t < t1; t += 3) q.idx.push(q.idx[t] + d, q.idx[t + 2] + d, q.idx[t + 1] + d);
    }
  });
  joints(parts, nodeOf, points, ground, issues);
  if (o.symmetric) symmetry(parts, points, solid.filter((s) => !s.p.ghost).map((s) => s.n), issues);
  const lod: Lod = {};
  for (const k of ['solid', 'leaf', 'glass'] as const) if (groups[k]?.idx.length) lod[k] = quantize(groups[k]!, !!o.bones);
  return { lod, parts: stat, issues: [...new Set(issues)] };
}

/** Painting repeats every 4 m: shift the whole part to fit within ±8. */
function wrapPaint(g: Raw, first: number): void {
  for (let k = 0; k < 3; k++) {
    let lo = Infinity, hi = -Infinity;
    for (let i = first; i < g.pos.length / 3; i++) { lo = Math.min(lo, g.paint[i * 3 + k]); hi = Math.max(hi, g.paint[i * 3 + k]); }
    const s = hi > 7.95 || lo < -7.95 ? Math.round((lo + hi) / 2 / PAINT_PERIOD) * PAINT_PERIOD : 0;
    if (s) for (let i = first; i < g.pos.length / 3; i++) g.paint[i * 3 + k] -= s;
  }
}

/** Nothing floats: every part touches others or the ground. */
function joints(parts: Part[], nodes: Sdf[], points: number[][], ground: number, issues: string[]): void {
  const live = parts.map((_, i) => i).filter((i) => points[i].length && !parts[i].loose), up = new Map(live.map((i) => [i, i])), TOUCH = 0.004;
  const root = (i: number): number => { while (up.get(i) !== i) i = up.get(i)!; return i; };
  const touches = (a: number, b: number): boolean => {
    const F = parts[b].n?.f, P = points[a], B = nodes[b];
    for (let i = 0; i < P.length; i += 3) {
      if ((P[i] - B.c[0]) ** 2 + (P[i + 1] - B.c[1]) ** 2 + (P[i + 2] - B.c[2]) ** 2 > (B.r + 0.03) ** 2) continue;
      if (F) { if (F(P[i], P[i + 1], P[i + 2]) < TOUCH) return true; } else { const Q = points[b]; for (let j = 0; j < Q.length; j += 3) if ((P[i] - Q[j]) ** 2 + (P[i + 1] - Q[j + 1]) ** 2 + (P[i + 2] - Q[j + 2]) ** 2 < 0.02 ** 2) return true; }
    }
    return false;
  };
  for (const a of live) for (const b of live) {
    if (a >= b || root(a) === root(b) || V.len(V.sub(nodes[a].c, nodes[b].c)) > nodes[a].r + nodes[b].r + 0.03) continue;
    if (touches(a, b) || touches(b, a)) up.set(root(a), root(b));
  }
  // the mirrored half holds itself: it is enough that the left one holds
  const sets = new Map<number, number[]>();
  for (const i of live) { const r = root(i), l = sets.get(r); if (l) l.push(i); else sets.set(r, [i]); }
  const main = [...sets.values()].sort((a, b) => b.reduce((s, i) => s + points[i].length, 0) - a.reduce((s, i) => s + points[i].length, 0))[0];
  for (const l of sets.values()) if (l !== main && !l.some((i) => { for (let k = 1; k < points[i].length; k += 3) if (points[i][k] < ground + 0.006) return true; return false; })) issues.push(`floating: ${l.map((i) => parts[i].name ?? parts[i].mat).slice(0, 4).join(', ')}`);
}

/** A mirrored vertex must lie on the model surface. */
function symmetry(parts: Part[], points: number[][], solids: Sdf[], issues: string[]): void {
  const all = union(solids);
  parts.forEach((p, i) => {
    if (p.asym || p.mirror || !p.n) return;
    const P = points[i];
    let bad = 0;
    for (let k = 0; k < P.length; k += 3) { const a = all(P[k], P[k + 1], P[k + 2]), b = all(-P[k], P[k + 1], P[k + 2]); if (a > -0.004 && Math.abs(a - b) > 0.006) bad++; }
    if (bad > P.length / 300) issues.push(`${p.name ?? p.mat}: asymmetric, points ${bad} of ${P.length / 3}`);
  });
}

const u8 = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
const i16 = (v: number, what: string): number => { const q = Math.round(v / UNIT); if (q < -32768 || q > 32767) throw new Error(`${what} ${v.toFixed(2)} m beyond the ±8 m limit`); return q; };
function quantize(g: Raw, bones: boolean): Group {
  const n = g.pos.length / 3, out: Group = { position: new Int16Array(n * 4), normal: new Int8Array(n * 4), color: new Uint8Array(n * 4), bake: new Uint8Array(n * 4), paint: new Int16Array(n * 4), index: n > 65535 ? Uint32Array.from(g.idx) : Uint16Array.from(g.idx) };
  if (bones) out.skin = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      out.position[i * 4 + k] = i16(g.pos[i * 3 + k], 'apex');
      out.normal[i * 4 + k] = Math.round(clamp(g.nor[i * 3 + k], -1, 1) * 127);
      out.color[i * 4 + k] = u8(Math.sqrt(Math.max(0, g.col[i * 3 + k])));
      out.paint[i * 4 + k] = i16(g.paint[i * 3 + k], 'painting');
      out.bake[i * 4 + k] = u8(g.bake[i * 4 + k]);
    }
    out.position[i * 4 + 3] = i16(g.sway[i], 'wind');
    out.normal[i * 4 + 3] = Math.round(clamp(g.moss[i]) * 127);
    out.color[i * 4 + 3] = u8(g.shine[i]);
    out.bake[i * 4 + 3] = g.bake[i * 4 + 3];
    if (out.skin) { out.skin[i * 4] = g.skin[i * 3]; out.skin[i * 4 + 1] = g.skin[i * 3 + 1]; out.skin[i * 4 + 2] = u8(g.skin[i * 3 + 2]); }
  }
  return out;
}

/** Finished model: ranks from detailed to simple, bones and named spots. */
export function model(builds: Built[], o: { bones?: readonly Bone[]; points?: Record<string, V3>; reach?: number } = {}): { model: Model; issues: string[]; parts: Built['parts'] } {
  let r = 0;
  for (const g of Object.values(builds[0].lod)) for (let i = 0; i < g.position.length; i += 4) r = Math.max(r, Math.hypot(g.position[i], g.position[i + 1], g.position[i + 2]) * UNIT);
  const m: Model = { lods: builds.map((b) => b.lod), radius: Math.round((r + (o.reach ?? 0)) * 100) / 100 };
  if (o.bones) m.bones = o.bones.map((b) => ({ ...b }));
  if (o.points) m.points = Object.fromEntries(Object.entries(o.points).map(([k, p]) => [k, [p[0], p[1], p[2]] as [number, number, number]]));
  return { model: m, issues: builds.flatMap((b) => b.issues), parts: builds[0].parts };
}
