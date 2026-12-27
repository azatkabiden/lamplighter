import type { Sim } from '../../src/core/api.ts';
import type { Command } from '../../src/core/commands.ts';
import { chance, int, pick } from '../../src/core/rng.ts';
import type { RngState } from '../../src/core/rng.ts';
import type { Charm, Item, Slot } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { charmCost, growth, MAX_UPGRADES, RARITY, recutCost, transferCost, upgradeCost } from '../../src/data/formulas.ts';
import { HERO, SHOP, STORAGE, TRIALS } from '../../src/data/rules.ts';
import type { Skill } from './skill.ts';
import { DIFFICULTIES } from './words.ts';

const SLOTS: readonly Slot[] = ['melee', 'ranged', 'armor'];
/** This many times per visit one item task is requested, once every half second: past 24 s a newbie hint shows, from 60 s standing counts as stuck. */
const ASKS = 60;

/** DPS on one target adjusted for reach: how an experienced player compares items. */
function worth(it: Item): number {
  if (it.slot === 'armor') return data.armor[it.family].health;
  if (it.slot === 'ranged') { const f = data.ranged[it.family]; return (Math.max(f.damage * f.burst, f.drawnDamage) * f.ammo) / 200; }
  const { hits, walk } = data.melee[it.family], time = hits.reduce((v, h) => v + h.time, 0);
  return hits.reduce((v, h) => v + h.damage * Math.sqrt(h.reach) * Math.sqrt(1 + h.arc), 0) / time / 100 + walk * 0.2;
}
export function score(it: Item, skill: Skill): number {
  if (skill.taste === 'random') return { common: 0, rare: 10, legendary: 20 }[it.rarity] + it.power;
  const base = growth(it.power) * RARITY[it.rarity] * (1 + 0.04 * it.charms.length);
  return skill.taste === 'best' ? base * worth(it) : base;
}

/** A charm is chosen by card numbers: whichever has more. Weak presses at random. */
const gain = (id: string): number => { const { levels } = data.charms[id]; return Math.max(0, ...Object.entries(levels).map(([key, v]) => (['damage', 'speed', 'health', 'taken', 'crit', 'share'].includes(key) ? v[2] * (key === 'health' || key === 'taken' ? 1.5 : 1) : v[2] * 0.3)).filter((v) => v < 2)); };
function choose(c: Charm, skill: Skill, rng: RngState): 0 | 1 {
  if (skill.taste === 'random') return chance(rng, 0.5) ? 0 : 1;
  return gain(c.options[1]) > gain(c.options[0]) ? 1 : 0;
}
const pendingOf = (s: Sim): readonly string[] => s.w.profile.parts.loot?.scrap?.uids ?? [];
const wornBy = (s: Sim, it: Item): boolean => s.w.profile.worn[it.slot] === it.uid;

/** Tasks on the open inventory screen: equip, choose charms, spend points. Out of combat. */
export function outfit(s: Sim, skill: Skill, rng: RngState): Command | null {
  const p = s.w.profile, wait = pendingOf(s), home = s.w.run.kind === 'camp' || s.w.run.over !== '';
  for (const slot of SLOTS) {
    const now = s.loot.find(p.worn[slot]), all = [...p.bag, ...(home ? [...p.chest, ...p.wagon] : [])].filter((it) => it.slot === slot && !it.temporary && !wait.includes(it.uid));
    const best = all.reduce<Item | null>((a, it) => (!a || score(it, skill) > score(a, skill) ? it : a), null);
    // Trial-issued gear can't be changed.
    if (!best || now?.temporary || best.uid === p.worn[slot] || (now && score(best, skill) <= score(now, skill))) continue;
    if (p.bag.includes(best)) return { type: 'equip', uid: best.uid };
    if (p.bag.length < STORAGE.bag) return { type: 'take', uid: best.uid, from: p.chest.includes(best) ? 'chest' : 'wagon', to: 'bag' };
  }
  const worn = SLOTS.map((slot) => s.loot.find(p.worn[slot])).filter((it) => !!it);
  const idle = [p.bag, p.chest, p.wagon].flat().find((it) => !wornBy(s, it) && it.charms.some((c) => c.level > 0));
  if (idle && worn.some((it) => it.charms.some((c) => c.level < 3))) return { type: 'charmsReset', uid: idle.uid };
  for (const it of worn) for (const [place, c] of it.charms.entries()) if (c.pick < 0) return { type: 'charmPick', uid: it.uid, place, option: choose(c, skill, rng) };
  const free = s.enchants.points(), open = worn.flatMap((it) => it.charms.map((c, place) => ({ it, c, place }))).filter(({ c }) => c.level < 3 && charmCost(c.level + 1) - charmCost(c.level) <= free);
  if (open.length) {
    const { it, c, place } = skill.taste === 'random' ? pick(rng, open) : open.reduce((a, b) => (b.c.level < a.c.level ? b : a));
    return { type: 'charmLevel', uid: it.uid, place, level: (c.level + 1) as 1 | 2 | 3 };
  }
  for (const slot of [0, 1, 2] as const) {
    if (p.artifactSlots[slot] || p.level < HERO.artifactSlotLevels[slot]) continue;
    const spare = p.artifacts.filter((id) => !p.artifactSlots.includes(id));
    if (spare.length) return { type: 'artifactSlot', slot, id: skill.taste === 'random' ? pick(rng, spare) : spare[0] };
  }
  const junk = [p.bag, ...(home ? [p.chest, p.wagon] : [])].flat().filter((it) => !wornBy(s, it) && !it.locked && !it.temporary && !(it.rarity === 'legendary' && !home));
  if (s.campaign.unlocked('service:scrap') && !wait.length && junk.length > (home ? 0 : 20)) return { type: 'scrap', uids: junk.map((it) => it.uid) };
  return null;
}

