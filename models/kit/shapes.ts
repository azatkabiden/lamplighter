// Ready style techniques: chipped stone, bonded masonry, plank, beam, moss, needles, claws. Each returns a part or a list of parts.
import type { Part } from './build.ts';
import { hex, M, mix, rng, ss, V, type Frame, type Rng, type V3 } from './math.ts';
import { at, box, cut, fell, poly, tm, tube, U, type Sdf } from './sdf.ts';
import { join, needle, placed, type Mesh } from './sheet.ts';

/** Shade with spread: neighboring stones and boards are not identical. */
export const tint = (h: string, R: Rng, a = 0.13): number[] => { const c = hex(h), k = 1 + R.r(-a, a); return [c[0] * k * (1 + R.r(-0.05, 0.05)), c[1] * k, c[2] * k * (1 + R.r(-0.05, 0.05))]; };

/** F2 forest stones. For other worlds pass your own palette. */
export const STONES = ['#a49a96', '#97929c', '#8b8794', '#aca398', '#7f7d8c'];
const GAP = 0.011;

/** Split stone shape: half sides, face and back chipped, corners knocked off. */
export function stoneShape(hx: number, hy: number, hz: number, R: Rng, o: { chips?: number; k?: number } = {}): Sdf {
  const j = (): number => R.r(-0.02, 0.02), P: V3[] = [[1, j(), j(), hx], [-1, j(), j(), hx], [j(), 1, j(), hy], [j(), -1, j(), hy], [R.r(-0.06, 0.06), R.r(-0.05, 0.05), -1, hz - 0.006]];
  for (let i = 0, n = R() < 0.5 ? 2 : 3; i < n; i++) { const a = R.r(0, 6.283), t = R.r(0.03, 0.09); P.push([Math.cos(a) * t, Math.sin(a) * t, 1, hz - R.r(0, 0.012)]); }
  const chips = Array.from({ length: o.chips ?? 2 }, () => { const sx = R() < 0.5 ? -1 : 1, sy = R() < 0.5 ? -1 : 1, sz = R() < 0.7 ? 1 : -1, d = V.norm([sx * R.r(0.3, 1), sy * R.r(0.3, 1), sz * R.r(0.6, 1.3)]); return [...d, d[0] * sx * hx + d[1] * sy * hy + d[2] * sz * hz - R.r(0.02, 0.075)]; });
  const n = poly(P, o.k ?? 0.022, Math.hypot(hx, hy, hz) * 1.05);
  return chips.length ? cut(0.012, n, chips) : n;
}
/** Stone at spot X. */
export const stone = (hx: number, hy: number, hz: number, X: Frame, R: Rng, o: Partial<Part> & { chips?: number; k?: number; colors?: readonly string[] } = {}): Part => {
  const { chips, k, colors, ...rest } = o;
  return { name: 'stone', n: tm(stoneShape(hx, hy, hz, R, { chips, k }), X), X, mat: 'stone', col: tint(R.pick(colors ?? STONES), R), h: 0.0185, tris: 170, wear: 0.032, seed: R.r(0, 50), ...rest };
};

/** Straight wall: bonded rows, recessed mortar. x0…x1 along, bottom y0, row heights rows, thickness depth. from and to trim a row: that makes ledges and breaches. */
export function masonry(o: { x0: number; x1: number; y0?: number; rows: readonly number[]; depth: number; seed: number; block?: readonly [number, number]; colors?: readonly string[]; mortar?: string; from?: (row: number) => number; to?: (row: number) => number }): Part[] {
  const R = rng(o.seed), out: Part[] = [], [lo, hi] = o.block ?? [0.42, 0.66], fill: Sdf[] = [];
  let y = o.y0 ?? 0;
  o.rows.forEach((h, row) => {
    const a = o.from?.(row) ?? o.x0, b = o.to?.(row) ?? o.x1;
    // a row's joint must not fall on the joint below: odd rows start with a half
    let x = a, w = row % 2 ? lo * 0.62 : R.r(lo, hi);
    while (x < b - 0.08) {
      if (b - x - w < lo * 0.5) w = b - x;
      out.push(stone(w / 2 - GAP / 2, h / 2 - GAP / 2, o.depth / 2 + R.r(-0.012, 0.012), M.euler([x + w / 2, y + h / 2, 0], [0, R.r(-0.01, 0.01), 0]), R, { colors: o.colors }));
      x += w;
      w = R.r(lo, hi);
    }
    fill.push(at(box((b - a) / 2 - 0.05, h / 2 + 0.03, o.depth / 2 - 0.05, 0.02), [(a + b) / 2, y + h / 2 - (row ? 0.03 : -0.03), 0]));
    y += h;
  });
  out.push({ name: 'mortar', n: U(0, fill), mat: 'stone', col: o.mortar ?? '#5b5562', h: 0.035, tris: 130 * o.rows.length, wear: 0.03, moss: 0.6 });
  return out;
}

/** Plank or beam between two points: half width and thickness. Grain runs along. */
export const plank = (a: V3, b: V3, w: number, d: number, o: Partial<Part> & { z?: V3; k?: number } = {}): Part => {
  const { z, k, ...rest } = o, v = V.sub(b, a), X = M.frame(V.mix(a, b, 0.5), v, z ?? [0, 0, 1]);
  return { name: 'board', n: tm(box(w, V.len(v) / 2, d, k ?? 0.012), X), X, mat: 'wood', col: '#7a4b2c', h: 0.0155, tris: 110, wear: 0.022, ...rest };
};

