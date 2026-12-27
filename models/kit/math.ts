// Vectors, rotations, seeded randomness, noise and smooth transitions. All in meters and radians.
export type V3 = readonly number[];

export type Rng = { (): number; r: (a: number, b: number) => number; pick: <T>(a: readonly T[]) => T };
/** Seeded randomness: one seed always gives the same model. */
export const rng = (seed: number): Rng => {
  let s = (seed * 2654435761) >>> 0 || 1;
  const f = (() => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;
  f.r = (a, b) => a + (b - a) * f();
  f.pick = (a) => a[Math.floor(f() * a.length)];
  return f;
};

export const TAU = Math.PI * 2;
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
/** Smooth step from a to b. */
export const ss = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Smooth minimum and maximum: k is the rounding width. */
export const smin = (a: number, b: number, k: number): number => { if (k <= 0) return a < b ? a : b; const h = k - Math.abs(a - b); return (a < b ? a : b) - (h > 0 ? (h * h) / (4 * k) : 0); };
export const smax = (a: number, b: number, k: number): number => { if (k <= 0) return a > b ? a : b; const h = k - Math.abs(a - b); return (a > b ? a : b) + (h > 0 ? (h * h) / (4 * k) : 0); };

/** Color '#rrggbb' to linear. */
export const hex = (h: string): number[] => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); };
export const hexMix = (a: string, b: string, t: number): number[] => { const A = hex(a), B = hex(b), k = clamp(t); return A.map((v, i) => mix(v, B[i], k)); };

const hash3 = (x: number, y: number, z: number): number => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Smooth noise −1…1. */
export const noise3 = (x: number, y: number, z: number): number => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = mix(mix(hash3(i, j, k), hash3(i + 1, j, k), u), mix(hash3(i, j + 1, k), hash3(i + 1, j + 1, k), u), v);
  const b = mix(mix(hash3(i, j, k + 1), hash3(i + 1, j, k + 1), u), mix(hash3(i, j + 1, k + 1), hash3(i + 1, j + 1, k + 1), u), v);
  return mix(a, b, w) * 2 - 1;
};

export const V = {
  add: (a: V3, b: V3): number[] => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: V3, b: V3): number[] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a: V3, s: number): number[] => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len: (a: V3): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
  norm: (a: V3): number[] => { const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  cross: (a: V3, b: V3): number[] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  mix: (a: V3, b: V3, t: number): number[] => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)],
};

/** Part placement: 3×3 rotation by rows, offset, scale. */
export type Frame = { m: number[]; t: V3; s: number };
export const M = {
  id: (): Frame => ({ m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0], s: 1 }),
  /** Offset and angles, XYZ order, as in Three. */
  euler(p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s = 1): Frame {
    const [a, b, c, d, e, f] = [Math.cos(r[0]), Math.sin(r[0]), Math.cos(r[1]), Math.sin(r[1]), Math.cos(r[2]), Math.sin(r[2])];
    return { m: [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c], t: p, s };
  },
  /** Y axis along y, Z axis as close to z as possible. */
  frame(o: V3, y: V3, z: V3 = [0, 0, 1], s = 1): Frame {
    y = V.norm(y);
    let x = V.cross(y, z);
    if (V.len(x) < 1e-4) x = V.cross(y, [1, 0, 0.01]);
    x = V.norm(x);
    const q = V.cross(x, y);
    return { m: [x[0], y[0], q[0], x[1], y[1], q[1], x[2], y[2], q[2]], t: o, s };
  },
  /** Along three axes. */
  axes: (x: V3, y: V3, z: V3, t: V3): Frame => ({ m: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], t, s: 1 }),
  pt: (X: Frame, p: V3): number[] => { const m = X.m, s = X.s; return [(m[0] * p[0] + m[1] * p[1] + m[2] * p[2]) * s + X.t[0], (m[3] * p[0] + m[4] * p[1] + m[5] * p[2]) * s + X.t[1], (m[6] * p[0] + m[7] * p[1] + m[8] * p[2]) * s + X.t[2]]; },
  dir: (X: Frame, p: V3): number[] => { const m = X.m; return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]]; },
  /** Back into part axes. */
  inv: (X: Frame, x: number, y: number, z: number): number[] => { const m = X.m, i = 1 / X.s; x -= X.t[0]; y -= X.t[1]; z -= X.t[2]; return [(m[0] * x + m[3] * y + m[6] * z) * i, (m[1] * x + m[4] * y + m[7] * z) * i, (m[2] * x + m[5] * y + m[8] * z) * i]; },
  mul(A: Frame, B: Frame): Frame { const a = A.m, b = B.m, m: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return { m, t: M.pt(A, B.t), s: A.s * B.s }; },
};

/** Bezier curve through 3 or 4 points. */
export const bez = (p: readonly V3[], n = 8): number[][] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, q = p.length === 3 ? [(1 - t) ** 2, 2 * t * (1 - t), t * t] : [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
  return [0, 1, 2].map((a) => p.reduce((s, v, j) => s + v[a] * q[j], 0));
});
/** Smooth curve through all points. */
export const curve = (P: readonly V3[], n: number): number[][] => Array.from({ length: n + 1 }, (_, i) => {
  const f = (i / n) * (P.length - 1), k = Math.min(P.length - 2, Math.floor(f)), t = f - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)];
  return [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3));
});
