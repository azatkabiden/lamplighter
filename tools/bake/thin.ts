// Excess triangles: on flat spots a point merges into a neighbor if the shift is under a screen point and paints match.
// So a foe draws with one mesh near and far, and a crowd costs almost half.
import { orderIndex } from './order.ts';
import { MAT, UNIT, type Group, type GroupName, type Model } from '../../src/view/render/model.ts';

/**
 * shift: how far the surface may move, m. turn: cosine, a face turns no more than this. dark: mesh only for shadow, paints don't matter.
 * What neighbors may differ in: normal cosine between normals, color, shade occlusion, edge rim.
 */
type Rule = { shift: number; turn: number; normal: number; color: number; shade: number; edge: number; dark?: boolean };
/** With the normal camera a screen point on the hero is about 9 mm. */
const SEEN: Rule = { shift: 0.012, turn: 0.5, normal: 0.78, color: 30, shade: 65, edge: 80 };
/** The heaviest meshes are denser than screen points: they can shift a bit more. */
const HEAVY = 12000, BIG: Rule = { ...SEEN, shift: 0.015, normal: 0.72, color: 38, shade: 80, edge: 110 };
/** Needles: single needles in a crown can't be made out, neighbor rows differ in paint. */
const NEEDLES: Rule = { shift: 0.012, turn: 0.5, normal: 0.6, color: 45, shade: 80, edge: 120 };
/** Shadow map cell from 2 cm. Hero shadow is stretched by the lantern in their own hand, less shift for them. */
const DARK: Rule = { ...SEEN, shift: 0.05, turn: 0.2, dark: true }, DARK_HERO: Rule = { ...DARK, shift: 0.01 };
/** How much neighbors may differ in one bone's share. */
const BONE = 40;
/** A face doesn't stretch into a needle: area to long side squared. */
const THIN = 0.03;
const PASSES = 12;
/** Numbers in a symmetric 4×4 matrix: sum of squared distances to the planes of faces around a point. */
const SUM = 10;

/** Up to forty living in frame, up to a hundred snags and firs, each copy with the same level: detailed, second for firs. */
const MANY = /^(mobs|boss|people)\/|^forest\/(snag|broken-\d|mush-1)$|^city\/bridge$/, FIR = /\b(fir|fir-\w+)$/;
/** Hero shadow is stretched by the lantern, their shadow mesh and items' is finer. */
const WORN = /^(hero|armor|melee|ranged|legend)\//;

