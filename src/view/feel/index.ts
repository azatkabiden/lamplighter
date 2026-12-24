// Ощущение удара: событие мира → остановка картинки, толчок и тряска камеры. Тела врагов двигает recoil.ts, правила в rules.ts.
//   const feel = makeFeel(w, { shake, settings, play });
//   feel.on(e) внутри шага, feel.step() после шага, const { k, dt } = feel.frame(секунды кадра, доля шага), смотреть на feel.world
import type { GameEvent } from '../../core/events.ts';
import type { World } from '../../core/types.ts';
import type { Book } from '../fx/look.ts';
import { makeLag } from './lag.ts';
import { punchOf } from './rules.ts';

export { Recoil, type Comfort } from './recoil.ts';

/** Толчок гаснет за столько секунд. */
const KICK = 0.055;
/** Пыль там, где тело упало. */
export const book: Book = { effects: {
  'feel.land': { puffs: [{ shape: 'puff', ink: 'dust', n: 6, size: [0.22, 0.6], life: [0.3, 0.55], speed: [0.8, 2.2], lift: 0.25, drag: 4, from: 0.15 }], marks: [{ shape: 'ring', ink: 'dust', size: [0.25, 0.8], life: 0.3, band: 0.12 }] },
} };

export function makeFeel(w: World, o: { shake: (strength: number) => void; /** Тряска включена и не просили «меньше движения». */ moves: () => boolean; play: (e: GameEvent) => void }) {
  const push = { x: 0, z: 0 };
  const lag = makeLag(w, (e) => {
    const p = punchOf(e, w.hero.id);
    if (p) {
      lag.stop(p.stop, p.slow);
      if (o.moves()) {
        if (p.shake) o.shake(p.shake);
        const l = Math.hypot(p.x, p.z);
        // при нескольких целях толчок один, самый сильный
        if (l && p.kick >= Math.hypot(push.x, push.z)) { push.x = (p.x / l) * p.kick; push.z = (p.z / l) * p.kick; }
      }
    }
    o.play(e);
  });
  return {
    world: lag.shown, on: lag.on, step: lag.step,
    get behind(): number { return lag.behind; },
    /** Сдвиг камеры, м. */
    push: push as Readonly<typeof push>,
    frame(dt: number, alpha: number): { k: number; dt: number } {
      const fade = Math.exp(-dt / KICK);
      push.x *= fade; push.z *= fade;
      return lag.frame(dt, alpha);
    },
  };
}
export type Feel = ReturnType<typeof makeFeel>;
