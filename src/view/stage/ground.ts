// Level ground: mesh by map plan. Heights are shared with the walked ones, so feet don't sink or hover.
import { UNIT, type Group } from '../render/model.ts';
import type { Shores } from '../world/shores.ts';
import { FAR, hash, noise, STEP, type Plan } from './plan.ts';
import type { PlaceLook } from './types.ts';

/** Tile side and face strips, cells; stretch: tile points lie within the model's ±8 m. */
const TILE = 48, SCALE = 2, BAND = 6;
const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

type Patch = { kind: string; x: number; z: number; hw: number; hd: number; face: number };
/** Distance to the rectangle edge from inside, below zero outside. */
const within = (g: Patch, x: number, z: number): number => {
  const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z;
  return Math.min(g.hw - Math.abs(dx * c + dz * s), g.hd - Math.abs(dz * c - dx * s));
};

/** Chasm outline blur, m: bigger means rounder corners. */
const BLUR = 1;
const step = (t: number): number => Math.tanh((1.2 * t) / BLUR);
/** Distance to the ragged chasm edge from inside, m. Chasm is cut into strips, so the edge is searched across all: no snow at joints. */
function ragged(pits: readonly Patch[], x: number, z: number, rag: number): number {
  let sum = 0, near = -9;
  for (const g of pits) {
    const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z, u = dx * c + dz * s, v = dz * c - dx * s, a = g.hw - Math.abs(u), b = g.hd - Math.abs(v);
    if (Math.min(a, b) < -5) continue;
    near = Math.max(near, Math.min(a, b));
    sum += ((step(u + g.hw) - step(u - g.hw)) * (step(v + g.hd) - step(v - g.hd))) / 4;
  }
  if (near < -4) return -9;
  // at a straight edge it's exactly the distance to it; where one walks the chasm isn't drawn
  const far = (BLUR / 1.2) * Math.atanh(Math.max(-0.9999, Math.min(0.9999, 2 * sum - 1)));
  // edge goes inward barely past rag, map steps smoothed: at the cliff there's always snow underfoot
  return Math.min(near < 0 ? near : 9, far - 0.2) - rag * (smooth(0.3, 0.7, noise(x * 0.55, z * 0.55, 11)) * 0.7 + 0.3 * noise(x * 1.7, z * 1.7, 12));
}

