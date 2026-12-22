import type { LootApi, Module, Sim } from '../../core/api.ts';
import { hypot } from '../../core/math.ts';
import { int, pick, weighted } from '../../core/rng.ts';
import type { Item, Profile, Rarity, Slot } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { WEIGHT, xpToNext } from '../../data/formulas.ts';

const CHANCE: Record<string, [number, number, number]> = { plain: [70, 27, 3], guard: [70, 27, 3], elite: [0, 90, 10], boss: [0, 80, 20] };
const CHARMS = { common: 1, rare: 2, legendary: 3 };

export function makeItem(profile: Profile, slot: Slot, family: string, power: number, rarity: Rarity = 'common', legend = ''): Item {
  return { uid: `i${profile.nextUid++}`, slot, family, legend, rarity, power, charms: [], upgrades: 0, invested: 0, locked: false, fresh: true, temporary: false };
}

/** Стартовый набор новой игры. */
export function starter(profile: Profile): Profile {
  const kit: [Slot, string][] = [['melee', 'sword'], ['ranged', 'bow'], ['armor', 'cloak']];
  for (const [slot, family] of kit) {
    const item = makeItem(profile, slot, family, 1);
    profile.bag.push(item);
    profile.worn[slot] = item.uid;
  }
  return profile;
}

const api = (s: Sim): LootApi => ({
  drop(kind, x, z, o = {}) {
    const d = { id: s.newId(), kind, x, z, from: { x, z }, amount: 0, ref: '', item: null, bornAt: s.w.time, until: FOREVER, dead: false, ...o };
    s.w.drops.push(d);
    s.emit('drop', { drop: d.id, kind, x, z });
    return d;
  },
  rollItem(power, rank) {
    const rng = s.w.rng.loot;
    const slot = pick(rng, ['melee', 'ranged', 'armor'] as const);
    let rarity = (['common', 'rare', 'legendary'] as const)[weighted(rng, CHANCE[rank])];
    const legends = Object.values(data.legends).filter((l) => l.slot === slot);
    if (rarity === 'legendary' && !legends.length) rarity = 'rare';
    const legend = rarity === 'legendary' ? pick(rng, legends) : null;
    const item = makeItem(s.w.profile, slot, legend?.family ?? pick(rng, Object.keys(data[slot])), Math.max(1, Math.floor(power + int(rng, -3, 4))), rarity, legend?.id);
    const charms = Object.values(data.charms).filter((c) => c.slot === slot);
    if (charms.length) for (let i = 0; i < CHARMS[rarity]; i++) item.charms.push({ options: [pick(rng, charms).id, pick(rng, charms).id], pick: -1, level: 0 });
    return item;
  },
  give(item) {
    const p = s.w.profile;
    (p.bag.length < 60 ? p.bag : p.wagon).push(item);
    s.w.run.found.push(item.uid);
  },
  embers(amount, why) {
    const p = s.w.profile;
    if (p.embers + amount < 0) return false;
    p.embers += amount;
    if (amount > 0) s.w.run.embers += amount;
    s.emit('embers', { amount, total: p.embers, why });
    return true;
  },
  xp(amount) {
    const p = s.w.profile;
    p.xp += amount;
    s.w.run.xp += amount;
    s.emit('xp', { amount, level: p.level });
    while (p.level < 60 && p.xp >= xpToNext(p.level)) { p.xp -= xpToNext(p.level); p.level++; s.emit('levelUp', { level: p.level }); }
  },
  find: (uid) => {
    const p = s.w.profile;
    for (const list of [p.bag, p.chest, p.wagon]) for (const it of list) if (it.uid === uid) return it;
    return null;
  },
});

function pickup(s: Sim): void {
  const me = s.hero.actor();
  if (me.hp <= 0) return;
  for (const d of s.w.drops) {
    if (d.dead || hypot(d.x - me.x, d.z - me.z) > 1.5) continue;
    d.dead = true;
    if (d.kind === 'embers') s.loot.embers(d.amount, 'drop');
    else if (d.kind === 'spark') s.combat.heal(me, me.maxHp * 0.06 * (1 + me.mods.sparkHeal), 'spark');
    else if (d.item) s.loot.give(d.item);
    else if (d.kind === 'artifact') s.artifacts.own(d.ref);
    s.emit('pickup', { kind: d.kind, amount: d.amount, ref: d.ref, item: d.item });
  }
}

/** Заглушка T18: угольки, искры, опыт, находки. */
export const loot: Module<'loot'> = {
  name: 'loot', api,
  steps: { settle: pickup },
  on: {
    kill(s, e) {
      if (!e.reward || e.source === 0) return;
      const weight = e.rank === 'plain' ? WEIGHT[e.weight] : WEIGHT[e.rank];
      s.loot.xp(weight * e.reward);
      s.loot.drop('embers', e.x, e.z, { amount: weight * e.reward });
      if (s.rnd('loot') < 0.08) s.loot.drop('spark', e.x, e.z);
      if (e.rank !== 'plain') s.loot.drop('item', e.x, e.z, { item: s.loot.rollItem(e.power + 3, e.rank) });
    },
  },
};
