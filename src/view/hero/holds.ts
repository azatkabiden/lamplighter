// How the hero holds each weapon family: stance, second hand, hand shape. A family's hits are added by its ticket through addMoves from this same stance.
import type { Hero } from './body.ts';
import { SHAPES, type ShapeName } from './hands.ts';
import { addMoves, CALM } from './moves.ts';
import type { Key } from './track.ts';

type P3 = readonly [number, number, number];
export type Hold = {
  /** Stance: all family hits inherit from it. */
  base: Key;
  /** Second grip point along the handle, m. Only two-handed items have it. */
  second?: number;
  /** Item in the left hand: second dagger or the bow itself. The lantern is then on the hook. */
  offhand?: true;
  right?: ShapeName; left?: ShapeName;
  /** Rough item shape for checks: segments in its axes and radius. The finished model is checked on its own. */
  body: readonly (readonly [P3, P3, number])[];
};
const bar = (a: number, b: number, r: number): readonly [P3, P3, number] => [[0, a, 0], [0, b, 0], r];
const hold = (right: { at: P3; dir: P3; face?: P3 }, more: Partial<Key>, o: Omit<Hold, 'base'>): Hold => ({ ...o, base: { ...CALM, right, ...more } });

export const HOLDS: Readonly<Record<string, Hold>> = {
  hammer: { base: CALM, second: 0.3, body: [bar(-0.24, 0.5, 0.045), [[-0.3, 0.7, 0], [0.3, 0.7, 0], 0.17]] },
  axe: { base: CALM, second: 0.3, body: [bar(-0.24, 0.75, 0.045), [[0, 0.62, 0], [0.25, 0.62, 0], 0.09]] },
  sword: hold({ at: [-0.47, 0.78, 0.37], dir: [0.13, 0.77, 0.62], face: [1, 0, 0] }, {}, { body: [bar(-0.2, 1, 0.045)] }),
  // handle points forward: the chain hangs in front of the fist, not through it
  censer: hold({ at: [-0.58, 1, 0.3], dir: [0.65, 0.3, 0.7], face: [0, 1, 0] }, {}, { body: [bar(-0.18, 0.24, 0.045)] }),
  spear: hold({ at: [-0.48, 0.74, 0.09], dir: [0.63, 0.34, 0.7], face: [0, 1, 0] }, { second: 1, hook: 1, lean: [0.06, -0.25, 0], head: [-0.08, 0.3, 0.02] }, { second: 0.46, body: [bar(-0.24, 1.5, 0.04)] }),
  scythe: hold({ at: [-0.45, 0.7, 0.24], dir: [0.66, 0.64, 0.4], face: [0, 0, 1] }, { second: 1, hook: 1, lean: [0.06, -0.2, 0], head: [-0.08, 0.26, 0.02] }, { second: 0.44, body: [bar(-0.24, 1.35, 0.04), [[0, 1.3, 0], [0.5, 1.2, 0], 0.04]] }),
  daggers: hold({ at: [-0.41, 0.82, 0.42], dir: [0.41, 0.66, 0.63], face: [1, 0, 0] }, { left: { at: [0.39, 0.88, 0.39], dir: [-0.62, 0.78, 0.02] }, hook: 1 }, { offhand: true, left: 'grip', body: [bar(-0.17, 0.5, 0.04)] }),
  gloves: hold({ at: [-0.32, 0.98, 0.44], dir: [0.85, 0.52, 0.04], face: [0, 0, 1] }, { left: { at: [0.3, 1, 0.42], dir: [-0.78, 0.52, -0.35] }, hook: 1 }, { offhand: true, left: 'grip', body: [] }),
  // bow at the left shoulder, top outward: face open both from the front and the game camera
  bow: hold({ at: [-0.3, 0.85, 0.36], dir: [0.03, 0.98, 0.18], face: [0, 0, 1] }, { left: { at: [0.34, 0.94, 0.585], dir: [0.604, 0.797, -0.003] }, hook: 1 }, { offhand: true, right: 'string', left: 'grip', body: [bar(-0.6, 0.6, 0.04)] }),
  // a straight stock is held with both hands, like a spear: shoots where the axis points
  crossbow: hold({ at: [-0.4, 0.78, 0.16], dir: [0.62, 0.36, 0.7], face: [0, 1, 0] }, { second: 1, hook: 1, lean: [0.06, -0.2, 0], head: [-0.08, 0.26, 0.02] }, { second: 0.28, body: [bar(-0.28, 0.68, 0.045), [[0, 0.6, -0.32], [0, 0.6, 0.32], 0.03]] }),
  // the strap with bomb hangs before the fist like the censer bowl
  sling: hold({ at: [-0.58, 1, 0.3], dir: [0.65, 0.3, 0.7], face: [0, 1, 0] }, {}, { body: [bar(-0.17, 0.24, 0.045)] }),
  wand: hold({ at: [-0.46, 0.88, 0.4], dir: [0.19, 0.84, 0.51], face: [1, 0, 0] }, {}, { body: [bar(-0.12, 0.45, 0.04)] }),
  // fist on the rim, the ring faces outward, past the thigh
  disc: hold({ at: [-0.47, 0.84, 0.38], dir: [0.17, 0.89, 0.43], face: [0, 0, 1] }, {}, { right: 'pinch', body: [[[0, 0, 0.02], [0, 0, 0.32], 0.05]] }),
};
for (const [id, h] of Object.entries(HOLDS)) if (id !== 'hammer') addMoves(h.base, { [`${id}.idle`]: { keys: [h.base] } }, h.second);

/** Family by model name: 'melee/hammer-frost' is hammer. */
export const familyOf = (model: string): string => model.slice(model.lastIndexOf('/') + 1).split('-')[0];
/** Take a family's weapon: stance, second point and hand shapes. HeroView.arm does this along with the model. */
export function take(hero: Hero, family: string): void {
  const h = HOLDS[family];
  if (!h) throw new Error(`no grip “${family}”, there are: ${Object.keys(HOLDS).join(', ')}`);
  if (hero.idle !== `${family}.idle`) hero.since = 0;
  hero.rush = false;
  hero.idle = `${family}.idle`; hero.second = h.second ?? 0.3;
  hero.rightShape = SHAPES[h.right ?? 'grip']; hero.leftShape = SHAPES[h.left ?? 'bail'];
}
