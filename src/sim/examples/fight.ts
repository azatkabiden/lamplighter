import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { buttons } from '../../core/make.ts';
import type { RunSpec } from '../../core/types.ts';
import { makeItem, starter } from '../loot/index.ts';
import { createSim, newProfile } from '../sim.ts';
import type { SimOptions } from '../sim.ts';

export const emptyInput = (): Input => ({ moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, held: buttons(false), pressed: [], commands: [], assist: true });

/** Арена без волн: враги только те, кого поставили. */
export const quiet = (o: SimOptions = {}, spec: Partial<RunSpec> = {}): Sim =>
  createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [], ...spec }, starter(newProfile()), o);

/**
 * Долгий бой: герой с сильной бронёй бьётся по простому правилу, без случайности. Уровень 'test' это арена с волнами:
 * дорогу по настоящей карте это правило не находит.
 */
export function longFight(seed: number, o: SimOptions = {}, level = 'test'): Sim {
  const profile = starter(newProfile());
  const armor = makeItem(profile, 'armor', 'cloak', 90);
  profile.bag.push(armor);
  profile.worn.armor = armor.uid;
  profile.artifacts.push('bell');
  profile.artifactSlots[0] = 'bell';
  return createSim({ kind: 'campaign', level, difficulty: 'dusk', power: 1, seed, conditions: [] }, profile, o);
}

export function fightInput(s: Sim, i: Input): Input {
  const me = s.hero.actor();
  let best = null, dist = 1e9;
  for (const a of s.w.actors) {
    const d = (a.x - me.x) * (a.x - me.x) + (a.z - me.z) * (a.z - me.z);
    if (a.team === 'foe' && d < dist) { best = a; dist = d; }
  }
  const len = Math.sqrt(dist);
  i.pressed.length = 0;
  i.moveX = i.moveZ = 0;
  i.held.melee = i.held.ranged = false;
  if (best) {
    i.aimX = best.x;
    i.aimZ = best.z;
    if (len > 1.8) {
      const x = (best.x - me.x) / len, z = (best.z - me.z) / len;
      // Каждые три секунды секунду идёт вбок: так обходит камни.
      const aside = s.w.tick % 180 < 60;
      i.moveX = aside ? -z : x;
      i.moveZ = aside ? x : z;
    }
    i.held.melee = len < 2.4;
    i.held.ranged = len > 5;
  }
  if (s.w.tick % 170 === 0) i.pressed.push('dodge');
  if (s.w.hero.flash >= 100) i.pressed.push('flash');
  if (s.w.tick % 700 === 0) i.pressed.push('art1', 'potion');
  return i;
}
