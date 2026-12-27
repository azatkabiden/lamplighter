// Hero head: face, eyes, hair, hood, scarf. The same with any armor.
import { BONES } from '../../src/view/hero/rig.ts';
import { at, clamp, cone, curve, cut, define, disp, ell, empty, hexMix, isect, join, mirror, mix, node, placed, rope, smax, ss, sub, TAU, torus, U, V, type Mesh, type Part, type Sdf, type Skin, type V3 } from '../kit/index.ts';
import { HEAD, K } from './palette.ts';

const EYE = [0.1, 0, 0.153], ER = [0.071, 0.08, 0.04], TURN = 0.27, ec = Math.cos(TURN), es = Math.sin(TURN);
const LID = -0.001, SQUINT = 0.008, SMILE = 0.52;
/** Upper eyelid above the eye point x. */
const lashY = (x: number): number => 0.05 - LID - 0.55 * Math.max(0, -x - 0.034) - 0.5 * Math.max(0, x - 0.036) - x * x * 1.3 + 0.012 * x;
const inEye = (x: number, y: number, z: number): number[] => { const a = x - EYE[0], b = z - EYE[2]; return [a * ec - b * es, y - EYE[1], a * es + b * ec]; };
const ofEye = (x: number, y: number, z: number): number[] => [EYE[0] + x * ec + z * es, EYE[1] + y, EYE[2] - x * es + z * ec];
const onEye = (x: number, y: number, k: number): number[] => { const u = x / ER[0], v = y / ER[1]; return ofEye(x, y, (ER[2] + k) * Math.sqrt(Math.max(0.02, 1 - u * u * 0.8 - v * v * 0.8)) + k * 0.4); };
const eyeShape = (g: Sdf['f'], r: number): Sdf => node((x, y, z) => { const q = inEye(x, y, z); return g(q[0], q[1], q[2]); }, EYE, r);

const inHead = (n: Sdf, o: Omit<Part, 'n'>): Part => ({ X: HEAD, local: true, bone: 'head', n: at(n, HEAD.t), ...o });
const onHead = (m: Mesh, o: Omit<Part, 'mesh'>): Part => ({ bone: 'head', mesh: placed(m, HEAD), ...o });

