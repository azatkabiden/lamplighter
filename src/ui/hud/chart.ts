// Рисованная карта уровня: клетки одного вида слиты в один скруглённый контур. Чертёж в метрах строится один раз на уровень, дальше только раскрашивается.
import type { GameMap, Ground } from '../../core/types.ts';
import { color } from '../kit/tokens.ts';

/** Шаг сетки, м; поле вокруг карты, узлов. */
const STEP = 0.5, EDGE = 4;
/** Пятно и рисунок внутри него: волны, штриховка, трещины. */
type Area = { shape: Path2D; marks: Path2D };
type Chart = { shallow: Area | null; deep: Area | null; pit: Area | null; lava: Area | null; ice: Area | null; rails: Path2D | null; ties: Path2D | null; walls: Path2D | null; low: Path2D | null };

/** Работа порциями: каждая остановка не дальше ROWS строк сетки от прошлой. */
type Job<T> = Generator<void, T>;
const ROWS = 8;
/** Работать не дольше ms. undefined: ещё не готово, продолжить в другом кадре. */
export function work<T>(job: Job<T>, ms = Infinity, now: () => number = () => performance.now()): T | undefined {
  const end = now() + ms;
  for (;;) { const r = job.next(); if (r.done) return r.value; if (now() >= end) return undefined; }
}

const smooth = (a: number, b: number, k: number): number => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - (h * h * k) / 4; };
/** Дрожь руки: −1…1, одна и та же на каждом открытии. */
const shake = (n: number): number => { const s = Math.sin(n * 12.9898) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };

/** Сетка узлов над картой: x0, z0 в метрах, w × h узлов. */
function makeGrid(b: GameMap['bounds']) {
  const x0 = b.x0 - EDGE * STEP, z0 = b.z0 - EDGE * STEP, w = Math.ceil((b.x1 - b.x0) / STEP) + 2 * EDGE + 1, h = Math.ceil((b.z1 - b.z0) / STEP) + 2 * EDGE + 1, spare = new Float32Array(w * h);
  /** Узлы в прямоугольнике мира, кроме самого края: контур всегда замкнут. */
  const each = (ax: number, az: number, bx: number, bz: number, f: (k: number, x: number, z: number) => void): void => {
    const i0 = Math.max(1, Math.ceil((ax - x0) / STEP)), i1 = Math.min(w - 2, Math.floor((bx - x0) / STEP)), j0 = Math.max(1, Math.ceil((az - z0) / STEP)), j1 = Math.min(h - 2, Math.floor((bz - z0) / STEP));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * w + i, x0 + i * STEP, z0 + j * STEP);
  };
  /** Сгладить: ступеньки клеток становятся берегом. */
  const blur = function* (f: Float32Array, times: number): Job<Float32Array> {
    for (let n = 0; n < times; n++) {
      for (let j = 0; j < h; j++) { if (j % ROWS === 0) yield; for (let i = 1, k = j * w + 1; i < w - 1; i++, k++) spare[k] = (f[k - 1] + f[k] + f[k + 1]) / 3; }
      for (let j = 1; j < h - 1; j++) { if (j % ROWS === 0) yield; for (let i = 1, k = j * w + 1; i < w - 1; i++, k++) f[k] = (spare[k - w] + spare[k] + spare[k + w]) / 3; }
    }
    return f;
  };
  /** Контур места, где поле не меньше level: обход по краям клеток, точка между узлами по значению. */
  const outline = function* (f: Float32Array, level: number, wobble = 0.1): Job<Path2D> {
    // край клетки: чётный номер лежит вдоль x, нечётный вдоль z; next ведёт к следующему краю, внутренность всегда слева
    const next = new Int32Array(2 * w * h).fill(-1), path = new Path2D();
    for (let j = 0; j < h - 1; j++) { if (j % ROWS === 0) yield; for (let i = 0, k = j * w; i < w - 1; i++, k++) {
      const c = (f[k] >= level ? 1 : 0) | (f[k + 1] >= level ? 2 : 0) | (f[k + w + 1] >= level ? 4 : 0) | (f[k + w] >= level ? 8 : 0);
      if (!c || c === 15) continue;
      const T = 2 * k, L = T + 1, R = T + 3, B = T + 2 * w;
      if (c === 1 || c === 5) next[L] = T;
      if (c === 2 || c === 10) next[T] = R;
      if (c === 4 || c === 5) next[R] = B;
      if (c === 8 || c === 10) next[B] = L;
      if (c === 3) next[L] = R; else if (c === 12) next[R] = L; else if (c === 6) next[T] = B; else if (c === 9) next[B] = T;
      else if (c === 7) next[L] = B; else if (c === 11) next[B] = R; else if (c === 13) next[R] = T; else if (c === 14) next[T] = L;
    } }
    const xs: number[] = [], zs: number[] = [];
    for (let start = 0; start < next.length; start++) {
      if (start % (4 * ROWS * w) === 0) yield;
      if (next[start] < 0) continue;
      xs.length = zs.length = 0;
      for (let e = start; next[e] >= 0;) {
        const k = e >> 1, across = e & 1, a = f[k], b = f[across ? k + w : k + 1], t = Math.min(1, Math.max(0, (level - a) / (b - a || 1)));
        xs.push(x0 + ((k % w) + (across ? 0 : t)) * STEP + wobble * shake(e)); zs.push(z0 + (Math.floor(k / w) + (across ? t : 0)) * STEP + wobble * shake(e + 0.5));
        const to = next[e]; next[e] = -1; e = to;
      }
      // через точку: линия плавная, а узлов вдвое меньше
      const px: number[] = [], pz: number[] = [];
      for (let i = 0; i < xs.length; i += 2) { px.push(xs[i]); pz.push(zs[i]); }
      const n = px.length;
      if (n < 3) continue;
      path.moveTo((px[n - 1] + px[0]) / 2, (pz[n - 1] + pz[0]) / 2);
      for (let i = 0; i < n; i++) { const m = (i + 1) % n; path.quadraticCurveTo(px[i], pz[i], (px[i] + px[m]) / 2, (pz[i] + pz[m]) / 2); }
      path.closePath();
    }
    return path;
  };
  const at = (f: Float32Array, x: number, z: number): number => f[Math.min(h - 1, Math.max(0, Math.round((z - z0) / STEP))) * w + Math.min(w - 1, Math.max(0, Math.round((x - x0) / STEP)))];
  return { w, h, each, blur, outline, at, field: (v = 0) => new Float32Array(w * h).fill(v) };
}

