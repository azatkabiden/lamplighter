import type { Sim } from '../../core/api.ts';
import { inside } from '../../core/make.ts';
import type { Zone } from '../../core/types.ts';

const strike = (s: Sim, z: Zone): number =>
  s.combat.strike(z.shape, z.x, z.z, z.face, z.blow!, { source: z.owner, team: z.team, x: z.x, z: z.z, via: z.id, swing: z.swing, hits: z.hits });

/** Жизнь зоны: едет, растёт, заполняется (hitAt), бьёт раз в every или волной, исчезает. */
export function stepZones(s: Sim, dt: number): void {
  const now = s.w.time;
  for (const z of s.w.zones) {
    if (z.dead) continue;
    const act = s.reg.zones[z.def];
    if (z.follow) {
      const a = s.actor(z.follow);
      if (a) { z.x = a.x; z.z = a.z; }
      else z.dead = true;
    }
    z.x += z.vx * dt;
    z.z += z.vz * dt;
    if (z.grow) { z.shape.r += z.grow * dt; z.shape.r0 += z.grow * dt; }
    act?.step?.(s, z, dt);
    if (z.hitAt > 0) {
      if (now >= z.hitAt) {
        z.hitAt = 0;
        if (act?.hit) act.hit(s, z);
        else if (z.blow) strike(s, z);
      }
    } else if (z.every > 0 && now >= z.nextTick) {
      z.nextTick = now + z.every;
      if (act?.tick) for (const a of [...s.near(z.x, z.z, z.shape.r)]) if (inside(z.shape, z.x, z.z, z.face, a.x, a.z, 0)) act.tick(s, z, a);
      if (z.blow) strike(s, z);
    } else if (z.hits && z.blow && z.grow) strike(s, z);
    if (now >= z.until && !z.dead) {
      z.dead = true;
      act?.end?.(s, z);
    }
  }
}
