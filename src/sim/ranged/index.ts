import type { Module, RangedApi, Sim } from '../../core/api.ts';
import { cos, sin } from '../../core/math.ts';
import type { Shot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { fly } from './flight.ts';
import { addAmmo, blank, cancel, shoot } from './weapon.ts';

/** Damage is decided at launch: owner death and item swap don't change it. */
function bake(s: Sim, shot: Shot): void {
  const owner = s.actor(shot.owner), got = owner && s.combat.bake?.(shot.blow, owner);
  shot.grown = got ? got.grown : 0;
  shot.add = got ? got.add : 0;
}

const api = (s: Sim): RangedApi => ({
  fire({ face, speed, ...o }) {
    const shot = s.addShot(o);
    if (o.data) shot.data = { ...o.data };
    shot.swing ||= shot.id;
    // A shard comes with what was baked from the whole projectile.
    if (!shot.grown) bake(s, shot);
    if (shot.data.back) shot.data.speed = speed;
    if (shot.total > 0) { shot.vx = (shot.tx - shot.x) / shot.total; shot.vz = (shot.tz - shot.z) / shot.total; }
    else { shot.vx = cos(face) * speed; shot.vz = sin(face) * speed; }
    s.emit('shot', { shot: shot.id, def: shot.def, owner: shot.owner, x: shot.x, z: shot.z });
    const owner = s.actor(shot.owner);
    if (owner) s.fire(owner, 'shotFire', shot);
    return shot;
  },
  addAmmo: (amount) => addAmmo(s, amount),
  cancel: () => cancel(s),
  /** Flies back as someone else's: own shot count, own growth, full range and no return. */
  reflect(shot, by) {
    shot.team = by.team;
    shot.owner = by.id;
    shot.swing = s.newId();
    bake(s, shot);
    shot.vx = -shot.vx;
    shot.vz = -shot.vz;
    if (shot.total > 0) {
      // A bounced bomb flies twice as fast as usual. A foe circle on the ground must let the hero leave, so it flies the same way but no faster.
      const total = by.team === 'hero' ? shot.total : Math.max(shot.total, data.ranged.sling.numbers.flight), slow = shot.total / total;
      shot.vx *= slow; shot.vz *= slow; shot.total = total;
      shot.tx = shot.x + shot.vx * shot.total; shot.tz = shot.z + shot.vz * shot.total;
    }
    shot.t = shot.dist = 0;
    shot.hits.length = 0;
    shot.returning = shot.ghost = false;
    for (const k of ['back', 'part', 'paid', 'wait', 'hover', 'full', 'seek', 'prey']) delete shot.data[k];
    s.emit('blocked', { source: shot.owner, target: by.id, why: 'mirror', x: shot.x, z: shot.z });
  },
});

/** Hero ranged combat and flight of all world projectiles. */
export const ranged: Module<'ranged'> = {
  name: 'ranged', api,
  start(s) { s.w.mod.ranged = blank(); },
  steps: { act: shoot, shots: fly },
};
