// Villager: the hero's body in other proportions. Arms, legs and head are the hero's parts, each with its own height; clothes and face are each one's own.
import { BONES, FACE, REST } from '../../src/view/hero/rig.ts';
import { at, ball, clamp, cone, define, disp, ell, empty, hexMix, hex, join, M, mirror, mix, node, placed, rope, curve, smax, ss, sub, TAU, tm, U, V, type Frame, type Mesh, type Part, type Sdf, type Skin, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { boots as heroBoots, gloves as heroGloves, SLEEVE, sleeves as heroSleeves, trousers as heroTrousers } from '../hero/body.model.ts';
import { sleeve as sleeveSkin } from '../hero/skin.ts';

const NECK: V3 = [0, 1.19, 0.01], MOUTH = -0.1405;
export type Build = {
  /** Part heights relative to the hero. */ leg: number; arm: number; head: number;
  /** How much wider the legs stand, m. */ stance?: number;
  /** Left shoulder and neck base. */ shoulder: V3; neck: V3;
  /** Own bones: braid, beard, skirts. */ extra?: readonly (readonly [string, string, V3])[];
};
export type Body = Build & { L: Frame; A: Frame; H: Frame; F: Frame; hip: number; bones: { name: string; parent: number; at: [number, number, number] }[] };
const grow = (s: number, from: V3, to: V3): Frame => ({ ...M.id(), s, t: V.sub(to, V.mul(from, s)) });
export function human(b: Build): Body {
  const L = grow(b.leg, [0, 0, 0], [b.stance ?? 0, 0, 0]), A = grow(b.arm, REST.shoulder, b.shoulder), H = grow(b.head, NECK, b.neck), hip = 0.62 * b.leg, up = b.shoulder[1] - hip;
  const list: [string, string, V3][] = [['hips', '', [0, hip + 0.02, 0]], ['spine', 'hips', [0, hip + up * 0.32, 0]], ['chest', 'spine', [0, hip + up * 0.62, 0]], ['head', 'chest', b.neck], ['lids', 'head', M.pt(H, [0, FACE[1] + 0.052, 0.18])], ['mouth', 'head', M.pt(H, [0, FACE[1] + MOUTH, 0.2])]];
  const late = (p: string): boolean => /\.[LR]$/.test(p);
  for (const e of b.extra ?? []) if (!late(e[1])) list.push([...e]);
  for (const { name, parent, at: q } of BONES) {
    if (!/\.[LR]$/.test(name)) continue;
    const s = name.endsWith('R') ? -1 : 1, X = /thigh|shin|foot/.test(name) ? L : A, w = M.pt(X, [q[0] * s, q[1], q[2]]);
    list.push([name, BONES[parent].name, [w[0] * s, w[1], w[2]]]);
  }
  for (const e of b.extra ?? []) if (late(e[1])) list.push([...e]);
  return { ...b, L, A, H, F: M.mul(H, M.euler([...FACE])), hip, bones: list.map(([name, parent, q]) => ({ name, parent: list.findIndex((x) => x[0] === parent), at: [q[0], q[1], q[2]] })) };
}
/** Part in a different size: shape, painting and bones travel together. */
export function moved(p: Part, X: Frame, o: Part = {}): Part {
  const back = (x: number, y: number, z: number): [number, number, number] => M.inv(X, x, y, z) as [number, number, number], { paint, skin, col } = p;
  return {
    ...p, n: p.n && tm(p.n, X), mesh: p.mesh && placed(p.mesh, X), X: p.X && M.mul(X, p.X), h: p.h && p.h * X.s, wear: p.wear && p.wear * X.s,
    paint: paint && ((x, y, z) => paint(...back(x, y, z))), skin: skin && ((x, y, z) => skin(...back(x, y, z))), col: typeof col === 'function' ? (x, y, z, u, i) => col(...back(x, y, z), u, i) : col, ...o,
  };
}
const recolor = (list: Part[], X: Frame, tones: Readonly<Record<string, string>>): Part[] => list.filter((p) => tones[p.name!] !== '').map((p) => moved(p, X, tones[p.name!] ? { col: tones[p.name!] } : {}));
export const boots = (b: Body, main: string, cuff: string, metal = '#dba23d'): Part[] => recolor(heroBoots(), b.L, { boots: main, 'boot tops': cuff, 'boot buckle': metal, straps: cuff });
/** Shoes and narrow trouser legs: for long skirts. */
export const shoes = (b: Body, main: string, leg: string): Part[] => {
  const x = 0.1 * b.leg + (b.stance ?? 0), foot = recolor(heroBoots(), b.L, { 'boot tops': '', 'boot buckle': '', straps: '', boots: main })[0];
  return [{ ...foot, n: smoothCut(foot.n!, 0.19 * b.leg) }, { name: 'shin', n: cone([x, 0.15 * b.leg, -0.01], [x, 0.36 * b.leg, 0], 0.06 * b.leg, 0.068 * b.leg), mat: 'tunic', paint: (X, y, z) => [X, 0.5 + y, z], col: leg, h: 0.015, tris: 150, bone: 'shin.L', mirror: true, wear: 0.02 }];
};
const smoothCut = (n: Sdf, y: number): Sdf => node((a, b, c) => smax(n.f(a, b, c), b - y, 0.02), n.c, n.r);
export const trousers = (b: Body, col: string): Part[] => recolor(heroTrousers(), b.L, { pants: col });
export const sleeves = (b: Body, col: string, o: Part = {}): Part[] => heroSleeves().map((p) => moved(p, b.A, { col, ...o }));
/** Hand skin: painting coordinates far from the face, otherwise the material draws a smile on the fist. */
const PALM = (): V3 => [0.5, 0.4, -0.2];
/** Hero hand: bare or gloved, with a cuff or without. */
export function hands(b: Body, o: { skin?: string; glove?: string; cuff?: string; roll?: string }): Part[] {
  const [fist, cuff, roll, strap] = heroGloves(), bare = !o.glove, out = [moved(fist, b.A, { name: 'hands', ...(bare ? { mat: 'skin', paint: PALM, col: o.skin, smile: 0 } : { mat: 'leather', col: o.glove }) })];
  if (o.cuff) out.push(moved(cuff, b.A, { col: o.cuff }), moved(roll, b.A, { col: o.roll ?? o.cuff }), moved(strap, b.A, { col: o.roll ?? o.cuff }));
  return out;
}
const { shoulder: S, elbow: E, wrist: W, f: DIR } = REST;
/** Rolled sleeve: cloth to the elbow, a roll, then bare arm. */
export function rolled(b: Body, cloth: string, skin: string): Part[] {
  const end = V.add(E, V.mul(DIR, 0.03)), low = V.dot(end, DIR), upper = node((x, y, z) => smax(SLEEVE.f(x, y, z), x * DIR[0] + y * DIR[1] + z * DIR[2] - low, 0.012), SLEEVE.c, SLEEVE.r);
  const R = M.frame(end, DIR), roll = tm(node((x, y, z) => (Math.hypot(Math.hypot(x, z) - 0.088, y * 0.72) - 0.027) * 0.9, [0, 0, 0], 0.14), R);
  const o = { mirror: true, skin: sleeveSkin } as const;
  return [
    { ...o, name: 'sleeves', n: upper, mat: 'tunic', paint: (x: number, y: number, z: number): V3 => [x, 0.5 + y, z], col: cloth, h: 0.0135, tris: 380, wear: 0.03, soft: [0.01, 0.8], cull: 0.02, noAO: true } satisfies Part,
    { ...o, name: 'sleeve roll', n: roll, mat: 'tunic', paint: (x: number, y: number, z: number): V3 => [x, 0.5 + y, z], col: cloth, h: 0.011, tris: 200, wear: 0.02 } satisfies Part,
    { ...o, name: 'forearms', n: U(0.03, cone(E, V.mix(E, W, 0.4), 0.07, 0.083), cone(V.mix(E, W, 0.4), V.add(W, V.mul(DIR, 0.02)), 0.083, 0.06)), mat: 'skin', paint: PALM, smile: 0, col: skin, h: 0.012, tris: 260, wear: 0.03, soft: [0.02, 0.6], cull: 0.02 } satisfies Part,
  ].map((p) => moved(p, b.A));
}

// ───────────── Clothes around an axis
/** Clothing silhouette: [height, half width, half depth, forward offset], top to bottom or bottom to top. */
export type Outline = readonly (readonly [number, number, number, number?])[];
const between = (P: Outline, y: number, k: number): number => {
  if (y <= P[0][0]) return P[0][k] ?? 0;
  for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const a = P[i - 1], b = P[i], pa = P[Math.max(0, i - 2)], pb = P[Math.min(P.length - 1, i + 1)], h = b[0] - a[0], t = (y - a[0]) / h, m0 = (((b[k] ?? 0) - (pa[k] ?? 0)) / (b[0] - pa[0] || 1)) * h, m1 = (((pb[k] ?? 0) - (a[k] ?? 0)) / (pb[0] - a[0] || 1)) * h, t2 = t * t, t3 = t2 * t; return (a[k] ?? 0) * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + (b[k] ?? 0) * (3 * t2 - 2 * t3) + m1 * (t3 - t2); }
  return P[P.length - 1][k] ?? 0;
};
export type Shell = { P: Outline; f: Sdf['f']; body: Sdf; front: (x: number, y: number, k?: number) => number[]; on: (a: number, y: number, k?: number) => number[]; band: (lo: number, hi: number, thick: number, o?: number) => Sdf };
/** Solid of revolution with an oval section. pleats: folds [count, range, smooth above this height]. open: hollow below this height. */
export function shell(P: Outline, o: { pleats?: readonly [number, number, number]; open?: number; k?: number } = {}): Shell {
  const y0 = P[0][0], y1 = P[P.length - 1][0], big = Math.max(...P.map((p) => Math.max(p[1], p[2] + Math.abs(p[3] ?? 0)))), k = o.k ?? 0.03;
  const side = (x: number, y: number, z: number): number => {
    const rx = between(P, y, 1), rz = between(P, y, 2), Z = z - between(P, y, 3), a = Math.atan2(x, Z), pl = o.pleats, fold = pl ? pl[1] * (Math.sin(a * pl[0] + 0.9 * Math.sin(a * 2 + 1)) * 0.75 + 0.3 * Math.sin(a * (pl[0] * 2 - 1) + 2)) * ss(pl[2], y0, y) : 0, q = Math.hypot(x / rx, Z / rz);
    return (q - 1) * Math.min(rx, rz) * (q > 1 ? 1 : 1.1) - fold;
  };
  const f = (x: number, y: number, z: number): number => smax(smax(side(x, y, z) * 0.82, y - y1, k), y0 - y, 0.014), hollow = o.open;
  const body = node(hollow === undefined ? f : (x, y, z) => smax(f(x, y, z), -smax((side(x, y, z) + 0.032) * 0.82, y - hollow, 0.03), 0.01), [0, (y0 + y1) / 2, 0], Math.hypot(big + 0.03, (y1 - y0) / 2), hollow === undefined ? undefined : 1.3);
  const march = (ox: number, y: number, dx: number, dz: number, z0: number, r: number): number[] => { let t = r; for (let i = 0; i < 90; i++) { const d = side(ox + dx * t, y, z0 + dz * t) * 0.82; if (d < 0.0006) break; t -= d * 0.8; } return [ox + dx * t, y, z0 + dz * t]; };
  return {
    P, f, body,
    front: (x, y, g = 0) => { const p = march(x, y, 0, 1, 0, 1.2); return [p[0], p[1], p[2] + g]; },
    on: (a, y, g = 0) => { const p = march(0, y, Math.sin(a), Math.cos(a), between(P, y, 3), 1.2); return [p[0] + Math.sin(a) * g, y, p[2] + Math.cos(a) * g]; },
    band: (lo, hi, thick, off = 0) => node((x, y, z) => smax(Math.abs(side(x, y, z) * 0.82 - off - thick * 0.5) - thick * 0.5, Math.abs(y - (lo + hi) / 2) - (hi - lo) / 2, 0.008), [0, (lo + hi) / 2, 0], big + 0.08),
  };
}
/** Who drives the clothes: pelvis, spine, chest, and below the pelvis each half follows its leg. */
export const wear = (b: Body, free = 0.72): ((x: number, y: number, z: number) => Skin) => {
  const h = b.hip, up = b.shoulder[1] - h, a = h + up * 0.12, m = h + up * 0.42, c = h + up * 0.78;
  return (x, y) => (y < a ? ['hips', x > 0 ? 'thigh.L' : 'thigh.R', 1 - free * ss(h + 0.05, h - 0.2 * b.leg, y) * ss(0, 0.13, Math.abs(x))] : y < m ? ['hips', 'spine', 1 - ss(a, m, y)] : ['spine', 'chest', 1 - ss(m, c, y)]);
};
/** Embroidered cloth with a trim at the bottom. */
export const cloth = (b: Body, s: Shell, col: Part['col'], o: Part & { hem?: number } = {}): Part => { const { hem = s.P[0][0], ...rest } = o; return { name: 'clothing', n: s.body, mat: 'tunic', paint: (x, y, z) => [x, y - hem, z], col, h: 0.0125, tris: 1500, wear: 0.035, soft: [0.012, 0.75], cull: 0.03, asym: true, skin: wear(b), ...rest }; };
/** Leather belt. */
export const belt = (b: Body, s: Shell, y: number, w: number, col: string, o: Part = {}): Part => ({ name: 'belt', n: s.band(y - w, y + w, 0.024), mat: 'strap', paint: (x, Y, z) => [x + z, w - Math.abs(Y - y), 0], col, h: 0.0098, tris: 320, wear: 0.014, asym: true, skin: wear(b, 0), ...o });
/** Buckle or button in front. */
export const stud = (s: Shell, b: Body, x: number, y: number, r: number, col = '#dba23d', o: Part = {}): Part => ({ name: 'button', n: at(ell(r, r, r * 0.55), s.front(x, y, r * 0.2)), mat: 'metal', col, h: Math.min(0.009, r * 0.45), tris: 46, wear: 0.009, asym: true, skin: wear(b, 0), ...o });