/** Last bake step: drop excess faces, order for the GPU, shadow mesh beside. In game this took up to 0.4 s per transition. */
export function finish(name: string, m: Model): Model {
  const lods = m.lods.map((l) => ({ ...l })), body = lods[0].solid, crown = lods[1]?.leaf;
  if (body && MANY.test(name)) lods[0].solid = { ...body, index: thinIndex(body, body.index.length / 3 > HEAVY ? BIG : SEEN) };
  if (crown && FIR.test(name)) lods[1].leaf = { ...crown, index: thinIndex(crown, NEEDLES) };
  const shade = lods[Math.min(1, lods.length - 1)], worn = WORN.test(name);
  if (shade.solid && (m.bones || worn)) shade.solid = { ...shade.solid, dark: orderIndex({ ...shade.solid, index: thinIndex(shade.solid, worn ? DARK_HERO : DARK) }) };
  // hero items are single instances and grip is measured by their points: don't touch order
  if (worn) return { ...m, lods };
  const inner = INNER.test(name);
  for (const l of lods) for (const k of Object.keys(l) as GroupName[]) {
    const g = inner && k !== 'glass' && l[k]!.index.length / 3 < DENSE ? { ...l[k]!, index: outside(l[k]!, k === 'leaf') } : l[k]!;
    l[k] = compact({ ...g, index: orderIndex(g) });
  }
  return { ...m, lods };
}
/** Stand by the dozen, the camera sees them only from above and side, with many faces inside each other: up to half. Don't take heavier than DENSE: such levels don't go into scatter. */
const INNER = /^mines\/(wall|spire|stalagmite|palecap)-\d|^forest\/(glowcap|cliff|bush|mush|broken)-\d|^forest\/(fir|fir-\w+|birch|aspen|snag)$|^city\/(wall|turret|brickset|cobble)-\d|^city\/bridge$|^swamp\/(bank|deck|sallow)-\d|^pass\/(wall|cliff|rock)-\d/;
const DENSE = 4000;
/** Elevation and number of sides to view a face from. The camera doesn't go lower even for the far frame edge. */
const LOOKS = [0.1, 0.3, 0.55, 0.9, 1.3].flatMap((e) => Array.from({ length: 20 }, (_, k): [number, number, number] => { const a = ((k + e) * Math.PI) / 10; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; }));
/** Spots on a face, shares of two sides. */
const DOTS = [[1 / 3, 1 / 3], [0.94, 0.03], [0.03, 0.94], [0.03, 0.03], [0.48, 0.48], [0.48, 0.04], [0.04, 0.48], [0.2, 0.2], [0.6, 0.2], [0.2, 0.6]];
/** Faces visible from at least one side: hidden in a neighbor layer and facing the ground are not drawn at all. sheet: a sheet is visible from both sides. */
export function outside(g: Group, sheet = false): Group['index'] {
  const P = g.position, count = g.index.length / 3, f = new Float64Array(count * 9); // corner and two sides
  for (let t = 0; t < count; t++) for (let k = 0; k < 3; k++) { const a = P[g.index[t * 3] * 4 + k]; f[t * 9 + k] = a * UNIT; f[t * 9 + 3 + k] = (P[g.index[t * 3 + 1] * 4 + k] - a) * UNIT; f[t * 9 + 6 + k] = (P[g.index[t * 3 + 2] * 4 + k] - a) * UNIT; }
  const blocked = (x: number, y: number, z: number, [dx, dy, dz]: readonly number[], own: number): boolean => {
    for (let t = 0, o = 0; t < count; t++, o += 9) {
      if (t === own) continue;
      const px = dy * f[o + 8] - dz * f[o + 7], py = dz * f[o + 6] - dx * f[o + 8], pz = dx * f[o + 7] - dy * f[o + 6], det = f[o + 3] * px + f[o + 4] * py + f[o + 5] * pz;
      if (Math.abs(det) < 1e-10) continue;
      const sx = x - f[o], sy = y - f[o + 1], sz = z - f[o + 2], u = (sx * px + sy * py + sz * pz) / det;
      if (u < 0 || u > 1) continue;
      const qx = sy * f[o + 5] - sz * f[o + 4], qy = sz * f[o + 3] - sx * f[o + 5], qz = sx * f[o + 4] - sy * f[o + 3], v = (dx * qx + dy * qy + dz * qz) / det;
      if (v >= 0 && u + v <= 1 && (f[o + 6] * qx + f[o + 7] * qy + f[o + 8] * qz) / det > 1e-4) return true;
    }
    return false;
  };
  const open = Array.from({ length: count }, (_, t) => {
    const o = t * 9, nx = f[o + 4] * f[o + 8] - f[o + 5] * f[o + 7], ny = f[o + 5] * f[o + 6] - f[o + 3] * f[o + 8], nz = f[o + 3] * f[o + 7] - f[o + 4] * f[o + 6];
    return DOTS.some(([u, v]) => LOOKS.some((d) => (sheet || d[0] * nx + d[1] * ny + d[2] * nz > 0) && !blocked(f[o] + f[o + 3] * u + f[o + 6] * v, f[o + 1] + f[o + 4] * u + f[o + 7] * v, f[o + 2] + f[o + 5] * u + f[o + 8] * v, d, t)));
  });
  return g.index.filter((_, i) => open[Math.floor(i / 3)]);
}
/** Points in the order faces take them, no orphans. */
function compact(g: Group): Group {
  const n = g.position.length / 4, to = new Int32Array(n).fill(-1), from: number[] = [];
  for (const v of g.index) if (to[v] < 0) { to[v] = from.length; from.push(v); }
  const pick = <T extends Int16Array | Int8Array | Uint8Array>(a: T): T => { const out = new (a.constructor as new (n: number) => T)(from.length * 4); from.forEach((v, i) => { for (let k = 0; k < 4; k++) out[i * 4 + k] = a[v * 4 + k]; }); return out; };
  const renumber = (a: Group['index']): Group['index'] => { const out = new (from.length > 65535 ? Uint32Array : Uint16Array)(a.length); a.forEach((v, i) => { out[i] = to[v]; }); return out; };
  return { position: pick(g.position), normal: pick(g.normal), color: pick(g.color), bake: pick(g.bake), paint: pick(g.paint), ...(g.skin && { skin: pick(g.skin) }), index: renumber(g.index), ...(g.dark && { dark: renumber(g.dark) }) };
}

