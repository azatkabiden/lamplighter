// Hit feel: world event → picture freeze, camera kick and shake. Foe bodies are moved by recoil.ts, rules are in rules.ts.
// const feel = makeFeel(w, { shake, settings, play });
// feel.on(e) inside the tick, feel.step() after the tick, const { k, dt } = feel.frame(frame seconds, tick fraction), look at feel.world
import type { GameEvent } from '../../core/events.ts';
import type { World } from '../../core/types.ts';
import type { Book } from '../fx/look.ts';
import { makeLag } from './lag.ts';
import { punchOf } from './rules.ts';

export { Recoil, type Comfort } from './recoil.ts';

/** The kick dies out over this many seconds. */
const KICK = 0.055;
/** Dust where the body fell. */
export const book: Book = { effects: {
  'feel.land': { puffs: [{ shape: 'puff', ink: 'dust', n: 6, size: [0.22, 0.6], life: [0.3, 0.55], speed: [0.8, 2.2], lift: 0.25, drag: 4, from: 0.15 }], marks: [{ shape: 'ring', ink: 'dust', size: [0.25, 0.8], life: 0.3, band: 0.12 }] },
} };

export function makeFeel(w: World, o: { shake: (strength: number) => void; /** Shake is on and "reduce motion" wasn't requested. */ moves: () => boolean; play: (e: GameEvent) => void }) {
  const push = { x: 0, z: 0 };
  const lag = makeLag(w, (e) => {
    const p = punchOf(e, w.hero.id);
    if (p) {
      lag.stop(p.stop, p.slow);
      if (o.moves()) {
        if (p.shake) o.shake(p.shake);
        const l = Math.hypot(p.x, p.z);
        // with several targets there is one kick, the strongest
        if (l && p.kick >= Math.hypot(push.x, push.z)) { push.x = (p.x / l) * p.kick; push.z = (p.z / l) * p.kick; }
      }
    }
    o.play(e);
  });
  return {
    world: lag.shown, on: lag.on, step: lag.step,
    get behind(): number { return lag.behind; },
    /** Camera offset, m. */
    push: push as Readonly<typeof push>,
    frame(dt: number, alpha: number): { k: number; dt: number } {
      const fade = Math.exp(-dt / KICK);
      push.x *= fade; push.z *= fade;
      return lag.frame(dt, alpha);
    },
  };
}
export type Feel = ReturnType<typeof makeFeel>;
