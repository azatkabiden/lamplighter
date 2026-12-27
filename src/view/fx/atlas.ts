// Brush strokes: drawn by formulas once. Channels: shape, tone within the stroke (light and dark), seed by which the stroke breaks apart.

export const SMALL = ['dab', 'glow', 'flame', 'chip', 'splinter', 'puff', 'star', 'streak', 'leaf', 'flake', 'drop', 'bubble', 'arc', 'feather', 'five', 'mote'] as const;
export const LARGE = ['ring', 'scorch', 'crack', 'splash', 'burst', 'medal', 'pool', 'frost', 'claw', 'puddle', 'swirl', 'wave'] as const;
export const SHAPES = [...SMALL, ...LARGE] as const;
export type Shape = (typeof SHAPES)[number];
export const SHAPE: Record<Shape, number> = Object.fromEntries(SHAPES.map((n, i) => [n, i])) as Record<Shape, number>;

export const ATLAS = 1024;
const TAU = Math.PI * 2;
const clamp = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const step = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number): number => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const wrap = (n: number, period: number): number => (period ? ((n % period) + period) % period : n);
/** Smooth noise; period wraps it into a tile. */
function noise(x: number, y: number, period = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const l = wrap(ix, period), r = wrap(ix + 1, period), t = wrap(iy, period), m = wrap(iy + 1, period);
  const a = hash(l, t), b = hash(r, t), c = hash(l, m), d = hash(r, m);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x: number, y: number, period = 0): number => noise(x, y, period) * 0.55 + noise(x * 2, y * 2, period * 2) * 0.3 + noise(x * 4, y * 4, period * 4) * 0.15;
const rough = (a: number, r: number, k: number, seed: number): number => (noise(Math.cos(a) * k + seed, Math.sin(a) * k + seed + r) - 0.5) * 2;

/** x, y in −1…1, y up. Returns shape and tone. */
type Paint = (x: number, y: number, r: number, a: number, out: [number, number]) => void;
const lobe = (x: number, y: number, cx: number, cy: number, r: number): number => 1 - Math.hypot(x - cx, y - cy) / r;

