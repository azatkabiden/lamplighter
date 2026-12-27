import type { Sim } from '../../src/core/api.ts';
import { change } from './change.ts';

/** Deliberate sabotage: the simulator itself is checked on it. */
export interface Plant {
  about: string;
  /** Number replacements. */
  set?: string[];
  /** Charms that together hit this many times harder. Singly each is ordinary. */
  bond?: { charms: string[]; damage: number };
  /** What the finding must contain. Empty: the game itself must hold the sabotage, there must be no findings. */
  expect: string;
}
export const plants: Record<string, Plant> = {
  raw: { about: 'raw damage: the scythe hits 25% harder', set: ['melee.scythe.hits.*.damage=*1.25'], expect: 'scythe' },
  bond: { about: 'charm pair: “Frost” and “Venom” together give another +50% damage', bond: { charms: ['frost', 'venom'], damage: 0.5 }, expect: 'frost+venom' },
  recharge: { about: 'infinite recharge: “Jar of Thunder” every 0.3 s', set: ['artifacts.thunder-jar.cooldown=0.3'], expect: 'thunder-jar' },
  held: { about: 'healing: “Life Spark” heals 3% per swing instead of 0.7%, but the 2% per second cap stays', set: ['charms.life-spark.levels.heal.2=0.03'], expect: '' },
  heal: { about: 'same, and healing from hits bypasses its own cap, up to the common 5%', set: ['charms.life-spark.levels.heal.2=0.03', 'COMBAT.caps.hitHeal=0.05'], expect: 'life-spark' },
  cap: { about: 'healing cap removed: up to 50% of health per second', set: ['COMBAT.caps.heal=0.5', 'COMBAT.caps.hitHeal=0.5', 'charms.life-spark.levels.heal.2=0.05'], expect: 'life-spark' },
  weak: { about: 'too weak: sling damage halved', set: ['ranged.sling.damage=*0.5'], expect: 'sling' },
  dull: { about: 'empty charm: third-rank “Sharpness” gives 3%', set: ['charms.sharp.levels.damage.2=0.03'], expect: 'sharp' },
  scrap: { about: "economy: salvaging a common item pays more than its price at Galka's", set: ['SCRAP.common=900'], expect: 'shop' },
  flood: { about: 'economy: foes got three times more embers', set: ['INCOME.foes=*3'], expect: 'embers' },
  armor: { about: 'armor: the shell has twice the health', set: ['armor.shell.health=2.6'], expect: 'shell' },
};

export function plant(name: string): (s: Sim) => void {
  const p = plants[name];
  if (!p) throw new Error(`No sabotage ${name}, there are: ${Object.keys(plants).join(', ')}`);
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
