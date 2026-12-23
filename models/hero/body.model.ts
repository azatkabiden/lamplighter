// Тело героя в комплекте «Плащ»: туника, руки, ноги, накидка, плащ. Броня T25 заменяет эту модель целиком и берёт отсюда готовые части.
import { ANKLE, ARM, BONES, HIP, KNEE, REST } from '../../src/view/hero/rig.ts';
import { at, ball, box, clamp, cone, cut, define, disp, drape, ell, fell, flip, isect, M, mirror, mix, node, offset, pleat, poly, sheet, smax, ss, sub, TAU, tm, torus, tube, U, V, type Frame, type Part, type Sdf, type V3 } from '../kit/index.ts';
import { fingers, fist } from './hand.ts';
import { FOOT, HAND, K } from './palette.ts';
import { cape as capeSkin, cloak as cloakSkin, leg, skirt as skirtSkin, sleeve, torso } from './skin.ts';

const wrap = (P: readonly V3[], k: number, r: number, c?: V3): Sdf => poly(P.map((q) => { const l = Math.hypot(q[0], q[1], q[2]); return [q[0], q[1], q[2], q[3] * l]; }), k, r, c);

// ───────────── Туловище
const chest = U(0.09, at(ell(0.225, 0.2, 0.16), [0, 1.0, 0]), cone([-0.17, 1.075, -0.005], [0.17, 1.075, -0.005], 0.1, 0.1), at(ell(0.202, 0.17, 0.153), [0, 0.78, 0]));
const skirtR = (x: number, y: number, z: number): number => { const a = Math.atan2(x, z), t = clamp((0.75 - y) / 0.27); return mix(0.2, 0.315, t ** 0.55) + (0.02 * Math.sin(a * 7 + 0.9 * Math.sin(a * 2 + 1)) + 0.007 * Math.sin(a * 12 + 2)) * ss(0.72, 0.5, y); };
const skirtShell = node((x, y, z) => { const d = Math.hypot(x, z * 1.17) - skirtR(x, y, z); return smax(smax(smax(d * 0.8, y - 0.76, 0.02), 0.478 - y, 0.012), -smax((d + 0.03) * 0.8, y - 0.6, 0.02), 0.008); }, [0, 0.62, 0], 0.42, 1.3);
const skirtFull = node((x, y, z) => smax((Math.hypot(x, z * 1.17) - skirtR(x, y, z)) * 0.8, Math.abs(y - 0.62) - 0.14, 0.01), [0, 0.62, 0], 0.4);
/** Тело без рук и ног: на него ложится ткань и ремни. */
export const TORSO: Sdf = U(0.03, chest, skirtFull);

