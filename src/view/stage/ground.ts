// Земля уровня: сетка по плану карты. Высоты общие с теми, по которым ходят, поэтому ноги не тонут и не висят.
import { UNIT, type Group } from '../render/model.ts';
import type { Shores } from '../world/shores.ts';
import { FAR, hash, noise, STEP, type Plan } from './plan.ts';
import type { PlaceLook } from './types.ts';

/** Сторона плитки, клеток; растяжение: точки плитки лежат в ±8 м модели. */
const TILE = 48, SCALE = 2;
const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

type Patch = { kind: string; x: number; z: number; hw: number; hd: number; face: number };
/** Сколько до края прямоугольника изнутри, снаружи меньше нуля. */
const within = (g: Patch, x: number, z: number): number => {
  const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z;
  return Math.min(g.hw - Math.abs(dx * c + dz * s), g.hd - Math.abs(dz * c - dx * s));
};

export type Land = {
  /** Высота земли, по ней ставят вещи: у моста над пропастью это край, а не дно. walk: куда ступают ноги, на льду это лёд. */
  height: (x: number, z: number) => number; walk: (x: number, z: number) => number;
  tiles: { group: Group; at: [number, number, number]; scale: number }[];
};
export function makeLand(plan: Plan, shores: Shores, grounds: readonly Patch[], look: PlaceLook['ground'] = {}): Land {
  const { w, h, x0, z0 } = plan, hole = -(look.pit ?? 7), bumps = look.bumps ?? 0.05, high = new Float32Array(w * h), ice = grounds.some((g) => g.kind === 'ice');
  const wet = grounds.some((g) => g.kind !== 'pit' && g.kind !== 'lava' && g.kind !== 'rail'), pits = grounds.filter((g) => g.kind === 'pit' || g.kind === 'lava');
  // настил и рельсы лежат поверх пропасти: сама земля под ними уходит вниз, а доски и ноги остаются на высоте краёв
  const decks = pits.length ? grounds.filter((g) => g.kind === 'floor' || g.kind === 'rail') : [], top = decks.length ? new Float32Array(w * h) : high, stand = ice ? new Float32Array(w * h) : top;
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const x = x0 + i * STEP, z = z0 + j * STEP, out = plan.outside[k], way = look.fall && (out > 0 || plan.pit[k] < 1) ? plan.way(x, z) : 0,
      // яма посреди кровель не глубже обычной, иначе дна не видно; на вершине она сливается с обрывом
      deep = look.fall ? (out > 0 || way > 0.97 ? -look.fall(way) : Math.max(hole, -look.fall(way))) : hole, bed = wet && plan.water[k] < 6 ? shores.bed(x, z) : 0;
    const flat = smooth(0.4, 2.2, plan.road[k]) * smooth(0, 1.6, plan.water[k]) * smooth(1, 3, plan.pad[k]);
    // за краем земля холмистая: иначе видно ровный стол
    let y = bed + (noise(x * 0.35, z * 0.35, 1) + 0.6 * noise(x * 0.9, z * 0.9, 2) - 0.8) * bumps * 1.6 * flat + smooth(1, 14, out) * (noise(x * 0.09, z * 0.09, 3) * 1.6 - 0.2);
    const brim = y;
    for (const g of pits) {
      const inside = within(g, x, z);
      // край обрывается там, где кончается ходьба: раньше ноги стоящих у края висели бы в воздухе
      if (inside > 0) y = Math.min(y, deep * smooth(0, 0.9, inside + (hash(i, j, 4) - 0.6) * 0.25));
    }
    if (look.fall && out > 0) y = Math.min(y, deep * smooth(0.2, 1, out) + y * 0.6);
    high[k] = y;
    // запас в клетку: высота между точками сетки средняя, иначе край настила провисал бы
    if (top !== high) top[k] = y < brim && decks.some((g) => within(g, x, z) > -STEP) ? brim : y;
    if (ice) stand[k] = Math.max(top[k], wet && plan.water[k] < 1 ? shores.stand(x, z) : top[k]);
  }
  const wide = (look.road ?? 2) / 2, road = (k: number): number => (wide > 0 && plan.road[k] < FAR ? (plan.road[k] / wide) * 1.03 : 7.9);
  /** Край глины неровный, сама вода остаётся где была. */
  const shore = (i: number, j: number, d: number): number => (d > 0.15 && d < 4 ? Math.min(1, (d - 0.15) * 2) * (noise(i * 0.28, j * 0.28, 7) + 0.5 * noise(i * 0.7, j * 0.7, 8) - 0.6) * 1.3 : 0);
  const tiles: Land['tiles'] = [], u = 1 / (UNIT * SCALE), i16 = (v: number): number => Math.max(-32767, Math.min(32767, Math.round(v)));
  for (let J = 0; J < h - 1; J += TILE) for (let I = 0; I < w - 1; I += TILE) {
    const nx = Math.min(TILE, w - 1 - I), nz = Math.min(TILE, h - 1 - J), nv = (nx + 1) * (nz + 1), cx = x0 + (I + nx / 2) * STEP, cz = z0 + (J + nz / 2) * STEP;
    const g: Group = { position: new Int16Array(nv * 4), normal: new Int8Array(nv * 4), color: new Uint8Array(nv * 4), bake: new Uint8Array(nv * 4), paint: new Int16Array(nv * 4), index: new Uint16Array(nx * nz * 6) };
    let v = 0, q = 0, seen = false;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, v += 4) {
      const k = (J + j) * w + I + i, l = (I + i > 0 ? k - 1 : k), r = I + i < w - 1 ? k + 1 : k, a = J + j > 0 ? k - w : k, b = J + j < h - 1 ? k + w : k, sx = (high[l] - high[r]) / (2 * STEP), sz = (high[a] - high[b]) / (2 * STEP), n = 127 / Math.sqrt(sx * sx + 1 + sz * sz);
      g.position[v] = i16(((i - nx / 2) * STEP) * u); g.position[v + 1] = i16(high[k] * u); g.position[v + 2] = i16(((j - nz / 2) * STEP) * u);
      g.normal[v] = sx * n; g.normal[v + 1] = n; g.normal[v + 2] = sz * n;
      const deep = look.fall ? 0.55 * smooth(-0.5, -3, high[k]) : Math.min(1, Math.max(0, -high[k] - 0.8) / 3);
      let ao = (0.42 + 0.58 * smooth(-0.6, 1.3, plan.wall[k])) * (plan.outside[k] > 0 ? 0.75 : 1) * (1 - 0.95 * deep);
      if (look.shade) ao *= look.shade(plan.around(x0 + (I + i) * STEP, z0 + (J + j) * STEP));
      g.bake[v] = 255 * ao; g.bake[v + 1] = 255 * 0.25 * hash(I + i, J + j, 6);
      g.paint[v] = Math.min(7.9, road(k)) / UNIT; g.paint[v + 1] = Math.min(7.9, Math.max(-7.9, wet ? plan.water[k] + shore(I + i, J + j, plan.water[k]) : 7.9)) / UNIT; g.paint[v + 2] = Math.min(7.9, plan.pad[k] + 0.9) / UNIT;
      if (plan.outside[k] < plan.margin - 1) seen = true;
      if (i < nx && j < nz) { const c = v / 4, d = c + nx + 1; g.index.set([c, d, c + 1, c + 1, d, d + 1], q); q += 6; }
    }
    if (seen) tiles.push({ group: g, at: [cx, 0, cz], scale: SCALE });
  }
  return { height: (x, z) => plan.at(top, x, z), walk: (x, z) => plan.at(stand, x, z), tiles };
}
