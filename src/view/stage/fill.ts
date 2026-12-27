// Map filling: ground, walls, scatter, bridges. Placed once on level open.
import * as THREE from 'three';
import type { GameMap } from '../../core/types.ts';
import type { Blocker } from '../camera/index.ts';
import type { View } from '../render/index.ts';
import { release, type Group, type Model } from '../render/model.ts';
import type { WorldLamp } from '../world/index.ts';
import type { Shores } from '../world/shores.ts';
import type { Bank } from './bank.ts';
import { makeLand, type Land } from './ground.ts';
import { hash, layWall, makePlan, ROW, scatter, STEP, type Laid, type Plan } from './plan.ts';
import { blockerOf, hides, shapeOf } from './shape.ts';
import type { PlaceLook, ScatterLook, WallPiece } from './types.ts';

/** Renderer scatter row: x, y, z, size, rotation, color. */
const ITEM = 11;
const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
export const modelsOf = (n: string | readonly string[]): readonly string[] => (typeof n === 'string' ? [n] : n);
/** Everything to load for a place. */
export function placeModels(l: PlaceLook): string[] {
  return [...(l.walls?.high ?? []), ...(l.walls?.low ?? []), ...(l.walls?.post ?? []), ...(l.walls?.edge ?? []), ...(l.walls?.face ?? []), ...(l.bridge ? [l.bridge] : []), ...(l.rail ? [l.rail] : [])].map((p) => p.model).concat((l.scatter ?? []).flatMap((s) => modelsOf(s.model)), l.uses ?? []);
}

