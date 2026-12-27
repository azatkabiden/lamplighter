// What flies and circles on its own: a thrown spear and an orbiting star.
import { Vector3 } from 'three';
import type { Ink } from '../../fx/inks.ts';
import type { ShotLook, ThingLook } from '../../stage/types.ts';

/** The weapon stands along Y but flies nose to +Z: lay it down. middle: shaft middle, m. Flies back same end first. */
export const thrown = (model: string, middle: number): ShotLook => ({
  model, uses: [model],
  make(kit) {
    const { actor, free } = kit.copy(model, 'prop'), s = Math.SQRT1_2;
    actor.visible = true;
    return {
      update(_shot, at) {
        const sin = Math.sin(at.turn), cos = Math.cos(at.turn), a = Math.sin(at.turn / 2), b = Math.cos(at.turn / 2);
        actor.position.set(at.x - sin * middle, at.y, at.z - cos * middle);
        actor.turn.set(b * s, a * s, -a * s, b * s);
      },
      free,
    };
  },
});

const UP = new Vector3(0, 1, 0), TURNS = 1.1, WIDE = 0.72, SIZE = 2.4;
/** Circles the hero with a ribbon trailing. Radius from the zone, so you see how far it reaches. */
export const orbit = (model: string, ink: Ink): ThingLook => ({
  uses: [model],
  make(kit) {
    const { actor, free } = kit.copy(model, 'prop'), tail = kit.fx.ribbon(ink, 0.3);
    actor.visible = true;
    return {
      update(t, at, f) {
        const age = Math.max(0, f.time - t.since), grow = Math.min(1, age / 0.25, Math.max(0, t.until - f.time) / 0.25), a = age * TURNS * Math.PI * 2, r = t.r * WIDE * grow;
        const x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r, y = at.y + 0.95;
        actor.position.set(x, y, z);
        actor.turn.setFromAxisAngle(UP, -a * 2);
        actor.scale = SIZE * (0.3 + 0.7 * grow);
        if (tail && f.dt > 0) kit.fx.push(tail, x, y - 0.2, z, x, y + 0.2, z);
      },
      free() { if (tail) tail.on = false; free(); },
    };
  },
});
