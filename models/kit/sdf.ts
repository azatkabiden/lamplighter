// Формы как функции расстояния: f < 0 внутри. Складываются без швов, режутся плоскостями, скругляются.
import { clamp, M, mix, rng, smax, smin, TAU, V, type Frame, type V3 } from './math.ts';

/** f расстояние до поверхности, c и r сфера, в которую форма целиком помещается (от неё зависит скорость и целость сетки). thin: тонкой оболочке поставьте 1,3…1,5, иначе в ней бывают дыры. */
export type Sdf = { f: (x: number, y: number, z: number) => number; c: V3; r: number; thin?: number };
export const node = (f: Sdf['f'], c: V3, r: number, thin?: number): Sdf => ({ f, c, r, thin });

// ───────────── Место и сложение
export function tm(n: Sdf, X: Frame): Sdf {
  const [a, b, c, d, e, f, g, h, i] = X.m, [tx, ty, tz] = X.t, s = X.s, q = 1 / s, F = n.f;
  return node((x, y, z) => { x = (x - tx) * q; y = (y - ty) * q; z = (z - tz) * q; return F(a * x + d * y + g * z, b * x + e * y + h * z, c * x + f * y + i * z) * s; }, M.pt(X, n.c), n.r * s, n.thin);
}
/** Поставить форму: сдвиг, углы, размер. */
export const at = (n: Sdf, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s = 1): Sdf => tm(n, M.euler(p, r, s));
/** Форма и её отражение в плоскости x = 0 как одно целое. Для деталей с костями берите mirror у Part. */
export const mirror = (n: Sdf): Sdf => { const F = n.f; return node((x, y, z) => F(x < 0 ? -x : x, y, z), [0, n.c[1], n.c[2]], n.r + Math.abs(n.c[0]), n.thin); };
export const flip = (n: Sdf): Sdf => { const F = n.f; return node((x, y, z) => F(-x, y, z), [-n.c[0], n.c[1], n.c[2]], n.r, n.thin); };

function bound(ns: Sdf[]): [number[], number] {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const n of ns) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], n.c[i] - n.r); hi[i] = Math.max(hi[i], n.c[i] + n.r); }
  const c = lo.map((v, i) => (v + hi[i]) / 2);
  return [c, Math.max(0, ...ns.map((n) => Math.hypot(n.c[0] - c[0], n.c[1] - c[1], n.c[2] - c[2]) + n.r))];
}
/** Сплав: k ширина перетекания, 0 просто вместе. */
export function U(k: number, ...a: (Sdf | Sdf[] | null | false)[]): Sdf {
  const ns = a.flat().filter((n): n is Sdf => !!n);
  if (ns.length === 1) return ns[0];
  const N = ns.length, fs = ns.map((n) => n.f), cx = ns.map((n) => n.c[0]), cy = ns.map((n) => n.c[1]), cz = ns.map((n) => n.c[2]), cr = ns.map((n) => n.r), [c, r] = bound(ns);
  return node((x, y, z) => {
    let d = 1e6;
    for (let i = 0; i < N; i++) {
      const t = d + k + cr[i];
      if (t <= 0) continue;
      const u = x - cx[i], v = y - cy[i], w = z - cz[i];
      if (u * u + v * v + w * w > t * t) continue;
      d = smin(d, fs[i](x, y, z), k);
    }
    return d;
  }, c, r + k * 0.3, Math.max(0, ...ns.map((n) => n.thin ?? 0)) || undefined);
}
export const sub = (k: number, a: Sdf, ...bs: Sdf[]): Sdf => { const F = a.f, G = U(0, ...bs).f; return node((x, y, z) => smax(F(x, y, z), -G(x, y, z), k), a.c, a.r, a.thin); };
export const isect = (k: number, a: Sdf, b: Sdf): Sdf => { const F = a.f, G = b.f; return node((x, y, z) => smax(F(x, y, z), G(x, y, z), k), a.r < b.r ? a.c : b.c, Math.min(a.r, b.r), a.thin); };
/** Срезы плоскостями [nx, ny, nz, расстояние]: остаётся сторона, где n·p < расстояния. */
export const cut = (k: number, a: Sdf, planes: readonly V3[]): Sdf => { const F = a.f; return node((x, y, z) => { let d = F(x, y, z); for (const q of planes) d = smax(d, x * q[0] + y * q[1] + z * q[2] - q[3], k); return d; }, a.c, a.r, a.thin); };
export const offset = (a: Sdf, o: number): Sdf => { const F = a.f; return node((x, y, z) => F(x, y, z) - o, a.c, a.r + o, a.thin); };
/** Рябь по поверхности: g добавляется к расстоянию, amp её размах. */
export const disp = (a: Sdf, g: Sdf['f'], amp: number): Sdf => { const F = a.f; return node((x, y, z) => { const d = F(x, y, z); return d > amp * 3 || d < -amp * 3 ? d : d + g(x, y, z); }, a.c, a.r + amp, a.thin); };

