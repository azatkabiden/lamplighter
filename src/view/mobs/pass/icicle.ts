// Сосулька Вьюги: падает остриём вниз и касается земли, когда кончается её зона.
import type { Kit, Own, Thing } from '../../stage/types.ts';

/** С какой высоты, м. */
const HIGH = 4.6;
export function icicle(kit: Kit): Own<Thing> {
  const copy = kit.copy('mobs/pass/icicle', 'prop');
  return {
    update(t, at, f) {
      const left = Math.min(1, Math.max(0, (t.until - f.time) / Math.max(0.01, t.until - t.since))), turn = (t.id % 7) * 0.9 + left * 1.5;
      copy.actor.visible = true;
      copy.actor.position.set(at.x, at.y - 0.15 + HIGH * (1 - (1 - left) ** 2), at.z);
      copy.actor.turn.set(0, Math.sin(turn / 2), 0, Math.cos(turn / 2));
    },
    free() { copy.free(); },
  };
}
