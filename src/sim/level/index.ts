import type { LevelApi, Module, Sim } from '../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { makeRng, range } from '../../core/rng.ts';
import type { GameMap, Prop, RunSpec, Wall } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';

export const GENERATOR = 1;

declare module '../../core/types.ts' {
  interface ModuleState { level: { wave: number } }
}

/** Пробная арена 40 × 30: стены по краю, несколько камней по зерну, вход, фонарь-привал, сундук. */
function build(spec: RunSpec): GameMap {
  const rng = makeRng(spec.seed, 'map');
  const walls: Wall[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + range(rng, 0, 0.5), d = range(rng, 7, 11), x = cos(a) * d, z = sin(a) * d * 0.7;
    walls.push({ x, z, x2: x + range(rng, -2, 2), z2: z + range(rng, -2, 2), r: 0.6, low: false });
  }
  const spot = (id: string, kind: string, x: number, z: number) => ({ id, kind, x, z, face: 0, tags: [] });
  return {
    version: GENERATOR, world: spec.kind === 'camp' ? 'camp' : 'forest', bounds: { x0: -20, z0: -15, x1: 20, z1: 15 }, walls, grounds: [],
    spots: [spot('start', 'start', 0, 0), spot('rest-1', 'rest', -16, 0), spot('chest-1', 'chest', 16, 0)],
    pieces: [{ piece: 'arena', x: 0, z: 0, quarter: 0, mirror: false, w: 40, d: 30, layout: 0, role: 'fight' }],
  };
}

/** Проба: шесть врагов, потом новая волна. */
function waves(s: Sim): void {
  if (s.w.run.kind !== 'campaign' || s.w.run.over || s.boss.active() || s.ai.alive(1) > 0) return;
  const n = ++s.w.mod.level.wave;
  for (let i = 0; i < 6; i++) {
    const a = s.rnd('level') * TAU, at = s.nav.nearest(cos(a) * 14, sin(a) * 11, 0.6);
    s.ai.spawn(i % 3 === 2 ? 'plevun' : 'shoroh', at.x, at.z, { group: 1, elite: n % 4 === 0 && i === 0 ? s.elite.roll(1, 'elite') : undefined });
  }
  s.emit('wave', { room: 'arena', wave: n, state: 'start' });
}

function step(s: Sim, dt: number): void {
  const { env, time } = s.w;
  if (env.water !== env.waterTarget) {
    const d = env.waterTarget - env.water, m = env.waterSpeed * dt;
    env.water = Math.abs(d) <= m ? env.waterTarget : env.water + (d > 0 ? m : -m);
    s.w.navVersion++;
    if (env.water === env.waterTarget) s.emit('water', { level: env.water });
  }
  env.warm = env.warm < env.warmTarget ? Math.min(env.warmTarget, env.warm + dt / 4) : env.warm;
  for (const p of s.w.props) {
    if (p.dead) continue;
    const b = s.reg.props[p.def];
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    b?.step?.(s, p, dt);
    if (b?.touch) for (const a of [...s.near(p.x, p.z, p.r)]) b.touch(s, p, a);
    if (p.until <= time) { p.until = FOREVER; b?.expire?.(s, p); }
  }
  for (const p of s.w.platforms) {
    s.reg.platforms[p.def]?.step?.(s, p, dt);
    const to = p.path[p.at];
    if (!p.moving || !to) continue;
    const dx = to.x - p.x, dz = to.z - p.z, d = hypot(dx, dz), m = p.speed * dt;
    if (d > m) { p.x += (dx / d) * m; p.z += (dz / d) * m; continue; }
    p.x = to.x; p.z = to.z;
    p.moving = false;
    s.reg.platforms[p.def]?.arrive?.(s, p);
    s.emit('platform', { platform: p.id, moving: p.moving });
  }
  for (const w of s.w.walls) if (!w.dead && w.until <= time) s.level.dropWall(w.id);
  s.reg.levels[s.w.run.level]?.step?.(s, dt);
  waves(s);
}

const api = (s: Sim): LevelApi => ({
  build,
  spot: (kind) => s.map.spots.filter((p) => p.kind === kind || p.id === kind),
  prop(def, x, z, o = {}) {
    const p: Prop = { id: s.newId(), def, x, z, face: 0, px: x, pz: z, vx: 0, vz: 0, r: 0.5, state: 'idle', since: s.w.time, until: FOREVER, hp: 0, uses: 0, light: 0, solid: false, spot: '', dead: false, data: {}, ...o };
    s.w.props.push(p);
    if (p.solid) s.w.navVersion++;
    return p;
  },
  setProp(p, state, time = FOREVER) {
    p.state = state;
    p.since = s.w.time;
    p.until = time === FOREVER ? FOREVER : s.w.time + time;
    s.emit('prop', { prop: p.id, def: p.def, state, x: p.x, z: p.z });
  },
  platform(o) {
    const p = { id: s.newId(), x: o.path[0].x, z: o.path[0].z, px: 0, pz: 0, hw: 2, hd: 2, face: 0, speed: 2, at: 1, moving: false, closed: false, dead: false, data: {}, ...o };
    p.px = p.x; p.pz = p.z;
    s.w.platforms.push(p);
    return p;
  },
  wall(o) {
    const w = { id: s.newId(), owner: 0, until: FOREVER, r: 0.4, low: false, dead: false, ...o };
    s.w.walls.push(w);
    s.w.navVersion++;
    s.emit('wall', { wall: w.id, def: w.def, on: true });
    return w;
  },
  dropWall(id) {
    const w = s.w.walls.find((it) => it.id === id);
    if (!w || w.dead) return;
    w.dead = true;
    s.w.navVersion++;
    s.emit('wall', { wall: id, def: w.def, on: false });
  },
  water(level, speed) { s.w.env.waterTarget = level; s.w.env.waterSpeed = speed; },
  lit: (x, z) =>
    s.w.props.some((p) => !p.dead && p.light > 0 && hypot(p.x - x, p.z - z) <= p.light) ||
    s.w.zones.some((k) => !k.dead && k.light && hypot(k.x - x, k.z - z) <= k.shape.r),
});

/** Заглушка T17: одна арена и волны врагов. */
export const level: Module<'level'> = {
  name: 'level', api,
  start(s) {
    s.w.mod.level = { wave: 0 };
    for (const p of s.level.spot('rest')) s.level.prop('rest', p.x, p.z, { spot: p.id, light: 5 });
    for (const p of s.level.spot('chest')) s.level.prop('chest', p.x, p.z, { spot: p.id });
  },
  steps: {
    world(s, dt) {
      if (s.w.tick === 1) s.reg.levels[s.w.run.level]?.start?.(s);
      step(s, dt);
    },
  },
  content: {
    props: {
      rest: { usable: (_s, p) => p.uses === 0, use(s, p) { p.uses = 1; s.hero.rest(p); s.level.setProp(p, 'used'); } },
      chest: {
        usable: (_s, p) => p.state === 'idle',
        use(s, p) {
          s.level.setProp(p, 'open');
          s.w.run.opened.push(p.spot);
          s.loot.drop('item', p.x, p.z, { item: s.loot.rollItem(s.w.run.power, 'plain') });
        },
      },
    },
  },
};