const PAINT: Record<Shape, Paint> = {
  dab(x, y, r, a, o) { const d = 1 - r / (0.82 + rough(a, 0, 1.6, 3) * 0.12); o[0] = step(0, 0.25, d); o[1] = step(0.05, 0.75, d + (y - x) * 0.12 + (noise(x * 3, y * 9) - 0.5) * 0.35); },
  glow(_x, _y, r, _a, o) { const d = clamp(1 - r); o[0] = d * d * (1.4 - 0.4 * d); o[1] = d * d; },
  flame(x, y, _r, _a, o) {
    // tongue: wide bottom, sharp curled top, a light drop inside
    const t = (y + 0.85) / 1.75, bend = Math.sin(t * 3.4) * 0.16 * t, w = 0.5 * Math.pow(clamp(t * 3.2), 0.5) * Math.pow(clamp(1 - t), 0.8) * 1.5, d = 1 - Math.abs(x - bend) / Math.max(w, 0.001);
    o[0] = t > 0 && t < 1 ? step(0, 0.3, d) : 0;
    o[1] = step(0.1, 0.85, d * (1.25 - t) + (noise(x * 5, y * 2.2) - 0.5) * 0.45);
  },
  chip(x, y, _r, _a, o) { const d = Math.min(0.62 - x * 0.75 - y * 0.35, 0.6 + x * 0.9 - y * 0.2, 0.55 + y * 0.95 + x * 0.12, 0.66 - y * 0.7 + x * 0.28); o[0] = step(0, 0.1, d); o[1] = x * 0.4 + y > 0.08 ? 0.95 : x > 0.05 ? 0.15 : 0.45; },
  splinter(x, y, _r, _a, o) { const w = 0.2 * (1 - Math.pow(Math.abs(y), 2.2)) + (noise(y * 7, 2) - 0.5) * 0.1, d = w - Math.abs(x + y * 0.07); o[0] = Math.abs(y) < 0.95 ? step(0, 0.05, d) : 0; o[1] = x < -0.02 ? 0.9 : noise(x * 22, y * 2) * 0.55; },
  puff(x, y, _r, _a, o) {
    const d = Math.max(lobe(x, y, 0, -0.12, 0.68), lobe(x, y, -0.4, -0.2, 0.48), lobe(x, y, 0.42, -0.16, 0.46), lobe(x, y, -0.14, 0.32, 0.5), lobe(x, y, 0.27, 0.26, 0.42));
    o[0] = step(0, 0.22, d + (fbm(x * 3 + 7, y * 3) - 0.5) * 0.12);
    // light from the top left, as on molded cotton
    o[1] = step(-0.35, 0.7, y * 0.7 - x * 0.35 + (fbm(x * 2.4, y * 2.4 + 3) - 0.5) * 0.9);
  },
  star(x, y, r, a, o) { const k = Math.pow(Math.abs(Math.cos(a * 2)), 7), s = 0.17 + 0.78 * k * (Math.abs(x) > Math.abs(y) ? 1 : 0.8), d = 1 - r / s; o[0] = step(0, 0.35, d); o[1] = step(0, 0.9, d + 0.25 - r * 0.5); },
  streak(x, y, _r, _a, o) { const t = (y + 0.96) / 1.92, w = 0.3 * Math.pow(clamp(t), 0.8) * Math.pow(clamp(1 - t), 0.3), d = 1 - Math.abs(x) / Math.max(w, 1e-3); o[0] = t > 0 && t < 1 ? step(0, 0.5, d) : 0; o[1] = clamp(d * t * 1.5 + (noise(x * 16, y * 1.5) - 0.5) * 0.4); },
  leaf(x, y, _r, _a, o) { const t = (y + 0.9) / 1.8, w = 0.42 * Math.sin(clamp(t) * Math.PI) * (1.2 - 0.5 * t), d = w - Math.abs(x - Math.sin(t * 3) * 0.08); o[0] = t > 0 && t < 1 ? step(0, 0.07, d) : 0; o[1] = Math.abs(x) < 0.035 ? 0.1 : x < 0 ? 0.85 : 0.4; },
  flake(_x, _y, r, a, o) { const f = ((a / TAU) * 6 + 6.5) % 1 - 0.5, side = Math.abs(f) * (TAU / 6) * r, arm = 0.075 * (1.15 - r), twig = Math.abs(Math.abs(side) - Math.max(0, r - 0.45) * 0.55 * (((r * 4) % 1) > 0.35 ? 1 : 9)), d = Math.max(arm - side, r > 0.45 ? 0.045 - twig : -1, 0.2 - r); o[0] = r < 0.95 ? step(-0.01, 0.045, d) : 0; o[1] = clamp(1.1 - r * 0.8); },
  drop(x, y, _r, _a, o) { const t = (y + 0.85) / 1.7, w = 0.5 * Math.sqrt(clamp(t * 2.6)) * Math.pow(clamp(1 - t), 0.75) * 1.25, d = w - Math.abs(x); o[0] = t > 0 && t < 1 ? step(0, 0.1, d) : 0; o[1] = Math.hypot(x + 0.14, y + 0.2) < 0.15 ? 1 : clamp(0.55 - y * 0.35 - x * 0.4); },
  bubble(x, y, r, a, o) { const rim = 1 - Math.abs(r - 0.78) / (0.13 + 0.05 * Math.cos(a - 2.2)); o[0] = Math.max(step(0, 0.5, rim), r < 0.8 ? 0.2 : 0, step(0.17, 0.1, Math.hypot(x + 0.3, y - 0.34))); o[1] = clamp(0.35 + rim * 0.4 + step(0.2, 0.1, Math.hypot(x + 0.3, y - 0.34))); },
  arc(x, y, _r, _a, o) { const r1 = Math.hypot(x, y + 0.25), r2 = Math.hypot(x, y + 0.62), d = Math.min(0.92 - r1, r2 - 1.02); o[0] = step(0, 0.13, d); o[1] = clamp((r1 - 0.45) * 2 + (noise(x * 3, r1 * 18) - 0.5) * 0.5); },
  feather(x, y, _r, _a, o) { const t = (y + 0.92) / 1.84, c = x - Math.sin(t * 2.6) * 0.14, w = 0.3 * Math.pow(Math.sin(clamp(t * 0.92 + 0.08) * Math.PI), 0.6), notch = Math.max(0, noise(t * 9 - Math.abs(c) * 5, c > 0 ? 3 : 9) - 0.68) * 0.6; o[0] = t > 0 && t < 1 ? Math.max(step(0, 0.06, w - Math.abs(c) - notch), step(0.03, 0.01, Math.abs(c))) : 0; o[1] = Math.abs(c) < 0.025 ? 0.15 : clamp(0.9 - Math.abs(c) * 1.4 - (t > 0.75 ? 0.45 : 0)); },
  five(_x, _y, r, a, o) { const f = Math.abs((((a - Math.PI / 2) / TAU) * 5 + 5.5) % 1 - 0.5) * 2, d = 0.86 - 0.42 * f - r; o[0] = step(0, 0.1, d); o[1] = clamp(0.3 + d * 1.6 + ((((a / TAU) * 10 + 20) % 2) < 1 ? 0.25 : 0)); },
  mote(_x, _y, r, _a, o) { const core = step(0.5, 0.12, r), halo = Math.pow(clamp(1 - r), 1.8) * 0.7; o[0] = Math.max(core, halo); o[1] = clamp(core * 1.1 + 0.1); },

  // ring edge 0.92: drawing size equals the radius, margin for a ragged edge
  ring(x, y, r, a, o) { const w = 0.07 + rough(a, 0, 2.6, 5) * 0.045, d = 1 - Math.abs(r - (0.9 - w * 0.5)) / Math.max(w, 0.022); o[0] = Math.max(step(0, 0.45, d) * step(0.16, 0.42, noise(a * 3 + 40, r * 26) + 0.25), r < 0.9 ? Math.pow(r / 0.9, 6) * 0.26 : 0); o[1] = clamp((r - 0.72) * 4.2 + (noise(x * 4, y * 4) - 0.5) * 0.5); },
  scorch(x, y, r, a, o) { const e = 0.62 + rough(a, 0, 3.4, 11) * 0.24; o[0] = step(0, 0.4, 1 - r / e) * (0.65 + 0.35 * fbm(x * 5, y * 5)) + (noise(x * 11, y * 11) > 0.8 && r < 0.85 ? 0.35 : 0); o[1] = clamp(fbm(x * 6 + 3, y * 6) * 1.3 - 0.35 + r * 0.3); },
  crack(x, y, r, _a, o) {
    let d = 0;
    for (let i = 0; i < 9; i++) {
      const dir = (i + hash(i, 3) * 0.6) * (TAU / 9), c = Math.cos(dir), s = Math.sin(dir), along = x * c + y * s, len = 0.5 + hash(i, 5) * 0.44;
      if (along <= 0.02 || along > len) continue;
      const off = -x * s + y * c + Math.sin(along * 17 + i * 2) * 0.028 + (noise(along * 8, i * 5) - 0.5) * 0.14 * along, w = 0.045 * (1 - along / len) + 0.006;
      d = Math.max(d, step(0, 0.7, 1 - Math.abs(off) / w));
      const fork = Math.abs(off - (along - len * 0.5) * (hash(i, 7) > 0.5 ? 0.55 : -0.55));
      if (along > len * 0.5) d = Math.max(d, step(0, 0.7, 1 - fork / (w * 0.6)));
    }
    o[0] = Math.max(d, step(0.2, 0.08, r + noise(x * 12, y * 12) * 0.08)); o[1] = clamp(1.1 - r * 1.3);
  },
  splash(x, y, r, a, o) { const k = 0.42 + 0.42 * Math.pow(noise(Math.cos(a) * 3.3 + 9, Math.sin(a) * 3.3 + 9), 1.4) + (hash(Math.floor((a / TAU) * 17 + 17), 2) > 0.62 ? 0.12 : 0), d = 1 - r / k; o[0] = Math.max(step(0, 0.16, d), noise(x * 9 + 5, y * 9) > 0.79 && r < 0.92 ? 0.9 : 0); o[1] = clamp(0.4 + (y - x) * 0.35 + (d < 0.22 ? 0.4 : 0) + (noise(x * 5, y * 5) - 0.5) * 0.3); },
  burst(_x, _y, r, a, o) { const n = 13, i = Math.floor((a / TAU) * n + n), f = Math.abs((((a / TAU) * n + n) % 1) - 0.5) * 2, len = 0.5 + 0.44 * hash(i % n, 21), w = 0.75 * (1 - r / len), d = r < len ? w - f + step(0.35, 0, r) * 0.8 : -1; o[0] = step(0, 0.25, d) * step(0, 0.14, r + 0.05); o[1] = clamp(1.25 - r * 1.35); },
  medal(_x, _y, r, a, o) {
    // circle of light: two thin rims and the lantern's petals
    const line = (at: number, w: number): number => step(w, w * 0.4, Math.abs(r - at)), p = Math.abs((((a / TAU) * 12 + 12) % 1) - 0.5) * 2, petal = step(0, 0.14, 0.16 * (1 - p * p) - Math.abs(r - 0.68)), dots = step(0.05, 0.02, Math.hypot((p - 1) * 0.2, r - 0.45));
    o[0] = Math.max(line(0.93, 0.028), line(0.84, 0.014), petal * 0.85, dots, line(0.3, 0.02) * 0.7, Math.pow(clamp(1 - r), 1.6) * 0.5); o[1] = clamp(0.95 - petal * 0.4 - Math.abs(r - 0.6) * 0.6);
  },
  pool(x, y, r, a, o) { const d = clamp(1 - r / (0.96 + rough(a, 0, 2, 2) * 0.04)); o[0] = d * (1.7 - 0.7 * d) * (0.8 + 0.4 * (fbm(x * 3, y * 3) - 0.3)); o[1] = d; },
  frost(x, y, r, a, o) { const n = 9, i = Math.floor((a / TAU) * n + n) % n, f = ((((a / TAU) * n + n) % 1) - 0.5) * (TAU / n) * r, len = 0.62 + 0.32 * hash(i, 8), barb = Math.abs(Math.abs(f) - ((r * 6) % 1) * 0.13), d = r < len ? Math.max(0.03 * (1.2 - r / len) - Math.abs(f), 0.018 - barb - (Math.abs(f) > 0.15 * (1 - r / len) + 0.02 ? 1 : 0)) : -1; o[0] = Math.max(step(-0.004, 0.012, d), step(0.9, 0.2, r + fbm(x * 4, y * 4) * 0.5) * 0.45); o[1] = clamp(0.95 - r * 0.6 + (noise(x * 9, y * 9) - 0.5) * 0.4); },
  claw(x, y, _r, _a, o) { let d = 0, tone = 0; for (const k of [-0.42, 0, 0.42]) { const t = (y + 0.85) / 1.7, c = x - k - Math.sin(t * 2.4) * 0.16, w = 0.11 * Math.pow(Math.sin(clamp(t) * Math.PI), 0.7), v = t > 0 && t < 1 ? step(0, 0.5, 1 - Math.abs(c) / Math.max(w, 1e-3)) : 0; if (v > d) { d = v; tone = 1 - Math.abs(c) / Math.max(w, 1e-3); } } o[0] = d; o[1] = tone; },
  puddle(x, y, r, a, o) { const e = 0.84 + rough(a, 0, 1.7, 21) * 0.13, d = 1 - r / e; o[0] = step(0, 0.09, d); o[1] = clamp((d < 0.12 ? 0.75 : 0.2) + (step(0.62, 0.7, noise(x * 3 + 2, y * 5)) + (y - x) * 0.2) * 0.5); },
  swirl(_x, _y, r, a, o) { const s = Math.abs((((a / TAU) * 3 + r * 1.5 + 9) % 1) - 0.5) * 2, w = 0.62 * step(1, 0.7, r) * step(0.05, 0.4, r); o[0] = step(0, 0.35, w - s); o[1] = clamp(1 - s * 1.4 + (0.5 - r) * 0.4); },
  wave(x, y, r, a, o) { const d = r < 0.95 && r > 0.55 && Math.abs(a - Math.PI / 2) < 1 ? (1 - Math.abs(a - Math.PI / 2)) * 0.6 : 0, w = 1 - Math.abs(r - 0.78 - 0.06 * Math.cos((a - Math.PI / 2) * 3)) / (0.17 * d + 0.001); o[0] = d > 0 ? step(0, 0.4, w) : 0; o[1] = clamp((r - 0.66) * 4 + (noise(x * 4, y * 10) - 0.5) * 0.6); },
};