export function tunic(): Part[] {
  const F = TORSO.f, front = (x: number, y: number, k = 0): number[] => { let z = 0.5; for (let i = 0; i < 60; i++) { const d = F(x, y, z) - k; if (d < 0.0006) break; z -= d * 0.8; } return [x, y, z]; };
  const band = (o: number, a: V3, b: V3): Sdf => node((x, y, z) => smax(Math.abs(F(x, y, z) - o * 0.5) - o * 0.5, Math.abs(y * a[1] + x * a[0] + z * a[2] - b[0]) - b[1], 0.007), [0, 0.9, 0], 0.46);
  const sash = V.norm([0.73, 1, 0]), buckle = front(0, 0.742, 0.03)[2];
  const placket = node((x, y, z) => smax(smax(Math.abs(F(x, y, z) - 0.004) - 0.006, Math.abs(x) - 0.026, 0.005), Math.abs(y - 0.93) - 0.15, 0.005), [0, 0.93, 0.15], 0.18);
  const bag = M.euler([0.25, 0.6, 0.14], [0.02, 0.95, 0.07]), bagWalls = [[1, 0.05, 0, 0.108], [-1, 0.05, 0, 0.108], [0, 1, 0, 0.09], [0, -1, 0, 0.105], [0, 0.16, 1, 0.055], [0, 0, -1, 0.045]];
  const flap = isect(0.008, offset(wrap(bagWalls, 0.039, 0.18), 0.012), node((x, y, z) => smax(6.5 * x * x - y - 0.04, -z - 0.03, 0.01), [0, 0.05, 0.03], 0.2));
  const purse = M.euler([-0.235, 0.63, 0.125], [0.1, -0.9, 0.06]), on = (X: Frame, n: Sdf, o: Part): Part => ({ ...o, n: tm(n, X), X, asym: true });
  return [
    { name: 'туника', n: U(0.03, chest, skirtShell), mat: 'tunic', paint: (x, y, z) => [x, y - 0.478, z * 1.17], col: K.tunic, h: 0.0105, tris: 1400, wear: 0.035, soft: [0.01, 0.8], cull: 0.03, asym: true, skin: skirtSkin },
    { name: 'пояс', n: band(0.024, [0, 1, 0], [0.742, 0.04]), mat: 'strap', paint: (x, y, z) => [x + z, 0.04 - Math.abs(y - 0.742), 0], col: K.lea, h: 0.0085, tris: 340, wear: 0.014, asym: true, skin: torso },
    { name: 'ремень', n: cut(0.01, band(0.02, sash, [0.863, 0.026]), [[0, -1, 0, -0.76]]), mat: 'strap', paint: (x, y) => [x * sash[1] - y * sash[0], 0.026 - Math.abs(x * sash[0] + y * sash[1] - 0.863), 0], col: K.leaD, h: 0.0105, tris: 300, wear: 0.012, asym: true, skin: torso },
    { name: 'планка', n: cut(0.004, placket, [[0, 0, -1, -0.05]]), mat: 'tunic', paint: (x, _y, z) => [x, 0.3, z], col: K.sleeve, h: 0.0095, tris: 130, wear: 0.012, asym: true, skin: torso },
    ...[0.83, 0.9, 0.97].map((y): Part => ({ name: 'пуговица', n: at(ell(0.0145, 0.0145, 0.008), front(0, y, 0.014)), mat: 'metal', col: K.gold, h: 0.0068, tris: 50, wear: 0.009, skin: torso })),
    { name: 'пряжка', n: at(U(0.004, sub(0.006, box(0.066, 0.058, 0.012, 0.022), box(0.041, 0.035, 0.05, 0.012)), at(box(0.036, 0.009, 0.008, 0.005), [0.012, 0, 0.009]), mirror(U(0, at(ball(0.0135), [0.055, 0.047, 0.006]), at(ball(0.0135), [0.055, -0.047, 0.006])))), [0, 0.742, buckle]), mat: 'metal', col: K.gold, h: 0.0068, tris: 300, wear: 0.01, asym: true, bone: 'hips' },
    on(bag, wrap([...bagWalls, [1, -1, 0.2, 0.13], [-1, -1, 0.2, 0.13]], 0.039, 0.18), { name: 'сумка', mat: 'leather', col: K.lea, h: 0.0108, tris: 170, wear: 0.022, bone: 'bag' }),
    on(bag, flap, { name: 'клапан', mat: 'strap', paint: (x, y, z) => { const q = M.inv(bag, x, y, z); return [q[0], q[1] + 0.04 - 6.5 * q[0] * q[0], 1]; }, col: K.leaL, h: 0.0092, tris: 200, wear: 0.016, bone: 'bag' }),
    on(bag, U(0.004, at(ell(0.021, 0.021, 0.009), [0, -0.012, 0.074]), at(torus(0.021, 0.005), [0, -0.012, 0.074], [1.5708, 0, 0])), { name: 'застёжка', mat: 'metal', col: K.gold, h: 0.0066, tris: 130, wear: 0.009, bone: 'bag' }),
    on(purse, U(0.012, at(fell(0.062, 0.062, 0.05, 16, 0.03, 5), [0, -0.01, 0]), at(ell(0.034, 0.018, 0.03), [0, 0.066, 0])), { name: 'кошель', mat: 'leather', col: '#8a5836', h: 0.0098, tris: 190, wear: 0.02, bone: 'hips' }),
    on(purse, at(torus(0.036, 0.0085), [0, 0.045, 0]), { name: 'шнурок', mat: 'leather', col: K.scarf, h: 0.0078, tris: 110, wear: 0.01, bone: 'hips' }),
  ];
}

