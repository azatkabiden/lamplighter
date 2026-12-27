// What the Faded are modeled from: eyes, tufts, horns, paws, skeleton and the world's top layer. Body and eye colors are shared, a world changes only the layer on top.
import { at, bez, blade, claws, cone, cut, disp, ell, fell, hex, limb, M, mossPads, node, poly, rng, simpler, ss, tm, torus, tube, U, V, type Part, type Sdf, type Skin, type V3 } from '../../kit/index.ts';
import { join, strip, type Mesh } from '../../kit/sheet.ts';
import type { Bone } from '../../../src/view/render/model.ts';

export type World = 'forest' | 'swamp' | 'mines' | 'pass' | 'city';
export const FUR = { low: '#3c3168', high: '#5a4a96', pale: '#8574b4', deep: '#33295a', limb: '#352b5c', foot: '#2f2652', ear: '#4d3f82' } as const;
export const HORN = '#efe6c8', CLAW = '#cfc3b0', TONGUE = '#c2476b', MAW = '#4a0f2c';

/** Tuft of fur: thin at the root, wide in the middle, sharp at the end. */
export const lock = (t: number): number => Math.max(0.2, Math.sin(Math.PI * (0.16 + 0.84 * t)) ** 0.8);
export const furTone = (y0: number, y1: number, low: string = FUR.low, high: string = FUR.high) => (_x: number, y: number): V3 => V.mix(hex(low), hex(high), ss(y0, y1, y));

/** Skeleton from rows [name, parent, position]. A name with ".L" also gives the right bone. */
export function skeletonOf(rows: readonly (readonly [string, string, V3])[]): Bone[] {
  const out: Bone[] = [], put = (name: string, parent: string, p: V3): void => { out.push({ name, parent: parent ? out.findIndex((b) => b.name === parent) : -1, at: [p[0], p[1], p[2]] }); };
  for (const [name, parent, p] of rows) if (!name.endsWith('.L')) put(name, parent, p);
  for (const side of ['L', 'R']) for (const [name, parent, p] of rows) if (name.endsWith('.L')) put(name.slice(0, -1) + side, parent.endsWith('.L') ? parent.slice(0, -1) + side : parent, side === 'L' ? p : [-p[0], p[1], p[2]]);
  // parent before child: a right bone does not hang on a left one, central ones do not hang on paired ones
  return out;
}
/** Paw weights: root and joints in order [bone, point, where next, bend width]. */
export const chain = (root: string, ...joints: readonly (readonly [string, V3, V3, number])[]) => (x: number, y: number, z: number): Skin => {
  for (let i = joints.length - 1; i >= 0; i--) {
    const [name, p, next, k] = joints[i], s = V.dot(V.sub([x, y, z], p), V.norm(V.sub(next, p)));
    if (s > -k || !i) return [i ? joints[i - 1][0] : root, name, 1 - ss(-k, k, s)];
  }
  return [root, root, 1];
};