export function face(): Part[] {
  const e3 = (a: number, b: number, c: number, dy = 0, dz = 0): Sdf['f'] => { const e = ell(a, b, c).f; return (x, y, z) => e(x, y - dy, z - dz); };
  let f = U(0.1, at(ell(0.219, 0.25, 0.207), [0, 0.02, -0.005]), at(ell(0.17, 0.135, 0.158), [0, -0.105, 0.035]), mirror(at(ell(0.066, 0.054, 0.056), [0.108, -0.08, 0.136])));
  f = U(0.09, f, at(ell(0.05, 0.036, 0.046), [0, -0.202, 0.114]));
  f = sub(0.075, f, mirror(eyeShape(e3(0.066, 0.07, 0.028, 0.008, 0.053), 0.1)));
  // button nose: bridge, tip forward, wings. Reads head-on because it has its own shadow underneath
  f = U(0.03, f, cone([0, 0.012, 0.186], [0, -0.03, 0.206], 0.0095, 0.014));
  f = U(0.016, f, at(ell(0.0215, 0.0175, 0.0205), [0, -0.047, 0.22]), mirror(at(ell(0.0115, 0.0105, 0.0125), [0.0165, -0.054, 0.21])));
  f = U(0.03, f, at(ell(0.028, 0.008, 0.01), [0, -0.153, 0.19]));
  const upper = e3(ER[0] + 0.01, ER[1] + 0.012, ER[2] + 0.009), lower = e3(ER[0] + 0.008, ER[1] + 0.008, ER[2] + 0.005);
  f = U(0.012, f, mirror(eyeShape((x, y, z) => smax(upper(x, y, z), lashY(x) - y, 0.004), 0.095)), mirror(eyeShape((x, y, z) => smax(lower(x, y, z), y + 0.064 - SQUINT - x * x * 2.4, 0.004), 0.095)));
  const eye = empty(), S = 20, R = 4, n0 = [es, 0, ec];
  const point = (u: number, v: number): void => { const w = Math.sqrt(Math.max(0, 1 - u * u - v * v)); eye.pos.push(...ofEye(u * ER[0], v * ER[1], w * ER[2])); eye.nor.push(...V.norm(V.mix(V.norm(V.sub(ofEye(u / ER[0], v / ER[1], w / ER[2]), EYE)), n0, 0.5))); eye.paint.push(u + 0.075, v - 0.01, v); eye.edge.push(0); eye.gap.push(0); eye.ao.push(1); };
  point(0, 0);
  for (let r = 1; r <= R; r++) for (let j = 0; j < S; j++) { const a = (j / S) * TAU, q = Math.sin((r / R) * 1.5708); point(Math.cos(a) * q, Math.sin(a) * q); }
  for (let j = 0; j < S; j++) { const k = (j + 1) % S; eye.idx.push(0, 1 + j, 1 + k); for (let r = 0; r < R - 1; r++) { const a = 1 + r * S + j, b = 1 + r * S + k; eye.idx.push(a, a + S, b + S, a, b + S, b); } }
  // highlights on both eyes are on the same side, so the right eye is a copy, not a mirror
  const right: Mesh = { ...eye, pos: eye.pos.map((v, i) => (i % 3 ? v : -v)), nor: eye.nor.map((v, i) => (i % 3 ? v : -v)), paint: eye.paint.map((v, i) => (i % 3 ? v : -v)) };
  const lash = Array.from({ length: 11 }, (_, i) => { const x = mix(-0.056, 0.064, i / 10); return onEye(x, lashY(x) + 0.003, 0.0135); });
  lash.push(V.add(lash[10], [0.0115, 0.0045, -0.014]));
  const width = (t: number): number => 0.002 + 0.0068 * Math.sin(Math.min(1, t * 0.84 + 0.14) * Math.PI) ** 0.8;
  const lashes = rope(lash, 5, (t, a) => [Math.cos(a) * width(t) * 0.8, Math.sin(a) * width(t)], { up: [0, 1, 0.2] });
  const brow = rope(curve([[0.036, 0.127, 0.196], [0.07, 0.141, 0.2], [0.114, 0.145, 0.184], [0.155, 0.126, 0.153], [0.176, 0.107, 0.13]], 8), 6, (t, a) => { const w = 0.0125 * Math.sin(Math.min(0.97, t * 0.87 + 0.1) * Math.PI) ** 0.75 + 0.0012; return [Math.cos(a) * w * 0.55, Math.sin(a) * w]; }, { up: [0, 1, 0], z: 0.3 });
  return [
    inHead(U(0.05, f, cone([0, -0.14, -0.02], [0, -0.34, -0.04], 0.1, 0.11)), { name: 'face', mat: 'skin', smile: SMILE, col: K.skin, h: 0.0072, tris: 2400, wear: 0.03, soft: [0.03, 0.72], skin: (_x, y) => ['head', 'chest', ss(1.14, 1.24, y)] }),
    onHead(join(eye, right), { name: 'eyes', mat: 'eye', noAO: true }), onHead(lashes, { name: 'lashes', mat: 'plain', col: '#2a1716', mirror: true }), onHead(brow, { name: 'brows', mat: 'hair', col: '#5c3020', mirror: true }),
    onHead(lids(), { name: 'eyelids', mat: 'skin', smile: 0, col: (_x, y) => (y < HEAD.t[1] - 0.052 ? [0.03, 0.012, 0.01] : hexMix(K.skin, '#d98f6c', 0.35)), paint: () => [0.5, 0.4, -0.2], bone: 'lids', mirror: true, noAO: true }),
  ];
}
/** Closed eyelid. The lids bone squashes it in height: an open eye is an eyelid as thick as a lash. */
function lids(): Mesh {
  const m = empty(), W = 9, H = 7;
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const x = mix(-0.062, 0.062, i / W), top = Math.max(-0.02, lashY(x)), low = -0.056 + x * x * 3.4, y = mix(top, Math.min(low, top), j / H); m.pos.push(...onEye(x, y, 0.011)); m.nor.push(...V.norm([es + x * 4, y * 3, ec])); m.paint.push(0, 0, 0); m.ao.push(1); m.edge.push(0); m.gap.push(0); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = i + j * (W + 1), b = a + W + 1; m.idx.push(a, b, b + 1, a, b + 1, a + 1); }
  return m;
}