// ───────────── Ноги: левая, правая отражается
const TOP = V.mix(ANKLE, KNEE, 0.62), SHIN = V.norm(V.sub(KNEE, ANKLE));
export const TROUSER: Sdf = disp(tube([HIP, KNEE, V.mix(KNEE, ANKLE, 0.75)], [0.088, 0.098, 0.086], 0.03), (x, y, z) => 0.0085 * Math.sin(y * 44 + x * 14 + 2) + 0.005 * Math.sin(y * 27 - z * 21), 0.014);
const footShape = wrap([[0, -1, 0, -0.03], [1, 0.12, 0.05, 0.1], [-1, 0.12, 0.05, 0.1], [0, 0.35, -1, 0.125], [0, 0.62, 0.78, 0.226], [0, 1, 0, 0.21], [0.6, 0.1, 0.8, 0.222], [-0.6, 0.1, 0.8, 0.222], [0, 0.1, 1, 0.245], [0.6, 0.75, 0.25, 0.185], [-0.6, 0.75, 0.25, 0.185]], 0.05, 0.3, [0, 0.1, 0.05]);
export const BOOT: Sdf = U(0.045, tm(footShape, FOOT), disp(cone(V.add(ANKLE, [0, -0.01, 0]), TOP, 0.092, 0.108), (x, y, z) => 0.0065 * Math.sin(y * 58 + z * 20) + 0.004 * Math.sin(y * 31 + x * 30), 0.012));

export const trousers = (): Part[] => [{ name: 'штаны', n: TROUSER, mat: 'tunic', paint: (x, y, z) => [x, 0.5 + y, z], col: K.pants, h: 0.0145, tris: 360, wear: 0.03, cull: 0.02, skin: leg, mirror: true }];
export function boots(): Part[] {
  const X = FOOT, on = (n: Sdf, o: Part): Part => ({ ...o, n: tm(n, X), X, mirror: true, skin: leg }), F = footShape.f;
  const sole = poly([[0, 1, 0, 0.04], [0, -1, 0, 0], [0, 0, -1, 0.135], [1, 0, 0.06, 0.108], [-1, 0, 0.06, 0.108], [0, 0, 1, 0.252], [0.75, 0, 1, 0.2625], [-0.75, 0, 1, 0.2625]], 0.014, 0.29, [0, 0.02, 0.05]);
  const lace = node((x, y, z) => smax(Math.abs(F(x, y, z) - 0.007) - 0.0075, Math.abs(z * 0.9 - y * 0.42 - 0.03) - 0.02, 0.006), [0, 0.13, 0.08], 0.2), slope = (y: number): number => (0.03 + y * 0.42) / 0.9;
  let by = 0.26;
  for (let i = 0; i < 50; i++) { const d = F(0.055, by, slope(by)); if (d < 0.016) break; by -= d * 0.6; }
  const CX = M.frame(TOP, SHIN), cuff = sub(0.01, node((x, y, z) => { const t = clamp((y + 0.045) / 0.115), R = 0.119 + 0.026 * t ** 0.7 + 0.004 * Math.sin(Math.atan2(x, z) * 5 + 1); return smax((Math.hypot(x, z) - R) * 0.95, Math.abs(y - 0.012) - 0.055, 0.018); }, [0, 0.01, 0], 0.17), cone([0, 0.03, 0], [0, 0.2, 0], 0.104, 0.12));
  return [
    { name: 'сапоги', n: BOOT, X, mat: 'leather', col: K.lea, h: 0.0125, tris: 480, wear: 0.022, cull: 0.02, skin: leg, mirror: true },
    { ...on(sub(0.008, sole, at(box(0.2, 0.012, 0.028, 0.01), [0, 0, -0.01])), { name: 'подошва', mat: 'leather', col: K.sole, h: 0.0115, tris: 150, wear: 0.014 }), skin: undefined, bone: 'foot.L' },
    on(cut(0.006, lace, [[0, -1, 0, -0.045]]), { name: 'ремешки', mat: 'leather', col: K.leaD, h: 0.0098, tris: 130, wear: 0.012 }),
    on(at(sub(0.004, box(0.028, 0.009, 0.026, 0.009), box(0.014, 0.05, 0.013, 0.005)), [0.055, by, slope(by)], [0.45, 0, -0.5]), { name: 'пряжка сапога', mat: 'metal', col: K.gold, h: 0.0068, tris: 80, wear: 0.01 }),
    { name: 'отвороты', n: tm(cuff, CX), X: CX, mat: 'boot', local: true, col: K.leaL, h: 0.0112, tris: 300, wear: 0.018, skin: leg, mirror: true },
  ];
}

