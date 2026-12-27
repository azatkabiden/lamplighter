import type { Ground, Vec, Wall } from '../../core/types.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import { HERO } from '../rules.ts';

/** Grid passability map: each cell holds the distance to the nearest obstacle, but no more than FAR. */
export interface Raster { x0: number; z0: number; w: number; d: number; clear: Float32Array }
export const STEP = 0.5;
const FAR = 3;

export function gap(w: Wall, x: number, z: number): number {
  const dx = w.x2 - w.x, dz = w.z2 - w.z, len = dx * dx + dz * dz;
  const t = len > 0 ? Math.max(0, Math.min(1, ((x - w.x) * dx + (z - w.z) * dz) / len)) : 0;
  return hypot(x - w.x - dx * t, z - w.z - dz * t) - w.r;
}

const cellOf = (at: number, from: number, size: number): number => Math.max(0, Math.min(size - 1, Math.floor((at - from) / STEP)));

/** Cells of deep water, chasm and lava. A rectangle later in the list lies on top. */
export function drowned({ x0, z0, w, d }: Omit<Raster, 'clear'>, grounds: readonly Ground[], water = 0): Uint8Array {
  const bad = new Uint8Array(w * d);
  for (const g of grounds) {
    const c = cos(g.face), n = sin(g.face), r = hypot(g.hw, g.hd), dry = g.kind !== 'deep' && g.kind !== 'pit' && g.kind !== 'lava' && water - g.level <= 1;
    for (let j = cellOf(g.z - r, z0, d); j <= cellOf(g.z + r, z0, d); j++) for (let i = cellOf(g.x - r, x0, w); i <= cellOf(g.x + r, x0, w); i++) {
      const dx = x0 + (i + 0.5) * STEP - g.x, dz = z0 + (j + 0.5) * STEP - g.z;
      if (Math.abs(dx * c + dz * n) <= g.hw && Math.abs(dz * c - dx * n) <= g.hd) bad[j * w + i] = dry ? 0 : 1;
    }
  }
  return bad;
}

/** base is a ready grid of the same frame: obstacles are added to it. */
export function raster(box: { x0: number; z0: number; x1: number; z1: number }, walls: readonly Wall[], grounds: readonly Ground[], water = 0, base?: Raster): Raster {
  const { x0, z0 } = box, w = Math.floor((box.x1 - x0) / STEP), d = Math.floor((box.z1 - z0) / STEP);
  const clear = base ? base.clear.slice() : new Float32Array(w * d).fill(FAR);
  const stamp = (wall: Wall): void => {
    const m = wall.r + FAR;
    const to = cellOf(Math.max(wall.x, wall.x2) + m, x0, w), end = cellOf(Math.max(wall.z, wall.z2) + m, z0, d);
    for (let j = cellOf(Math.min(wall.z, wall.z2) - m, z0, d); j <= end; j++) for (let i = cellOf(Math.min(wall.x, wall.x2) - m, x0, w); i <= to; i++) {
      const g = gap(wall, x0 + (i + 0.5) * STEP, z0 + (j + 0.5) * STEP);
      if (g < clear[j * w + i]) clear[j * w + i] = g;
    }
  };
  for (const it of walls) stamp(it);
  if (grounds.some((g) => g.kind === 'deep' || g.kind === 'pit' || g.kind === 'lava' || g.level < water - 1)) {
    const bad = drowned({ x0, z0, w, d }, grounds, water);
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (!bad[k]) continue;
      const inner = i > 0 && i < w - 1 && j > 0 && j < d - 1 && bad[k - 1] && bad[k + 1] && bad[k - w] && bad[k + w];
      if (inner) { clear[k] = -1; continue; }
      const x = x0 + (i + 0.5) * STEP, z = z0 + (j + 0.5) * STEP;
      stamp({ x, z, x2: x, z2: z, r: STEP / 2, low: false });
    }
  }
  return { x0, z0, w, d, clear };
}

export const indexOf = (r: Raster, x: number, z: number): number => cellOf(z, r.z0, r.d) * r.w + cellOf(x, r.x0, r.w);
export const pointOf = (r: Raster, k: number): Vec => ({ x: r.x0 + ((k % r.w) + 0.5) * STEP, z: r.z0 + (Math.floor(k / r.w) + 0.5) * STEP });

/** Path from cells from over spots with margin min: tenths of a meter, −1 — unreachable. */
export function flood(r: Raster, min: number, from: Iterable<number>): Int32Array {
  const { w, d, clear } = r, size = w * d, dist = new Int32Array(size).fill(-1);
  // A step costs 5 or 7, so eight circular queues are enough.
  const ring: number[][] = [[], [], [], [], [], [], [], []], near = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
  let left = 0;
  for (const k of from) if (clear[k] >= min && dist[k] < 0) { dist[k] = 0; ring[0].push(k); left++; }
  for (let at = 0; left > 0; at++) {
    const list = ring[at & 7], side = ring[(at + 5) & 7], slant = ring[(at + 7) & 7];
    for (let q = 0; q < list.length; q++) {
      const k = list[q];
      left--;
      if (dist[k] !== at) continue;
      const i = k % w, edge = i === 0 || i === w - 1;
      for (let e = 0; e < 8; e++) {
        const n = k + near[e], to = at + (e < 4 ? 5 : 7);
        if (n < 0 || n >= size || clear[n] < min || (dist[n] >= 0 && dist[n] <= to)) continue;
        if (edge && Math.abs((n % w) - i) > 1) continue;
        dist[n] = to;
        (e < 4 ? side : slant).push(n);
        left++;
      }
    }
    list.length = 0;
  }
  return dist;
}

