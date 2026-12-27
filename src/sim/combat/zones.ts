import type { HitFrom, Sim } from '../../core/api.ts';
import { inside } from '../../core/make.ts';
import type { Actor, Shape, Zone } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { EPS } from './state.ts';

/** Radius beyond which the shape surely hits nobody. */
export const reach = (f: Shape): number => (f.kind === 'line' ? f.len + f.w / 2 : f.r);

/** The warning stays on the ground this long after the hit. */
const FADE = 0.1;

/** Identical foe fields don't stack: whoever an older one covers isn't hit by this one. One that went out this tick counts too. */
function covered(s: Sim, z: Zone): number[] {
  const older = s.w.zones.filter((o) => o.def === z.def && o.id < z.id && o.every > 0 && o.hitAt <= 0);
  return older.length ? s.near(z.x, z.z, reach(z.shape)).filter((a) => older.some((o) => inside(o.shape, o.x, o.z, o.face, a.x, a.z, a.r))).map((a) => a.id) : [];
}

function strike(s: Sim, z: Zone): void {
  // A wave hits targets one by one, and falloff after the fifth is computed over the whole wave.
  const from: HitFrom = { mul: z.mul, source: z.owner, team: z.team, x: z.x, z: z.z, via: z.id, swing: z.swing, hits: z.hits, index: z.hits ? (z.data.struck ?? 0) : 0, grown: z.grown, add: z.add };
  if (z.every > 0 && z.team !== 'hero' && z.blow!.kind === 'zone') from.hits = covered(s, z);
  const n = s.combat.strike(z.shape, z.x, z.z, z.face, z.blow!, from);
  if (z.hits && n) z.data.struck = (z.data.struck ?? 0) + n;
}

const touched: Actor[] = [];
/** The behavior decides whom to heal and whom to harm: own side included. */
function tick(s: Sim, z: Zone): void {
  // A hit the zone got on this same tick (tar caught fire) waits for the next: otherwise there'd be an extra one.
  const act = s.reg.zones[z.def]?.tick, { blow } = z;
  if (act) {
    s.near(z.x, z.z, reach(z.shape), touched);
    for (const a of touched) if (!z.dead && !a.dead && a.layer !== 'under' && inside(z.shape, z.x, z.z, z.face, a.x, a.z, a.r)) act(s, z, a);
  }
  if (blow && z.blow && !z.dead) strike(s, z);
}

function end(s: Sim, z: Zone): void {
  z.dead = true;
  s.reg.zones[z.def]?.end?.(s, z);
}

/** Zone's own time: everything ahead shifts by what was missed. */
function delay(z: Zone, by: number): void {
  z.from += by;
  if (z.hitAt > 0) z.hitAt += by;
  if (z.nextTick > 0) z.nextTick += by;
  if (z.until < FOREVER) z.until += by;
}

function stepZone(s: Sim, z: Zone, dt: number): void {
  const now = s.w.time + EPS, act = s.reg.zones[z.def];
  if (z.follow) {
    const a = s.actor(z.follow);
    if (!a || a.dead) { end(s, z); return; }
    z.x = a.x;
    z.z = a.z;
  }
  dt *= z.tempo;
  z.x += z.vx * dt;
  z.z += z.vz * dt;
  z.shape.r += z.grow * dt;
  if (z.shape.kind === 'ring') z.shape.r0 += z.grow * dt;
  act?.step?.(s, z, dt);
  if (z.dead) return;
  if (z.hitAt > 0) {
    if (now >= z.hitAt) {
      z.hitAt = 0;
      z.nextTick = s.w.time + z.every;
      if (act?.hit) act.hit(s, z);
      else if (z.blow) strike(s, z);
      if (z.def === 'warn' && z.until >= FOREVER) z.until = s.w.time + FADE;
    }
  } else if (z.every > 0) {
    if (now >= z.nextTick) {
      // Step from the last tick, not from "now": the period isn't a multiple of the world tick and mustn't drift.
      z.nextTick = z.nextTick > 0 ? Math.max(z.nextTick + z.every, s.w.time) : s.w.time + z.every;
      tick(s, z);
    }
  } else if (z.blow && z.hits) strike(s, z);
  if (!z.dead && now >= z.until) end(s, z);
}

/** Zone life: moves, grows, fills (hitAt), hits every every or as a wave, vanishes. nav moves wind and inhale. */
export function stepZones(s: Sim, dt: number): void {
  const { zones, time } = s.w;
  // New zones wait for the next tick: otherwise a zone spawning a zone never ends.
  try {
    for (let i = 0, n = zones.length; i < n; i++) {
      const z = zones[i];
      if (z.dead) continue;
      if (z.tempo !== 1) delay(z, dt * (1 - z.tempo));
      if (z.from > time + EPS) continue;
      // Born in a hit hook, it hits as secondary, whatever hit its behavior uses.
      s.w.chain = z.chain ?? 0;
      stepZone(s, z, dt);
    }
  } finally { s.w.chain = 0; }
}
