import type { PropBehaviour, Sim, ZoneBehaviour } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const N = data.levels['1-2'].numbers;
/** Удар по шляпке отбрасывает всех в REACH м от неё, касание только задевшего. Свет шляпки от удара и спор от вспышки. */
const REACH = 1.6, TOUCH = 0.12, REST = 1.2, FLY = 0.35, GLOW = 6, LIGHT = 6.5, EVERY = 0.5;

function bounce(s: Sim, p: Prop, reach: number): boolean {
  let any = false;
  if (s.w.time < (p.data.next ?? 0)) return any;
  for (const a of [...s.near(p.x, p.z, p.r + reach)]) {
    if (a.team !== 'foe' || a.dead || a.layer !== 'ground' || a.rank === 'guard' || a.rank === 'boss') continue;
    const dx = a.x - p.x, dz = a.z - p.z, d = hypot(dx, dz) || 1, far = N.push * (a.rank === 'elite' || a.weight === 'heavy' ? 0.5 : 1);
    s.ai.interrupt(a);
    s.nav.dash(a, a.x + (dx / d) * far, a.z + (dz / d) * far, FLY);
    any = true;
  }
  if (!any) return any;
  spring(s, p);
  return any;
}
function spring(s: Sim, p: Prop): void {
  p.data.next = s.w.time + REST;
  s.level.setProp(p, 'bounce', 0.9);
  s.emit('cue', { id: 'forest.bounce', actor: 0, x: p.x, z: p.z, value: p.r });
}
/** Шляпка-трамплин. Удар героя зажигает её: рядом со светящейся лечат споры. */
export const mushroom: PropBehaviour = {
  hit(s, p) {
    p.light = LIGHT; p.data.dark = s.w.time + GLOW;
    if (!bounce(s, p, REACH) && s.w.time >= (p.data.next ?? 0)) spring(s, p);
  },
  step(s, p) {
    if (p.light && p.data.dark && s.w.time >= p.data.dark) { p.light = 0; p.data.dark = 0; }
    bounce(s, p, TOUCH);
  },
  expire: (s, p) => s.level.setProp(p, 'idle'),
};

/** Облако спор: на свету лечит героя, доля здоровья в секунду. data.lit: светится, для вида. */
export const spores: ZoneBehaviour = {
  step(s, z) {
    z.data.lit = s.w.time < (z.data.glow ?? 0) || s.level.lit(z.x, z.z) ? 1 : 0;
    const me = s.hero.actor();
    if (!z.data.lit || me.hp <= 0 || me.hp >= me.maxHp || hypot(me.x - z.x, me.z - z.z) > z.shape.r || s.w.time < (z.data.next ?? 0)) return;
    z.data.next = s.w.time + EVERY;
    s.combat.heal(me, me.maxHp * N.heal * EVERY, 'zone');
  },
};
/** Вспышка заряжает споры светом. */
export function stepSpores(s: Sim): void {
  for (const e of s.events) if (e.type === 'flash') for (const z of s.w.zones) if (z.def === 'spores' && hypot(z.x - e.x, z.z - e.z) < e.r + z.shape.r) z.data.glow = s.w.time + GLOW;
}