export function fillMap(view: View, bank: Bank, map: GameMap, look: PlaceLook, shores: Shores, seed: number): { plan: Plan; land: Land; blockers: Blocker[]; lamps: WorldLamp[] } {
  const plan = makePlan(map, look.ground?.fall ? 46 : undefined), boss = map.spots.find((s) => s.kind === 'boss');
  // pond is drawn rounder than its rectangles: clay, grass and sedge follow the drawn shore
  if (map.world === 'forest') plan.water.forEach((d, k) => { if (d < -3 || d > 4 || plan.pit[k] < 5) return; const e = shores.edge(plan.x0 + (k % plan.w) * STEP, plan.z0 + Math.floor(k / plan.w) * STEP); plan.water[k] = e < 1.2 ? Math.min(e, 1.2) : Math.max(e, d); });
  const land = makeLand(plan, shores, map.grounds, look.ground, boss), blockers: Blocker[] = [], lamps: WorldLamp[] = [];
  let id = 1;
  for (const t of land.tiles) view.addGround(t.group, { at: t.at, scale: t.scale });

  /** Copies of one model. Parts with and without foliage go as separate calls. */
  function lay(model: Model, items: Float32Array, o: { ids?: Int32Array; step?: number; height: number; shadow?: boolean; grass?: boolean }): void {
    if (!items.length) return;
    for (const kind of ['solid', 'leaf'] as const) {
      const groups = model.lods.map((l) => l[kind]).filter((g): g is Group => !!g);
      if (!groups.length) continue;
      view.addScatter({ lods: groups, step: o.step, items, ids: o.ids, shadow: !!o.shadow, height: o.height, grass: o.grass }, kind);
    }
  }
  const row = (to: Float32Array, i: number, x: number, y: number, z: number, size: number, tint: number, warm: number): void => { const a = i * ITEM; to[a] = x; to[a + 1] = y; to[a + 2] = z; to[a + 3] = size; to[a + 4] = q.x; to[a + 5] = q.y; to[a + 6] = q.z; to[a + 7] = q.w; to[a + 8] = tint * (1 + warm); to[a + 9] = tint; to[a + 10] = tint * (1 - warm); };

  /** Chunks along segments: by model kind into one scatter. */
  function along(list: readonly WallPiece[], laid: readonly (Laid & { y?: number })[], blocks: boolean, up = 0): void {
    list.forEach((p, n) => {
      const mine = laid.filter((l) => l.piece === n), items = new Float32Array(mine.length * ITEM), ids = blocks ? new Int32Array(mine.length) : undefined;
      mine.forEach((l, i) => {
        q.setFromEuler(e.set(0, l.turn, 0));
        // bottom slightly in the ground: no gap on bumps
        row(items, i, l.x, (l.y ?? land.height(l.x, l.z)) - 0.06 + up, l.z, l.size, 0.92 + 0.16 * hash(i, n, seed), 0.04 * (hash(i, n, seed + 1) - 0.5));
        if (!ids) return;
        ids[i] = id;
        const dx = Math.cos(l.turn) * Math.max(0, l.half - l.deep / 2), dz = -Math.sin(l.turn) * Math.max(0, l.half - l.deep / 2);
        blockers.push({ id: id++, x: l.x - dx, z: l.z - dz, x2: l.x + dx, z2: l.z + dz, r: l.deep / 2, y1: l.high * l.size });
      });
      lay(bank.get(p.model), items, { ids, height: Math.max(p.high, p.long) * 1.2, shadow: true });
    });
  }
  const walls = look.walls;
  if (walls) {
    const high: Laid[] = [], low: Laid[] = [], post: Laid[] = [];
    map.walls.forEach((w, i) => {
      const round = Math.hypot(w.x2 - w.x, w.z2 - w.z) < 0.4;
      if (round && walls.post) post.push(...layWall(w, walls.post, seed + i)); else if (w.low) low.push(...layWall(w, walls.low ?? walls.high, seed + i)); else high.push(...layWall(w, walls.high, seed + i));
    });
    if (walls.edge && walls.face) {
      // cliff on both sides: no wall at all; on one: a parapet, and below it the tower face to the very bottom
      const { edge, face } = walls, hollow = (x: number, z: number): boolean => land.height(x, z) < -1.5, brink: Laid[] = [], front: (Laid & { y: number })[] = [];
      const stay = high.filter((l) => {
        const nx = Math.sin(l.turn), nz = Math.cos(l.turn), away = look.ground?.round && boss ? Math.hypot(l.x - boss.x, l.z - boss.z) : 0;
        // chunk border touches the arena circle: the second straight wall behind the parapet is extra
        if (away > look.ground?.round! + 0.37 && away < 19 && Math.abs(nx * (l.x - boss!.x) + nz * (l.z - boss!.z)) > away * 0.8) return false;
        const a = hollow(l.x + nx * 2.3, l.z + nz * 2.3), b = hollow(l.x - nx * 2.3, l.z - nz * 2.3);
        if (a && b) return false;
        if (!a && !b) return true;
        const n = brink.length, s = a ? 1 : -1, i = Math.floor(hash(n, 3, seed) * edge.length), x = l.x + s * nx * 0.15, z = l.z + s * nz * 0.15, turn = l.turn + (a ? 0 : Math.PI), floor = land.height(l.x + s * nx * 2.8, l.z + s * nz * 2.8);
        brink.push({ ...l, piece: i, high: edge[i].high, deep: edge[i].deep });
        if (look.ground?.round && boss && Math.hypot(l.x - boss.x, l.z - boss.z) < look.ground.round + 2) return false;
        for (let y = 0, k = 0; y > floor - 0.5 && k < 4; k++, y -= face[0].high) front.push({ ...l, piece: Math.floor(hash(n, 5 + k, seed) * face.length), x, z, turn, y, high: 0 });
        return false;
      });
      high.length = 0; high.push(...stay);
      along(edge, brink.map((l) => ({ ...l, y: 0 })), false); along(face, front, false);
    }
    along(walls.high, high, walls.blocks !== false); along(walls.low ?? walls.high, low, false); if (walls.post) along(walls.post, post, walls.blocks !== false);
  }
  /** Planks and rails over a rectangle along its long side. */
  const strips = (kind: string, p: WallPiece | undefined): void => {
    if (!p) return;
    const laid: Laid[] = [];
    for (const g of map.grounds) {
      if (g.kind !== kind) continue;
      const far = g.hw >= g.hd, long = Math.max(g.hw, g.hd), wide = Math.min(g.hw, g.hd), a = g.face + (far ? 0 : Math.PI / 2), c = Math.cos(a), s = Math.sin(a), rows = Math.max(1, Math.round((2 * wide) / p.deep));
      for (let r = 0; r < rows; r++) { const o = (r - (rows - 1) / 2) * ((2 * wide) / rows); laid.push(...layWall({ x: g.x - c * long - s * o, z: g.z - s * long + c * o, x2: g.x + c * long - s * o, z2: g.z + s * long + c * o, r: 0.01, low: true }, [p], seed)); }
    }
    along([p], laid, false, 0.05);
  };
  strips('floor', look.bridge); strips('rail', look.rail);

  const bare = (x: number, z: number): boolean => !!look.bare && !!boss && Math.hypot(x - boss.x, z - boss.z) < look.bare;
  (look.scatter ?? []).forEach((l: ScatterLook, n) => {
    const names = modelsOf(l.model), rows = scatter(plan, l, seed + n * 31, names.length), count = rows.length / ROW;
    names.forEach((name, m) => {
      const mine: number[] = [];
      for (let i = 0; i < count; i++) if (rows[i * ROW + 7] === m && !bare(rows[i * ROW], rows[i * ROW + 1])) mine.push(i * ROW);
      const items = new Float32Array(mine.length * ITEM), shape = shapeOf(bank.get(name)), tall = !l.grass && !l.float && hides(shape, l.size?.[1] ?? 1), ids = tall ? new Int32Array(mine.length).fill(-1) : undefined;
      mine.forEach((a, i) => {
        const x = rows[a], z = rows[a + 1], size = rows[a + 2], tint = rows[a + 6];
        q.setFromEuler(e.set(rows[a + 4], rows[a + 3], rows[a + 5]));
        row(items, i, x, (l.float ? shores.surface(x, z, 0) + 0.015 : land.height(x, z)) - (l.sink ?? 0) * size, z, size, tint, (tint - 1) * 0.5);
        if (!ids || !hides(shape, size)) return;
        ids[i] = id;
        blockers.push(blockerOf(shape, id++, x, z, rows[a + 3], size, items[i * ITEM + 1]));
      });
      if (l.lamp) for (const a of mine) {
        const x = rows[a], z = rows[a + 1], { every, at = [0, 0.6, 0], color = '#46d8e0', power = 6, range = 4, ...rest } = l.lamp;
        if (!lamps.some((q) => Math.hypot(q.at[0] - x, q.at[2] - z) < every)) lamps.push({ cold: 1, warm: 1, ...rest, at: [x + at[0], land.height(x, z) + at[1], z + at[2]], color, power, range });
      }
      lay(bank.get(name), items, { ids, step: l.step, height: l.height ?? 1, shadow: l.shadow, grass: l.grass });
      // rows without numbers the renderer already copied to itself
      if (!ids) release(items);
    });
    release(rows);
  });
  return { plan, land, blockers, lamps };
}
