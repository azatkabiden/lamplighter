import type { Input } from '../../src/core/commands.ts';
import { buttons } from '../../src/core/make.ts';
import { hypot } from '../../src/core/math.ts';
import { world } from './build.ts';
import type { Build, WorldOptions } from './build.ts';
import type { Out } from './stands.ts';

/** Dangerous foe combos. Hero numbers are ordinary, checked: did they hit a wall. */

const LIMIT = 90;
const aimed = (x: number, z: number, held: 'melee' | 'ranged'): Input => ({ moveX: 0, moveZ: 0, aimX: x, aimZ: z, held: { ...buttons(false), [held]: true }, pressed: [], commands: [], assist: true });

/**
 * Hero stands hitting an elite Shieldbearer head-on, a Candlesnuff nearby heals and shields.
 * time: time to kill, limit means "never"; alone: same without Candlesnuff; back: with Candlesnuff but from behind.
 */
export function shield(b: Build, o: WorldOptions): Out {
  const run = (helper: boolean, front: boolean): number => {
    const s = world(b, o), me = s.hero.actor(), foe = s.ai.spawn('shieldbearer', 1.6, 0, { elite: [], face: Math.PI });
    if (foe.rank !== 'elite') s.elite.make(foe, []);
    if (helper) s.ai.spawn('candlesnuff', 5, 2).ai.state = 'chase';
    foe.ai.state = 'chase';
    me.wardUntil = 1e9;
    let n = 0;
    for (; n < LIMIT * 60 && !foe.dead; n++) {
      s.place(me, 0, 0);
      if (hypot(foe.x, foe.z) > 1.9 || !front) s.place(foe, 1.6, 0);
      if (!front) foe.face = 0;
      s.step(aimed(foe.x, foe.z, 'melee'));
    }
    return n / 60;
  };
  return { time: run(true, true), alone: run(false, true), back: run(true, false) };
}

/** Hero shoots 60 s at a reflecting elite. hit: most painful return, share of hero health. */
export function mirror(b: Build, o: WorldOptions): Out {
  const s = world(b, o), me = s.hero.actor(), foe = s.ai.spawn('shieldbearer', 5, 0);
  s.elite.make(foe, ['elite.mirror']);
  foe.ai.state = 'chase';
  let hit = 0, count = 0;
  for (let n = 0; n < 60 * 60; n++) {
    if (foe.dead) break;
    foe.hp = foe.maxHp;
    me.hp = me.maxHp;
    s.w.hero.ammo = s.w.hero.ammoMax;
    s.place(me, 0, 0);
    if (hypot(foe.x, foe.z) > 3) s.place(foe, 2.4, 0);
    s.step(aimed(foe.x, foe.z, 'ranged'));
    for (const e of s.events) if (e.type === 'hit' && e.target === me.id && e.kind === 'ranged') { hit = Math.max(hit, e.amount / me.maxHp); count++; }
  }
  return { hit, count };
}