/** Camp tasks in order. null — time to go. done remembers what was done this visit. */
export function errand(s: Sim, skill: Skill, rng: RngState, done: Set<string>): Command | null {
  const p = s.w.profile, once = (key: string): boolean => !done.has(key) && !!done.add(key);
  // Transfer before salvage: otherwise nothing to give away.
  const legend = s.campaign.unlocked('service:transfer') ? p.bag.find((it) => it.rarity === 'legendary' && !pendingOf(s).includes(it.uid) && skill.taste !== 'random') : undefined;
  if (legend) {
    const from = [...p.bag, ...p.chest].filter((it) => it.slot === legend.slot && it !== legend && it.rarity !== 'legendary' && !wornBy(s, it) && !it.locked && !pendingOf(s).includes(it.uid) && it.power > legend.power + 3).sort((a, b) => b.power - a.power)[0];
    if (from && transferCost(legend.power, from.power) <= p.embers && once(`transfer:${from.uid}`)) return { type: 'transfer', legend: legend.uid, from: from.uid };
  }
  // A command may be refused (tutorial hasn't taught the newcomer yet): request until the hint has time to show, then move on instead of standing in camp.
  const own = outfit(s, skill, rng);
  for (let i = 0; own && i < ASKS; i++) if (once(`${own.type} ${i}`)) return own;
  if (p.parts.loot?.scrap && once('commit')) return { type: 'scrapCommit' };
  const offer = p.parts.enchants?.recut;
  if (offer) return { type: 'recutPick', option: skill.taste === 'random' ? int(rng, 0, 2) as 0 | 1 | 2 : gain(offer.options[0]) >= gain(offer.options[1]) ? 0 : 1 };

  const shop = p.parts.loot?.shop;
  if (shop && s.campaign.unlocked('service:shop')) {
    if (shop.artifact && s.campaign.unlocked('shop:artifacts') && p.embers >= shop.artifact.price && once(`buy:${shop.artifact.id}`)) return { type: 'buy', index: SHOP.items };
    for (const [index, ware] of shop.items.entries()) {
      const now = ware && s.loot.find(p.worn[ware.item.slot]);
      if (ware && p.embers >= ware.price && score(ware.item, skill) > (now ? score(now, skill) : 0) * 1.05 && once(`buy:${ware.item.uid}`)) return { type: 'buy', index };
    }
    if (!shop.refreshed && p.embers > shop.refresh * 12 && once('refresh')) return { type: 'refreshShop' };
  }
  // Recut before upgrades: else there are never embers left for it.
  if (s.campaign.unlocked('service:recut') && once('recut') && chance(rng, 0.5)) {
    const it = s.loot.find(p.worn[pick(rng, SLOTS)]);
    if (it?.charms.length && p.embers > recutCost(it.power) * 2) return { type: 'recut', uid: it.uid, place: int(rng, 0, it.charms.length - 1) };
  }
  if (s.campaign.unlocked('service:upgrade')) {
    const worn = SLOTS.map((slot) => s.loot.find(p.worn[slot])).filter((it) => !!it && it.upgrades < MAX_UPGRADES && upgradeCost(it.power, it.upgrades) <= p.embers) as Item[];
    // Pull up the lagging item first, then the cheap one.
    if (worn.length) return { type: 'upgrade', uid: (skill.taste === 'random' ? pick(rng, worn) : worn.reduce((a, b) => (b.power + b.upgrades < a.power + a.upgrades ? b : a))).uid };
  }
  if (once('lens') && p.lenses.length > 1) return { type: 'lens', id: skill.taste === 'random' ? pick(rng, p.lenses) : p.lenses.reduce((a, b) => (data.lenses[b].damage >= data.lenses[a].damage ? b : a)) };
  if (once('potion') && s.campaign.unlocked('service:potions')) return { type: 'potion', id: skill.taste === 'random' ? pick(rng, p.potions) : p.potions.reduce((a, b) => (data.potions[b].heal / Math.sqrt(data.potions[b].time) > data.potions[a].heal / Math.sqrt(data.potions[a].time) ? b : a)) };
  return null;
}

/** Trial day by seed: each has its own. */
export const dayOf = (seed: number): string => new Date(Date.UTC(2030, 0, seed)).toISOString().slice(0, 10);
/** Tikhon's board: clock from app, three trials in order, then the daily chest. */
export function trials(s: Sim, seed: number, tried: number): Command | null {
  const m = s.w.mod.trials, date = dayOf(seed);
  if (m.date !== date) return { type: 'clock', date, now: Date.parse(date) };
  if (m.chest === 'open') return { type: 'trialPick', index: 0 };
  return tried < TRIALS.power.length ? { type: 'trialStart', index: tried as 0 | 1 | 2, date } : null;
}

/** Where to go: next level, and after two failures in a row on it, the previous one first for items. */
export function route(s: Sim, losses: number, until: number, diff: number): Command | null {
  const p = s.w.profile, step = DIFFICULTIES.findIndex((d, i) => p.beacons[d] < (i === diff ? until : 15));
  if (step < 0 || step > diff) return null;
  const difficulty = DIFFICULTIES[step], n = p.beacons[difficulty], back = losses >= 2 && losses % 2 === 0 && n > 0;
  const level = Object.values(data.levels).find((l) => l.number === n - (back ? 1 : 0))!;
  return { type: 'travel', level: level.id, difficulty };
}