// ───────────── Руки: левая, правая отражается
const { shoulder: S, elbow: E, wrist: W, f: DIR } = REST;
export const SLEEVE: Sdf = disp(tube([S, V.mix(S, E, 0.55), E, V.mix(E, W, 0.55), W], [0.112, 0.108, 0.104, 0.098, 0.07], 0.035), (x, y, z) => { const t = Math.hypot(x - E[0], y - E[1], z - E[2]); return 0.0105 * Math.sin(t * 50 + x * 9) * ss(0.24, 0.05, t) + 0.004 * Math.sin(x * 26 + y * 22 + z * 17); }, 0.016);
export const GAUNTLET: Sdf = cone(V.add(W, V.mul(DIR, 0.02)), V.add(W, V.mul(DIR, -0.07)), 0.1, 0.126);

export const sleeves = (): Part[] => [{ name: 'рукава', n: SLEEVE, mat: 'tunic', paint: (x, y, z) => [x, 0.5 + y, z], col: K.sleeve, h: 0.0135, tris: 540, wear: 0.03, soft: [0.01, 0.8], cull: 0.02, skin: sleeve, mirror: true }];
export function gloves(): Part[] {
  const ring = (y: number, z: number): number => Math.hypot(y / 1.06, z + ARM.back), X = HAND;
  const cuff = node((x, y, z) => smax(ring(y, z) - 0.077 - 0.032 * clamp((-x - 0.125) / 0.137) ** 1.3, Math.abs(x + 0.195) - 0.07, 0.01), [-0.195, 0, -0.075], 0.14), hole = node((x, y, z) => ring(y, z) - 0.05 - 0.044 * clamp((-x - 0.19) / 0.07), [-0.26, 0, -0.075], 0.14);
  const roll = node((x, y, z) => Math.hypot(ring(y, z) - 0.101, x + 0.258) - 0.0125, [-0.258, 0, -0.075], 0.13), strap = node((x, y, z) => smax(Math.abs(ring(y, z) - 0.083) - 0.0075, Math.abs(x + 0.148) - 0.012, 0.005), [-0.148, 0, -0.075], 0.12);
  const on = (n: Sdf, o: Part): Part => ({ ...o, n: tm(n, X), X, bone: 'twist.L', mirror: true });
  return [
    { ...on(fist(), { name: 'перчатки', mat: 'leather', col: K.glove, h: 0.0084, tris: 1100, wear: 0.0065 }), skin: (x, y, z) => { const p = M.inv(X, x, y, z); return p[0] < -0.1 ? ['twist.L', 'hand.L', 1 - ss(-0.215, -0.13, p[0])] : fingers(p); } },
    on(sub(0.008, cuff, cut(0, hole, [[1, 0, 0, -0.19]])), { name: 'краги', mat: 'glove', local: true, col: K.lea, h: 0.0072, tris: 340, wear: 0.016 }),
    on(roll, { name: 'валик краги', mat: 'leather', col: K.leaL, h: 0.0092, tris: 150, wear: 0.012 }), on(strap, { name: 'ремешок краги', mat: 'leather', col: K.leaD, h: 0.0055, tris: 170, wear: 0.01 }),
  ];
}