/** Cells of the shortest path from to back to the source. */
export function trace(r: Raster, dist: Int32Array, to: number): number[] {
  if (dist[to] < 0) return [];
  const out = [to];
  for (let k = to; dist[k] > 0;) {
    const i = k % r.w;
    let best = k;
    for (const n of [k - 1, k + 1, k - r.w, k + r.w, k - r.w - 1, k - r.w + 1, k + r.w - 1, k + r.w + 1]) {
      if (n >= 0 && n < dist.length && Math.abs((n % r.w) - i) <= 1 && dist[n] >= 0 && dist[n] < dist[best]) best = n;
    }
    if (best === k) break;
    out.push(k = best);
  }
  return out.reverse();
}

/** Cells of all shortest paths at once: from the source gone to the source left. On a glade there are many, and they do not depend on rotation. */
export function ways(gone: Int32Array, left: Int32Array, from: readonly number[]): number[] {
  const out: number[] = [], total = from.reduce((m, k) => (left[k] >= 0 && left[k] < m ? left[k] : m), 1e9);
  if (total < 1e9) for (let k = 0; k < gone.length; k++) if (gone[k] >= 0 && gone[k] + left[k] === total) out.push(k);
  return out;
}

/** Cell nearest the point where circle min fits and dist reached. −1 — none within reach meters. */
export function snap(r: Raster, x: number, z: number, min: number, reach: number, dist?: Int32Array): number {
  const { clear, w } = r, ci = cellOf(x, r.x0, w), cj = cellOf(z, r.z0, r.d), most = Math.floor(reach / STEP) + 1;
  let best = -1, far = reach * reach;
  // In rings from the point: beyond the found one there is no need to look.
  for (let ring = 0; ring <= most; ring++) {
    if (best >= 0 && ring > 1 && (ring - 1) * (ring - 1) * STEP * STEP > far) break;
    for (let j = Math.max(0, cj - ring); j <= Math.min(r.d - 1, cj + ring); j++) {
      const step = j === cj - ring || j === cj + ring || ring === 0 ? 1 : ring * 2;
      for (let i = ci - ring; i <= ci + ring; i += step) {
        if (i < 0 || i >= w) continue;
        const k = j * w + i;
        if (clear[k] < min || (dist && dist[k] < 0)) continue;
        const dx = r.x0 + (i + 0.5) * STEP - x, dz = r.z0 + (j + 0.5) * STEP - z, q = dx * dx + dz * dz;
        if (q < far || (q === far && k > best)) { far = q; best = k; }
      }
    }
  }
  return best;
}

/** Like snap, but all equally near cells: a point may be on a cell seam, and picking one would depend on rotation. */
export function snapAll(r: Raster, x: number, z: number, min: number, reach: number, dist?: Int32Array): number[] {
  const k = snap(r, x, z, min, reach, dist);
  if (k < 0) return [];
  const p = pointOf(r, k), far = hypot(p.x - x, p.z - z) + 0.01, out: number[] = [];
  for (let j = cellOf(z - far, r.z0, r.d); j <= cellOf(z + far, r.z0, r.d); j++) for (let i = cellOf(x - far, r.x0, r.w); i <= cellOf(x + far, r.x0, r.w); i++) {
    const n = j * r.w + i, q = pointOf(r, n);
    if (hypot(q.x - x, q.z - z) <= far && r.clear[n] >= min && (!dist || dist[n] >= 0)) out.push(n);
  }
  return out;
}

/** Whether the segment is visible whole: at least slack from obstacles everywhere. */
export function visible(r: Raster, a: Vec, b: Vec, slack = 0): boolean {
  const n = Math.max(1, Math.floor(hypot(b.x - a.x, b.z - a.z) / STEP));
  for (let i = 0; i <= n; i++) if (r.clear[indexOf(r, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)] < slack) return false;
  return true;
}

/** Slits: spots where the hero passes through but a circle of width wide does not. One point per slit. */
export function slits(r: Raster, wide: number, hero: number, main: Int32Array): Vec[] {
  const { w, d, clear } = r, near = new Uint8Array(w * d), span = wide - hero + 0.35, cells = Math.floor(span / STEP) + 1;
  for (let k = 0; k < near.length; k++) {
    if (main[k] < 0) continue;
    const i = k % w, j = (k - i) / w;
    // Inside a wide spot neighbors are marked anyway.
    if (i > 0 && i < w - 1 && j > 0 && j < d - 1 && main[k - 1] >= 0 && main[k + 1] >= 0 && main[k - w] >= 0 && main[k + w] >= 0) { near[k] = 1; continue; }
    for (let v = -cells; v <= cells; v++) for (let u = -cells; u <= cells; u++) {
      if (i + u >= 0 && i + u < w && j + v >= 0 && j + v < d && hypot(u, v) * STEP <= span) near[k + v * w + u] = 1;
    }
  }
  return pockets(r, (k) => clear[k] >= hero && !near[k], (k) => clear[k] >= hero && near[k] === 1)
    .filter((p) => p.mouths > 1).map((p) => pointOf(r, p.cells[Math.floor(p.cells.length / 2)]));
}