export type Land = {
  /** Ground height, things are placed by it: at a bridge over a chasm it's the edge, not the bottom. walk: where feet step, on ice it's ice. */
  height: (x: number, z: number) => number; walk: (x: number, z: number) => number;
  tiles: { group: Group; at: [number, number, number]; scale: number }[];
};
export function makeLand(plan: Plan, shores: Shores, grounds: readonly Patch[], look: PlaceLook['ground'] = {}, centre?: { x: number; z: number }): Land {
  const { w, h, x0, z0 } = plan, hole = -(look.pit ?? 7), bumps = look.bumps ?? 0.05, high = new Float32Array(w * h), ice = grounds.some((g) => g.kind === 'ice');
  const wet = grounds.some((g) => g.kind !== 'pit' && g.kind !== 'lava' && g.kind !== 'rail'), pits = grounds.filter((g) => g.kind === 'pit' || g.kind === 'lava');
  // deck and rails lie over the chasm: the ground under them goes down, planks and feet stay at edge height
  const decks = pits.length ? grounds.filter((g) => g.kind === 'floor' || g.kind === 'rail') : [], top = decks.length ? new Float32Array(w * h) : high, stand = ice ? new Float32Array(w * h) : top;
  const rag = pits.length ? look.ragged ?? 0 : 0, rim = rag ? new Float32Array(w * h).fill(-9) : null;
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const x = x0 + i * STEP, z = z0 + j * STEP, out = plan.outside[k], away = look.round && centre ? Math.hypot(x - centre.x, z - centre.z) - look.round : -1, near = away > 0 && (plan.pit[k] < 2.1 || plan.road[k] > 5), way = look.fall && (out > 0 || near || plan.pit[k] < 1) ? plan.way(x, z) : 0,
      // a pit among roofs is no deeper than usual, or the bottom is invisible; at the top it merges with the cliff
      deep = look.fall ? (out > 0 || way > 0.97 ? -look.fall(way) : Math.max(hole, -look.fall(way))) : hole, bed = wet && plan.water[k] < 6 ? shores.bed(x, z) : 0;
    const flat = smooth(0.4, 2.2, plan.road[k]) * smooth(0, 1.6, plan.water[k]) * smooth(1, 3, plan.pad[k]);
    // past the edge the ground is hilly: otherwise a flat table shows
    let y = bed + (noise(x * 0.35, z * 0.35, 1) + 0.6 * noise(x * 0.9, z * 0.9, 2) - 0.8) * bumps * 1.6 * flat + smooth(1, 14, out) * (noise(x * 0.09, z * 0.09, 3) * 1.6 - 0.2);
    const brim = y;
    let lip = -9;
    if (rag) {
      // under a wall across a chasm a ridge remains: stones stand on it, not on the bottom
      lip = Math.min(ragged(pits, x, z, rag), plan.wall[k] - 0.1);
      // first a sheer chip, below the wall steeper or gentler
      if (lip > 0) y = Math.min(y, Math.max(deep, -2.4 * smooth(0, 0.6, lip) + (deep + 2.4) * smooth(0.2, 0.9 + 1.1 * smooth(0.35, 0.8, noise(x * 0.42, z * 0.42, 13)), lip)));
    } else for (const g of pits) {
      const inside = within(g, x, z);
      // edge drops where walking ends: earlier, feet of those at the edge would hang in air
      if (inside > 0) y = Math.min(y, deep * smooth(0, 0.9, inside + (hash(i, j, 4) - 0.6) * 0.25));
    }
    // chasm is cut into strips, but the hall edge is round: fill up to the arc. Neighbor chunks are kept by way, the entrance by road
    if (near && away < 12 && way > 0.97) y = Math.min(y, deep * smooth(0, 0.2, away));
    // snow rim along the edge; none on the road or by the deck: people walk there and planks lie
    if (rag && lip > -1.1 && lip <= 0) y += 0.2 * smooth(-1.1, -0.15, lip) * smooth(0.3, 0.7, noise(x * 0.5, z * 0.5, 14)) * smooth(0.8, 2, plan.road[k]) * (decks.some((g) => within(g, x, z) > -1.2) ? 0 : 1);
    if (rim) rim[k] = lip;
    if (look.fall && out > 0) y = Math.min(y, deep * smooth(0.2, 1, out) + y * 0.6);
    high[k] = y;
    // a cell of margin: height between grid points is averaged, or the deck edge would sag
    if (top !== high) top[k] = y < brim && decks.some((g) => within(g, x, z) > -STEP) ? brim : y;
    if (ice) stand[k] = Math.max(top[k], wet && plan.water[k] < 1 ? shores.stand(x, z) : top[k]);
  }
  const wide = (look.road ?? 2) / 2, road = (k: number): number => (wide > 0 && plan.road[k] < FAR ? (plan.road[k] / wide) * 1.03 : 7.9);
  /** Clay edge is uneven, the water itself stays put. */
  const shore = (i: number, j: number, d: number): number => (d > 0.15 && d < 4 ? Math.min(1, (d - 0.15) * 2) * (noise(i * 0.28, j * 0.28, 7) + 0.5 * noise(i * 0.7, j * 0.7, 8) - 0.6) * 1.3 : 0);
  /** Distance to water, m: the ground is painted stone by this. At a ragged edge snow reaches the very edge, stone starts from the chip. */
  const wetAt = (i: number, j: number, k: number): number => (rim && rim[k] > -4 && plan.pit[k] <= plan.water[k] + 0.05 ? 1.25 - 2.4 * Math.max(-2, rim[k] - 0.12) : plan.water[k] + shore(i, j, plan.water[k]));
  const tiles: Land['tiles'] = [], u = 1 / (UNIT * SCALE), i16 = (v: number): number => Math.max(-32767, Math.min(32767, Math.round(v)));
  for (let J = 0; J < h - 1; J += TILE) for (let I = 0; I < w - 1; I += TILE) {
    const nx = Math.min(TILE, w - 1 - I), nz = Math.min(TILE, h - 1 - J), nv = (nx + 1) * (nz + 1), cx = x0 + (I + nx / 2) * STEP, cz = z0 + (J + nz / 2) * STEP;
    const g: Group = { position: new Int16Array(nv * 4), normal: new Int8Array(nv * 4), color: new Uint8Array(nv * 4), bake: new Uint8Array(nv * 4), paint: new Int16Array(nv * 4), index: new Uint16Array(nx * nz * 6) };
    let v = 0, seen = false;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, v += 4) {
      const k = (J + j) * w + I + i, l = (I + i > 0 ? k - 1 : k), r = I + i < w - 1 ? k + 1 : k, a = J + j > 0 ? k - w : k, b = J + j < h - 1 ? k + w : k, sx = (high[l] - high[r]) / (2 * STEP), sz = (high[a] - high[b]) / (2 * STEP), n = 127 / Math.sqrt(sx * sx + 1 + sz * sz);
      g.position[v] = i16(((i - nx / 2) * STEP) * u); g.position[v + 1] = i16(high[k] * u); g.position[v + 2] = i16(((j - nz / 2) * STEP) * u);
      g.normal[v] = sx * n; g.normal[v + 1] = n; g.normal[v + 2] = sz * n;
      const deep = look.fall ? 0.55 * smooth(-0.5, -3, high[k]) : Math.min(1, Math.max(0, -high[k] - 0.8) / 3);
      let ao = (0.42 + 0.58 * smooth(-0.6, 1.3, plan.wall[k])) * (plan.outside[k] > 0 ? 0.75 : 1) * (1 - 0.95 * deep);
      if (look.shade) ao *= look.shade(plan.around(x0 + (I + i) * STEP, z0 + (J + j) * STEP));
      g.bake[v] = 255 * ao; g.bake[v + 1] = 255 * 0.25 * hash(I + i, J + j, 6);
      g.paint[v] = Math.min(7.9, road(k)) / UNIT; g.paint[v + 1] = Math.min(7.9, Math.max(-7.9, wet ? wetAt(I + i, J + j, k) : 7.9)) / UNIT; g.paint[v + 2] = Math.min(7.9, plan.pad[k] + 0.9) / UNIT;
      if (plan.outside[k] < plan.margin - 1) seen = true;
      if (i < nx && j < nz) {
        // cells go in strips: the GPU still remembers the previous row's points and doesn't recompute them
        const c = v / 4, d = c + nx + 1, band = i - (i % BAND), q = 6 * (band * nz + j * Math.min(BAND, nx - band) + (i % BAND));
        // at a cliff a cell is cut along the edge, or a slanted edge goes stair-stepped
        if (rag && Math.abs(high[k] - high[k + w + 1]) < Math.abs(high[k + 1] - high[k + w])) g.index.set([c, d, d + 1, c, d + 1, c + 1], q); else g.index.set([c, d, c + 1, c + 1, d, d + 1], q);
      }
    }
    if (!seen) continue;
    tiles.push({ group: g, at: [cx, 0, cz], scale: SCALE });
  }
  return { height: (x, z) => plan.at(top, x, z), walk: (x, z) => plan.at(stand, x, z), tiles };
}