// ───────────── Простые формы
export const ball = (r: number): Sdf => node((x, y, z) => Math.sqrt(x * x + y * y + z * z) - r, [0, 0, 0], r);
export const ell = (a: number, b: number, c: number): Sdf => node((x, y, z) => {
  const X = x / a, Y = y / b, Z = z / c, k0 = Math.sqrt(X * X + Y * Y + Z * Z), k1 = Math.sqrt((X / a) ** 2 + (Y / b) ** 2 + (Z / c) ** 2);
  return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
}, [0, 0, 0], Math.max(a, b, c));
/** Брусок: половины сторон и скругление рёбер. */
export const box = (a: number, b: number, c: number, k = 0.02): Sdf => node((x, y, z) => smax(smax(Math.abs(x) - a, Math.abs(y) - b, k), Math.abs(z) - c, k), [0, 0, 0], Math.hypot(a, b, c));
/** Тело из плоскостей [nx, ny, nz, расстояние]: основа рубленых форм. Нормаль любой длины, расстояние в тех же единицах. */
export const poly = (P: readonly V3[], k: number, r: number, c: V3 = [0, 0, 0]): Sdf => {
  const n = P.length * 4, a = new Float64Array(n);
  P.forEach((p, i) => { const l = Math.hypot(p[0], p[1], p[2]); a.set([p[0] / l, p[1] / l, p[2] / l, p[3] / l], i * 4); });
  return node((x, y, z) => { let d = -1e6; for (let i = 0; i < n; i += 4) d = smax(d, a[i] * x + a[i + 1] * y + a[i + 2] * z - a[i + 3], k); return d; }, c, r);
};
/** Гранёный эллипсоид: n граней, seed меняет огранку, sym делает её симметричной. */
export const fell = (a: number, b: number, c: number, n = 22, k = 0.03, seed = 1, jit = 0.25, sym = false): Sdf => {
  const R = rng(seed), all = sym ? n * 2 : n;
  let D = Array.from({ length: all }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / all, r = Math.sqrt(1 - y * y), w = i * 2.39996 + R() * jit; return V.norm([Math.cos(w) * r + (R() - 0.5) * jit, y + (R() - 0.5) * jit, Math.sin(w) * r + (R() - 0.5) * jit]); });
  if (sym) D = D.filter((d) => d[0] > -0.02).map((d) => (d[0] < 0.18 ? V.norm([0, d[1], d[2]]) : d));
  const p = poly(D.map((d) => [...d, Math.hypot(a * d[0], b * d[1], c * d[2]) * 0.96]), k, Math.max(a, b, c) * 1.22);
  return sym ? mirror(p) : p;
};
/** Капсула с разными радиусами на концах. */
export const cone = (a: V3, b: V3, ra: number, rb: number): Sdf => {
  const d = V.sub(b, a), l2 = V.dot(d, d) || 1e-9, [ax, ay, az] = a, [dx, dy, dz] = d;
  return node((x, y, z) => { x -= ax; y -= ay; z -= az; const t = clamp((x * dx + y * dy + z * dz) / l2), u = x - dx * t, v = y - dy * t, w = z - dz * t; return Math.sqrt(u * u + v * v + w * w) - (ra + (rb - ra) * t); }, V.mix(a, b, 0.5), Math.sqrt(l2) / 2 + Math.max(ra, rb));
};
/** Ломаная с переменным радиусом. */
export const tube = (pts: readonly V3[], rs: number | readonly number[], k = 0): Sdf => {
  const r = (i: number): number => (typeof rs === 'number' ? rs : rs[i]);
  return U(k, pts.slice(1).map((p, i) => cone(pts[i], p, r(i), r(i + 1))));
};
/** Гранёная призма вдоль Y от 0 до L: r0 внизу, r1 вверху. */
export const prism = (L: number, r0: number, r1: number, sides = 7, k = 0.02, o: { ph?: number; bulge?: number; sx?: number; sz?: number } = {}): Sdf => {
  const cs: number[] = [], ph = o.ph ?? 0.3, q = 1 / Math.hypot(1, (r0 - r1) / L), bu = o.bulge ?? 0, sx = o.sx ?? 1, sz = o.sz ?? 1;
  for (let i = 0; i < sides; i++) { const a = ph + (i / sides) * TAU; cs.push(Math.cos(a), Math.sin(a)); }
  return node((x, y, z) => {
    let d = -1e6;
    const X = x / sx, Z = z / sz, t = clamp(y / L);
    for (let i = 0; i < cs.length; i += 2) d = smax(d, X * cs[i] + Z * cs[i + 1], k);
    d = (d - (r0 + (r1 - r0) * t + bu * 4 * t * (1 - t))) * q * Math.min(sx, sz, 1);
    return smax(smax(d, y - L, k), -y, k);
  }, [0, L / 2, 0], Math.hypot(L / 2, Math.max(r0, r1) * 1.12 * Math.max(sx, sz, 1) + bu));
};
/** Гранёная призма от точки до точки: лапа, ствол, рукоять. */
export const limb = (a: V3, b: V3, ra: number, rb: number, sides = 7, k = 0.025, o: { z?: V3; ph?: number; bulge?: number; sx?: number; sz?: number } = {}): Sdf => { const d = V.sub(b, a); return tm(prism(V.len(d), ra, rb, sides, k, o), M.frame(a, d, o.z ?? [0, 0, 1])); };
/** Кольцо в плоскости XZ: радиус R, сечение a × b. k > 0 делает сечение прямоугольным. */
export const torus = (R: number, a: number, b = a, k = 0): Sdf => node((x, y, z) => { const q = Math.hypot(x, z) - R; if (k) return smax(Math.abs(q) - a, Math.abs(y) - b, k); return (Math.hypot(q / a, y / b) - 1) * Math.min(a, b); }, [0, 0, 0], R + Math.max(a, b) * 1.1);
/** Рубленая прядь шерсти, лист, лезвие: сечение ромбом вдоль кривой ctl, гребень смотрит от точки O, prof меняет ширину по длине. */
export function blade(ctl: readonly V3[], w: number, h: number, O: V3 = [0, 0, 0], N = 10, prof: (t: number) => number = (t) => Math.sin(Math.PI * (0.2 + 0.8 * t)) ** 0.75): Sdf {
  const n = N, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = ctl.length === 3 ? [(1 - t) ** 2, 2 * t * (1 - t), t * t] : [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]; return [0, 1, 2].map((a) => ctl.reduce((s, v, j) => s + v[a] * q[j], 0)); });
  const c = V.mul(P.reduce((a, b) => V.add(a, b), [0, 0, 0]), 1 / P.length), rad = Math.max(w, h) + 0.02, R = Math.max(...P.map((q) => V.len(V.sub(q, c)) + rad));
  const T = P.map((_, i) => V.norm(V.sub(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)]))), S = P.map((q, i) => V.norm(V.cross(T[i], V.sub(q, O)))), Q = P.map((_, i) => V.cross(S[i], T[i]));
  return node((x, y, z) => {
    let bd = 1e9, bi = 0, bt = 0;
    for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], ux = x - a[0], uy = y - a[1], uz = z - a[2], t = clamp((ux * dx + uy * dy + uz * dz) / (dx * dx + dy * dy + dz * dz)), d = (ux - dx * t) ** 2 + (uy - dy * t) ** 2 + (uz - dz * t) ** 2; if (d < bd) { bd = d; bi = i; bt = t; } }
    const m = (A: number[][], k: number): number => mix(A[bi][k], A[bi + 1][k], bt), ox = x - m(P, 0), oy = y - m(P, 1), oz = z - m(P, 2);
    const u = Math.abs(ox * m(S, 0) + oy * m(S, 1) + oz * m(S, 2)), v = Math.abs(ox * m(Q, 0) + oy * m(Q, 1) + oz * m(Q, 2)), pr = Math.max(0.04, prof((bi + bt) / n)), ww = w * pr, hh = h * pr, al = ox * m(T, 0) + oy * m(T, 1) + oz * m(T, 2);
    return smax(smax((u * hh + v * ww - ww * hh) / Math.hypot(ww, hh), u - ww * 0.86, 0.006), Math.abs(al) - 0.004, 0.004) * 0.85;
  }, c, R);
}