/** Tufts over an ellipsoid around C: [angle, height, length, width, up]. Hang back and down. */
export const tufts = (C: V3, r: V3, seed: number, list: readonly V3[]): Sdf[] => {
  const R = rng(seed);
  return list.map(([a, e, l, w, up]) => {
    const n = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], q = V.add(C, [n[0] * r[0], n[1] * r[1], n[2] * r[2]]), dn = V.norm([n[0] * 0.5, up - 0.75, n[2] * 0.5 - 0.35]), L = l * R.r(0.9, 1.15), mid = V.add(q, V.mul(n, L * 0.42));
    return blade([q, V.add(mid, V.mul(dn, L * 0.42)), V.add(mid, V.mul(dn, L))], w, 0.04, C, 5, lock);
  });
};
/** Far rank: hewn parts simplify a lot, small smooth ones less, otherwise teeth and claws turn inside out. */
export const far = (parts: readonly Part[], share: number, skip: readonly string[] = []): Part[] => simpler(parts.map((p) => (p.tris ? { ...p, h: p.h && p.h / 1.15, tris: Math.round((p.tris * Math.max(share, 0.58)) / share) } : p)), share, skip);
/** Eyes: teal glow with a white middle. */
export const eyes = (p: V3, r: V3, tilt: V3, o: Partial<Part> = {}): Part => ({ name: 'eyes', n: at(ell(r[0], r[1], r[2]), p, tilt), mirror: true, mat: 'plain', glow: 'eye', h: r[1] * 0.24, tris: 90, cull: false, noAO: true, col: (x, y) => V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], ss(0.15, 1, Math.hypot(Math.abs(x) - p[0], y - p[1]) / r[0])), ...o });
/** Horn along a curve with rings. */
export const horn = (pts: readonly V3[], r: number, o: Partial<Part> = {}): Part => {
  const q = bez(pts, 9), lo = q[0], len = V.len(V.sub(q[9], lo));
  return { name: 'antlers', n: disp(tube(q, q.map((_, i) => r * (1 - i / 9) ** 0.8 + 0.01), 0.01), (x, y, z) => 0.006 * Math.sin(V.len([x - lo[0], y - lo[1], z - lo[2]]) * 95), 0.008), mirror: true, mat: 'horn', col: (x, y, z) => V.mix(hex('#7b6c8c'), hex('#e4d6b8'), ss(0.15, 0.85, V.len([x - lo[0], y - lo[1], z - lo[2]]) / len)), h: 0.0125, tris: 210, wear: 0.02, ...o };
};
/** Horns of what grows in the world: bone in the forest, overgrown in the marshes, stone in the mines, ice on the pass, brass in the city. All light. */
export const hornLook = (world: World): Partial<Part> => {
  const two = (a: string, b: string): Part['col'] => (_x, y) => V.mix(hex(a), hex(b), ss(0.8, 1.15, y));
  if (world === 'swamp') return { col: two('#3f7a4c', '#d9e0a6') };
  if (world === 'mines') return { mat: 'gem', shine: 0.05, col: two('#5f5296', '#d9c4ff') };
  if (world === 'pass') return { mat: 'gem', shine: 0.05, col: two('#5a9cc9', '#eefaff') };
  if (world === 'city') return { mat: 'metal', col: two('#7a5a35', '#e3bd6e') };
  return {};
};
/** What big hard things are made of in the world: shield, cap. */
export const matter = (world: World): Partial<Part> & { col: string } => ({ forest: { mat: 'wood', col: '#7d5a3c' }, swamp: { mat: 'wood', col: '#4f7058' }, mines: { mat: 'stone', moss: 0, col: '#8f8ba0' }, pass: { mat: 'gem', col: '#86bfe4' }, city: { mat: 'metal', col: '#b58a48' } } as const)[world];
/** Teeth: [x, y, z, length down (negative up)]. */
export const teeth = (list: readonly V3[], o: Partial<Part> = {}): Part => ({ name: 'teeth', n: U(0, list.map(([x, y, z, l]) => cone([x, y, z], [x * 0.97, y - l, z + 0.024], 0.026, 0.004))), mat: 'horn', col: HORN, h: 0.0098, tris: list.length * 30, wear: 0.01, cull: 0.01, ...o });
/** Leg with foot and claws: hip, foot, radii, foot size. Bones leg and foot. */
export function leg(hip: V3, foot: V3, r0: number, r1: number, size = 1, root = 'body'): Part[] {
  const sole = M.euler([foot[0], 0.045 * size, foot[2] + 0.05 * size], [0, 0.35, 0], size), top = [foot[0], 0.1 * size, foot[2]];
  return [
    { name: 'legs', n: U(0.03, limb(hip, [foot[0], 0.09 * size, foot[2] - 0.02], r0, r1, 7, 0.02), tm(cut(0.02, fell(0.095, 0.08, 0.14, 14, 0.025, 5), [[0, -1, 0, 0.045]]), sole)), mirror: true, mat: 'fur', col: FUR.foot, h: 0.0145 * Math.sqrt(size), facets: 44, bev: 0.01, cull: 0.06, skin: chain(root, ['leg.L', hip, top, 0.07], ['foot.L', top, [top[0], 0, top[2]], 0.05]) },
    { name: 'leg claws', n: tm(U(0, [-1, 0, 1].map((k) => cone([k * 0.05, -0.012, 0.115 - k * k * 0.018], [k * 0.062, -0.034, 0.185 - k * k * 0.018], 0.024, 0.004))), sole), mirror: true, mat: 'horn', col: CLAW, h: 0.008, tris: 96, wear: 0.012, cull: 0.02, bone: 'foot.L' },
  ];
}
/** Arm with claws: shoulder, elbow, hand. Bones arm and fore. */
export function arm(sh: V3, el: V3, ha: V3, r: V3, size = 1, back: V3 = [0, 1, 0.4], root = 'body'): Part[] {
  const d = V.norm(V.sub(ha, el));
  return [
    { name: 'paws', n: U(0.03, limb(sh, el, r[0], r[1], 7, 0.02), limb(el, ha, r[1] * 1.06, r[2], 7, 0.02), at(fell(0.076 * size, 0.07 * size, 0.076 * size, 12, 0.02, 2), V.add(ha, V.mul(d, 0.03)))), mirror: true, mat: 'fur', col: FUR.limb, h: 0.0145 * Math.sqrt(size), facets: 44, bev: 0.01, cull: 0.05, skin: chain(root, ['arm.L', sh, el, 0.06], ['fore.L', el, ha, 0.05]) },
    { name: 'claws', n: claws(V.add(ha, V.mul(d, 0.05 * size)), d, back, size), mirror: true, mat: 'horn', col: CLAW, h: 0.0088, tris: 170, wear: 0.012, cull: 0.02, bone: 'fore.L' },
  ];
}

