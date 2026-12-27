// Cat: one body, each with its own build and coat. Stands, face toward +Z, tail back and up.
import { at, cone, disp, ell, empty, join, mirror, mix, noise3, define, ss, sub, torus, U, V, type Mesh, type Part, type Skin, type V3 } from '../kit/index.ts';
import { eyeball, glints } from './human.ts';

export type Coat = { base: V3; /** Coat at a point: body position and part name. */ paint: (x: number, y: number, z: number, part: 'body' | 'head' | 'leg' | 'tail' | 'ear') => V3; nose: string; inner: string };
export type CatLook = { coat: Coat; iris: string; /** Body thickness, fluffiness, tail and ear length. */ fat: number; fluff: number; tail: number; ear: number; size: number; extra?: (at: typeof HEAD) => Part[] };
const HEAD: V3 = [0, 0.36, 0.265], legs = [['fl', 0.068, 0.15], ['bl', 0.072, -0.15]] as const;
const TAIL: readonly V3[] = [[0, 0.27, -0.24], [0, 0.31, -0.34], [0, 0.4, -0.4], [0, 0.5, -0.4], [0, 0.585, -0.36]];
const bones = (() => {
  const l: [string, string, V3][] = [['hips', '', [0, 0.235, -0.12]], ['chest', 'hips', [0, 0.25, 0.04]], ['head', 'chest', [0, 0.31, 0.19]], ['lids', 'head', [0, 0.375, 0.36]], ['mouth', 'head', [0, 0.315, 0.35]], ['ear.L', 'head', [0.066, 0.44, 0.245]], ['ear.R', 'head', [-0.066, 0.44, 0.245]]];
  for (let i = 0; i < 4; i++) l.push([`tail${i}`, i ? `tail${i - 1}` : 'hips', TAIL[i]]);
  for (const [n, x, z] of legs) for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; l.push([`${n}.${s}`, n === 'fl' ? 'chest' : 'hips', [x * k, 0.2, z]], [`${n}2.${s}`, `${n}.${s}`, [x * k, 0.105, n === 'fl' ? z - 0.01 : z + 0.012]]); }
  return l.map(([name, parent, p]) => ({ name, parent: l.findIndex((q) => q[0] === parent), at: [p[0], p[1], p[2]] as [number, number, number] }));
})();
const turn = 0.36, ec = Math.cos(turn), es = Math.sin(turn), EYE: V3 = [0.053, 0.378, 0.352], ofEye = (x: number, y: number, z: number): V3 => [EYE[0] + x * ec + z * es, EYE[1] + y, EYE[2] - x * es + z * ec];
const flip = (m: Mesh): Mesh => ({ ...m, pos: m.pos.map((v, i) => (i % 3 ? v : -v)), nor: m.nor.map((v, i) => (i % 3 ? v : -v)) });
export function cat(o: CatLook) {
  const { coat, fat: f, fluff: q } = o, fur = (n: NonNullable<Part['n']>, k = 1): NonNullable<Part['n']> => disp(n, (x, y, z) => q * k * (0.0055 * Math.sin((x * 1.3 + y) * 70 + Math.sin(z * 26) * 2.2) + 0.007 * (noise3(x * 26, y * 26, z * 18) - 0.5)), 0.011 * q + 0.0004);
  const col = (part: Parameters<Coat['paint']>[3]) => (x: number, y: number, z: number): V3 => V.mul(coat.paint(x, y, z, part), 0.93 + 0.14 * noise3(x * 45, y * 45, z * 22));
  const trunk = U(0.07, at(ell(0.098 * f, 0.1 * f, 0.13), [0, 0.225, -0.125]), at(ell(0.09 * f, 0.093 * f, 0.13), [0, 0.232, 0.045]), at(ell(0.082 * f, 0.1 * f, 0.075), [0, 0.265, 0.14]), cone([0, 0.275, 0.13], [0, 0.325, 0.215], 0.07, 0.07));
  const parts: Part[] = [{ name: 'body', n: fur(q > 0.8 ? U(0.05, trunk, at(ell(0.088, 0.075, 0.055), [0, 0.25, 0.195])) : trunk), mat: 'hair', col: col('body'), h: 0.011, tris: 1700, wear: 0.03, asym: true, skin: (_x, y, z): Skin => (z > 0.13 ? ['head', 'chest', ss(0.29, 0.34, y) * ss(0.14, 0.22, z)] : ['chest', 'hips', ss(-0.1, 0.03, z)]) }];
  for (const [n, x, z] of legs) {
    const front = n === 'fl', w = f ** 0.5, thigh = front ? cone([x, 0.21, z], [x, 0.105, z - 0.008], 0.049 * w, 0.034) : U(0.03, at(ell(0.05 * w, 0.075, 0.074), [x, 0.19, z + 0.005]), cone([x, 0.17, z + 0.012], [x, 0.105, z + 0.012], 0.05, 0.034));
    const shin = U(0.02, front ? cone([x, 0.11, z - 0.008], [x, 0.035, z], 0.034, 0.029) : U(0.02, cone([x, 0.115, z + 0.01], [x, 0.075, z - 0.035], 0.034, 0.027), cone([x, 0.075, z - 0.035], [x, 0.03, z - 0.012], 0.027, 0.028)), at(ell(0.037, 0.026, 0.05), [x, 0.026, z + (front ? 0.018 : 0.01)]));
    parts.push({ name: front ? 'front paws' : 'hind paws', n: fur(U(0.025, thigh, shin), 0.6), mat: 'hair', col: col('leg'), h: 0.01, tris: 620, wear: 0.02, mirror: true, asym: true, skin: (_x, y) => [`${n}.L`, `${n}2.L`, ss(0.08, 0.135, y)] });
  }
  const tail = U(0.03, ...TAIL.slice(1).map((p, i) => cone(TAIL[i], p, mix(0.03, 0.036, i / 3) * (1 + q * 0.42), (i === 3 ? 0.022 : mix(0.03, 0.036, (i + 1) / 3)) * (1 + q * 0.42))));
  parts.push({ name: 'tail', n: fur(tail), mat: 'hair', col: col('tail'), h: 0.0105, tris: 640, wear: 0.02, asym: true, skin: (_x, y, z) => { const t = y < 0.33 ? ss(-0.24, -0.34, z) * 0.9 : 1 + ss(0.34, 0.6, y) * 2.4, i = Math.min(2, Math.floor(t)); return [`tail${i + 1}`, `tail${i}`, ss(0.2, 0.8, t - i)]; } });
  const face = U(0.035, at(ell(0.112, 0.098, 0.1), HEAD), mirror(at(ell(0.052, 0.042, 0.045), [0.06, 0.332, 0.3])), mirror(at(ell(0.03, 0.0235, 0.026), [0.02, 0.322, 0.358])), at(ell(0.026, 0.02, 0.03), [0, 0.298, 0.335]));
  const socket = mirror(at(ell(0.031, 0.034, 0.02), ofEye(0, 0, 0.016), [0, turn, 0])), of = (u: number, v: number, k: number): V3 => ofEye(u * 0.035, v * 0.039, Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 0.02 + k), out: V3 = [es, 0, ec], eye = eyeball(of, out, o.iris, { pupil: [0.3, 0.52], size: 0.9, gaze: -0.05, white: [0.12, 0.09, 0.07] });
  const lid = at(ell(0.039, 0.0425, 0.026), EYE, [0, turn, 0]), ear = sub(0.006, at(cone([0, -0.02, 0], [0, 0.085 * o.ear, 0], 0.052, 0.008), [0.068, 0.438, 0.25], [-0.12, 0.35, -0.3]), at(cone([0, -0.03, 0.028], [0, 0.07 * o.ear, 0.02], 0.036, 0.006), [0.068, 0.438, 0.25], [-0.12, 0.35, -0.3]));
  const whisk = empty(); for (const [y, dy, dz] of [[0.326, 0.02, 0.02], [0.318, -0.002, 0.03], [0.311, -0.024, 0.024]]) { const a: V3 = [0.036, y, 0.372], b: V3 = [0.15, y + dy, 0.35 + dz], g = whisk.pos.length / 3; for (const p of [V.add(a, [0, 0.0022, 0]), V.add(a, [0, -0.0022, 0]), b]) { whisk.pos.push(...p); whisk.nor.push(0, 0.5, 0.86); whisk.paint.push(0, 0, 0); whisk.ao.push(1); whisk.edge.push(0); whisk.gap.push(0); } whisk.idx.push(g, g + 1, g + 2, g, g + 2, g + 1); }
  parts.push(
    { name: 'head', n: fur(sub(0.012, face, socket), 0.5), mat: 'hair', col: col('head'), h: 0.0085, tris: 1500, wear: 0.02, asym: true, bone: 'head' }, { name: 'ears', n: ear, mat: 'hair', col: (x, y, z) => { const p = V.sub([Math.abs(x), y, z], [0.068, 0.438, 0.25]); return p[2] > 0.006 && Math.abs(p[0] - p[1] * 0.25) < 0.03 - p[1] * 0.2 ? V.mul([0.75, 0.4, 0.34], 0.9) : col('ear')(x, y, z); }, h: 0.0062, tris: 520, wear: 0.012, mirror: true, asym: true, bone: 'ear.L' },
    { name: 'eyes', mesh: join(eye.mesh, flip(eye.mesh)), mat: 'plain', noAO: true, shine: 0.12, col: (_x, _y, _z, _u, i) => eye.col[i % eye.col.length], bone: 'head' }, { name: 'glints', mesh: join(glints(of, out, 1), flip(glints(of, out, -1))), mat: 'plain', noAO: true, col: '#fffaf0', shine: 0.35, bone: 'head' },
    { name: 'eyelids', n: lid, mat: 'hair', col: (x, y, z) => V.mul(col('head')(x, y, z), 0.82), h: 0.008, tris: 150, noAO: true, mirror: true, asym: true, bone: 'lids', loose: true }, { name: 'nose', n: U(0.005, at(ell(0.0135, 0.0085, 0.009), [0, 0.341, 0.384]), at(ell(0.005, 0.009, 0.007), [0, 0.333, 0.384])), mat: 'horn', col: coat.nose, h: 0.005, tris: 90, bone: 'head' },
    { name: 'tongue', n: at(ell(0.017, 0.007, 0.017), [0, 0.304, 0.36], [0.5, 0, 0]), mat: 'plain', col: '#d9707a', h: 0.006, tris: 60, bone: 'mouth', noAO: true, loose: true }, { name: 'whiskers', mesh: join(whisk, flip(whisk)), mat: 'plain', col: V.mix(coat.base, [0.9, 0.88, 0.82], 0.75), bone: 'head', noAO: true, loose: true },
    ...(o.extra?.(HEAD) ?? []),
  );
  return define({ kind: 'hero', tris: 9200, size: [0.3, 0.63, 0.85], slack: 0.16, bones, reach: 1, options: { ground: 0 }, parts: () => parts });
}
/** Collar with a pendant. */
export const collar = (col: string, tag: string): Part[] => [{ name: 'dog collar', n: at(torus(0.079, 0.011, 0.014, 0.004), [0, 0.302, 0.185], [0.85, 0, 0]), mat: 'leather', col, h: 0.0075, tris: 340, wear: 0.008, bone: 'chest', asym: true }, { name: 'pendant', n: at(ell(0.019, 0.021, 0.012), [0, 0.232, 0.258]), mat: 'metal', col: tag, shine: 0.12, h: 0.0068, tris: 90, bone: 'chest', loose: true }];
