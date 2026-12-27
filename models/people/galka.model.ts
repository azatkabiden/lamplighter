// Galka, the trader: a bucket-high magpie. Blue sheen, white belly, a feathered hat, striped scarf, a bag of shinies, a coin in a wing-paw.
import { at, box, cone, disp, ell, M, mirror, node, smax, ss, sub, torus, tube, U, V, define, join, type Part, type Skin, type V3 } from '../kit/index.ts';
import { coin, ribbon } from '../common/lib.ts';
import { eyeball, glints } from './human.ts';

const BLACK = '#23273c', BLUE = '#2f6fa8', WHITE = '#f1ece0', HEAD: V3 = [0, 0.545, 0.035];
const bones = ([['hips', -1, [0, 0.3, 0]], ['head', 0, [0, 0.44, 0.02]], ['lids', 1, [0, 0.6, 0.12]], ['mouth', 1, [0, 0.52, 0.16]], ['wing.L', 0, [0.115, 0.41, 0]], ['tip.L', 4, [0.19, 0.27, -0.02]], ['wing.R', 0, [-0.115, 0.41, 0]], ['tip.R', 6, [-0.19, 0.27, -0.02]], ['tail', 0, [0, 0.24, -0.13]], ['leg.L', 0, [0.06, 0.17, 0]], ['leg.R', 0, [-0.06, 0.17, 0]]] as [string, number, [number, number, number]][]).map(([name, parent, p]) => ({ name, parent, at: p }));
const turn = 0.62, ec = Math.cos(turn), es = Math.sin(turn), EYE: V3 = [0.083, 0.58, 0.108], ofEye = (x: number, y: number, z: number): V3 => [EYE[0] + x * ec + z * es, EYE[1] + y, EYE[2] - x * es + z * ec];
const flipped = (m: ReturnType<typeof glints>): ReturnType<typeof glints> => ({ ...m, pos: m.pos.map((v, i) => (i % 3 ? v : -v)), nor: m.nor.map((v, i) => (i % 3 ? v : -v)) });
const flat = (x: number, y: number, z: number): V3 => [x + z, 0.5 + y, z];
const body = (): Part[] => {
  const belly = U(0.06, at(ell(0.135, 0.17, 0.135), [0, 0.3, 0.005]), cone([0, 0.4, 0.01], [0, 0.48, 0.02], 0.1, 0.085)), skin = (_x: number, y: number): Skin => ['head', 'hips', ss(0.4, 0.49, y)];
  const col = (x: number, y: number, z: number): V3 => (Math.hypot(x / 0.125, (y - 0.27) / 0.13) < 1 && z > 0.02 ? [0.86, 0.82, 0.74] : V.mix([0.022, 0.028, 0.06], [0.03, 0.09, 0.19], ss(0.2, 0.42, y) * 0.5));
  const feather = (from: V3, to: V3, w: number, th: number, up: V3): Part['n'] => { const X = M.frame(V.mix(from, to, 0.5), V.sub(to, from), up), L = V.len(V.sub(to, from)) / 2; return at(node((x, y, z) => { const p = M.inv(X, x, y, z); return smax(ell(w, L * 1.05, th * 2).f(p[0], p[1], p[2]), Math.abs(p[2]) - th, 0.004); }, V.mix(from, to, 0.5), L * 1.1, 1.2)); };
  const wing = U(0.006, at(ell(0.036, 0.1, 0.085), [0.135, 0.365, -0.005], [0.15, 0, 0.35]), feather([0.155, 0.36, 0.03], [0.205, 0.17, 0.0], 0.05, 0.012, [1, 0.3, 0])!, feather([0.15, 0.36, -0.02], [0.195, 0.14, -0.07], 0.05, 0.012, [1, 0.3, 0])!, feather([0.14, 0.36, -0.05], [0.17, 0.15, -0.13], 0.045, 0.012, [1, 0.3, 0])!);
  const tail = U(0.004, [-0.045, 0, 0.045].map((x, i) => feather([x * 0.5, 0.245, -0.11], [x * 1.4, 0.13 - (i === 1 ? 0.02 : 0), -0.43 - (i === 1 ? 0.06 : 0)], 0.044, 0.01, [0, 1, 0.3])!));
  const toe = (x: number, z: number): ReturnType<typeof tube> => tube([[0.06, 0.02, 0], [0.06 + x * 0.6, 0.02, z * 0.6], [0.06 + x, 0.009, z]], [0.013, 0.012, 0.007], 0.004);
  return [
    { name: 'carcass body', n: disp(belly, (x, y, z) => 0.004 * Math.sin(y * 85 + Math.sin(Math.atan2(x, z) * 9) * 1.6), 0.005), mat: 'hair', col, h: 0.01, tris: 1500, wear: 0.02, skin },
    { name: 'wings', n: wing, mat: 'hair', col: (_x, y, z) => V.mix([0.035, 0.16, 0.34], [0.02, 0.026, 0.06], Math.max(ss(0.31, 0.37, y), ss(-0.03, -0.1, z) * 0.6)), h: 0.0085, tris: 900, wear: 0.014, mirror: true, skin: (_x, y) => ['wing.L', 'tip.L', ss(0.22, 0.31, y)] },
    { name: 'white shoulder', n: at(ell(0.02, 0.055, 0.045), [0.163, 0.355, 0.012], [0.15, 0, 0.35]), mat: 'hair', col: WHITE, h: 0.0085, tris: 130, mirror: true, bone: 'wing.L' },
    { name: 'tail', n: tail, mat: 'hair', col: (_x, y) => V.mix([0.03, 0.2, 0.3], [0.02, 0.03, 0.07], ss(0.13, 0.23, y)), h: 0.0085, tris: 620, wear: 0.012, bone: 'tail' },
    { name: 'paws', n: U(0.008, cone([0.06, 0.19, 0], [0.06, 0.13, 0], 0.045, 0.022), cone([0.06, 0.14, 0], [0.06, 0.025, 0], 0.0145, 0.012), toe(0, 0.075), toe(0.045, 0.055), toe(-0.04, 0.058), toe(0.005, -0.05)), mat: 'horn', col: (_x, y) => (y > 0.125 ? [0.03, 0.035, 0.07] : [0.62, 0.3, 0.1]), h: 0.0075, tris: 480, wear: 0.01, mirror: true, bone: 'leg.L' },
  ];
};
const head = (): Part[] => {
  const skull = U(0.04, at(ell(0.118, 0.112, 0.112), HEAD), mirror(at(ell(0.05, 0.045, 0.04), [0.055, 0.51, 0.095]))), up = sub(0.006, cone([0, 0.545, 0.12], [0, 0.518, 0.285], 0.04, 0.007), node((_x, y, z) => y - (0.532 - (z - 0.12) * 0.12), [0, 0.4, 0.2], 0.4)), low = isectLow();
  const of = (u: number, v: number, k: number): V3 => ofEye(u * 0.043, v * 0.047, Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 0.022 + k), out: V3 = [es, 0, ec], eye = eyeball(of, out, '#d8992e', { gaze: -0.08 });
  const lid = node((x, y, z) => { const a = x - EYE[0], b = z - EYE[2], X = a * ec - b * es, Z = a * es + b * ec, Y = y - EYE[1]; return smax(ell(0.049, 0.053, 0.03).f(X, Y, Z), 0.02 - Y, 0.004); }, EYE, 0.07);
  const hat = (n: Part['n']): Part['n'] => n && at(n, [0.012, 0.632, 0.012], [-0.16, 0, -0.17]), plume = ribbon([[0.07, 0.655, 0], [0.13, 0.72, -0.03], [0.14, 0.8, -0.1], [0.09, 0.84, -0.17]], 0.034, [0, 0.4, 1], { prof: (t) => Math.sin(Math.PI * Math.min(0.96, t * 0.75 + 0.22)), ao: 0.8 });
  const lids = node((x, y, z) => { const a = x - EYE[0], b = z - EYE[2]; return ell(0.05, 0.05, 0.029).f(a * ec - b * es, y - EYE[1], a * es + b * ec); }, EYE, 0.06);
  return [
    { name: 'head', n: skull, mat: 'hair', col: BLACK, h: 0.0095, tris: 1000, wear: 0.02, bone: 'head' }, { name: 'overwrist', n: lid, mat: 'hair', col: BLUE, h: 0.007, tris: 160, wear: 0.01, mirror: true, bone: 'head' },
    { name: 'eyes', mesh: join(eye.mesh, flipped({ ...eye.mesh })), mat: 'plain', noAO: true, shine: 0.05, col: (_x, _y, _z, _u, i) => eye.col[i % eye.col.length], bone: 'head' }, { name: 'glints', mesh: join(glints(of, out, 1), flipped(glints(of, out, -1))), mat: 'plain', noAO: true, col: '#fffaf0', shine: 0.35, bone: 'head' },
    { name: 'eyelids', n: lids, mat: 'hair', col: BLUE, h: 0.008, tris: 130, noAO: true, mirror: true, bone: 'lids', loose: true }, { name: 'beak', n: up, mat: 'horn', col: '#e8a02e', h: 0.0075, tris: 320, wear: 0.01, bone: 'head' }, { name: 'underbeak', n: low, mat: 'horn', col: '#b87420', h: 0.0075, tris: 220, wear: 0.01, bone: 'mouth' },
    { name: 'little hat brim', n: hat(node((x, y, z) => { const r = Math.hypot(x, z); return smax(Math.abs(y - 0.18 * r * r) - 0.0075, r - 0.115, 0.01); }, [0, 0, 0], 0.13, 1.2)), mat: 'tunic', paint: flat, col: '#7a2f52', h: 0.0085, tris: 340, wear: 0.014, bone: 'head', asym: true },
    { name: 'cap crown', n: hat(U(0.01, cone([0, 0.0, 0], [0, 0.08, 0], 0.066, 0.06), at(ell(0.06, 0.025, 0.06), [0, 0.085, 0]))), mat: 'tunic', paint: flat, col: '#8f3a60', h: 0.0095, tris: 280, wear: 0.02, bone: 'head', asym: true }, { name: 'ribbon', n: hat(at(torus(0.066, 0.007, 0.016, 0.005), [0, 0.026, 0])), mat: 'metal', col: '#e8b23c', h: 0.0068, tris: 280, wear: 0.008, bone: 'head', asym: true },
    { name: 'feather', mesh: plume, mat: 'hair', col: '#3fa7a0', bone: 'head', asym: true, loose: true, noAO: true },
  ];
};
const isectLow = (): NonNullable<Part['n']> => sub(0.004, cone([0, 0.522, 0.11], [0, 0.505, 0.255], 0.032, 0.006), node((_x, y, z) => 0.527 - (z - 0.12) * 0.12 - y, [0, 0.6, 0.2], 0.4));
const goods = (): Part[] => {
  const purse = V.add([0.0, 0.19, 0.125], [0.02, 0, 0]);
  return [
    { name: 'scarf', n: at(node((x, y, z) => { const a = Math.atan2(x, z); return Math.hypot(Math.hypot(x, z) - 0.098, (y - 0.008 * Math.sin(a * 3)) * 0.8) - 0.029 - 0.003 * Math.sin(a * 16); }, [0, 0, 0], 0.15), [0, 0.445, 0.018], [0.1, 0, 0]), mat: 'knit', paint: flat, col: (x, _y, z) => (Math.sin(Math.atan2(x, z) * 7) > 0 ? [0.78, 0.22, 0.1] : [0.85, 0.62, 0.2]), h: 0.009, tris: 620, wear: 0.014, bone: 'hips', asym: true },
    { name: 'scarf end', n: at(box(0.028, 0.065, 0.011, 0.008), [-0.062, 0.365, 0.127], [0.05, -0.3, -0.12]), mat: 'knit', paint: flat, col: (_x, y) => (Math.sin(y * 130) > 0 ? [0.78, 0.22, 0.1] : [0.85, 0.62, 0.2]), h: 0.0085, tris: 170, wear: 0.014, bone: 'hips', asym: true },
    { name: 'bag strap', n: node((x, y, z) => { const q = Math.hypot(x / 0.147, (y - 0.3) / 0.182, (z - 0.005) / 0.147) - 1; return smax(Math.abs(q * 0.14) - 0.007, Math.abs(x * 0.78 + (y - 0.31) * 0.62) - 0.013, 0.005) * 0.9; }, [0, 0.3, 0], 0.21), mat: 'leather', col: '#8b5430', h: 0.0085, tris: 420, wear: 0.01, bone: 'hips', asym: true },
    { name: 'bag', n: U(0.01, at(box(0.056, 0.045, 0.03, 0.02), V.add(purse, [0.07, 0.01, 0.0]), [0, 0.5, 0]), at(box(0.059, 0.02, 0.034, 0.014), V.add(purse, [0.07, 0.045, 0.0]), [0, 0.5, 0])), mat: 'leather', col: '#a8673a', h: 0.0085, tris: 330, wear: 0.014, bone: 'hips', asym: true }, { name: 'clasp', n: at(ell(0.014, 0.014, 0.01), V.add(purse, [0.088, 0.02, 0.034])), mat: 'metal', col: '#e8b23c', h: 0.006, tris: 70, bone: 'hips', asym: true, loose: true },
    { name: 'coin', mesh: coin(M.frame([-0.215, 0.165, 0.035], [0.25, 0, 1]), 0.037), mat: 'metal', col: '#f2c84f', shine: 0.12, bone: 'tip.R', asym: true, loose: true },
  ];
};
export default define({ kind: 'hero', tris: 11000, size: [0.45, 0.82, 0.78], slack: 0.2, bones, reach: 1, options: { ground: 0 }, parts: () => [body(), head(), goods()] });
