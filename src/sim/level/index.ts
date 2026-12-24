import type { LevelApi, Module, Sim } from '../../core/api.ts';
import { hypot } from '../../core/math.ts';
import type { Actor, Prop } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { LEVEL } from '../../data/rules.ts';
import { build } from './build.ts';
import { perks, soften } from './first.ts';
import { furnish, owesHammer, props } from './furnish.ts';
import { arenaWaves, blankRoom, resetBoss, stepRooms } from './rooms.ts';
import type { RoomState } from './rooms.ts';

export { GENERATOR } from './build.ts';

declare module '../../core/types.ts' {
  interface ModuleState {
    /** seen — номера открытых кусков map.pieces для карты; rooms — бои по тем же номерам; sight — последняя видимость. */
    level: { wave: number; seen: number[]; rooms: RoomState[]; sight: number };
  }
}

/** Свой список: общий у s.near сменился бы, если предмет сам кого-то ищет. */
const touching: Actor[] = [];
function step(s: Sim, dt: number): void {
  const { env, time } = s.w;
  if (env.water !== env.waterTarget) {
    const d = env.waterTarget - env.water, m = env.waterSpeed * dt;
    env.water = Math.abs(d) <= m ? env.waterTarget : env.water + (d > 0 ? m : -m);
    s.w.navVersion++;
    if (env.water === env.waterTarget) s.emit('water', { level: env.water });
  }
  env.warm = env.warm < env.warmTarget ? Math.min(env.warmTarget, env.warm + dt / LEVEL.warmTime) : env.warm;
  for (const p of s.w.props) {
    if (p.dead) continue;
    const b = s.reg.props[p.def];
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    b?.step?.(s, p, dt);
    if (b?.touch) for (const a of s.near(p.x, p.z, p.r, touching)) b.touch(s, p, a);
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
  for (const b of mechanics(s)) b.step?.(s, dt);
  // Стрелок не бьёт из места, которого не видно. Если дальность задана короче видимости, она остаётся.
  const old = s.w.mod.level.sight;
  if (env.sight !== old) {
    if (env.shootRange === old || env.shootRange > env.sight) env.shootRange = env.sight;
    s.w.mod.level.sight = env.sight;
  }
  if (s.map.pieces[0].role === 'test') arenaWaves(s); else stepRooms(s);
}

const api = (s: Sim): LevelApi => ({
  build: (spec) => build(spec),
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
  owesHammer: () => owesHammer(s),
  lit: (x, z) =>
    s.w.props.some((p) => !p.dead && p.light > 0 && hypot(p.x - x, p.z - z) <= p.light) ||
    s.w.zones.some((k) => !k.dead && k.light && hypot(k.x - x, k.z - z) <= k.shape.r),
});

/** Механика мира и уникальное место уровня. */
const mechanics = (s: Sim) => [...new Set([s.map.world as string, s.w.run.level])].map((id) => s.reg.levels[id]).filter((b) => !!b);

export const level: Module<'level'> = {
  name: 'level', api,
  start(s) {
    s.w.mod.level = { wave: 0, seen: [], rooms: s.map.pieces.map(blankRoom), sight: s.w.env.sight };
    furnish(s);
  },
  resume: resetBoss,
  steps: {
    world(s, dt) {
      // На первом шаге, а не в start: герой и остальные модули уже готовы.
      if (s.w.tick === 1) for (const b of mechanics(s)) b.start?.(s);
      step(s, dt);
    },
  },
  on: {
    spawn(s, e) { soften(s, e.actor); },
    beacon(s) { for (const p of s.w.props) if (p.def === 'beacon') { p.light = 20; s.level.setProp(p, 'lit'); } },
  },
  content: { props, perks },
};