const inside = (g: Ground, x: number, z: number): boolean => { const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z; return Math.abs(dx * c + dz * s) <= g.hw + 0.01 && Math.abs(dz * c - dx * s) <= g.hd + 0.01; };

function build(map: GameMap): Chart {
  const grid = makeGrid(map.bounds), b = map.bounds;
  const stamp = (f: Float32Array, g: Ground, v: number): void => { const r = Math.hypot(g.hw, g.hd); grid.each(g.x - r, g.z - r, g.x + r, g.z + r, (k, x, z) => { if (inside(g, x, z)) f[k] = v; }); };
  /** Пятно из клеток этих видов. Мосты и острова поверх остаются сушей. */
  const area = (kinds: readonly Ground['kind'][], marks: (p: Path2D, f: Float32Array) => void): Area | null => {
    const own = map.grounds.filter((g) => kinds.includes(g.kind));
    if (!own.some((g) => g.kind === kinds[0])) return null;
    const f = grid.field(), p = new Path2D();
    for (const g of own) stamp(f, g, 1);
    for (const g of map.grounds) if (g.kind === 'floor' && g.level > -0.5) stamp(f, g, 0);
    work(grid.blur(f, 2));
    marks(p, f);
    return { shape: work(grid.outline(f, 0.47))!, marks: p };
  };
  /** Раскидать значки по пятну, не ближе к берегу, чем half. */
  const strew = (gap: number, half: number, put: (p: Path2D, x: number, z: number, n: number) => void) => (p: Path2D, f: Float32Array): void => {
    for (let j = 0, z = b.z0; z < b.z1; z += gap, j++) for (let i = 0, x = b.x0; x < b.x1; x += gap, i++) {
      const n = j * 97 + i, X = x + gap * (0.5 + 0.28 * shake(n)), Z = z + gap * (0.5 + 0.28 * shake(n + 0.3));
      if (grid.at(f, X - half, Z) > 0.8 && grid.at(f, X + half, Z) > 0.8) put(p, X, Z, n);
    }
  };
  const wave = (p: Path2D, x: number, z: number): void => { p.moveTo(x - 1.2, z); p.quadraticCurveTo(x - 0.6, z - 0.75, x, z); p.quadraticCurveTo(x + 0.6, z - 0.75, x + 1.2, z); };
  /** Косые штрихи через всю карту: их обрежет контур. */
  const hatch = (p: Path2D): void => { const tall = b.z1 - b.z0; for (let x = b.x0 - tall, n = 0; x < b.x1; x += 1.5, n++) { p.moveTo(x + 0.2 * shake(n), b.z1); p.lineTo(x + tall + 0.2 * shake(n + 0.5), b.z0); } };
  const crack = (p: Path2D, x: number, z: number, n: number): void => { const s = shake(n) > 0 ? 1 : -1; p.moveTo(x - 0.9, z + 0.6 * s); p.lineTo(x, z); p.lineTo(x + 0.9, z - 0.5 * s); };

  /** Стены по расстоянию: соседние кусты и камни слипаются в одну опушку, тонкая перегородка остаётся линией. */
  const walls = (low: boolean): Path2D | null => {
    const own = map.walls.filter((q) => q.low === low);
    if (!own.length) return null;
    const f = grid.field(3);
    for (const q of own) {
      const m = q.r + 1.6, dx = q.x2 - q.x, dz = q.z2 - q.z, l = dx * dx + dz * dz, r = Math.max(q.r, 0.45);
      grid.each(Math.min(q.x, q.x2) - m, Math.min(q.z, q.z2) - m, Math.max(q.x, q.x2) + m, Math.max(q.z, q.z2) + m, (k, x, z) => {
        const t = l ? Math.min(1, Math.max(0, ((x - q.x) * dx + (z - q.z) * dz) / l)) : 0, d = Math.hypot(x - q.x - dx * t, z - q.z - dz * t) - r;
        f[k] = smooth(f[k], d, 0.7);
      });
    }
    work(grid.blur(f, 1));
    for (let k = 0; k < f.length; k++) f[k] = -f[k];
    return work(grid.outline(f, -0.12, 0.06))!;
  };

  let rails: Path2D | null = null, ties: Path2D | null = null;
  for (const g of map.grounds) {
    if (g.kind !== 'rail') continue;
    rails ??= new Path2D(); ties ??= new Path2D();
    const long = g.hw >= g.hd, half = long ? g.hw : g.hd, wide = Math.min(0.62, (long ? g.hd : g.hw) * 0.6), a = g.face + (long ? 0 : Math.PI / 2), c = Math.cos(a), s = Math.sin(a);
    const dot = (u: number, v: number): [number, number] => [g.x + u * c - v * s, g.z + u * s + v * c];
    for (const v of [-wide, wide]) { rails.moveTo(...dot(-half, v)); rails.lineTo(...dot(half, v)); }
    for (let u = -half + 0.6; u < half; u += 1.3) { ties.moveTo(...dot(u, -wide - 0.45)); ties.lineTo(...dot(u, wide + 0.45)); }
  }
  return {
    shallow: area(['shallow', 'deep'], () => {}), deep: area(['deep'], strew(5, 1.6, wave)), pit: area(['pit'], hatch), lava: area(['lava'], strew(4.5, 1.6, wave)), ice: area(['ice'], strew(3.5, 1, crack)),
    rails, ties, walls: walls(false), low: walls(true),
  };
}