export function thinIndex(g: Group, rule = SEEN): Group['index'] {
  const { position: P, normal: N, color: C, bake: B, skin: S } = g, n = P.length / 4, idx = Uint32Array.from(g.index), count = idx.length / 3;
  // points of one spot with different normals and paints move only together
  const known = new Map<number, number>(), spot = new Int32Array(n), at: number[] = [];
  for (let i = 0; i < n; i++) {
    const o = i * 4, key = ((P[o] + 32768) * 65536 + P[o + 1] + 32768) * 65536 + P[o + 2] + 32768;
    let p = known.get(key);
    if (p === undefined) { known.set(key, (p = at.length / 3)); at.push(P[o] * UNIT, P[o + 1] * UNIT, P[o + 2] * UNIT); }
    spot[i] = p;
  }
  const spots = at.length / 3, sum = new Float64Array(spots * SUM), faces: number[][] = Array.from({ length: spots }, () => []), alive = new Uint8Array(count).fill(1);
  const face = [0, 0, 0, 0], other = [0, 0, 0, 0];
  /** Normal and doubled area. */
  const plane = (out: number[], a: number, b: number, c: number): void => {
    a *= 3; b *= 3; c *= 3;
    const ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1e-12;
    out[0] = x / l; out[1] = y / l; out[2] = z / l; out[3] = l;
  };
  const add = (p: number, a: number, b: number, c: number, through: number): void => {
    const d = -(a * at[through * 3] + b * at[through * 3 + 1] + c * at[through * 3 + 2]), v = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (let k = 0; k < SUM; k++) sum[p * SUM + k] += v[k];
  };
  const pair = (a: number, b: number): number => Math.min(a, b) * spots + Math.max(a, b), sides = new Map<number, number>();
  for (let t = 0; t < count; t++) {
    const v = [spot[idx[t * 3]], spot[idx[t * 3 + 1]], spot[idx[t * 3 + 2]]];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) { alive[t] = 0; continue; }
    plane(face, v[0], v[1], v[2]);
    for (let k = 0; k < 3; k++) { add(v[k], face[0], face[1], face[2], v[0]); faces[v[k]].push(t); const e = pair(v[k], v[(k + 1) % 3]); sides.set(e, (sides.get(e) ?? 0) + 1); }
  }
  // sheet edge is held by nothing: put a crosswise plane along it
  for (let t = 0; t < count; t++) {
    if (!alive[t]) continue;
    const v = [spot[idx[t * 3]], spot[idx[t * 3 + 1]], spot[idx[t * 3 + 2]]];
    plane(face, v[0], v[1], v[2]);
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3];
      if (sides.get(pair(a, b)) !== 1) continue;
      const x = at[b * 3] - at[a * 3], y = at[b * 3 + 1] - at[a * 3 + 1], z = at[b * 3 + 2] - at[a * 3 + 2], cx = y * face[2] - z * face[1], cy = z * face[0] - x * face[2], cz = x * face[1] - y * face[0], l = Math.hypot(cx, cy, cz) || 1;
      add(a, cx / l, cy / l, cz / l, a); add(b, cx / l, cy / l, cz / l, a);
    }
  }
  const error = (p: number, to: number): number => {
    const o = p * SUM, x = at[to * 3], y = at[to * 3 + 1], z = at[to * 3 + 2];
    return sum[o] * x * x + sum[o + 4] * y * y + sum[o + 7] * z * z + sum[o + 9] + 2 * (sum[o + 1] * x * y + sum[o + 2] * x * z + sum[o + 5] * y * z + sum[o + 3] * x + sum[o + 6] * y + sum[o + 8] * z);
  };
  const share = (i: number, bone: number): number => (S![i] === bone ? S![i + 2] : 0) + (S![i + 1] === bone ? 255 - S![i + 2] : 0);
  const facing = (a: number, b: number): number => N[a * 4] * N[b * 4] + N[a * 4 + 1] * N[b * 4 + 1] + N[a * 4 + 2] * N[b * 4 + 2];
  const like = (a: number, b: number): boolean => {
    const face = facing(a, b);
    a *= 4; b *= 4;
    if (S) for (const bone of [S[a], S[a + 1], S[b], S[b + 1]]) if (Math.abs(share(a, bone) - share(b, bone)) > BONE) return false;
    if (rule.dark) return (B[a + 3] === MAT.glow) === (B[b + 3] === MAT.glow); // glowing casts no shadow
    if (face < rule.normal * 127 * 127 || B[a + 3] !== B[b + 3] || Math.abs(B[a] - B[b]) > rule.shade || Math.abs(B[a + 1] - B[b + 1]) > rule.edge) return false;
    for (let k = 0; k < 3; k++) if (Math.abs(C[a + k] - C[b + k]) > rule.color) return false;
    return true;
  };

  const busy = new Uint8Array(spots), twin = new Map<number, number>(), near = new Set<number>(), corner = [0, 0, 0];
  /** Whether p can collapse into q; twin gets which point becomes which. */
  function fits(p: number, q: number): boolean {
    twin.clear(); near.clear();
    for (const t of faces[q]) if (alive[t]) for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; if (spot[v] === q) near.add(v); }
    for (const t of faces[p]) {
      if (!alive[t]) continue;
      let gone = false;
      for (let k = 0; k < 3; k++) {
        const v = idx[t * 3 + k];
        corner[k] = spot[v];
        if (corner[k] === q) gone = true;
        if (corner[k] !== p || twin.has(v)) continue;
        let best = -1;
        for (const w of near) if (like(v, w) && (best < 0 || facing(v, w) > facing(v, best))) best = w;
        if (best < 0) return false;
        twin.set(v, best);
      }
      if (gone) continue;
      plane(face, corner[0], corner[1], corner[2]);
      for (let k = 0; k < 3; k++) if (corner[k] === p) corner[k] = q;
      plane(other, corner[0], corner[1], corner[2]);
      if (face[0] * other[0] + face[1] * other[1] + face[2] * other[2] < rule.turn) return false;
      let long = 0;
      for (let k = 0; k < 3; k++) { const a = corner[k] * 3, b = corner[(k + 1) % 3] * 3; long = Math.max(long, (at[a] - at[b]) ** 2 + (at[a + 1] - at[b + 1]) ** 2 + (at[a + 2] - at[b + 2]) ** 2); }
      if (other[3] < THIN * long) return false;
    }
    return true;
  }
  for (let pass = 0; pass < PASSES; pass++) {
    const moves: { p: number; q: number; e: number }[] = [], seen = new Set<number>();
    for (let t = 0; t < count; t++) {
      if (!alive[t]) continue;
      for (let k = 0; k < 6; k++) {
        const a = spot[idx[t * 3 + (k % 3)]], b = spot[idx[t * 3 + ((k + 1) % 3)]], p = k < 3 ? a : b, q = k < 3 ? b : a, key = p * spots + q;
        if (seen.has(key)) continue;
        seen.add(key);
        const e = error(p, q);
        if (e < rule.shift ** 2) moves.push({ p, q, e });
      }
    }
    moves.sort((a, b) => a.e - b.e);
    busy.fill(0);
    let done = 0;
    for (const { p, q } of moves) {
      if (busy[p] || busy[q] || !fits(p, q)) continue;
      for (const t of faces[p]) {
        if (!alive[t]) continue;
        const o = t * 3;
        if (spot[idx[o]] === q || spot[idx[o + 1]] === q || spot[idx[o + 2]] === q) { alive[t] = 0; continue; }
        for (let k = 0; k < 3; k++) { const v = idx[o + k]; busy[spot[v]] = 1; if (spot[v] === p) idx[o + k] = twin.get(v)!; }
        faces[q].push(t);
      }
      for (let k = 0; k < SUM; k++) sum[q * SUM + k] += sum[p * SUM + k];
      busy[p] = busy[q] = 1;
      done++;
    }
    if (done < spots * 0.004) break;
  }
  const left = idx.filter((_, i) => alive[Math.floor(i / 3)]);
  return n > 65535 ? left : Uint16Array.from(left);
}