export function hair(): Part[] {
  // fringe strand lies on the forehead: from the root under the hood edge to a sharp tip, depth comes from the head shape
  const on = (x: number, y: number, k: number): number[] => [x, y, 0.207 * Math.sqrt(Math.max(0.03, 1 - (x / 0.219) ** 2 - ((y - 0.02) / 0.25) ** 2)) - 0.005 + k];
  const bang = (a: V3, b: V3, bow = 0.016): number[][] => [0, 0.3, 0.62, 1].map((t) => on(mix(a[0], b[0], t ** 1.5), mix(a[1], b[1], t), 0.016 + bow * Math.sin(t * 2.6)));
  const lock = (P: V3[], w: number, th: number, i: number): Mesh => rope(curve(P, 9), 7, (t, a) => { const k = (0.45 + 0.55 * Math.sin(Math.min(1, t * 1.25 + 0.1) * Math.PI * 0.6)) * (t > 0.45 ? Math.max(0, 1 - (t - 0.45) / 0.55) ** 0.72 : 1) + 0.015; return [Math.cos(a) * w * k, Math.sin(a) * th * k]; }, { up: (_t, q) => V.norm(V.sub(q, [0, 0.02, -0.02])), u0: i * 0.31, v0: i * 0.17, curv: 1.6 });
  const L: [V3[], number, number][] = [
    [bang([-0.115, 0.185], [-0.193, -0.01]), 0.05, 0.02], [bang([-0.075, 0.21], [-0.158, 0.062]), 0.05, 0.021], [bang([-0.03, 0.225], [-0.108, 0.088]), 0.05, 0.022], [bang([0.015, 0.23], [-0.05, 0.108], 0.021), 0.046, 0.022], [[[-0.14, 0.2, 0.03], [-0.218, 0.08, 0.1], [-0.224, -0.05, 0.108], [-0.202, -0.15, 0.128]], 0.034, 0.017],
    [bang([0.135, 0.175], [0.196, -0.005]), 0.048, 0.02], [bang([0.105, 0.2], [0.162, 0.07]), 0.048, 0.021], [bang([0.07, 0.22], [0.112, 0.1]), 0.046, 0.021], [bang([0.045, 0.23], [0.04, 0.128], 0.019), 0.042, 0.02], [[[0.13, 0.22, 0.03], [0.22, 0.11, 0.1], [0.226, -0.03, 0.112], [0.202, -0.14, 0.13]], 0.034, 0.017],
  ];
  return [
    onHead(join(...L.map(([P, w, th], i) => lock(P, w, th, i))), { name: 'hair', mat: 'hair', col: (_x, _y, _z, up) => hexMix(K.hair, '#8a4a2c', 0.35 + up * 0.4) }),
    inHead(cut(0.01, at(ell(0.236, 0.268, 0.24), [0, 0.02, -0.03]), [[0, -0.45, 0.89, 0.075]]), { name: 'hair', mat: 'hair', col: '#33190f', h: 0.02, tris: 160, wear: 0.03, cull: 0.004 }),
  ];
}