let last: { map: GameMap; chart: Chart } | null = null;
let open: { map: GameMap; count: number; path: Path2D } | null = null;
/** Открытые места одним листом со скруглёнными углами. */
export function* paperOf(map: GameMap, seen: readonly number[]): Job<Path2D> {
  const count = seen.length;
  if (open?.map === map && open.count === count) return open.path;
  const grid = makeGrid(map.bounds), f = grid.field();
  for (let n = 0; n < count; n++) { const p = map.pieces[seen[n]]; if (!p) continue; const flat = p.quarter % 2 === 0, w = (flat ? p.w : p.d) / 2, d = (flat ? p.d : p.w) / 2; grid.each(p.x - w, p.z - d, p.x + w, p.z + d, (k) => { f[k] = 1; }); yield; }
  const path = yield* grid.outline(yield* grid.blur(f, 2), 0.42, 0.08);
  open = { map, count, path };
  return path;
}

/** Толщины в точках экрана: доля метра, но не тоньше видимого. */
const fatOf = (k: number): number => Math.max(2, k * 0.42), thinOf = (k: number): number => Math.max(1.2, k * 0.24);
const liner = (c: CanvasRenderingContext2D, k: number) => (path: Path2D, ink: string, px: number, alpha = 1): void => { c.globalAlpha = alpha; c.strokeStyle = ink; c.lineWidth = px / k; c.stroke(path); c.globalAlpha = 1; };