// ───────────── Накидка и плащ
export function cape(): Part[] {
  const pair = (n: Sdf): Sdf[] => [n, flip(n)], arms = [...pair(SLEEVE), ...pair(GAUNTLET)], body = U(0.06, TORSO, arms), all = U(0.07, TORSO, arms, pair(TROUSER), pair(BOOT)), NU = 68, NV = 9;
  const capeAt = (u: number, v: number): number[] => {
    const a = mix(0.27, TAU - 0.27, u), w = pleat(a, 6), k = 0.021 * w * ss(0.1, 1, v), back = 0.022 * ss(1.4, 2, Math.min(a, TAU - a)) * ss(0.4, 1, v), rx = mix(0.15, 0.45, ss(0, 0.75, v) * 0.8 + v * 0.2) + k + back, rz = mix(0.14, 0.335, v) + k + back - 0.035 * v * ss(0.95, 0.45, Math.min(a, TAU - a));
    return [Math.sin(a) * rx, 1.185 - 0.02 * ss(0, 0.35, v) - 0.27 * v * v - 0.05 * v + (0.011 * w + 0.05 * Math.exp(-((Math.min(a, TAU - a) / 0.42) ** 2)) + 0.16 * Math.exp(-(((Math.min(a, TAU - a) - 1.05) / 0.42) ** 2))) * v * v, Math.cos(a) * rz - 0.01, 1 - 0.42 * clamp(0.3 - w * 0.7) * ss(0.2, 1, v)];
  };
  const cloakAt = (u: number, v: number): number[] => {
    const a0 = mix(2.3, 2.02, ss(0.2, 0.55, v)), a = mix(a0, TAU - a0, u), g = v ** 1.25, w = Math.sin(u * TAU * 4.5 + 0.8 * Math.sin(u * 9 + 1)) * 0.8 + 0.25 * Math.sin(u * TAU * 8 + 2), k = 0.05 * g * w, e = v * v;
    return [Math.sin(a) * (mix(0.27, 0.52, g) + k) + 0.04 * Math.sin(v * 5 + u * 7) * e, 1.12 - 0.92 * v + 0.012 * w * g, Math.cos(a) * (mix(0.17, 0.4, g) + k) - 0.03 - 0.04 * e, 1 - 0.5 * clamp(0.35 - w * 0.7) * ss(0.1, 0.8, v)];
  };
  return [
    { name: 'накидка', tag: 'накидка', mesh: sheet(drape(capeAt, body.f, 0.03, NU, NV, { rows: (v) => v ** 0.8, up: 0.55 }), NU, NV, { hem: 0.0105, hemN: 4, curv: 1.6 }), mat: 'cloth', col: K.cloak, asym: true, skin: capeSkin },
    { name: 'плащ', mesh: sheet(drape(cloakAt, (x, y, z) => all.f(x, y, z) + 0.03 * ss(0.82, 0.95, y), 0.034, 40, 12), 40, 12, { hem: 0.0115, hemN: 4, curv: 1.8 }), mat: 'cloth', col: K.cloak, asym: true, skin: cloakSkin },
    { name: 'тень накидки', ghost: true, tag: 'накидка', n: cut(0.02, offset(body, 0.045), [[0, -1, 0, -0.93], [0, 1, 0, 1.06]]) },
  ];
}

export default define({
  kind: 'hero', tris: 14410, size: [1.34, 1.2, 1.06], bones: BONES, reach: 1.2,
  options: { ground: 0, symmetric: true },
  parts: () => [tunic(), trousers(), boots(), sleeves(), gloves(), cape()],
});