/** The head holds the hood walls, the tail bends by itself. The boundary is by distance from the head and only at the back: otherwise the tail drags the back wall off and opens a hole, and the front edge covers the face. */
const tail = (x: number, y: number, z: number): Skin => { const e = Math.hypot(x / 0.278, (y - 1.465) / 0.312, (z + 0.045) / 0.29); return e < 1.3 || z > -0.12 ? ['head', 'hood1', 1 - ss(1.04, 1.3, e) * ss(-0.12, -0.24, z)] : ['hood1', 'hood2', ss(-0.49, -0.37, z - (1.6 - y) * 0.3)]; };
export function hood(): Part[] {
  const brim = (y: number): number => 0.156 - 0.14 * y - 0.07 * ss(-0.03, -0.2, y);
  const fold: Sdf['f'] = (x, y, z) => { const a = Math.atan2(y + 0.02, Math.abs(x) + 1e-5), s = ss(0.1, -0.06, z) * ss(-0.5, -0.2, z); return s * (0.013 * Math.sin(a * 5.2 + z * 7 + 0.6) + 0.007 * Math.sin(a * 9 - z * 16 + x * 6)); };
  const outer = U(0.1, at(ell(0.278, 0.312, 0.29), [0, 0.03, -0.045]), cone([0, 0.235, -0.13], [0, 0.245, -0.33], 0.142, 0.085), cone([0, 0.245, -0.33], [0.035, 0.12, -0.47], 0.085, 0.045), cone([0.035, 0.12, -0.47], [0.05, -0.02, -0.5], 0.045, 0.022), cone([0, -0.19, -0.04], [0, -0.3, -0.04], 0.228, 0.2));
  const shell = disp(outer, (x, y, z) => fold(x, y, z) + 0.0055 * Math.exp(-((Math.abs(x - 0.035 * ss(-0.33, -0.47, z)) / 0.007) ** 2)) * ss(0.12, 0.05, z), 0.03);
  const inner = U(0.05, at(ell(0.238, 0.283, 0.257), [0, 0.012, -0.03]), cone([0, -0.2, -0.02], [0, -0.42, -0.02], 0.192, 0.172)), open = node((x, y, z) => Math.max((Math.hypot(x / 0.22, (y + 0.02) / 0.258) - 1) * 0.22, -z), [0, 0, 0.3], 0.5), front = node((_x, y, z) => 0.99 * z - brim(y), [0, 0, 0], 2);
  const rim = node((x, y, z) => { const u = Math.abs((Math.hypot(x / 0.238, (y + 0.02) / 0.279) - 1) * 0.25) - 0.02, w = Math.abs(z - brim(y) + 0.016) - 0.018; return Math.hypot(Math.max(u, 0), Math.max(w, 0)) + Math.min(Math.max(u, w), 0) - 0.0125; }, [0, 0, 0.1], 0.42);
  const body = cut(0.01, U(0.016, isect(0.008, sub(0.012, shell, inner, open), front), rim), [[0, -1, 0, 0.235]]);
  body.thin = 1.3;
  const T = [0.052, -0.045, -0.5], tassel = join(...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU; return rope([V.add(T, [0, -0.012, 0]), V.add(T, [Math.cos(a) * 0.022, -0.05, Math.sin(a) * 0.022]), V.add(T, [Math.cos(a) * 0.026, -0.1, Math.sin(a) * 0.026])], 5, (t, q) => { const w = [0.012, 0.014, 0.006][Math.round(t * 2)]; return [Math.cos(q) * w, Math.sin(q) * w]; }, { up: [0, 0.01, 1] }); }));
  return [
    inHead(body, { name: 'hood', mat: 'hood', col: K.cloak, h: 0.0112, tris: 2900, wear: 0.03, soft: [0.012, 0.5], cull: 0.03, asym: true, skin: tail }),
    onHead(tassel, { name: 'tassel', mat: 'knit', col: K.scarf, bone: 'hood2' }), inHead(at(ell(0.026, 0.022, 0.026), T), { name: 'tassel', mat: 'metal', col: K.gold, h: 0.0085, tris: 90, wear: 0.012, asym: true, bone: 'hood2' }),
  ];
}

