// Заготовки: простые модели из коробок, точёных тел и камней, собираются на ходу. Стоят, пока у вещи нет своей модели. Имя начинается с '@'.
import { GLOW, MAT, UNIT, type Group, type Lod, type Model } from '../render/model.ts';
import { hash } from './plan.ts';

type Mat = keyof typeof MAT;
type Skin = { mat: Mat; col: string; /** вид свечения для glow */ glow?: keyof typeof GLOW; group?: 'solid' | 'leaf' | 'glass' };
type Form =
  | { box: [number, number, number]; at?: [number, number, number]; turn?: [number, number, number] }
  | { /** Точёное тело: пары высота, радиус. */ lathe: number[]; sides?: number; at?: [number, number, number]; turn?: [number, number, number] }
  | { /** Камень: полуоси. */ rock: [number, number, number]; seed?: number; at?: [number, number, number]; turn?: [number, number, number] };
export type Piece = Skin & Form;

const linear = (h: string): number[] => [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
type P = [number, number, number];
const spin = ([x, y, z]: P, [a, b, c]: P): P => {
  let s = Math.sin(a), k = Math.cos(a); [y, z] = [y * k - z * s, y * s + z * k];
  s = Math.sin(b); k = Math.cos(b); [x, z] = [x * k + z * s, z * k - x * s];
  s = Math.sin(c); k = Math.cos(c); [x, y] = [x * k - y * s, x * s + y * k];
  return [x, y, z];
};

/** Грани многоугольников: у каждой свои точки, поэтому рёбра рубленые. */
function faces(p: Piece): P[][] {
  if ('box' in p) {
    const [a, b, c] = p.box.map((v) => v / 2), k = Math.min(a, b, c) * 0.22, A = a - k, B = b - k, C = c - k, out: P[][] = [];
    const q = (x: number, y: number, z: number): P => [x, y, z];
    for (const s of [1, -1]) {
      out.push([q(s * a, -B, -C * s), q(s * a, B, -C * s), q(s * a, B, C * s), q(s * a, -B, C * s)], [q(-A * s, s * b, C), q(A * s, s * b, C), q(A * s, s * b, -C), q(-A * s, s * b, -C)], [q(-A * s, -B, s * c), q(A * s, -B, s * c), q(A * s, B, s * c), q(-A * s, B, s * c)]);
      for (const t of [1, -1]) {
        out.push([q(s * a, t * B, -C * s * t), q(s * A, t * b, -C * s * t), q(s * A, t * b, C * s * t), q(s * a, t * B, C * s * t)]);
        out.push([q(s * a, -B * s * t, t * C), q(s * a, B * s * t, t * C), q(s * A, B * s * t, t * c), q(s * A, -B * s * t, t * c)]);
        out.push([q(-A * s * t, s * b, t * C), q(-A * s * t, s * B, t * c), q(A * s * t, s * B, t * c), q(A * s * t, s * b, t * C)]);
        for (const u of [1, -1]) { const f = [q(s * a, t * B, u * C), q(s * A, t * b, u * C), q(s * A, t * B, u * c)]; out.push(s * t * u > 0 ? f : f.reverse()); }
      }
    }
    return out;
  }
  if ('lathe' in p) {
    const n = p.sides ?? 9, l = p.lathe, out: P[][] = [], at = (i: number, k: number): P => [Math.sin((k / n) * Math.PI * 2) * l[i + 1], l[i], Math.cos((k / n) * Math.PI * 2) * l[i + 1]];
    for (let i = 0; i + 3 < l.length; i += 2) for (let k = 0; k < n; k++) out.push([at(i, k), at(i, k + 1), at(i + 2, k + 1), at(i + 2, k)].filter((v, m, all) => m === 0 || Math.hypot(v[0] - all[m - 1][0], v[1] - all[m - 1][1], v[2] - all[m - 1][2]) > 1e-4) as P[]);
    const cap = (i: number, up: boolean): void => { if (l[i + 1] < 1e-3) return; const ring = Array.from({ length: n }, (_, k) => at(i, k)); out.push(up ? ring : ring.reverse()); };
    cap(0, false); cap(l.length - 2, true);
    return out;
  }
  // восьмигранник, дважды разбитый и смятый
  const [a, b, c] = p.rock, seed = p.seed ?? 1;
  let tri: P[][] = [];
  for (const s of [1, -1]) for (const t of [1, -1]) for (const u of [1, -1]) { const f: P[] = [[s, 0, 0], [0, t, 0], [0, 0, u]]; tri.push(s * t * u > 0 ? f : f.reverse()); }
  const mid = (x: P, y: P): P => { const v: P = [x[0] + y[0], x[1] + y[1], x[2] + y[2]], l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
  for (let k = 0; k < 2; k++) tri = tri.flatMap(([x, y, z]) => { const q = mid(x, y), r = mid(y, z), s = mid(z, x); return [[x, q, s], [q, y, r], [s, r, z], [q, r, s]]; });
  // срезы плоскостями делают крупные грани
  const cuts = Array.from({ length: 11 }, (_, i): [P, number] => { const h = hash(i, seed, 1) * 6.283, y = hash(i, seed, 2) * 1.7 - 0.7, r = Math.sqrt(Math.max(0, 1 - y * y)); return [[Math.cos(h) * r, y, Math.sin(h) * r], 0.7 + 0.2 * hash(i, seed, 3)]; });
  return tri.map((f) => f.map((v): P => { let k = 1; for (const [n, d] of cuts) { const q = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; if (q > d) k = Math.min(k, d / q); } return [v[0] * k * a, v[1] * k * b, v[2] * k * c]; }));
}

export function sculpt(pieces: readonly Piece[]): Model {
  const lod: Lod = {}, clampI = (v: number, m: number): number => Math.max(-m, Math.min(m, Math.round(v)));
  let radius = 0.1;
  for (const group of ['solid', 'leaf', 'glass'] as const) {
    const pos: number[] = [], nor: number[] = [], col: number[] = [], bake: number[] = [], paint: number[] = [], index: number[] = [];
    pieces.forEach((p, m) => {
      if ((p.group ?? 'solid') !== group) return;
      const c = p.mat === 'glow' && p.glow ? [1, 1, 1] : linear(p.col), at = p.at ?? [0, 0, 0], turn = p.turn ?? [0, 0, 0], all = faces(p);
      const low = Math.min(...all.flat().map((v) => v[1])), top = Math.max(...all.flat().map((v) => v[1]));
      all.forEach((f, fi) => {
        if (f.length < 3) return;
        const [a, b, d] = f, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n: P = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, N = spin([n[0] / l, n[1] / l, n[2] / l], turn), first = pos.length / 4, tint = 0.92 + 0.16 * hash(fi, m, 7);
        for (const v of f) {
          const [x, y, z] = spin(v, turn), X = x + at[0], Y = y + at[1], Z = z + at[2];
          radius = Math.max(radius, Math.hypot(X, Y, Z));
          pos.push(clampI(X / UNIT, 32767), clampI(Y / UNIT, 32767), clampI(Z / UNIT, 32767), group === 'leaf' ? clampI((Math.max(0, Y) * 0.05) / UNIT, 4096) : 0);
          nor.push(clampI(N[0] * 127, 127), clampI(N[1] * 127, 127), clampI(N[2] * 127, 127), p.mat === 'stone' ? 127 : 0);
          for (const k of c) col.push(Math.min(255, Math.round(Math.sqrt(k * tint) * 255)));
          col.push(0);
          // низ темнее: вещь стоит, а не парит
          bake.push(Math.round(150 + 105 * Math.min(1, (v[1] - low) / Math.max(0.2, (top - low) * 0.6))), 90, p.mat === 'glow' ? GLOW[p.glow ?? 'lamp'] : 0, MAT[p.mat]);
          paint.push(clampI((v[0] + ((m * 0.37) % 1)) / UNIT, 32767), clampI(v[1] / UNIT, 32767), clampI(v[2] / UNIT, 32767), 0);
        }
        for (let k = 2; k < f.length; k++) index.push(first, first + k - 1, first + k);
      });
    });
    if (index.length) lod[group] = { position: Int16Array.from(pos), normal: Int8Array.from(nor), color: Uint8Array.from(col), bake: Uint8Array.from(bake), paint: Int16Array.from(paint), index: pos.length / 4 > 65535 ? Uint32Array.from(index) : Uint16Array.from(index) } satisfies Group;
  }
  return { lods: [lod], radius };
}

const wood = (o: Form, col = '#7a5232'): Piece => ({ mat: 'wood', col, ...o }), iron = (o: Form, col = '#6d6a72'): Piece => ({ mat: 'metal', col, ...o }), rock = (o: Form, col = '#8b8794'): Piece => ({ mat: 'stone', col, ...o }), cloth = (o: Form, col: string): Piece => ({ mat: 'cloth', col, ...o }), leaf = (o: Form, col = '#3f6b34'): Piece => ({ mat: 'leaf', group: 'leaf', col, ...o });
const light = (o: Form, glow: keyof typeof GLOW = 'lamp'): Piece => ({ mat: 'glow', col: '#ffffff', glow, ...o });
const house = (w: number, d: number, h: number, wall: string, roof: string): Piece[] => [wood({ box: [w, h, d], at: [0, h / 2, 0] }, wall), wood({ box: [w * 1.12, 0.16, d * 0.68], at: [0, h + d * 0.2, d * 0.27], turn: [0.62, 0, 0] }, roof), wood({ box: [w * 1.12, 0.16, d * 0.68], at: [0, h + d * 0.2, -d * 0.27], turn: [-0.62, 0, 0] }, roof), wood({ box: [0.9, 1.5, 0.1], at: [0, 0.75, d / 2 + 0.03] }, '#4a3020'), light({ box: [0.55, 0.5, 0.08], at: [w * 0.32, 1.25, d / 2 + 0.02] }, 'window'), light({ box: [0.55, 0.5, 0.08], at: [-w * 0.32, 1.25, d / 2 + 0.02] }, 'window')];
const flames = (y: number, k = 1): Piece => light({ lathe: [y, 0.02, y + 0.12 * k, 0.17 * k, y + 0.3 * k, 0.12 * k, y + 0.55 * k, 0], sides: 6 }, 'fire');

const SHAPES: Record<string, () => Piece[]> = {
  // неизвестное: лиловое тело, жёлтая шапка
  '@foe': () => [{ mat: 'fur', col: '#5b3a86', lathe: [0, 0.3, 0.35, 0.46, 0.8, 0.4, 1.1, 0.2, 1.2, 0] }, { mat: 'plain', col: '#ffd23a', lathe: [1.05, 0.26, 1.42, 0], sides: 6 }, light({ box: [0.1, 0.12, 0.06], at: [0.14, 0.82, 0.38] }, 'eye'), light({ box: [0.1, 0.12, 0.06], at: [-0.14, 0.82, 0.38] }, 'eye')],
  '@thing': () => [{ mat: 'plain', col: '#7d4fc2', box: [0.7, 0.7, 0.7], at: [0, 0.35, 0] }, { mat: 'plain', col: '#ffd23a', lathe: [0.7, 0.3, 1.05, 0], sides: 6 }],
  '@wall': () => [{ mat: 'plain', col: '#7d4fc2', box: [1, 1.5, 1], at: [0, 0.75, 0] }, { mat: 'plain', col: '#ffd23a', box: [1.02, 0.16, 1.02], at: [0, 1.5, 0] }],
  '@rock-a': () => [rock({ rock: [1.05, 0.95, 0.8], seed: 3, at: [0, 0.55, 0] }), rock({ rock: [0.5, 0.42, 0.45], seed: 9, at: [0.95, 0.2, 0.25] }, '#97929c')],
  '@rock-b': () => [rock({ rock: [0.8, 1.25, 0.75], seed: 5, at: [-0.3, 0.7, 0] }, '#7f7d8c'), rock({ rock: [0.75, 0.75, 0.7], seed: 12, at: [0.65, 0.35, 0.1] })],
  '@rock-c': () => [rock({ rock: [1.2, 0.7, 0.75], seed: 8, at: [0, 0.35, 0] }, '#a49a96'), rock({ rock: [0.6, 0.5, 0.55], seed: 2, at: [-0.2, 0.95, -0.05] }, '#8b8794')],
  '@log': () => [wood({ lathe: [-1, 0.24, 1, 0.21], turn: [0, 0, Math.PI / 2], at: [0, 0.22, 0], sides: 8 }, '#6b4a30'), wood({ lathe: [0, 0.09, 0.35, 0.06], at: [0.4, 0.35, 0], turn: [0.3, 0, 0.2], sides: 6 }, '#6b4a30')],
  '@post': () => [rock({ rock: [0.95, 1.5, 0.95], seed: 4, at: [0, 0.7, 0] })],
  '@bridge': () => [-0.8, -0.4, 0, 0.4, 0.8].map((x, i) => wood({ box: [0.36, 0.1, 3], at: [x, 0.02 + 0.015 * (i % 2), 0] }, i % 2 ? '#7a5232' : '#6b4629')),
  '@rail': () => [wood({ box: [0.22, 0.08, 1.7], at: [-0.5, 0.02, 0] }), wood({ box: [0.22, 0.08, 1.7], at: [0.5, 0.02, 0] }), iron({ box: [2, 0.1, 0.09], at: [0, 0.1, 0.55] }), iron({ box: [2, 0.1, 0.09], at: [0, 0.1, -0.55] })],
  '@chest': () => [wood({ box: [0.95, 0.5, 0.6], at: [0, 0.27, 0] }, '#8a5a34'), iron({ box: [0.99, 0.08, 0.64], at: [0, 0.49, 0] }, '#d0a040'), iron({ box: [0.16, 0.2, 0.06], at: [0, 0.44, 0.32] }, '#d0a040')],
  '@chest-lid': () => [wood({ box: [0.95, 0.24, 0.6], at: [0, 0.12, 0.3] }, '#8a5a34'), iron({ box: [0.1, 0.27, 0.63], at: [0.3, 0.12, 0.3] }, '#d0a040'), iron({ box: [0.1, 0.27, 0.63], at: [-0.3, 0.12, 0.3] }, '#d0a040')],
  '@lantern': () => [wood({ lathe: [0, 0.09, 2.1, 0.06], sides: 7 }, '#5c4230'), wood({ box: [0.62, 0.08, 0.08], at: [0.24, 2.05, 0] }, '#5c4230'), iron({ lathe: [1.52, 0.13, 1.56, 0.14, 1.6, 0.05], at: [0.45, 0, 0] }), iron({ lathe: [1.86, 0.15, 2, 0.02], at: [0.45, 0, 0] }), rock({ rock: [0.24, 0.16, 0.24], seed: 6, at: [0, 0.05, 0] })],
  '@lantern-fire': () => [light({ lathe: [1.6, 0.07, 1.7, 0.11, 1.86, 0.08], at: [0.45, 0, 0], sides: 6 })],
  '@hearth': () => [rock({ lathe: [0, 0.62, 0.16, 0.6, 0.18, 0.42, 0.1, 0.4], sides: 9 }), wood({ box: [0.7, 0.1, 0.1], at: [0, 0.2, 0], turn: [0, 0.6, 0.15] }), wood({ box: [0.7, 0.1, 0.1], at: [0, 0.24, 0], turn: [0, -0.7, -0.12] })],
  '@rest': () => [rock({ lathe: [0, 0.62, 0.16, 0.6, 0.18, 0.42, 0.1, 0.4], sides: 9 }), wood({ box: [0.7, 0.1, 0.1], at: [0, 0.2, 0], turn: [0, 0.6, 0.15] }), wood({ box: [0.7, 0.1, 0.1], at: [0, 0.24, 0], turn: [0, -0.7, -0.12] }), wood({ lathe: [0, 0.08, 2.5, 0.06], at: [-0.95, 0, -0.35], sides: 7 }), iron({ lathe: [2.45, 0.2, 2.7, 0.02], at: [-0.95, 0, -0.35] }), light({ lathe: [2.12, 0.1, 2.25, 0.15, 2.45, 0.13], at: [-0.95, 0, -0.35], sides: 6 })],
  '@fire': () => [flames(0.14)],
  '@flame': () => [flames(0)],
  '@beacon': () => [rock({ lathe: [0, 1.5, 0.35, 1.45, 0.4, 1.15, 3.4, 0.8, 3.5, 1.05, 3.75, 1.05], sides: 10 }), wood({ lathe: [5.1, 1.15, 6.1, 0.02], sides: 8 }, '#7a3f34'), ...[0, 1, 2, 3].map((i) => iron({ box: [0.09, 1.4, 0.09], at: [Math.cos(i * 1.571 + 0.785) * 0.8, 4.45, Math.sin(i * 1.571 + 0.785) * 0.8] })), iron({ lathe: [3.75, 0.5, 3.95, 0.42, 4, 0.3] })],
  '@beacon-fire': () => [light({ lathe: [4, 0.2, 4.35, 0.45, 4.75, 0.34, 5.1, 0], sides: 8 })],
  '@note': () => [cloth({ box: [0.34, 0.02, 0.44], at: [0, 0.06, 0], turn: [0.08, 0, 0.05] }, '#efe3c2'), rock({ rock: [0.1, 0.07, 0.09], seed: 4, at: [0.1, 0.09, 0.1] })],
  '@lever': () => [rock({ box: [0.5, 0.3, 0.4], at: [0, 0.15, 0] })],
  '@lever-arm': () => [wood({ lathe: [0, 0.045, 0.8, 0.035], sides: 6 }), iron({ lathe: [0.75, 0.05, 0.82, 0.09, 0.9, 0.05], sides: 7 }, '#c85a3a')],
  '@mound': () => [{ mat: 'moss', col: '#5a4630', rock: [0.6, 0.22, 0.5], seed: 7, at: [0, 0.05, 0] }],
  '@track': () => [{ mat: 'plain', col: '#2c2436', lathe: [0.01, 0.1, 0.03, 0.08], at: [0.12, 0, 0.14], sides: 7 }, { mat: 'plain', col: '#2c2436', lathe: [0.01, 0.1, 0.03, 0.08], at: [-0.12, 0, -0.14], sides: 7 }],
  '@stash': () => [wood({ box: [0.7, 0.45, 0.5], at: [0, 0.23, 0] }, '#5c4230'), iron({ box: [0.74, 0.07, 0.54], at: [0, 0.36, 0] })],
  '@boards': () => [0, 1, 2, 3, 4].map((i) => wood({ box: [0.19, 1.7 - 0.1 * (i % 2), 0.12], at: [-0.4 + i * 0.2, 0.85, 0] }, i % 2 ? '#7a5232' : '#644229')).concat([wood({ box: [1, 0.14, 0.16], at: [0, 1.25, 0.06] }, '#523521'), wood({ box: [1, 0.14, 0.16], at: [0, 0.45, 0.06] }, '#523521')]),
  '@crack': () => [rock({ box: [1, 1.6, 0.6], at: [0, 0.8, 0] }), { mat: 'plain', col: '#1c1a26', box: [0.05, 1.1, 0.62], at: [0.05, 0.8, 0], turn: [0, 0, 0.35] }, { mat: 'plain', col: '#1c1a26', box: [0.05, 0.6, 0.62], at: [-0.14, 0.7, 0], turn: [0, 0, -0.7] }],
  '@bush': () => [leaf({ rock: [0.62, 0.55, 0.6], seed: 2, at: [0, 0.42, 0] }), leaf({ rock: [0.42, 0.42, 0.4], seed: 6, at: [0.45, 0.32, 0.25] }, '#4c7c3a'), leaf({ rock: [0.4, 0.38, 0.42], seed: 9, at: [-0.42, 0.3, 0.2] }, '#35602f'), leaf({ rock: [0.4, 0.36, 0.36], seed: 11, at: [0.05, 0.3, -0.45] }, '#3a6632')],
  '@trunk': () => [wood({ lathe: [0, 0.85, 0.3, 0.68, 1.35, 0.62], sides: 9 }, '#6b4a30'), wood({ lathe: [1.35, 0.6, 1.37, 0], sides: 9 }, '#c79a63')],
  '@stump': () => [wood({ lathe: [0, 0.5, 0.18, 0.36, 0.5, 0.33], sides: 9 }, '#6b4a30'), wood({ lathe: [0.5, 0.32, 0.51, 0], sides: 9 }, '#c79a63')],
  '@logs': () => [wood({ lathe: [-0.8, 0.2, 0.8, 0.18], turn: [0, 0, Math.PI / 2], at: [0, 0.18, 0.2] }), wood({ lathe: [-0.75, 0.18, 0.75, 0.17], turn: [0, 0, Math.PI / 2], at: [0.05, 0.17, -0.2] }, '#6b4629'), wood({ lathe: [-0.7, 0.17, 0.7, 0.16], turn: [0, 0, Math.PI / 2], at: [0, 0.48, 0] })],
  '@bench': () => [wood({ box: [1.4, 0.1, 0.4], at: [0, 0.45, 0] }), wood({ box: [0.12, 0.42, 0.34], at: [-0.5, 0.21, 0] }), wood({ box: [0.12, 0.42, 0.34], at: [0.5, 0.21, 0] })],
  '@signpost': () => [wood({ lathe: [0, 0.07, 1.7, 0.055], sides: 7 }), wood({ box: [0.85, 0.22, 0.06], at: [0.2, 1.4, 0.06], turn: [0, 0, 0.06] }), wood({ box: [0.7, 0.2, 0.06], at: [-0.15, 1.1, 0.06], turn: [0, 0, -0.08] })],
  '@tent': () => [cloth({ box: [2.4, 0.08, 2.1], at: [0.62, 0.85, 0], turn: [0, 0, -0.95] }, '#a8683c'), cloth({ box: [2.4, 0.08, 2.1], at: [-0.62, 0.85, 0], turn: [0, 0, 0.95] }, '#98582f'), wood({ lathe: [-1.2, 0.05, 1.2, 0.05], at: [0, 1.75, 0], turn: [Math.PI / 2, 0, 0], sides: 6 })],
  '@cart': () => [wood({ box: [1.7, 0.45, 1], at: [0, 0.75, 0], turn: [0, 0, 0.22] }), wood({ lathe: [-0.06, 0.48, 0.06, 0.48], at: [0.35, 0.48, 0.6], turn: [Math.PI / 2, 0, 0], sides: 12 }, '#5c4230'), wood({ lathe: [-0.06, 0.48, 0.06, 0.48], at: [0.35, 0.48, -0.6], turn: [Math.PI / 2, 0, 0], sides: 12 }, '#5c4230')],
  '@raft': () => [-0.4, -0.2, 0, 0.2, 0.4].map((x, i) => wood({ box: [0.19, 0.16, 1], at: [x, 0.02, 0] }, i % 2 ? '#7a5232' : '#6b4629')),
  '@gem': () => [light({ lathe: [0.2, 0, 0.32, 0.12, 0.5, 0], sides: 6 }, 'fire')],
  '@ember': () => [light({ rock: [0.075, 0.065, 0.075], seed: 3, at: [0, 0.12, 0] }, 'fire')],
  '@spark': () => [light({ lathe: [0.2, 0, 0.32, 0.13, 0.44, 0], sides: 5 }, 'lantern')],
  '@pack': () => [cloth({ lathe: [0.05, 0.2, 0.2, 0.28, 0.4, 0.2, 0.46, 0.08, 0.54, 0.14], sides: 8 }, '#b98a4c')],
  '@pack-rare': () => [cloth({ lathe: [0.05, 0.2, 0.2, 0.28, 0.4, 0.2, 0.46, 0.08, 0.54, 0.14], sides: 8 }, '#3f7fc4')],
  '@pack-gold': () => [cloth({ lathe: [0.05, 0.22, 0.2, 0.3, 0.42, 0.22, 0.48, 0.09, 0.58, 0.16], sides: 8 }, '#ffb52e')],
  '@bolt': () => [wood({ lathe: [-0.3, 0.018, 0.3, 0.018], turn: [Math.PI / 2, 0, 0], sides: 5 }, '#c79a63'), iron({ lathe: [0.3, 0.05, 0.45, 0], turn: [Math.PI / 2, 0, 0], sides: 5 })],
  '@person': () => [cloth({ lathe: [0, 0.34, 0.7, 0.27, 1.1, 0.2, 1.15, 0.08], sides: 10 }, '#a0603a'), { mat: 'plain', col: '#e8b48c', lathe: [1.1, 0.1, 1.25, 0.2, 1.45, 0.2, 1.58, 0.06], sides: 10 }, cloth({ lathe: [1.45, 0.24, 1.5, 0.22, 1.72, 0.05], sides: 9 }, '#5b7a4a')],
  '@cat': () => [{ mat: 'fur', col: '#4a4552', lathe: [0, 0.14, 0.18, 0.16, 0.32, 0.08], sides: 8 }, { mat: 'fur', col: '#4a4552', rock: [0.12, 0.1, 0.12], at: [0, 0.38, 0.06] }, { mat: 'fur', col: '#4a4552', lathe: [0, 0.03, 0.12, 0], at: [0.07, 0.43, 0.06], sides: 4 }, { mat: 'fur', col: '#4a4552', lathe: [0, 0.03, 0.12, 0], at: [-0.07, 0.43, 0.06], sides: 4 }],
  '@forge': () => [...house(5.6, 3.4, 2.1, '#6e5644', '#7a3f34'), rock({ box: [0.9, 3.9, 0.9], at: [1.9, 1.95, -1] })],
  '@house': () => house(5.4, 3.4, 2.1, '#7a6248', '#4f6b46'),
  '@glasshouse': () => house(5.4, 3.4, 1.9, '#5f8a72', '#a8c8b8'),
  '@wagon': () => [...house(4.2, 2.3, 1.7, '#8a4a5c', '#c08a3e'), wood({ lathe: [-0.08, 0.5, 0.08, 0.5], at: [1.3, 0.5, 1.3], turn: [Math.PI / 2, 0, 0], sides: 12 }), wood({ lathe: [-0.08, 0.5, 0.08, 0.5], at: [-1.3, 0.5, 1.3], turn: [Math.PI / 2, 0, 0], sides: 12 })],
  '@tower': () => [wood({ box: [2.4, 4.6, 2.4], at: [0, 2.3, 0] }, '#6e5644'), wood({ lathe: [4.6, 2, 6, 0.05], sides: 4 }, '#4a5f86'), light({ box: [0.7, 0.7, 0.1], at: [0, 3.6, 1.2] }, 'window')],
  '@awning': () => [wood({ box: [3.8, 0.12, 1.3], at: [0, 1.9, 0], turn: [0.2, 0, 0] }), wood({ lathe: [0, 0.08, 1.9, 0.07], at: [1.7, 0, 0.4], sides: 6 }), wood({ lathe: [0, 0.08, 1.9, 0.07], at: [-1.7, 0, 0.4], sides: 6 })],
  '@hill': () => [{ mat: 'moss', col: '#5d8a34', rock: [2.7, 1.6, 2.1], seed: 5, at: [0, 0.2, 0] }],
  '@anvil': () => [wood({ lathe: [0, 0.3, 0.45, 0.27], sides: 8 }), iron({ box: [0.75, 0.22, 0.28], at: [0, 0.6, 0] })],
  '@board': () => [wood({ lathe: [0, 0.07, 1.7, 0.06], at: [0.6, 0, 0], sides: 6 }), wood({ lathe: [0, 0.07, 1.7, 0.06], at: [-0.6, 0, 0], sides: 6 }), wood({ box: [1.4, 0.9, 0.08], at: [0, 1.15, 0] }, '#8a6a44'), cloth({ box: [0.4, 0.5, 0.03], at: [-0.3, 1.15, 0.06] }, '#efe3c2'), cloth({ box: [0.35, 0.4, 0.03], at: [0.28, 1.2, 0.06] }, '#e0cfa0')],
  '@dummy': () => [wood({ lathe: [0, 0.07, 1.5, 0.06], sides: 6 }), cloth({ lathe: [0.5, 0.22, 0.8, 0.3, 1.25, 0.2], sides: 9 }, '#c0a060'), wood({ box: [1.1, 0.09, 0.09], at: [0, 1.1, 0] }), cloth({ rock: [0.2, 0.2, 0.2], at: [0, 1.5, 0] }, '#c0a060')],
  '@ring': () => [rock({ lathe: [0, 1.7, 0.25, 1.65, 0.27, 1.35, 0.05, 1.3], sides: 14 }, '#4c4560')],
};
export const isStub = (name: string): boolean => name.startsWith('@');
const ready = new Map<string, Model>();
export function stub(name: string): Model {
  let m = ready.get(name);
  if (!m) ready.set(name, (m = sculpt((SHAPES[name] ?? SHAPES['@thing'])())));
  return m;
}