/** Connected areas of inside and how many separate entrances from outside each has. */
export function pockets(r: Raster, inside: (k: number) => boolean, outside: (k: number) => boolean): { cells: number[]; mouths: number }[] {
  const { w, d } = r, seen = new Uint8Array(w * d), out: { cells: number[]; mouths: number }[] = [];
  const around = (k: number, each: (n: number) => void): void => {
    const i = k % w;
    for (let v = -w; v <= w; v += w) for (let u = -1; u <= 1; u++) if ((u || v) && i + u >= 0 && i + u < w && k + u + v >= 0 && k + u + v < seen.length) each(k + u + v);
  };
  for (let k = 0; k < seen.length; k++) {
    if (seen[k] || !inside(k)) continue;
    const touch = new Set<number>(), cells = [k];
    seen[k] = 1;
    for (const c of cells) around(c, (n) => { if (inside(n)) { if (!seen[n]) { seen[n] = 1; cells.push(n); } } else if (outside(n)) touch.add(n); });
    let mouths = 0;
    while (touch.size) {
      mouths++;
      const wave = [touch.values().next().value!];
      touch.delete(wave[0]);
      for (const c of wave) around(c, (n) => { if (touch.delete(n)) wave.push(n); });
    }
    out.push({ cells, mouths });
  }
  return out;
}

/** Probe the slit by points, FINE per cell side, and with a circle slightly smaller than the hero, so it is not missed between points. */
const FINE = 5, THIN = HERO.radius - 0.05;
/**
 * Pockets: the hero squeezes in but the path grid sees no road, and foes cannot get there. open — cell passable for paths, from — road cells.
 * A dead spot behind a wall is not a pocket. One point per pocket.
 */
export function nooks(r: Raster, open: (k: number) => boolean, from: readonly number[], walls: readonly Wall[], bad: Uint8Array): Vec[] {
  const area = new Int8Array(r.w * r.d), out: Vec[] = [];
  /** As in pathfinding: only four directions. */
  const fill = (start: readonly number[], mark: number): number[] => {
    const list = start.filter((k) => open(k) && !area[k]);
    for (const k of list) area[k] = mark;
    for (const k of list) for (const n of [k % r.w ? k - 1 : -1, (k + 1) % r.w ? k + 1 : -1, k - r.w, k + r.w]) if (n >= 0 && n < area.length && !area[n] && open(n)) { area[n] = mark; list.push(n); }
    return list;
  };
  const cols = r.w * FINE, seen = new Uint8Array(r.w * r.d * FINE * FINE), close = new Map<number, Wall[]>();
  /** Whether a point in cell at is free for the hero. */
  const free = (at: number, i: number, j: number): boolean => {
    if (bad[at]) return false;
    let list = close.get(at);
    if (!list) { const p = pointOf(r, at); close.set(at, list = walls.filter((w) => gap(w, p.x, p.z) < THIN + STEP)); }
    const x = r.x0 + ((i + 0.5) * STEP) / FINE, z = r.z0 + ((j + 0.5) * STEP) / FINE;
    return list.every((w) => gap(w, x, z) >= THIN);
  };
  /** Whether there is a way from cells cells to the road through cells closed to paths. */
  const leads = (cells: readonly number[]): boolean => {
    const list: number[] = [];
    let found = false;
    const step = (i: number, j: number): void => {
      if (i < 0 || j < 0 || i >= cols || j >= r.d * FINE || seen[j * cols + i]) return;
      const at = Math.floor(j / FINE) * r.w + Math.floor(i / FINE);
      if (area[at] === 2) return;
      seen[j * cols + i] = 1;
      if (!free(at, i, j)) return;
      if (area[at] === 1) found = true; else list.push(j * cols + i);
    };
    for (const k of cells) {
      const i = (k % r.w) * FINE, j = Math.floor(k / r.w) * FINE;
      for (let n = 0; n < FINE; n++) { step(i - 1, j + n); step(i + FINE, j + n); step(i + n, j - 1); step(i + n, j + FINE); }
    }
    for (const c of list) { if (found) break; const i = c % cols, j = Math.floor(c / cols); step(i - 1, j); step(i + 1, j); step(i, j - 1); step(i, j + 1); }
    return found;
  };
  fill(from, 1);
  for (let k = 0; k < area.length; k++) if (!area[k] && open(k)) { seen.fill(0); if (leads(fill([k], 2))) out.push(pointOf(r, k)); }
  return out;
}
