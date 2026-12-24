// Ком лавинщика катится по земле: сколько проехал, на столько и повернулся.
import type { Kit, Own, Thing } from '../../stage/types.ts';

/** Радиус самой модели, м. Вырастает из снега за GROW секунд. */
const R = 1.38, GROW = 0.18;
export function greatBall(kit: Kit): Own<Thing> {
  const copy = kit.copy('mobs/pass/great-ball', 'prop');
  let x = NaN, z = 0, roll = 0, born = 0;
  return {
    update(_t, at, f) {
      if (Number.isNaN(x)) { x = at.x; z = at.z; born = f.time; }
      roll = (roll + Math.hypot(at.x - x, at.z - z) / R) % (2 * Math.PI);
      x = at.x; z = at.z;
      const k = Math.min(1, 0.6 + (0.4 * (f.time - born)) / GROW), a = at.turn / 2, b = roll / 2;
      copy.actor.visible = true;
      copy.actor.position.set(x, at.y + R * k - 0.1 + 0.05 * Math.abs(Math.sin(roll * 2)), z);
      copy.actor.turn.set(Math.cos(a) * Math.sin(b), Math.sin(a) * Math.cos(b), -Math.sin(a) * Math.sin(b), Math.cos(a) * Math.cos(b));
    },
    free() { copy.free(); },
  };
}
