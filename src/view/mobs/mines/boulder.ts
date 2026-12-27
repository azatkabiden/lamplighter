// Stonemason's boulder: crawls out of the floor before him, flies up, off the sledgehammer arcs into a circle and splits there.
import { sizeOf } from '../../fx/moment.ts';
import type { Foe, MobPart } from '../../stage/types.ts';

const ID = 'stonemason.throw', MODEL = 'mobs/mines/boulder';
/** Sledge hit on the boulder, windup fraction. Arc same as the dust in fx throws. */
const HIT = 0.45, ARC = 1.4, AHEAD = 0.8;
/** Pieces: how many, how many seconds they fly, their size. */
const BITS = 5, LIFE = 0.55;
type Actor = Parameters<NonNullable<MobPart['move']>>[0];
/** Slow tumble around a slanted axis. */
function tumble(it: Actor, a: number, x: number, y: number, z: number): void {
  const n = Math.sin(a / 2) / Math.hypot(x, y, z);
  it.turn.set(x * n, y * n, z * n, Math.cos(a / 2));
}
const after = (a: Foe): number => a.action!.t - a.action!.windup;

const whole: MobPart = {
  model: MODEL,
  when: (a) => a.action?.id === ID && a.action.t > 0.06 && after(a) < 0,
  move(it, a, at, height) {
    const act = a.action!, g = act.t / act.windup, top = 1.9 * sizeOf(a);
    const up = Math.min(1, g / HIT), q = Math.max(0, (g - HIT) / (1 - HIT)), far = AHEAD * sizeOf(a);
    const x0 = at.x + Math.cos(act.face) * far, z0 = at.z + Math.sin(act.face) * far, x = x0 + (act.x - x0) * q, z = z0 + (act.z - z0) * q;
    it.position.set(x, height(x, z) + (q > 0 ? top * (1 - q) + ARC * 4 * q * (1 - q) + 0.4 * q : -0.6 + (top + 0.6) * (1 - (1 - up) ** 2)), z);
    it.scale = 0.75 + 0.25 * up;
    tumble(it, 0.6 + act.t * 1.9, 0.8, 0.45, -0.35);
  },
};
const bit = (i: number): MobPart => ({
  model: MODEL,
  when: (a) => a.action?.id === ID && after(a) >= 0 && after(a) < LIFE,
  move(it, a, _at, height) {
    const act = a.action!, t = after(a), dir = act.face + (i * Math.PI * 2) / BITS + 0.5, far = 0.3 + (2.6 + (i % 3) * 0.7) * t, x = act.x + Math.cos(dir) * far, z = act.z + Math.sin(dir) * far;
    it.position.set(x, height(x, z) + 0.14 + Math.abs(0.3 + (3.4 + (i % 2) * 1.2) * t - 9.5 * t * t), z);
    it.scale = (0.34 + (i % 3) * 0.07) * Math.min(1, (LIFE - t) / 0.14);
    tumble(it, i * 1.7 + t * 9, Math.sin(dir), 0.3, -Math.cos(dir));
  },
});
export const boulder: readonly MobPart[] = [whole, ...Array.from({ length: BITS }, (_, i) => bit(i))];