export function scarf(): Part[] {
  const loop = (y: number, R: number, r: number, tilt: number, ph: number, sq = 1): Mesh => rope(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return [Math.sin(a) * R, y - Math.cos(a) * tilt * R + 0.006 * Math.sin(a * 3 + ph), 0.022 + Math.cos(a) * R * 0.95]; }), 10, (t, a) => { const A = t * TAU, f = 0.011 * Math.sin(a * 3 + A * 2 + ph) + 0.006 * Math.sin(a * 2 - A * 5 + ph * 2) + 0.006 * Math.sin(A * 7 + a + ph), q = r + f; return [Math.cos(a) * q * sq, Math.sin(a) * q * 1.12, 1 - 0.45 * clamp(-f * 60)]; }, { closed: true, curv: 1.5 });
  const wrap = (_x: number, y: number): Skin => ['chest', 'head', 1 - 0.5 * ss(1.12, 1.26, y)], out: Part[] = [
    { name: 'scarf', tag: 'l0', mesh: loop(1.142, 0.212, 0.07, 0.16, 0.6), mat: 'knit', col: K.scarf, skin: wrap }, { name: 'scarf', tag: 'l1', mesh: loop(1.212, 0.196, 0.056, 0.13, 2.6, 0.95), mat: 'knit', col: K.scarf, skin: wrap },
    { ghost: true, tag: 'l0', n: at(torus(0.212, 0.066), [0, 1.142, 0.022], [0.16, 0, 0]) }, { ghost: true, tag: 'l1', n: at(torus(0.196, 0.053), [0, 1.212, 0.022], [0.13, 0, 0]) },
    { name: 'hair bun', mesh: rope(curve([[0.05, 1.18, 0.235], [0.088, 1.165, 0.288], [0.135, 1.135, 0.288], [0.165, 1.09, 0.24]], 8), 12, (t, a) => { const w = 0.05 + 0.014 * Math.sin(t * Math.PI) + 0.005 * Math.sin(a * 3); return [Math.cos(a) * w * 0.86, Math.sin(a) * w * 0.6, 1]; }, { up: [0, 0.3, 1], curv: 1.5 }), mat: 'knit', col: K.scarf, bone: 'chest' },
  ];
  const ends: [V3[], number, number, (y: number) => Skin][] = [
    [[[0.112, 1.13, 0.272], [0.148, 1.02, 0.318], [0.17, 0.9, 0.336], [0.2, 0.765, 0.35]], 0.062, 1, (y) => (y > 1.02 ? ['chest', 'scarf1', ss(1.05, 1.13, y)] : ['scarf1', 'scarf2', ss(0.87, 1.02, y)])],
    [[[0.088, 1.13, 0.272], [0.08, 1.04, 0.31], [0.068, 0.96, 0.32], [0.076, 0.86, 0.33]], 0.054, 2, (y) => ['chest', 'scarfB', ss(1.02, 1.12, y)]],
  ];
  for (const [P, w, ph, skin] of ends) {
    const c = curve(P, 10), up = V.norm([0.25, 0, 1]), flat = (x: number): number => 0.016 * Math.cos((x / w) * 2.6 + ph);
    const m = rope(c, 12, (t, a) => { const ca = Math.cos(a), sa = Math.sin(a), ww = w * mix(0.62, 1.08, ss(0, 0.45, t)), x = Math.sign(ca) * Math.abs(ca) ** 0.55 * ww; return [x, Math.sign(sa) * Math.abs(sa) ** 0.6 * (0.0125 + 0.005 * (1 - t)) + 0.016 * Math.cos((x / ww) * 2.6 + ph) * (1 - t * 0.35)]; }, { up, curv: 1.2, z: ph });
    const long = Math.max(...m.paint.filter((_, i) => i % 3 === 1)), last = m.pos.length / 3 - 13; // distance to the end: the shader lays stripes by it
    for (let i = 0; i < m.paint.length; i += 3) m.paint[i + 2] = long - m.paint[i + 1] + 0.001;
    for (let j = 1; j < 12; j++) m.idx.push(last, last + j, last + j + 1);
    const e = c.at(-1)!, D = V.norm(V.sub(e, c.at(-2)!)), S = V.norm(V.cross(D, up)), fr = Array.from({ length: 7 }, (_, i) => {
      const x = ((i - 3) / 3) * w * 0.98, b = V.add(V.add(e, V.mul(S, x)), V.mul(up, flat(x) * 0.6)), L = 0.075 + 0.014 * Math.sin(i * 2.7 + ph);
      return rope([V.add(b, V.mul(D, -0.006)), V.add(b, V.mul(D, 0.012)), V.add(b, V.add(V.mul(D, L * 0.55), V.mul(S, 0.004 * Math.sin(i * 3)))), V.add(b, V.add(V.mul(D, L), V.mul(up, -0.008)))], 5, (t, a) => { const q = [0.0075, 0.0105, 0.0098, 0.0035][t < 0.1 ? 0 : t < 0.4 ? 1 : t < 0.9 ? 2 : 3]; return [Math.cos(a) * q, Math.sin(a) * q]; }, { up });
    });
    out.push({ name: 'scarf end', mesh: m, mat: 'knit', col: K.scarf, skin: (_x, y) => skin(y) }, { name: 'fringe', mesh: join(...fr), mat: 'knit', col: K.scarf2, bone: ph === 1 ? 'scarf2' : 'scarfB' });
  }
  return out;
}

export default define({
  kind: 'hero', tris: 10600, size: [0.58, 1.13, 0.86], bones: BONES, reach: 0.6,
  points: { face: [0, 1.435, 0.235] }, options: { symmetric: true },
  parts: () => [face(), hair(), hood(), scarf()],
});