// ───────────── Face
export type Face = {
  skin: string; iris: string; brow: string; browW?: number; browTilt?: number; /** Nose: length and width, 1 as the hero's. */ nose?: number; /** Wider jaw and cheeks. */ jaw?: number; cheek?: number; smile?: number; squint?: number; lash?: string; /** Sleepy eyes: upper lid lower, m. */ droop?: number; ears?: boolean; /** Lines on the forehead and by the eyes. */ old?: boolean; freckles?: string; mouth?: boolean;
};
const EYE = [0.1, 0, 0.153], ER = [0.071, 0.08, 0.04], TURN = 0.27, ec = Math.cos(TURN), es = Math.sin(TURN);
const ofEye = (x: number, y: number, z: number): number[] => [EYE[0] + x * ec + z * es, EYE[1] + y, EYE[2] - x * es + z * ec];
const onEye = (x: number, y: number, k: number): number[] => { const u = x / ER[0], v = y / ER[1]; return ofEye(x, y, (ER[2] + k) * Math.sqrt(Math.max(0.02, 1 - u * u * 0.8 - v * v * 0.8)) + k * 0.4); };
/** Eye in rings: the pupil and iris edges lie on mesh edges, so it is sharp in any color. */
export function eyeball(of: (u: number, v: number, k: number) => V3, out: V3, iris: string, o: { gaze?: number; pupil?: readonly [number, number]; size?: number; white?: V3 } = {}): { mesh: Mesh; col: number[][] } {
  const m = empty(), col: number[][] = [], S = 26, gx = o.gaze ?? -0.075, [px, py] = o.pupil ?? [0.33, 0.37], I = o.size ?? 0.71, I0 = hex(iris), dark = V.mul(I0, 0.22), lite = V.mix(V.mul(I0, 1.7), [0.75, 0.95, 0.8], 0.25), white = o.white ?? [0.88, 0.84, 0.79];
  const put = (u: number, v: number, c: V3): void => { m.pos.push(...of(u, v, 0)); m.nor.push(...V.norm(V.add(V.mul(V.norm(V.sub(of(u * 1.02 + 1e-4, v * 1.02, 0.02), of(0, 0, -0.05))), 0.5), V.mul(out, 0.6)))); m.paint.push(u, v, 0); m.edge.push(0); m.gap.push(0); m.ao.push(1); col.push([...c]); };
  const iris3 = (v: number, r: number): V3 => V.mix(V.mix(lite, I0, ss(-0.55, 0.25, v)), dark, Math.max(ss(0.0, 0.62, v) * 0.75, ss(0.84, 1, r) * 0.85));
  const rings: [number, (v: number) => V3][] = [[0.5, () => [0.012, 0.008, 0.02]], [1, () => [0.012, 0.008, 0.02]], [1, (v) => iris3(v, 0.5)], [1.5, (v) => iris3(v, 0.7)], [2, (v) => iris3(v, 0.9)], [2, () => dark], [2.12, (v) => V.mul(white, mix(1, 0.62, ss(0.2, 0.9, v)))], [3, (v) => V.mul(white, mix(0.95, 0.5, ss(0.1, 0.95, v)))]];
  put(gx, 0, [0.012, 0.008, 0.02]);
  rings.forEach(([q, c]) => { for (let j = 0; j < S; j++) { const a = (j / S) * TAU, ca = Math.cos(a), sa = Math.sin(a), k = q <= 1 ? q : 1; let u: number, v: number; if (q <= 1) { u = gx + ca * px * k; v = sa * py * k; } else if (q <= 2) { u = gx + ca * mix(px, I, q - 1); v = sa * mix(py, I * 1.05, q - 1); } else { u = mix(gx + ca * I, ca, q - 2); v = mix(sa * I * 1.05, sa, q - 2); } const l = Math.hypot(u, v); if (l > 1) { u /= l; v /= l; } put(u, v, c(v)); } });
  for (let j = 0; j < S; j++) { const k = (j + 1) % S; m.idx.push(0, 1 + j, 1 + k); for (let r = 0; r < rings.length - 1; r++) { const a = 1 + r * S + j, b = 1 + r * S + k; m.idx.push(a, a + S, b + S, a, b + S, b); } }
  return { mesh: m, col };
}
/** Highlights: two circles over the eye, on the same side for both eyes. */
export function glints(of: (u: number, v: number, k: number) => V3, out: V3, flip: number, spots: readonly V3[] = [[0.1, 0.24, 0.17, 0.19], [-0.31, -0.27, 0.085, 0.095]]): Mesh {
  const m = empty();
  for (const [u, v, a, b] of spots) { const f = m.pos.length / 3; for (let j = 0; j <= 10; j++) { const w = (j / 10) * TAU, r = j ? 1 : 0; m.pos.push(...of(u * flip + Math.cos(w) * a * r, v + Math.sin(w) * b * r, 0.0035)); m.nor.push(...out); m.paint.push(0, 0, 0); m.ao.push(1); m.edge.push(0); m.gap.push(0); } for (let j = 1; j <= 10; j++) m.idx.push(f, f + j, f + (j % 10) + 1); }
  return m;
}
const flipMesh = (m: Mesh): Mesh => ({ ...m, pos: m.pos.map((v, i) => (i % 3 ? v : -v)), nor: m.nor.map((v, i) => (i % 3 ? v : -v)) });
const eyeAt = (g: Sdf['f'], r: number): Sdf => node((x, y, z) => { const a = x - EYE[0], b = z - EYE[2]; return g(a * ec - b * es, y - EYE[1], a * es + b * ec); }, EYE, r);
/** Face in head axes. Mouth, blush and eye shadows are drawn by the skin material, so eyes and mouth are always in the hero's places. */
export function face(b: Body, o: Face): Part[] {
  const e3 = (a: number, c: number, d: number, dy = 0, dz = 0): Sdf['f'] => { const e = ell(a, c, d).f; return (x, y, z) => e(x, y - dy, z - dz); }, jaw = o.jaw ?? 1, cheek = o.cheek ?? 1, nz = o.nose ?? 1, droop = o.droop ?? 0, squint = o.squint ?? 0.008;
  const lashY = (x: number): number => 0.051 - droop - 0.55 * Math.max(0, -x - 0.034) - 0.5 * Math.max(0, x - 0.036) - x * x * 1.3 + 0.012 * x;
  let f = U(0.1, at(ell(0.219, 0.25, 0.207), [0, 0.02, -0.005]), at(ell(0.17 * jaw, 0.135, 0.158), [0, -0.105, 0.035]), mirror(at(ell(0.066 * cheek, 0.054 * cheek, 0.056 * cheek), [0.108, -0.08, 0.136])));
  f = U(0.09, f, at(ell(0.05 * jaw, 0.036, 0.046), [0, -0.202, 0.114]));
  f = sub(0.075, f, mirror(eyeAt(e3(0.066, 0.07, 0.028, 0.008, 0.053), 0.1)));
  f = U(0.03, f, cone([0, 0.012, 0.186], [0, -0.03, 0.206], 0.0095 * nz, 0.014 * nz));
  f = U(0.016, f, at(ell(0.0215 * nz, 0.0175 * nz, 0.0205 * nz), [0, -0.047, 0.22]), mirror(at(ell(0.0115 * nz, 0.0105 * nz, 0.0125 * nz), [0.0165 * nz, -0.054, 0.21])));
  f = U(0.03, f, at(ell(0.028, 0.008, 0.01), [0, -0.153, 0.19]));
  if (o.ears) f = U(0.02, f, mirror(sub(0.012, at(ell(0.026, 0.056, 0.04), [0.226, -0.02, -0.01], [0, -0.35, 0.12]), at(ell(0.012, 0.032, 0.02), [0.246, -0.02, 0.012]))));
  const upper = e3(ER[0] + 0.01, ER[1] + 0.012, ER[2] + 0.009), lower = e3(ER[0] + 0.008, ER[1] + 0.008, ER[2] + 0.005);
  f = U(0.012, f, mirror(eyeAt((x, y, z) => smax(upper(x, y, z), lashY(x) - y, 0.004), 0.095)), mirror(eyeAt((x, y, z) => smax(lower(x, y, z), y + 0.064 - squint - x * x * 2.4, 0.004), 0.095)));
  if (o.old) for (const [x, y, z, w, r] of [[0.108, -0.071, 0.19, 0.045, 0.3]] as const) f = sub(0.008, f, mirror(at(ell(w, 0.0035, 0.02), [x, y, z], [0, 0, r])));
  const of = (u: number, v: number, k: number): V3 => ofEye(u * ER[0], v * ER[1], Math.sqrt(Math.max(0, 1 - u * u - v * v)) * ER[2] + k), out = [es, 0, ec], eye = eyeball(of, out, o.iris), gl = glints(of, out, 1), gr = flipMesh(glints(of, out, -1));
  const lash = Array.from({ length: 11 }, (_, i) => { const x = mix(-0.056, 0.064, i / 10); return onEye(x, lashY(x) + 0.003, 0.0135); });
  lash.push(V.add(lash[10], [0.0115, 0.0045, -0.014]));
  const width = (t: number): number => 0.002 + 0.0068 * Math.sin(Math.min(1, t * 0.84 + 0.14) * Math.PI) ** 0.8, bw = o.browW ?? 1, bt = o.browTilt ?? 0;
  const brow = rope(curve([[0.036, 0.127 - bt, 0.196], [0.07, 0.141 - bt * 0.4, 0.2], [0.114, 0.145, 0.184], [0.155, 0.126 + bt * 0.3, 0.153], [0.176, 0.107, 0.13]].map((p) => [p[0], p[1] + 0.004 * (bw - 1), p[2] + 0.004 * (bw - 1)]), 8), 6, (t, a) => { const w = bw * (0.0125 * Math.sin(Math.min(0.97, t * 0.87 + 0.1) * Math.PI) ** 0.75 + 0.0012); return [Math.cos(a) * w * 0.6, Math.sin(a) * w]; }, { up: [0, 1, 0], z: 0.3 });
  const lids = empty(), WN = 9, HN = 7;
  for (let j = 0; j <= HN; j++) for (let i = 0; i <= WN; i++) { const x = mix(-0.062, 0.062, i / WN), top = Math.max(-0.02, lashY(x)), low = -0.056 + x * x * 3.4, y = mix(top, Math.min(low, top), j / HN); lids.pos.push(...onEye(x, y, 0.011)); lids.nor.push(...V.norm([es + x * 4, y * 3, ec])); lids.paint.push(0, 0, 0); lids.ao.push(1); lids.edge.push(0); lids.gap.push(0); }
  for (let j = 0; j < HN; j++) for (let i = 0; i < WN; i++) { const a = i + j * (WN + 1), c = a + WN + 1; lids.idx.push(a, c, c + 1, a, c + 1, a + 1); }
  const surf = (x: number, y: number): number => { let z = 0.4; for (let i = 0; i < 70; i++) { const d = f.f(x, y, z); if (d < 0.0005) break; z -= d * 0.8; } return z; };
  // the open mouth is squeezed into a line by the mouth bone and opens in speech
  const mouth = empty(), MR = 4, MS = 16, mcol: number[][] = [];
  const mp = (u: number, v: number): void => { const x = u * 0.034, y = MOUTH + v * 0.03 * (v > 0 ? 0.55 : 1.1); mouth.pos.push(x, y, surf(x, MOUTH + (y - MOUTH) * 0.4) + 0.0032); mouth.nor.push(...V.norm([u * 0.4, 0, 1])); mouth.paint.push(0, 0, 0); mouth.ao.push(1); mouth.edge.push(0); mouth.gap.push(0); mcol.push(v < -0.35 ? [0.62, 0.17, 0.15] : [0.16, 0.025, 0.03]); };
  mp(0, 0);
  for (let r = 1; r <= MR; r++) for (let j = 0; j < MS; j++) { const a = (j / MS) * TAU; mp((Math.cos(a) * r) / MR, (Math.sin(a) * r) / MR); }
  for (let j = 0; j < MS; j++) { const k = (j + 1) % MS; mouth.idx.push(0, 1 + j, 1 + k); for (let r = 0; r < MR - 1; r++) { const a = 1 + r * MS + j, c = 1 + r * MS + k; mouth.idx.push(a, a + MS, c + MS, a, c + MS, c); } }
  const HEADF = M.euler([...FACE]), inHead = (n: Sdf, q: Part): Part => moved({ X: HEADF, local: true, bone: 'head', n: at(n, HEADF.t), ...q }, b.H), onHead = (m: Mesh, q: Part): Part => moved({ bone: 'head', mesh: placed(m, HEADF), ...q }, b.H), ny = b.neck[1];
  const parts: Part[] = [
    inHead(U(0.05, f, cone([0, -0.14, -0.02], [0, -0.34, -0.04], 0.1, 0.11)), { name: 'face', mat: 'skin', smile: o.smile ?? 0.52, col: o.skin, h: 0.0076, tris: 2300, wear: 0.03, soft: [0.03, 0.72] }),
    onHead(join(eye.mesh, flipMesh(eye.mesh)), { name: 'eyes', mat: 'plain', noAO: true, shine: 0.05, col: (_x, _y, _z, _u, i) => eye.col[i % eye.col.length] }),
    onHead(join(gl, gr), { name: 'glints', mat: 'plain', noAO: true, col: '#fffaf0', shine: 0.35 }),
    onHead(lash.length ? rope(lash, 5, (t, a) => [Math.cos(a) * width(t) * 0.8, Math.sin(a) * width(t)], { up: [0, 1, 0.2] }) : lids, { name: 'lashes', mat: 'plain', col: o.lash ?? '#2a1716', mirror: true }),
    onHead(brow, { name: 'brows', mat: 'hair', col: o.brow, mirror: true }),
    onHead(lids, { name: 'eyelids', mat: 'skin', smile: 0, col: hexMix(o.skin, '#d98f6c', 0.35), paint: PALM, bone: 'lids', mirror: true, noAO: true }),
  ];
  parts[0].skin = (_x, y) => ['head', 'chest', ss(ny - 0.06, ny + 0.03, y)];
  if (o.mouth !== false) parts.push(onHead(mouth, { name: 'mouth', mat: 'plain', bone: 'mouth', noAO: true, col: (_x, _y, _z, _u, i) => mcol[i] }));
  if (o.freckles) { const fr = empty(); for (const [x, y] of [[0.062, -0.062], [0.085, -0.05], [0.1, -0.075], [0.122, -0.058], [0.078, -0.083], [0.018, -0.022]]) { const g = fr.pos.length / 3; for (let j = 0; j <= 6; j++) { const w = (j / 6) * TAU, r = j ? 0.0052 : 0; const X = x + Math.cos(w) * r, Y = y + Math.sin(w) * r; fr.pos.push(X, Y, surf(X, Y) + 0.0016); fr.nor.push(...V.norm([x * 3, 0, 1])); fr.paint.push(0, 0, 0); fr.ao.push(1); fr.edge.push(0); fr.gap.push(0); } for (let j = 1; j <= 6; j++) fr.idx.push(g, g + j, g + (j % 6) + 1); } parts.push(onHead(fr, { name: 'freckles', mat: 'plain', col: o.freckles, mirror: true, noAO: true })); }
  return parts;
}
/** Shape or mesh in hero head axes: face center at zero, +Z forward. */
export const onHead = (b: Body, o: Part): Part => { const X = M.euler([...FACE]); return moved({ bone: 'head', ...o, n: o.n && at(o.n, X.t), mesh: o.mesh && placed(o.mesh, X), ...(o.n && !o.X && !o.paint ? { X } : {}) }, b.H); };
/** Strand through points: width, thickness, flat or round; the top faces away from point from. */
export const lock = (P: readonly V3[], w: number, th: number, i = 0, from: V3 = [0, 0.02, -0.02], o: { n?: number; s?: number; root?: number } = {}): Mesh => rope(curve(P, o.n ?? 8), o.s ?? 7, (t, a) => { const k = ((o.root ?? 0.45) + (1 - (o.root ?? 0.45)) * Math.sin(Math.min(1, t * 1.25 + 0.1) * Math.PI * 0.6)) * (t > 0.45 ? Math.max(0, 1 - (t - 0.45) / 0.55) ** 0.72 : 1) + 0.015; return [Math.cos(a) * w * k, Math.sin(a) * th * k]; }, { up: (_t, q) => V.norm(V.sub(q, from)), u0: i * 0.31, v0: i * 0.17, curv: 1.6 });
export const locks = (b: Body, list: readonly (readonly [readonly V3[], number, number])[], col: string, o: Part & { from?: V3 } = {}): Part => { const { from, ...rest } = o; return onHead(b, { name: 'hair', mesh: join(...list.map(([P, w, th], i) => lock(P, w, th, i, from))), mat: 'hair', col: (_x, _y, _z, up) => V.mul(hex(col), 0.75 + 0.6 * clamp(up * 0.5 + 0.5)), asym: true, ...rest }); };
/** Hair grooves: ripple along the strands. */
export const combed = (n: Sdf, amp = 0.007, freq = 34): Sdf => disp(n, (x, y, z) => amp * Math.sin(Math.atan2(x, z + 0.05) * freq * 0.35 + 2.2 * Math.sin(y * 9 + z * 5)) , amp * 1.4);
/** Left hand in the world: grip along Y through zero, hand size. */
export const handOf = (b: Body, side: 1 | -1): Frame => { const s = b.A, L = M.mul(s, M.axes(REST.X, REST.Y, REST.Z, REST.grip)); return side > 0 ? L : { m: [-L.m[0], -L.m[1], -L.m[2], L.m[3], L.m[4], L.m[5], L.m[6], L.m[7], L.m[8]].map((v, i) => (i % 3 === 2 ? -v : v)), t: [-L.t[0], L.t[1], L.t[2]], s: L.s }; };
/** Item in the fist: handle along Y through zero (Y toward the thumb, X along the fingers), sizes in world meters. bone "hangL" hangs plumb under the fist. */
export const held = (b: Body, side: 1 | -1, list: readonly Part[], bone = side > 0 ? 'hand.L' : 'hand.R'): Part[] => { const X = { ...handOf(b, side), s: 1 }; return list.map((p) => moved(p, X, { bone, skin: undefined, asym: true, ...(side < 0 ? { loose: true } : {}) })); };
/** Bone of the item hanging from the fist. */
export const hang = (arm: number, shoulder: V3, side: 1 | -1): [string, string, V3] => { const p = V.add(shoulder, V.mul(V.sub(REST.grip, REST.shoulder), arm)); return side > 0 ? ['hangL', 'hand.L', p] : ['hangR', 'hand.R', [-p[0], p[1], p[2]]]; };
/** Overlay on the front of the clothes: pocket, apron, placket. */
export const panel = (s: Shell, x: number, w: number, y0: number, y1: number, thick: number, off = 0, k = 0.012): Sdf => node((X, y, z) => smax(smax(Math.abs(s.f(X, y, z) - off - thick) - thick, Math.abs(X - x) - w, k), smax(Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2, -z, k), k), [x, (y0 + y1) / 2, 0.15], Math.hypot(w + 0.05, (y1 - y0) / 2, 0.25), 1.3);
/** Woven braid through points: three overlapping strands. */
export const plait = (P: readonly V3[], r: number, n: number): Sdf => { const q = curve(P, n); return U(0.006, q.flatMap((p, i) => { const k = r * (1 - 0.45 * (i / n)), s = i % 2 ? 1 : -1; return [at(ell(k * 0.8, k * 1.15, k * 0.85), V.add(p, [s * k * 0.42, 0, 0]), [0, 0, -s * 0.55])]; })); };
/** Grip radius for this fist. */
export const gripOf = (b: Body): number => 0.041 * b.arm;
export const ballAt = (p: V3, r: number): Sdf => at(ball(r), p);
export const person = (b: Body, o: { size: V3; tris?: number; slack?: number; points?: Record<string, V3>; reach?: number; parts: () => (Part | Part[])[] }): Defined => define({ kind: 'hero', tris: o.tris ?? 18000, size: o.size, slack: o.slack ?? 0.12, bones: b.bones, reach: o.reach ?? 1, points: o.points, options: { ground: 0 }, parts: o.parts });
