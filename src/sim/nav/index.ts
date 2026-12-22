import type { Module, NavApi, Sim } from '../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { inside } from '../../core/make.ts';
import type { Actor, Drive } from '../../core/types.ts';
import { HERO } from '../../data/rules.ts';
import { isDeadly, onPlatform } from './grid.ts';
import { blankState, makePaths } from './paths.ts';
import type { Paths } from './paths.ts';
import { makeWalk } from './walk.ts';

const cores = new WeakMap<Sim, { paths: Paths; walk: (dt: number) => void }>();

/** Ветер и вдох складываются в fx, fz. */
function forces(s: Sim): void {
  for (const z of s.w.zones) {
    if (z.dead || z.from > s.w.time || (!z.windX && !z.windZ && !z.pull)) continue;
    for (const a of s.near(z.x, z.z, Math.max(z.shape.r, z.shape.len + z.shape.w))) {
      if (a.id === z.owner || (z.team !== 'none' && a.team === z.team) || a.layer === 'under' || !inside(z.shape, z.x, z.z, z.face, a.x, a.z, a.r)) continue;
      const dx = z.x - a.x, dz = z.z - a.z, d = hypot(dx, dz);
      // У самого центра вдох слабеет: иначе существо скачет через него.
      const pull = d > 0 ? (z.pull * Math.min(1, d / 0.3)) / d : 0;
      a.fx += z.windX + dx * pull;
      a.fz += z.windZ + dz * pull;
    }
  }
}

function api(s: Sim): NavApi {
  const paths = makePaths(s), normal = { x: 0, z: 0 };
  cores.set(s, { paths, walk: makeWalk(s, paths) });
  const start = (a: Actor, mode: Drive['mode'], x: number, z: number, time: number, ghost: boolean): void => {
    a.drive = { mode, x0: a.x, z0: a.z, x, z, t: 0, time, ghost, hitWall: false, passed: [] };
  };
  const it: NavApi = {
    free: (x, z, r) => paths.grid().gapAt(x, z, r) >= r - 1e-6 && !isDeadly(it.ground(x, z)),
    nearest(x, z, r) {
      if (it.free(x, z, r)) return { x, z };
      // Сначала по эту сторону стен, потом хоть где.
      for (let pass = paths.grid().gapAt(x, z, 1) > 0 ? 0 : 1; pass < 2; pass++) for (let d = 0.25; d < (pass ? 20 : 6); d += d < 3 ? 0.25 : 0.5) {
        const n = Math.max(8, Math.floor(d * 6));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU, px = x + cos(a) * d, pz = z + sin(a) * d;
          if (it.free(px, pz, r) && (pass || it.ray(x, z, px, pz, true) === 1)) return { x: px, z: pz };
        }
      }
      return { x, z };
    },
    ray: (x, z, x2, z2, low) => paths.still().ray(x, z, x2, z2, low, normal),
    normal: () => normal,
    sees: (a, b) => it.ray(a.x, a.z, b.x, b.z, false) === 1,
    ground(x, z) {
      for (const p of s.w.platforms) if (!p.dead && onPlatform(p, x, z)) return 'floor';
      return paths.grid().groundAt(x, z);
    },
    dash: (a, x, z, time, ghost = false) => start(a, 'dash', x, z, time, ghost),
    leap(a, x, z, time) {
      // Внутрь стены и в воду никто не прыгает: ближайшее место рядом.
      const at = it.nearest(x, z, a.r);
      start(a, 'leap', at.x, at.z, time, true);
      a.data.leap ||= a.layer === 'air' ? 2 : 1;
      a.layer = 'air';
      s.emit('layer', { actor: a.id, layer: 'air' });
    },
    pull: (a, x, z, time) => start(a, 'pull', x, z, time, true),
    distance: (from, to) => paths.distance(from, to, HERO.radius),
  };
  return it;
}

/** Движение: стены, путь, толпа, рывки, платформы, вода. */
export const nav: Module<'nav'> = {
  name: 'nav', api,
  start(s) { s.w.mod.nav = blankState(); cores.get(s)!.paths.grid(); },
  /** Вылазку продолжают: никто не летит и не бежит по старому пути. */
  resume(s) {
    for (const a of s.w.actors) {
      a.drive = null;
      a.kx = a.kz = a.vx = a.vz = 0;
      if (a.data.leap === 1) a.layer = 'ground';
      delete a.data.leap;
    }
    s.w.mod.nav = blankState();
  },
  steps: { zones: forces, move: (s, dt) => cores.get(s)!.walk(dt) },
};
