import type { Command } from '../../src/core/commands.ts';
import { buttons } from '../../src/core/make.ts';
import { makeRng } from '../../src/core/rng.ts';
import type { Difficulty, Item, Slot } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { expectedLevel, incomePerRun, INCOME, MAX_UPGRADES, scrapValue, shopCost, upgradeCost } from '../../src/data/formulas.ts';
import { DIFFICULTY } from '../../src/data/rules.ts';
import { homeRun } from '../../src/sim/campaign/index.ts';
import { starter } from '../../src/sim/loot/index.ts';
import { makePlan } from '../../src/sim/loot/plan.ts';
import { remember } from '../../src/sim/loot/roll.ts';
import { restock } from '../../src/sim/loot/shop.ts';
import { parts } from '../../src/sim/loot/state.ts';
import { createSim, newProfile } from '../../src/sim/sim.ts';
import { errand } from '../bot/menu.ts';
import { skills } from '../bot/skill.ts';
import { DIFFICULTIES } from '../bot/words.ts';
import type { Out } from './stands.ts';

const SLOTS: readonly Slot[] = ['melee', 'ranged', 'armor'];
/** Кто тратит. Первые трое ходят по лагерю как боты. Скряга платит, только когда вещь отстала от уровня. */
export const SPENDERS = ['weak', 'medium', 'strong', 'miser'];
/** Врагов на Ночи и Тьме больше: BALANCE обещает до +30% угольков. */
const RICH: Record<Difficulty, number> = { dusk: 1, night: 1.15, dark: 1.3 };

/**
 * Кампания без боёв: 45 вылазок подряд без неудач, доход по таблице, находки из настоящего плана, лагерь и лавка настоящие.
 * top: наибольший запас после лагеря, в доходах вылазки, без первых трёх. dry: сколько вылазок подряд не хватало даже на одно улучшение.
 */
export function purse(who: string, seed: number): Out {
  const p = starter(newProfile()), rng = makeRng(seed, 'purse'), skill = skills[who] ?? skills.medium, miser = who === 'miser', stock: number[] = [];
  let dry = 0, longest = 0;
  for (const difficulty of DIFFICULTIES) for (const level of Object.values(data.levels)) {
    const power = level.power[difficulty], income = incomePerRun(power);
    p.level = Math.max(p.level, Math.floor(expectedLevel(power)));
    const plan = makePlan(makeRng(seed * 1000 + stock.length, 'loot'), p, { power, from: difficulty, count: [6, 9], bonus: 0, items: 3, chests: 6, elites: DIFFICULTY[difficulty].elites[1], final: level.boss ? 'boss' : 'guard', level: difficulty === 'dusk' ? level.id : '' });
    p.embers += Math.floor(income * (INCOME.foes * RICH[difficulty] + INCOME.chests + INCOME.beacon));
    p.beacons[difficulty] = level.number + 1;
    const s = createSim(homeRun(p, { difficulty, power }, seed + stock.length), p);
    for (const it of [...plan.chests, ...plan.elites.flat(), ...plan.final]) { remember({ recent: parts(p).recent, seen: p.seenItems }, it); s.loot.give(it); }
    for (const id of [...plan.boxes, plan.artifact]) if (id && !p.artifacts.includes(id)) s.artifacts.own(id);
    restock(s, power);
    const done = new Set<string>(), worn = (): Item[] => SLOTS.map((slot) => s.loot.find(p.worn[slot])!);
    const open = worn().filter((it) => it.upgrades < MAX_UPGRADES), poor = open.length > 0 && open.every((it) => upgradeCost(it.power, it.upgrades) > p.embers);
    dry = poor ? dry + 1 : 0;
    longest = Math.max(longest, dry);
    for (let n = 0; n < 300; n++) {
      const c: Command | null = errand(s, skill, rng, done);
      if (!c) break;
      if (miser && ['buy', 'recut', 'refreshShop', 'transfer'].includes(c.type)) continue;
      if (miser && c.type === 'upgrade' && s.loot.find(c.uid)!.power >= power) break;
      s.step({ moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, held: buttons(false), pressed: [], commands: [c], assist: true });
    }
    stock.push(p.embers / income);
  }
  const late = stock.slice(3), over = late.filter((v) => v > 4).length;
  return { top: Math.max(...late), last: late.at(-1)!, dry: longest, over: over / late.length };
}

/** Сколько угольков вернётся с одного потраченного. Больше единицы: печатный станок. */
export function trade(_: string): Out {
  let shop = 0, upgrade = 0;
  for (let power = 1; power <= 140; power++) for (const rarity of ['common', 'rare', 'legendary'] as const) {
    if (rarity !== 'legendary') shop = Math.max(shop, scrapValue({ power, rarity, invested: 0 }) / shopCost(power));
    for (let done = 0, invested = 0; done < MAX_UPGRADES; done++) {
      const cost = upgradeCost(power + done, done), before = scrapValue({ power: power + done, rarity, invested });
      invested += cost;
      upgrade = Math.max(upgrade, (scrapValue({ power: power + done + 1, rarity, invested }) - before) / cost);
    }
  }
  return { shop, upgrade };
}
