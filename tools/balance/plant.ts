import type { Sim } from '../../src/core/api.ts';
import { change } from './change.ts';

/** Нарочная порча: на ней проверяется сам симулятор. */
export interface Plant {
  about: string;
  /** Замены чисел. */
  set?: string[];
  /** Чары, которые вместе бьют во столько раз сильнее. Поодиночке каждая обычная. */
  bond?: { charms: string[]; damage: number };
  /** Что должно стоять в находке. Пусто: порчу обязана удержать сама игра, находок быть не должно. */
  expect: string;
}
export const plants: Record<string, Plant> = {
  raw: { about: 'сырой урон: коса бьёт на 25% сильнее', set: ['melee.scythe.hits.*.damage=*1.25'], expect: 'scythe' },
  bond: { about: 'пара чар: «Иней» и «Отрава» вместе дают ещё +50% урона', bond: { charms: ['frost', 'venom'], damage: 0.5 }, expect: 'frost+venom' },
  recharge: { about: 'бесконечная перезарядка: «Банка грома» раз в 0,3 с', set: ['artifacts.thunder-jar.cooldown=0.3'], expect: 'thunder-jar' },
  held: { about: 'лечение: «Искра жизни» лечит 3% за взмах вместо 0,7%, но потолок 2% в секунду на месте', set: ['charms.life-spark.levels.heal.2=0.03'], expect: '' },
  heal: { about: 'то же, и лечение от ударов идёт мимо своего потолка, до общих 5%', set: ['charms.life-spark.levels.heal.2=0.03', 'COMBAT.caps.hitHeal=0.05'], expect: 'life-spark' },
  cap: { about: 'потолок лечения снят: до 50% здоровья в секунду', set: ['COMBAT.caps.heal=0.5', 'COMBAT.caps.hitHeal=0.5', 'charms.life-spark.levels.heal.2=0.05'], expect: 'life-spark' },
  weak: { about: 'слишком слабая: урон пращи вдвое меньше', set: ['ranged.sling.damage=*0.5'], expect: 'sling' },
  dull: { about: 'пустая чара: «Острота» третьей ступени даёт 3%', set: ['charms.sharp.levels.damage.2=0.03'], expect: 'sharp' },
  scrap: { about: 'экономика: разбор обычной вещи дороже её цены у Галки', set: ['SCRAP.common=900'], expect: 'shop' },
  flood: { about: 'экономика: врагам положили втрое больше угольков', set: ['INCOME.foes=*3'], expect: 'embers' },
  armor: { about: 'броня: у панциря вдвое больше здоровья', set: ['armor.shell.health=2.6'], expect: 'shell' },
};

export function plant(name: string): (s: Sim) => void {
  const p = plants[name];
  if (!p) throw new Error(`Нет порчи ${name}, есть: ${Object.keys(plants).join(', ')}`);
  p.set?.forEach(change);
  const { bond } = p;
  return (s) => {
    if (!bond) return;
    const ids = bond.charms.map((id) => `charm.${id}`), first = s.reg.perks[ids[0]], own = first.dealing;
    s.reg.perks[ids[0]] = { ...first, dealing(it, me, perk, hit, target) {
      own?.(it, me, perk, hit, target);
      if (ids.every((id) => me.perks.some((x) => x.id === id))) hit.mul *= 1 + bond.damage;
    } };
  };
}
