// Roots in zones: strips from the ground and a running ring. Copies taken once per zone, then only moved.
import type { Kit, Own, Thing, ThingLook } from '../../stage/types.ts';
import { stick } from '../common/index.ts';

const ROOT = 'boss/stump/root', TAU = Math.PI * 2;
/** How long they stick up after a hit: as long as the zone lives in sim. */
const STAY = 0.8;
const noise = (i: number): number => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); };

/** Strip: during windup the ground stirs with tips, then roots rise at once, a wave from the stump. */
export const line: ThingLook = { uses: [ROOT], make(kit: Kit, t: Thing): Own<Thing> {
  const n = Math.round((t.w - 1.6) / 1.15), list = Array.from({ length: n }, () => kit.copy(ROOT, 'prop'));
  let out = false;
  return {
    update(it, at, f) {
      const s = f.time - it.until + STAY, dx = Math.sin(at.turn), dz = Math.cos(at.turn);
      if (s >= 0 && !out) { out = true; kit.fx.play('stump.root.out', at.x + dx * 1.6, at.z + dz * 1.6, { face: it.face, tx: at.x + dx * it.w, tz: at.z + dz * it.w }); }
      list.forEach((c, i) => {
        const along = 2.1 + i * 1.15, off = (i % 2 ? 1 : -1) * (0.2 + 0.25 * noise(i + t.id)), u = s - i * 0.008, size = 0.95 + 0.5 * noise(i * 3 + t.id);
        const up = u < 0 ? (s > -0.45 ? 0.2 + 0.05 * Math.sin(f.clock * 40 + i * 2) : 0) : u < 0.08 ? 0.2 + (u / 0.08) * 0.95 : u < 0.45 ? 1 + 0.15 * Math.exp((0.08 - u) * 14) : Math.max(0, 1 - (u - 0.45) / 0.3);
        stick(c, at.x + dx * along + dz * off, at.y, at.z + dz * along - dx * off, at.turn + (i % 2 ? 0.7 : -0.7) + (noise(i) - 0.5), up, size);
      });
    },
    free() { for (const c of list) c.free(); },
  };
} };

/** Ring: each root rises and dives in place, and the crest runs outward. */
const AROUND = 34, CELL = 1.5;
export const wave: ThingLook = { uses: [ROOT], make(kit: Kit): Own<Thing> {
  const list = Array.from({ length: AROUND * 2 }, () => kit.copy(ROOT, 'prop'));
  return {
    update(it, at) {
      const { from, to, gap } = it.data, crest = it.r - 1;
      list.forEach((c, i) => {
        const row = i % 2, a = ((i >> 1) + row * 0.5) / AROUND * TAU, u = crest / CELL + row * 0.5, k = Math.floor(u), r = (k - row * 0.5 + 0.5) * CELL;
        const open = (g: number): boolean => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < gap / 2 + 0.25 / Math.max(1, r), face = it.face + a, hide = r < 1.6 || open(from) || open(to);
        stick(c, at.x + Math.cos(face) * r, at.y, at.z + Math.sin(face) * r, Math.PI / 2 - face + (noise(i) - 0.5), hide ? 0 : Math.sin((u - k) * Math.PI) ** 0.6, 0.9 + 0.055 * r + 0.3 * noise(i + 7));
      });
    },
    free() { for (const c of list) c.free(); },
  };
} };
