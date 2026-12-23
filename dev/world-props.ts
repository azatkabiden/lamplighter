// Простые предметы для страницы просмотра: брусья с фасками, кристаллы, дома. Настоящие модели миров делают свои тикеты.
import { GLOW, MAT, UNIT, type Group, type Model } from '../src/view/render/model.ts';

type V = [number, number, number];
export class Maker {
  readonly p: number[] = []; readonly n: number[] = []; readonly c: number[] = []; readonly b: number[] = []; readonly u: number[] = []; readonly i: number[] = [];
  /** Грань: точки по кругу против часовой стрелки, край светлее через веер от середины. */
  face(pts: V[], color: V, mat: number, o: { ao?: number; glow?: number; shine?: number; low?: number } = {}): void {
    const a = pts[0], b = pts[1], d = pts[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, m = pts.reduce((s, q) => [s[0] + q[0] / pts.length, s[1] + q[1] / pts.length, s[2] + q[2] / pts.length], [0, 0, 0]) as V;
    const inner = pts.map((q): V => { const e = Math.hypot(q[0] - m[0], q[1] - m[1], q[2] - m[2]), k = Math.max(0, 1 - 0.05 / e); return [m[0] + (q[0] - m[0]) * k, m[1] + (q[1] - m[1]) * k, m[2] + (q[2] - m[2]) * k]; });
    const from = this.p.length / 4, put = (q: V, edge: number): void => {
      this.p.push(q[0] / UNIT, q[1] / UNIT, q[2] / UNIT, 0);
      this.n.push((n[0] / l) * 127, (n[1] / l) * 127, (n[2] / l) * 127, mat === MAT.stone ? 60 : 0);
      this.c.push(...color.map((x) => Math.sqrt(x) * 255), (o.shine ?? 0) * 255);
      const low = o.low === undefined ? 1 : Math.min(1, 0.45 + Math.max(0, q[1] - o.low) * 0.9);
      this.b.push(255 * (o.ao ?? 1) * low, edge * 255, o.glow ?? 0, mat);
      this.u.push(q[0] / UNIT, q[1] / UNIT, q[2] / UNIT, 0);
    };
    for (const q of pts) put(q, 0.85);
    for (const q of inner) put(q, 0.1);
    const k = pts.length;
    for (let j = 0; j < k; j++) { const j2 = (j + 1) % k; this.i.push(from + j, from + j2, from + k + j, from + k + j, from + j2, from + k + j2); }
    for (let j = 1; j < k - 1; j++) this.i.push(from + k, from + k + j, from + k + j + 1);
  }
  /** Многоугольная призма от y0 к y1, радиусы низа и верха; угол поворота, наклон верха. */
  prism(at: V, sides: number, r0: number, r1: number, h: number, color: V, mat: number, o: { turn?: number; lean?: [number, number]; tip?: number; shine?: number; ao?: number; low?: number; sx?: number; sz?: number } = {}): void {
    const ring = (r: number, y: number, k: number): V[] => Array.from({ length: sides }, (_, i) => { const a = (o.turn ?? 0) - (i / sides) * Math.PI * 2; return [at[0] + Math.cos(a) * r * (o.sx ?? 1) + (o.lean?.[0] ?? 0) * k, at[1] + y, at[2] + Math.sin(a) * r * (o.sz ?? 1) + (o.lean?.[1] ?? 0) * k]; });
    const a = ring(r0, 0, 0), b = ring(r1, h, 1);
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, k = 0.82 + 0.3 * ((i * 7) % 5) / 4; this.face([a[i], a[j], b[j], b[i]], color.map((x) => x * k) as V, mat, o); }
    if (o.tip) { const t: V = [at[0] + (o.lean?.[0] ?? 0) * 1.25, at[1] + h + o.tip, at[2] + (o.lean?.[1] ?? 0) * 1.25]; for (let i = 0; i < sides; i++) this.face([b[i], b[(i + 1) % sides], t], color.map((x) => x * 1.25) as V, mat, o); } else this.face(b, color, mat, o);
  }
  /** Брус с фасками. */
  box(at: V, half: V, color: V, mat: number, o: { bevel?: number; yaw?: number; ao?: number; low?: number; pitch?: number } = {}): void {
    const e = Math.min(o.bevel ?? 0.03, ...half.map((h) => h * 0.45)), c = Math.cos(o.yaw ?? 0), s = Math.sin(o.yaw ?? 0), cp = Math.cos(o.pitch ?? 0), sp = Math.sin(o.pitch ?? 0);
    const w = (x: number, y: number, z: number): V => { const y2 = y * cp - x * sp, x2 = x * cp + y * sp; return [at[0] + x2 * c + z * s, at[1] + y2, at[2] - x2 * s + z * c]; };
    const axes = [[0, 1, 2], [1, 2, 0], [2, 0, 1]], q = (k: number[], v: number[]): V => { const r = [0, 0, 0]; k.forEach((a, i) => { r[a] = v[i]; }); return w(r[0], r[1], r[2]); };
    for (const k of axes) for (const g of [1, -1]) {
      const [h, a, b] = k.map((x) => half[x]), f: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const pts = f.map(([x, y]) => q(k, [g * h, x * (a - e), y * (b - e)]));
      this.face(g > 0 ? pts : pts.reverse(), color, mat, o);
      for (const g2 of [1, -1]) { const t = [q(k, [g * h, g2 * (a - e), -(b - e)]), q(k, [g * (h - e), g2 * a, -(b - e)]), q(k, [g * (h - e), g2 * a, b - e]), q(k, [g * h, g2 * (a - e), b - e])]; this.face(g * g2 > 0 ? t : t.reverse(), color.map((x) => x * 1.25) as V, mat, o); }
    }
  }
  window(at: V, w: number, h: number, yaw: number): void {
    const c = Math.cos(yaw), s = Math.sin(yaw), q = (x: number, y: number, z: number): V => [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
    this.face([q(-w, -h, 0.02), q(w, -h, 0.02), q(w, h, 0.02), q(-w, h, 0.02)], [1, 1, 1], MAT.glow, { glow: GLOW.window });
    const wood: V = [0.13, 0.07, 0.05], put = (x: number, y: number, a: number, b: number, d = 0.05): void => this.box(q(x, y, 0.03), [a, b, d], wood, MAT.wood, { yaw, bevel: 0.015 });
    put(-w, 0, 0.05, h + 0.05); put(w, 0, 0.05, h + 0.05); put(0, h, w + 0.05, 0.05); put(0, -h, w + 0.12, 0.05, 0.12); put(0, 0, 0.025, h); put(0, h * 0.2, w, 0.025);
  }
  group(): Group {
    const nv = this.p.length / 4;
    return { position: Int16Array.from(this.p, Math.round), normal: Int8Array.from(this.n, Math.round), color: Uint8Array.from(this.c, (v) => Math.min(255, Math.round(v))), bake: Uint8Array.from(this.b, Math.round), paint: Int16Array.from(this.u, Math.round), index: nv > 65535 ? Uint32Array.from(this.i) : Uint16Array.from(this.i) };
  }
  model(radius = 4): Model { return { lods: [{ solid: this.group() }], radius }; }
}

const made = (f: (m: Maker) => void): Model => { const m = new Maker(); f(m); return m.model(); };

export const crystal = (color: V, seed: number, shine = 0.35): Model => made((m) => {
  for (let i = 0; i < 6; i++) { const a = i * 2.4 + seed, r = i ? 0.2 + 0.1 * ((i * 3 + seed) % 3) : 0, h = i ? 0.5 + 0.35 * ((i * 5 + seed) % 3) : 1.75; m.prism([Math.cos(a) * r, -0.1, Math.sin(a) * r], 6, i ? 0.13 : 0.23, i ? 0.1 : 0.19, h, color, MAT.gem, { turn: a, lean: [Math.cos(a) * h * 0.32 * (i ? 1 : 0.2), Math.sin(a) * h * 0.32 * (i ? 1 : 0.2)], tip: 0.3, shine: shine * (i ? 0.8 : 1) }); }
});
/** Скала из колотых глыб. */
export const cliff = (seed: number, color: V, snow = false): Model => made((m) => {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + seed, r = i ? 0.9 + 0.35 * ((i + seed) % 3) : 0, h = 1.5 + 1.1 * ((i * 3 + seed) % 4) / 3 + (i ? 0 : 1), k = 0.8 + 0.12 * ((i * 5) % 4), at: V = [Math.cos(a) * r, -0.2, Math.sin(a) * r * 0.8], lean: [number, number] = [Math.sin(a * 3) * 0.2, Math.cos(a * 2) * 0.15];
    m.prism(at, 6, 0.85, 0.52, h, color.map((c) => c * k) as V, MAT.stone, { turn: a * 1.3, lean, low: -0.1 });
    if (snow) m.prism([at[0] + lean[0], at[1] + h - 0.06, at[2] + lean[1]], 7, 0.66, 0.42, 0.24, [0.72, 0.79, 0.9], MAT.plain, { turn: a, tip: 0.05 });
  }
});
const WOOD: V = [0.2, 0.115, 0.065];
/** Крепь штольни: две стойки, верхний брус, подкосы. */
export const prop = made((m) => { for (const s of [-1, 1]) { m.box([s * 1.5, 1.25, 0], [0.13, 1.35, 0.13], WOOD, MAT.wood, { low: 0 }); m.box([s * 1.12, 2.2, 0], [0.08, 0.5, 0.08], WOOD, MAT.wood, { pitch: s * 0.8 }); } m.box([0, 2.7, 0], [1.95, 0.15, 0.17], WOOD.map((v) => v * 1.15) as V, MAT.wood); });
export const rail = made((m) => { for (let i = 0; i < 6; i++) m.box([0, 0.03, i * 0.66 - 1.65], [0.72, 0.05, 0.12], WOOD.map((v) => v * (0.8 + 0.1 * (i % 3))) as V, MAT.wood); for (const s of [-1, 1]) m.box([s * 0.45, 0.12, 0], [0.045, 0.05, 1.99], [0.2, 0.17, 0.17], MAT.steel, { bevel: 0.015 }); });
export const lampPost = made((m) => {
  const iron: V = [0.05, 0.055, 0.075];
  m.prism([0, -0.05, 0], 8, 0.22, 0.12, 0.35, iron, MAT.steel); m.prism([0, 0.3, 0], 8, 0.065, 0.05, 2.1, iron, MAT.steel); m.prism([0, 2.4, 0], 6, 0.1, 0.18, 0.1, iron, MAT.steel);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, b = ((i + 1) / 6) * 6.283, q = (t: number, r: number, y: number): V => [Math.cos(t) * r, y, Math.sin(t) * r]; m.face([q(b, 0.15, 2.5), q(a, 0.15, 2.5), q(a, 0.2, 2.85), q(b, 0.2, 2.85)], [1, 1, 1], MAT.glow, { glow: GLOW.lamp }); }
  m.prism([0, 2.85, 0], 6, 0.27, 0.08, 0.2, iron, MAT.steel, { tip: 0.12 });
});
/** Дом: цоколь, стены с кирпичами, окна, крыша. Стоит лицом к +z. */
export const house = (w: number, h: number, d: number, wall: V, roof: V, snow = false): Model => made((m) => {
  m.box([0, 0.2, 0], [w + 0.08, 0.3, d + 0.08], [0.17, 0.165, 0.19], MAT.stone, { low: -0.1 });
  m.box([0, h / 2 + 0.4, 0], [w, h / 2, d], wall, MAT.stone, { low: 0 });
  for (let y = 0; y * 0.42 < h - 0.5; y++) for (let k = 0; k < 4; k++) { const x = -w + 0.35 + ((k * 1.7 + y * 0.93) % (w * 2 - 0.7)); if ((k + y) % 2) m.box([x, 0.75 + y * 0.42, d], [0.2, 0.09, 0.025], wall.map((v) => v * (0.8 + 0.18 * ((k * 3 + y) % 4))) as V, MAT.stone, { bevel: 0.02 }); }
  for (const s of [-1, 1]) { m.box([s * w, h / 2 + 0.4, d], [0.12, h / 2, 0.12], WOOD, MAT.wood, { low: 0 }); }
  m.box([0, h + 0.4, d], [w + 0.15, 0.1, 0.14], WOOD, MAT.wood);
  const n = Math.max(1, Math.round(w / 0.95));
  for (let i = 0; i < n; i++) for (let y = 0; y < Math.floor(h / 1.45); y++) m.window([(-w + (w / n) * (2 * i + 1)), 1.45 + y * 1.45, d + 0.02], 0.3, 0.42, 0);
  for (const s of [-1, 1]) for (let y = 0; y < Math.floor(h / 1.45); y++) m.window([s * (w + 0.02), 1.45 + y * 1.45, 0], 0.28, 0.4, (s * Math.PI) / 2);
  const top = h + 0.42, rise = d * 0.95, tiles = 6;
  for (const s of [-1, 1]) for (let r = 0; r < tiles; r++) { const t = (r + 0.5) / tiles, z = s * (d + 0.3) * (1 - t), y = top + rise * t, a = Math.atan2(rise, d + 0.3); for (let k = 0; k < Math.ceil(w * 1.6); k++) { const u = (w + 0.25) / Math.ceil(w * 1.6), x = -w - 0.25 + u * (2 * k + 1); const v = 0.8 + 0.13 * ((k * 5 + r * 3) % 4); const base = snow ? [0.7, 0.77, 0.88] : roof.map((c) => c * v); roofTile(m, [x, y + 0.03, z], [u * 0.97, 0.05, ((d + 0.3) / tiles) * 0.78], base as V, s * a, snow ? MAT.plain : MAT.stone); } }
  m.box([w * 0.5, top + rise * 0.8, -d * 0.2], [0.24, 0.75, 0.24], wall.map((v) => v * 0.8) as V, MAT.stone);
});
function roofTile(m: Maker, at: V, half: V, color: V, a: number, mat: number): void {
  const c = Math.cos(a), s = Math.sin(a), w = (x: number, y: number, z: number): V => [at[0] + x, at[1] + y * c - z * s, at[2] + y * s + z * c], [X, Y, Z] = half;
  m.face([w(-X, Y, Z), w(X, Y, Z), w(X, Y, -Z), w(-X, Y, -Z)], color, mat);
  m.face([w(-X, -Y, Z), w(X, -Y, Z), w(X, Y, Z), w(-X, Y, Z)], color, mat);
  m.face([w(-X, Y, -Z), w(X, Y, -Z), w(X, -Y, -Z), w(-X, -Y, -Z)], color, mat);
  m.face([w(X, -Y, Z), w(X, -Y, -Z), w(X, Y, -Z), w(X, Y, Z)], color, mat); m.face([w(-X, -Y, -Z), w(-X, -Y, Z), w(-X, Y, Z), w(-X, Y, -Z)], color, mat);
}
export const cobble = (seed: number): Group => { const m = new Maker(); m.prism([0, -0.08, 0], 7, 0.27, 0.215, 0.13, [0.2, 0.2, 0.235], MAT.stone, { turn: seed, sx: 1, sz: 0.8 }); return m.group(); };
/** Дальний камень: одна верхушка. */
export const cobbleFar = (seed: number): Group => { const m = new Maker(); m.prism([0, -0.02, 0], 4, 0.25, 0.23, 0.07, [0.2, 0.2, 0.235], MAT.stone, { turn: seed, sx: 1, sz: 0.8 }); const g = m.group(), i = g.index; return { ...g, index: Uint16Array.from(Array.from({ length: i.length / 3 }, (_, t) => [i[t * 3], i[t * 3 + 1], i[t * 3 + 2]]).filter((t) => t.every((v) => g.normal[v * 4 + 1] > 90)).flat()) }; };
export const flag = made((m) => { m.box([0, 1.1, 0], [0.05, 1.2, 0.05], WOOD, MAT.wood, { low: 0 }); const c: V[] = [[0.6, 0.07, 0.06], [0.75, 0.4, 0.05], [0.07, 0.25, 0.5]]; for (let i = 0; i < 3; i++) { const y = 2.15 - i * 0.36; m.face([[0.05, y, 0], [0.6, y - 0.13, 0.05], [0.05, y - 0.28, 0]], c[i], MAT.cloth); m.face([[0.05, y - 0.28, -0.01], [0.6, y - 0.13, 0.04], [0.05, y, -0.01]], c[i], MAT.cloth); } });
export const brazier = made((m) => { m.prism([0, -0.05, 0], 8, 0.3, 0.16, 0.6, [0.16, 0.15, 0.17], MAT.stone, { low: 0 }); m.prism([0, 0.55, 0], 8, 0.2, 0.42, 0.25, [0.09, 0.07, 0.07], MAT.steel); for (let i = 0; i < 6; i++) { const a = i * 1.05; m.prism([Math.cos(a) * 0.17, 0.75, Math.sin(a) * 0.17], 5, 0.13, 0.05, 0.22, [1, 1, 1], MAT.glow, { tip: 0.22, turn: a }); } });
{ const b = brazier.lods[0].solid!.bake; for (let i = 0; i < b.length; i += 4) if (b[i + 3] === MAT.glow) b[i + 2] = GLOW.fire; }
/** Мостки: доски поперёк z. */
export const planks = made((m) => { for (let i = 0; i < 9; i++) m.box([((i * 7) % 3) * 0.05 - 0.05, 0.1, i * 0.42 - 1.7], [0.95, 0.045, 0.185], WOOD.map((v) => v * (0.8 + 0.13 * ((i * 5) % 4))) as V, MAT.wood); for (const s of [-1, 1]) for (const z of [-1.6, 0, 1.6]) m.prism([s * 0.98, -0.9, z], 7, 0.1, 0.085, 1.35, WOOD.map((v) => v * 0.8) as V, MAT.wood); });