/** Лист открытых мест, внутри него inside. Холст здесь в метрах. */
export function drawPaper(c: CanvasRenderingContext2D, paper: Path2D, k: number, inside: () => void): void {
  const line = liner(c, k), fat = fatOf(k);
  c.save();
  c.scale(k, k);
  c.lineJoin = c.lineCap = 'round';
  line(paper, color.inkSoft, fat * 5, 0.16);
  line(paper, color.ink, fat * 2.4);
  c.fillStyle = '#efd7a4'; c.fill(paper);
  c.clip(paper);
  inside();
  c.restore();
}
/** Всё, что лежит на листе, на весь уровень сразу. Холст в метрах, k точек на метр. */
function drawInk(c: CanvasRenderingContext2D, map: GameMap, k: number): void {
  if (last?.map !== map) last = { map, chart: build(map) };
  const { chart } = last, line = liner(c, k), fat = fatOf(k), thin = thinOf(k);
  const patch = (a: Area | null, fill: string, ink: string, mark: string, rim: string): void => {
    if (!a) return;
    c.fillStyle = fill; c.fill(a.shape);
    c.save(); c.clip(a.shape);
    line(a.shape, rim, fat * 3.6);
    line(a.marks, mark, thin);
    c.restore();
    line(a.shape, ink, fat);
  };
  patch(chart.shallow, '#a9cbbd', '#4f7a78', '#4f7a78', '#cfe3cf');
  patch(chart.deep, '#5f97a8', '#2c5563', '#cfe6e2', '#83b4bd');
  patch(chart.ice, '#e6f1f2', '#7fa3b4', '#8fb2c2', '#cfe2ea');
  patch(chart.lava, '#d9552c', '#6b2415', '#ffc56a', '#f08a3c');
  patch(chart.pit, '#94868c', '#2b2230', '#4a3d4c', '#63545f');
  if (chart.rails && chart.ties) { line(chart.ties, '#9c7747', fat * 1.3); line(chart.rails, color.inkSoft, thin * 1.2); }
  if (chart.low) { c.fillStyle = '#c79f66'; c.fill(chart.low); line(chart.low, color.inkSoft, thin); }
  if (chart.walls) { c.fillStyle = '#87633d'; c.fill(chart.walls); line(chart.walls, color.ink, fat); }
}
/** Весь уровень готовой картинкой: на листе её остаётся только открыть. Точка мира (x, z) попадает в (x · k, z · k). */
export function drawAll(c: CanvasRenderingContext2D, map: GameMap, k: number): void {
  c.save(); c.scale(k, k); c.lineJoin = c.lineCap = 'round'; drawInk(c, map, k); c.restore();
}
/** Рисованная карта открытых мест сразу целиком: для карты уровня. Сдвиг ставит вызвавший. */
export function drawRooms(c: CanvasRenderingContext2D, map: GameMap, seen: readonly number[], k: number): void {
  drawPaper(c, work(paperOf(map, seen))!, k, () => drawInk(c, map, k));
}