export const cellOf = (i: number): { x: number; y: number; size: number } =>
  i < SMALL.length ? { x: (i % 8) * 128, y: Math.floor(i / 8) * 128, size: 128 } : { x: ((i - SMALL.length) % 4) * 256, y: 256 + Math.floor((i - SMALL.length) / 4) * 256, size: 256 };

export function paintAtlas(): Uint8Array {
  const data = new Uint8Array(ATLAS * ATLAS * 4), o: [number, number] = [0, 0];
  SHAPES.forEach((name, i) => {
    const { x: cx, y: cy, size } = cellOf(i), paint = PAINT[name], half = size / 2, pad = size / 32;
    for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
      const x = (px + 0.5 - half) / (half - pad), y = (py + 0.5 - half) / (half - pad), at = ((cy + py) * ATLAS + cx + px) * 4;
      o[0] = o[1] = 0;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) paint(x, y, Math.hypot(x, y), Math.atan2(y, x), o);
      data[at] = clamp(o[0]) * 255;
      data[at + 1] = clamp(o[1]) * 255;
      data[at + 2] = clamp((fbm(x * 4 + i * 7, y * 4) - 0.2) * 1.6) * 255;
      data[at + 3] = 255;
    }
  });
  return data;
}

export const GRAIN = 128;
/** Tile: clouds, cells, strokes along x, large blotches. */
export function paintGrain(): Uint8Array {
  const data = new Uint8Array(GRAIN * GRAIN * 4), cells = 8;
  for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) {
    const u = x / GRAIN, v = y / GRAIN, at = (y * GRAIN + x) * 4;
    let near = 9;
    const cx = Math.floor(u * cells), cy = Math.floor(v * cells);
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const gx = (cx + i + cells) % cells, gy = (cy + j + cells) % cells; near = Math.min(near, Math.hypot(cx + i + hash(gx, gy) - u * cells, cy + j + hash(gx + 50, gy) - v * cells)); }
    data[at] = clamp((fbm(u * 8, v * 8, 8) - 0.2) * 1.6) * 255;
    data[at + 1] = clamp(near) * 255;
    data[at + 2] = clamp(noise(u * 4, v * 32, 32) * 0.6 + noise(u * 8 + 3, v * 64, 64) * 0.4) * 255;
    data[at + 3] = clamp((noise(u * 4, v * 4, 4) - 0.15) * 1.4) * 255;
  }
  return data;
}

/** Number glyphs and share of line space. Letters for "K", "M", "B" are smaller than digits. */
export const GLYPHS = '0123456789+!,.тысмлнрдKMB';
export const ADVANCE = [...GLYPHS].map((c) => ('0' <= c && c <= '9' ? 0.68 : c === '+' ? 0.7 : c === '!' ? 0.4 : c === ',' || c === '.' ? 0.32 : c === 'ы' || c === 'м' || c === 'M' ? 0.6 : 0.48));
