// Кольцевая волна: гребень воды с пеной бежит от Жабы и садится к концу пути.
import type { Kit, Own, Thing, ThingLook } from '../../stage/types.ts';
import { UP } from '../common/index.ts';

const CREST = 'boss/toad/crest', N = 28, TAU = Math.PI * 2, FAR = 14;
export const wave: ThingLook = { uses: [CREST], make(kit: Kit): Own<Thing> {
  const list = Array.from({ length: N }, () => kit.copy(CREST, 'prop'));
  return {
    update(it, at, f) {
      const r = it.r - 0.4, low = Math.min(1, (r - 1) / 1.2) * Math.min(1, Math.max(0, (FAR - r) / 3));
      // вблизи куски налезают друг на друга, вдали тянутся: показываем столько, сколько влезает
      const size = Math.min(1.7, Math.max(0.6, (TAU * r) / N / 1.55)), shown = Math.min(N, Math.ceil((TAU * r) / (1.55 * size)));
      list.forEach((c, i) => {
        const a = (i / shown) * TAU + it.id, o = c.actor;
        o.visible = i < shown && low > 0.02;
        if (!o.visible) return;
        o.scale = size * (1 + 0.1 * Math.sin(i * 2.7 + f.clock * 9)); o.position.set(at.x + Math.sin(a) * r, at.y - 0.9 * size * (1 - low) - 0.05, at.z + Math.cos(a) * r); o.turn.setFromAxisAngle(UP, a);
      });
    },
    free() { for (const c of list) c.free(); },
  };
} };