/** Elite pattern: glowing stripes on the body surface. A stroke is a polyline of directions from C: [angle from face, height], the right side is mirrored. */
export function runes(body: Sdf, C: V3, o: Partial<Part> & { w?: number; lod?: number; strokes?: readonly (readonly (readonly [number, number])[])[] } = {}): Part {
  const { w = 0.034, lod = 0, strokes = STROKES, ...rest } = o;
  const surf = ([a, e]: readonly [number, number]): V3 => { const d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; let t = body.r * 2.2; for (let i = 0; i < 200; i++) { const f = body.f(C[0] + d[0] * t, C[1] + d[1] * t, C[2] + d[2] * t); if (f < 0.002) break; t -= Math.max(0.003, f * 0.5); } return [C[0] + d[0] * t, C[1] + d[1] * t, C[2] + d[2] * t]; };
  const lines = U(0.01, strokes.map((s) => { const q: V3[] = []; s.forEach((p, i) => { if (i) for (const t of [0.33, 0.67]) q.push(surf([s[i - 1][0] + (p[0] - s[i - 1][0]) * t, s[i - 1][1] + (p[1] - s[i - 1][1]) * t])); q.push(surf(p)); }); return tube(q, q.map((_, i) => w * (0.55 + 0.45 * Math.sin((Math.PI * (i + 0.6)) / q.length))), 0.01); }));
  return { name: 'pattern', n: lines, mirror: true, mat: 'plain', glow: 'magic', noAO: true, col: '#b79bff', h: w * 0.42, tris: lod ? 200 : 300, cull: 0.02, ...rest };
}
/** A curl on the nape, a chevron on the side and a drop on top: visible from the camera and from behind. */
const STROKES = [[[0.55, 1.05], [1.2, 0.72], [1.9, 0.7], [2.35, 1.02], [1.9, 1.25]], [[1.25, 0.42], [1.75, 0.12], [2.25, 0.42]], [[2.45, 0.6], [2.85, 0.2], [2.6, -0.15]], [[0.62, 0.12], [1.0, -0.12], [0.8, -0.42]]] as const;

