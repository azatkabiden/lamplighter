// Where a zone is blocked by a wall: its hit doesn't reach there (src/sim/combat/cover.ts), so it mustn't be drawn there.
import type { WorldView } from '../../core/types.ts';

type Zone = WorldView['zones'][number];
export interface Segment { x: number; z: number; x2: number; z2: number; r: number }
/** Rays per zone and zones at once: that many rows in the texture. */
export const RAYS = 256, ROWS = 32;
const TAU = Math.PI * 2, FAR = 1e3;
/** A growing wave goes no farther than this. A strip at a slanted wall looks for the open edge in steps like these. */
const WAVE = 30, STEP = 0.25;

/** Distance along a ray (unit dx, dz) to a wall with rounded ends; far if none. From inside the wall outward the path is free. */
export function toWall(w: Segment, px: number, pz: number, dx: number, dz: number, far: number): number {
  const wx = w.x2 - w.x, wz = w.z2 - w.z, len = Math.sqrt(wx * wx + wz * wz), ux = len ? wx / len : 1, uz = len ? wz / len : 0;
  const ox = px - w.x, oz = pz - w.z, along = ox * ux + oz * uz, k = Math.max(0, Math.min(len, along)), qx = ox - ux * k, qz = oz - uz * k, d = Math.sqrt(qx * qx + qz * qz);
  if (d <= w.r) return d > 0 && qx * dx + qz * dz >= 0 ? far : 0;
  let best = far;
  const off = oz * ux - ox * uz, slope = dz * ux - dx * uz, sign = off > 0 ? 1 : -1;
  if (Math.abs(off) >= w.r && slope * sign < 0) {
    const at = (sign * w.r - off) / slope, u = along + (dx * ux + dz * uz) * at;
    if (at < best && u >= 0 && u <= len) best = at;
  }
  for (let end = 0; end < 2; end++) {
    const cx = ox - ux * len * end, cz = oz - uz * len * end, b = cx * dx + cz * dz, disc = b * b - (cx * cx + cz * cz - w.r * w.r);
    if (b >= 0 || disc < 0) continue;
    const at = -b - Math.sqrt(disc);
    if (at < best && at >= 0) best = at;
  }
  return best;
}

/** Whether a zone hits open ground: foreign, with its own hit or marked by combat. */
export const shades = (z: Zone): boolean => z.team !== 'hero' && (z.blow !== null || z.data.shade === 1);

/**
 * For each zone a row of RAYS distances to the wall: for circle, sector and ring around the compass from the middle, for a strip along it edge to edge.
 * A row is needed only if a wall is near. A static zone is computed once.
 */
export function makeShade(walls: readonly Segment[], data: Float32Array = new Float32Array(RAYS * ROWS)) {
  const busy = new Uint8Array(ROWS), near: Segment[] = [];
  let fresh = false;

  function cast(x: number, z: number, dx: number, dz: number, far: number): number {
    for (let i = 0; i < near.length; i++) far = toWall(near[i], x, z, dx, dz, far);
    return far;
  }
  function gather(w: WorldView, x: number, z: number, reach: number): void {
    near.length = 0;
    const add = (q: Segment): void => {
      const wx = q.x2 - q.x, wz = q.z2 - q.z, dd = wx * wx + wz * wz, k = dd ? Math.max(0, Math.min(1, ((x - q.x) * wx + (z - q.z) * wz) / dd)) : 0;
      const dx = q.x + wx * k - x, dz = q.z + wz * k - z, r = reach + q.r;
      if (dx * dx + dz * dz < r * r) near.push(q);
    };
    for (let i = 0; i < walls.length; i++) add(walls[i]);
    for (let i = 0; i < w.walls.length; i++) if (!w.walls[i].dead) add(w.walls[i]);
  }

  return {
    /** Whether anything changed since last asked: time to upload to the GPU. */
    changed(): boolean { const was = fresh; fresh = false; return was; },
    /** Row for a zone at place (x, z, face); row is the previous one or −1. Returns −1 if no walls are near or rows ran out. */
    fit(w: WorldView, zone: Zone, x: number, z: number, face: number, row: number): number {
      const s = zone.shape, line = s.kind === 'line', reach = line ? s.len + s.w / 2 : zone.grow > 0 ? WAVE : s.r;
      gather(w, x, z, reach);
      if (!near.length) { if (row >= 0) busy[row] = 0; return -1; }
      if (row < 0) { row = busy.indexOf(0); if (row < 0) return -1; busy[row] = 1; }
      const at = row * RAYS;
      fresh = true;
      if (!line) {
        for (let i = 0; i < RAYS; i++) { const a = ((i + 0.5) / RAYS) * TAU; data[at + i] = cast(x, z, Math.cos(a), Math.sin(a), FAR); }
        return row;
      }
      const c = Math.cos(face), n = Math.sin(face);
      for (let i = 0; i < RAYS; i++) {
        const v = ((i + 0.5) / RAYS - 0.5) * s.w, side = v < 0 ? -1 : 1;
        let u = 0;
        while (u < s.w && cast(x + c * u, z + n * u, -n * side, c * side, Math.abs(v)) < Math.abs(v)) u += STEP;
        data[at + i] = u + cast(x + c * u - n * v, z + n * u + c * v, c, n, FAR);
      }
      return row;
    },
    /** Whether a zone point is free: along and side from its start, world axes for round ones. */
    lit(row: number, line: boolean, w: number, along: number, side: number): boolean {
      if (row < 0) return true;
      if (line) return along <= data[row * RAYS + Math.max(0, Math.min(RAYS - 1, Math.floor((side / w + 0.5) * RAYS)))];
      return Math.sqrt(along * along + side * side) <= data[row * RAYS + (Math.floor((Math.atan2(side, along) / TAU + 1) * RAYS) & (RAYS - 1))];
    },
    free(row: number): void { if (row >= 0) busy[row] = 0; },
    clear(): void { busy.fill(0); },
  };
}
export type Shade = ReturnType<typeof makeShade>;
