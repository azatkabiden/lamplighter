// Вагонетка Приказчика и рельсы под ней: выскакивают из земли по звену и держатся, пока она не проедет.
import type { Copy, Kit, Own, Thing } from '../../stage/types.ts';

/** Длина звена, м. Волна звеньев бежит с такой скоростью, м/с; одно встаёт за rise секунд. */
const LINK = 2, WAVE = 45, RISE = 0.18;
export function rails(kit: Kit, t: Thing): Own<Thing> {
  const links: Copy[] = Array.from({ length: Math.max(1, Math.round(t.w / LINK)) }, () => kit.copy('mobs/mines/rails', 'prop'));
  let born = -1;
  return {
    update(_t, at, f) {
      if (born < 0) born = f.time;
      const sin = Math.sin(at.turn), cos = Math.cos(at.turn);
      links.forEach(({ actor }, i) => {
        const far = (i + 0.5) * LINK, k = Math.min(1, Math.max(0, (f.time - born - far / WAVE) / RISE)), x = at.x + sin * far, z = at.z + cos * far;
        actor.visible = k > 0;
        // подскакивает выше места и садится
        actor.position.set(x, kit.height(x, z) - 0.25 * (1 - k) + 0.25 * Math.sin(k * Math.PI), z);
        actor.turn.set(0, Math.sin(at.turn / 2), 0, Math.cos(at.turn / 2));
      });
    },
    free() { for (const l of links) l.free(); },
  };
}
export function cart(kit: Kit): Own<Thing> {
  const copy = kit.copy('mobs/mines/cart', 'prop');
  return {
    update(_t, at, f) {
      // колёса стучат на стыках
      const beat = Math.abs(Math.sin(f.time * 22));
      copy.actor.visible = true;
      copy.actor.position.set(at.x, at.y + 0.06 + 0.05 * beat, at.z);
      const half = (at.turn + 0.025 * Math.sin(f.time * 31)) / 2;
      copy.actor.turn.set(0, Math.sin(half), 0, Math.cos(half));
    },
    free() { copy.free(); },
  };
}