/** Where the world layer lives on a foe: pads cushions on top [x, y, z, radius], hang where it droops from [x, y, z, length], plates plates [x, y, z, size]. */
export type Coat = { pads: readonly V3[]; /** City scarf: middle, semi-axes, thickness. */ scarf?: { at: V3; r: V3; w: number; tilt?: number }; hang?: readonly V3[]; plates?: readonly V3[]; core: V3; bone?: string };
/** Hanging strips as a ready mesh: facing out, cheap at any rank. */
const hung = (o: Coat, w: number, prof: (t: number) => number): Mesh => join(...(o.hang ?? []).map(([x, y, z, l], i) => {
  const n = V.norm([x - o.core[0], 0, z - o.core[2]]), side = (i % 3) - 1;
  return strip([0, 0.35, 0.7, 1].map((t) => [x + n[0] * (0.015 + 0.06 * Math.sin(t * 2.4)) + 0.03 * side * t, y + 0.03 - l * t, z + n[2] * (0.015 + 0.06 * Math.sin(t * 2.4))]), w, n, { prof, fold: 0.3, ao: 0.55 });
}));
/** Outward from the body middle. */
const out = (p: V3, c: V3): V3 => V.norm([p[0] - c[0], (p[1] - c[1]) * 0.9, p[2] - c[2]]);