/** Moss cushions: spots [x, y, z, radius]. Ordinary stone is fine with renderer moss, this is for the lush kind. */
export const mossPads = (spots: readonly V3[], o: Partial<Part> = {}): Part => ({ name: 'moss', n: U(0.012, spots.map(([x, y, z, r], i) => at(fell(r, r * 0.55, r, 12, 0.02, i + 3), [x, y, z]))), mat: 'moss', col: '#5d8a34', h: 0.016, facets: 44, bev: 0.01, ...o });

/** Fanned claws: point, direction, where the back faces, size. */
export const claws = (p: V3, dir: V3, back: V3, size = 1): Sdf => tm(U(0, [-1, 0, 1].map((k) => tube([[k * 0.042, 0, 0.01], [k * 0.058, 0.062, 0.03], [k * 0.06, 0.13, -0.004]], [0.027, 0.021, 0.003], 0.006))), M.frame(p, dir, back, size));

/** Conifer bough of length 1 along +Z. detail: 0 detailed, 1 middle, 2 far. */
export function bough(seed: number, detail: 0 | 1 | 2): Mesh {
  const R = rng(seed), out: Mesh[] = [], up = [0, 1, 0.12], shift = (m: Mesh): Mesh => { const s = R.r(0, 3.4); return { ...m, paint: m.paint.map((v, i) => (i % 3 === 2 ? v : v + s)) }; };
  const rib = (t: number): number[] => { const q = [2 * t * (1 - t), t * t]; return [0, 0.16 * q[0] - 0.2 * q[1], 0.5 * q[0] + 1.04 * q[1]]; }, seg = [[0, 0.33, 0.67, 1], [0, 0.4, 1], [0, 0.45, 1]][detail];
  const S = [[[0.06, 0.42, 0.105], [0.26, 0.47, 0.115], [0.47, 0.42, 0.105], [0.66, 0.31, 0.09]], [[0.12, 0.5, 0.16], [0.46, 0.44, 0.145]], [[0.3, 0.52, 0.2]]][detail];
  for (const [t, L, w] of S) for (const s of [-1, 1]) {
    const a = rib(t), an = mix(1, 0.7, t) + R.r(-0.13, 0.13), l = L * R.r(0.88, 1.15), e = V.add(a, [s * Math.sin(an) * l, -0.17 - R.r(0, 0.09), Math.cos(an) * l]);
    out.push(shift(needle(seg.map((q) => V.add(V.mix(a, e, q), [0, 0.06 * Math.sin(q * 3.1) - 0.02, 0])), w, up, [0.35 + t * 0.3, 1])));
  }
  out.push(shift(needle(seg.map((t) => V.add(rib(t), [0, 0.02, 0])), [0.13, 0.17, 0.21][detail], up, [0.3, 1])));
  return join(...out);
}
/** Tiered needles: one mesh for the whole tree. count(q) boughs per tier, len(q) their length, q from bottom 0 to top 1. */
export function conifer(o: { seed: number; y0: number; y1: number; tiers: number; detail: 0 | 1 | 2; len: (q: number) => number; count: (q: number) => number; color: string }): { mesh: Mesh; col: number[][] } {
  const R = rng(o.seed), B = [1, 2, 3, 4].map((s) => bough(s, o.detail)), out: Mesh[] = [], col: number[][] = [], base = hex(o.color);
  const put = (X: Frame, l: number, v: number, w: number, q: number, L: number): void => {
    const m = placed(R.pick(B), X), far = (i: number): number => Math.hypot(m.pos[i * 3], m.pos[i * 3 + 2]) / L, s = v * mix(0.74, 1.3, q);
    // dark at the trunk, lighter toward bough tips
    m.ao = m.ao.map((a, i) => a * mix(0.25, 1, ss(0.15, 0.8, far(i))));
    m.edge = m.edge.map((a, i) => a * ss(0.25, 0.75, far(i)));
    m.paint = m.paint.map((p, i) => (i % 3 === 1 ? p * l : p));
    out.push(m);
    for (let i = 0; i < m.ao.length; i++) col.push([(base[0] + w * 0.12) * s, base[1] * s, (base[2] - w * 0.06) * s]);
  };
  for (let t = 0; t < o.tiers; t++) {
    const q = t / (o.tiers - 1), y = mix(o.y0, o.y1, q ** 0.96), L = o.len(q), n = Math.round(o.count(q)), ph = R.r(0, 6);
    for (let i = 0; i < n; i++) { const a = ph + (i / n) * 6.28318 + R.r(-0.13, 0.13), l = L * R.r(0.88, 1.14); put(M.mul(M.euler([0, y + R.r(-0.07, 0.07), 0], [0, a, 0]), M.euler([0, 0, 0], [mix(0.3, 0.46, q) + R.r(-0.08, 0.08), 0, R.r(-0.12, 0.12)], l)), l, R.r(0.8, 1.2), R.r(-0.05, 0.05), q, L); }
  }
  for (let i = 0; i < 4; i++) put(M.mul(M.euler([0, o.y1 + 0.36, 0], [0, i * 1.571 + 0.4, 0]), M.euler([0, 0, 0], [0.86, 0, 0], 0.4)), 0.4, 1.05, 0, 1, 0.3);
  for (let i = 0; i < 3; i++) { const a = i * 2.094, m = needle([0, 0.33, 0.67, 1].map((t) => [Math.sin(a) * 0.05 * (1 - t), o.y1 + 0.2 + t * 0.55, Math.cos(a) * 0.05 * (1 - t)]), 0.075, [Math.sin(a), 0.1, Math.cos(a)], [1, 1]); out.push(m); for (let k = 0; k < m.ao.length; k++) col.push(base.map((v) => v * 1.35)); }
  return { mesh: join(...out), col };
}

