// What flies and holds by itself: thread between two, bolts in a body, firefly on the ground, crescent at the aim.
import { Euler, Quaternion, Vector3 } from 'three';
import type { ShotLook, ThingLook } from '../../stage/types.ts';

const UP = new Vector3(0, 1, 0), tilt = new Euler(0, 0, 0, 'YXZ'), TAU = Math.PI * 2;

/** Thread: short segments one after another, so it stretches after both and trembles. */
export const tether = (line: string, every: number): ThingLook => ({
  make(kit) {
    let next = 0;
    const how = { tx: 0, tz: 0 };
    return {
      update(t, at, f) {
        if (f.time < next) return;
        next = f.time + every;
        how.tx = t.data.x;
        how.tz = t.data.z;
        kit.fx.play(line, at.x, at.z, how);
      },
      free() {},
    };
  },
});

const GOLDEN = 2.4;
/** Bolts stick out fanwise, points inward. As many as are stuck are visible. */
export const stuck = (model: string, most: number): ThingLook => ({
  uses: [model],
  make(kit) {
    const all = Array.from({ length: most }, () => kit.copy(model, 'prop'));
    return {
      update(t, at) {
        for (const [i, { actor }] of all.entries()) {
          actor.visible = i < t.data.count;
          if (!actor.visible) continue;
          const a = i * GOLDEN + 0.6, r = t.r + 0.42;
          actor.position.set(at.x + Math.sin(a) * r, at.y + 0.75 + (i % 3) * 0.24, at.z + Math.cos(a) * r);
          actor.turn.setFromEuler(tilt.set(0.35, a + Math.PI, 0));
          actor.scale = 2.2;
        }
      },
      free() { for (const c of all) c.free(); },
    };
  },
});

/** Flies in an arc, then lies, breathes and turns its head. The scene computes the arc until the projectile lands. */
export const lamp = (model: string, size: number): ShotLook => ({
  model, uses: [model],
  make(kit) {
    const { actor, free } = kit.copy(model, 'prop');
    let since = -1, turn = 0;
    actor.visible = true;
    return {
      update(s, at, f) {
        if (s.data.lit && since < 0) since = f.time;
        const t = since < 0 ? 0 : f.time - since, left = Math.max(0, s.total - s.t), hurry = left < 0.6 && since >= 0 ? 0.12 * Math.abs(Math.sin(t * 24)) : 0;
        if (since < 0) turn = at.turn;
        actor.position.set(at.x, since < 0 ? at.y : kit.height(at.x, at.z) + 0.5 + 0.06 * Math.sin(t * 5), at.z);
        actor.turn.setFromAxisAngle(UP, turn + 0.5 * Math.sin(t * 2.2));
        actor.scale = size * (1 + 0.06 * Math.sin(t * 7) + hurry);
      },
      free,
    };
  },
});

const spun = new Quaternion(), ROUND = 0.75;
/** Disc flat; while waiting at the aim it circles with a light ribbon trailing. */
export const moon = (model: string, size: number, speed: number): ShotLook => ({
  model, uses: [model],
  make(kit) {
    const { actor, free } = kit.copy(model, 'prop'), tail = kit.fx.ribbon('ice', 0.28);
    let since = -1, off = 0;
    actor.visible = true;
    return {
      update(s, at, f) {
        if (s.data.hover && since < 0) since = f.time;
        off = Math.max(0, Math.min(1, off + (s.data.hover ? 1 : -1) * f.dt * 8));
        const a = Math.max(0, f.time - since) * TAU * 1.6, x = at.x + Math.cos(a) * ROUND * off, z = at.z + Math.sin(a) * ROUND * off;
        actor.position.set(x, at.y, z);
        actor.turn.copy(spun.setFromAxisAngle(UP, s.t * speed * TAU));
        actor.scale = size;
        if (tail && f.dt > 0) kit.fx.push(tail, x, at.y - 0.18, z, x, at.y + 0.18, z);
      },
      free() { if (tail) tail.on = false; free(); },
    };
  },
});