/** World top layer: bark and moss, ooze, stone, ice with snow, rags. The foe silhouette stays the same. */
export function coat(world: World, o: Coat, lod = 0): Part[] {
  const bone = o.bone ?? 'body', base = { bone, asym: true } as const, pads = o.pads, plates = o.plates ?? [], hang = o.hang ?? [], list: Part[] = [], fine = lod ? 0.55 : 1;
  const onTop = (p: V3, X: V3 = [0, 0, 0]) => M.frame([p[0], p[1], p[2]], V.add(out(p, o.core), X), [0, 0, 1]);
  if (world === 'forest') {
    list.push(mossPads(pads, { ...base, h: 0.0135, facets: undefined, tris: 72 * pads.length, wear: 0.02 }));
    if (plates.length) list.push({ name: 'bark', n: U(0, plates.map((p, i) => tm(poly([[1, 0, 0, 0.5], [-1, 0, 0, 0.5], [0.1, 0, 1, 0.8], [-0.5, 0, 1, 0.95], [0, 0, -1, 0.85], [0.5, 0, -1, 0.95], [0.25, 1, 0, 0.2], [-0.25, 1, 0, 0.2], [0, -1, 0, 0.2]], 0.05, 1.1), M.mul(onTop(p), M.euler([0, 0, 0], [0, i * 0.7, 0], p[3]))))), ...base, mat: 'wood', col: '#6d5340', h: 0.0145, tris: 60 * plates.length, wear: 0.024, cull: 0.03 });
  } else if (world === 'swamp') {
    list.push({ name: 'slime', n: U(0.03, pads.map((p, i) => at(fell(p[3] * 1.15, p[3] * 0.42, p[3] * 1.1, 12, 0.03, i + 3), [p[0], p[1], p[2]]))), ...base, mat: 'moss', col: (_x, y) => V.mix(hex('#1f3d33'), hex('#5f8f4a'), ss(o.core[1] - 0.2, o.core[1] + 0.4, y)), h: 0.0155, tris: 62 * pads.length, wear: 0.02 });
    if (hang.length) list.push({ name: 'algae', mesh: hung(o, 0.055, lock), ...base, mat: 'leaf', col: '#3f7a4c' });
    // shells and bubbles
    if (plates.length) list.push({ name: 'seashells', n: U(0, plates.map((p) => tm(U(0.01, [0, 1, 2].map((k) => at(fell(0.42 - k * 0.12, 0.3 - k * 0.05, 0.42 - k * 0.12, 9, 0.05, k + 2), [k * 0.09, k * 0.2, 0]))), M.mul(onTop(p), M.euler([0, 0, 0], [0, p[0] * 9, 0], p[3]))))), ...base, mat: 'horn', col: '#c9a88e', h: 0.0125, tris: 70 * plates.length, wear: 0.016, cull: 0.03 });
  } else if (world === 'mines') {
    list.push({ name: 'stones', n: U(0.02, [...pads, ...plates].map((p, i) => tm(fell(p[3], p[3] * 0.72, p[3] * 0.95, 11, 0.034, i + 3, 0.4), M.mul(onTop(p), M.euler([0, 0, 0], [0.2, i * 1.3, 0.15]))))), ...base, mat: 'stone', moss: 0, col: '#8f8ba0', h: 0.0135, tris: 74 * (pads.length + plates.length), wear: 0.028, cull: 0.03 });
    list.push({ name: 'crystals', n: U(0, pads.slice(0, 3).flatMap((p) => [0, 1].map((k) => crystal(p, o.core, p[3] * (k ? 0.95 : 1.5), k ? 0.55 : -0.25)))), ...base, mat: 'gem', shine: 0.3, col: '#b48cff', h: 0.0125, tris: 150, wear: 0.012, cull: 0.03 });
  } else if (world === 'pass') {
    list.push({ name: 'snow', n: U(0.03, pads.map((p, i) => at(fell(p[3] * 1.1, p[3] * 0.6, p[3] * 1.1, 14, 0.05, i + 3), [p[0], p[1] + 0.01, p[2]]))), ...base, mat: 'plain', col: '#dfeaf5', h: 0.0165, tris: 55 * pads.length, wear: 0.02 });
    list.push({ name: 'ice', n: U(0, [...plates, ...pads].map((p, i) => crystal(p, o.core, p[3] * (i % 2 ? 1.8 : 1.45), i % 2 ? 0.3 : -0.3))), ...base, mat: 'gem', shine: 0.12, col: '#9fd4f2', h: 0.0125, tris: 60 * (pads.length + plates.length), wear: 0.012, cull: 0.03 });
  } else {
    // patches of different colors: rags with stitches and dangling ends
    const RAGS = ['#b3403a', '#c9973f', '#3f7f9c', '#c9b48e'];
    [...pads, ...plates].forEach((p, i) => { if (i < 6) list.push({ name: 'scrap', n: tm(cut(0.008, fell(p[3] * 1.3, p[3] * 0.36, p[3] * 1.25, 11, 0.036, i + 4, 0.4), [[0, -1, 0, p[3] * 0.24]]), onTop(p)), ...base, tuck: true, mat: 'cloth', col: RAGS[i % 4], h: 0.0145, tris: 56, wear: 0.02, seed: i * 3 }); });
    if (hang.length) list.push({ name: 'rags', mesh: hung(o, 0.075, (t) => (t > 0.9 ? 0.45 : 1)), ...base, tuck: true, mat: 'cloth', col: (_x, _y, _z, _up, i) => hex(RAGS[Math.floor(i / 12) % 4]) });
    if (o.scarf) { const { at: c, r, w, tilt = 0 } = o.scarf; list.push({ name: 'scarf', n: at(node((x, y, z) => torus(1, w / r[0], w * 1.5).f(x / r[0], y, (z / r[2])) * Math.min(r[0], r[2]) * 0.6, [0, 0, 0], Math.max(r[0], r[2]) + w * 2), c, [tilt, 0, 0]), ...base, tuck: true, mat: 'knit', col: '#b3403a', h: 0.0145, tris: 230, wear: 0.02, cull: 0.03 }); }
    list.push({ name: 'buttons', n: U(0, pads.slice(0, 2).map((p) => tm(cut(0.006, ell(0.045, 0.02, 0.045), []), M.mul(onTop(p), M.euler([0, p[3] * 0.42, 0]))))), ...base, mat: 'metal', col: '#c79a4a', h: 0.0095, tris: 60, wear: 0.012, cull: false });
  }
  return list.map((p) => ({ ...p, tris: p.tris && Math.round(p.tris * fine) }));
}
/** Faceted crystal growing out from the body. */
function crystal(p: V3, core: V3, len: number, lean: number): Sdf {
  const w = len * 0.24, n = [0, 1, 2, 3, 4].map((k) => [Math.cos(k * 1.2566), 0.22, Math.sin(k * 1.2566), w]);
  return tm(poly([...n, [0, -1, 0, len * 0.35], [0.8, 1, 0.3, len * 0.68]], 0.02, len * 1.1), M.frame([p[0], p[1], p[2]], V.add(out(p, core), [lean, 0.25, -Math.abs(lean) * 0.5]), [0, 0, 1]));
}
