import type { Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import type { Actor, Blow, Id, Prop, Vec } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const N = data.worlds.mines.numbers;
/** Махина мира (вагонетка, лавина, стрелка часов) сбивает любого долей здоровья по рангу. За один проход раз: кого сбила, помнит предмет. */
export function crusher(tag: string, push = 2) {
  const knock = (base: number): Blow => blow({ tag, kind: 'hazard', scale: 'percent', base, push });
  const by = { hero: knock(N.cartHero), foe: knock(N.cartFoe), elite: knock(N.cartElite), big: knock(N.cartBig) };
  return {
    /** from: откуда пришёл удар, туда и не толкнёт. */
    hit(s: Sim, p: Prop, a: Actor, source: Id = 0, from: Vec = p): void {
      const key = `h${a.id}`;
      if (p.data[key] || a.dead || a.layer !== 'ground') return;
      p.data[key] = 1;
      s.combat.hit(a, a.id === s.w.hero.id ? by.hero : a.rank === 'guard' || a.rank === 'boss' ? by.big : a.rank === 'elite' ? by.elite : by.foe, { source, team: 'none', x: from.x, z: from.z });
    },
    /** Проход кончился: следующий собьёт снова. */
    clear(p: Prop): void { for (const k of Object.keys(p.data)) if (/^h\d/.test(k)) delete p.data[k]; },
  };
}
