import type { LootApi, Module, Sim } from '../../core/api.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import { chance } from '../../core/rng.ts';
import type { Drop, Rank, Rarity, Run, Slot } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { embersPerWeight, incomeOf, incomePerRun, WEIGHT, xpPerWeight, xpToNext } from '../../data/formulas.ts';
import { HERO } from '../../data/rules.ts';
import { give, lend, lock, lose, seen, take, unlend } from './bag.ts';
import { settleDrops } from './ground.ts';
import { planOf } from './plan.ts';
import { memoryOf, named, roll } from './roll.ts';
import { buy, refreshShop, reshelve, restock, wares } from './shop.ts';
import { earn, junk, keep, scrap, scrapCommit, scrapUndo, spend, transfer, upgrade } from './smith.ts';
import { find, freshState, limitOf, lootFrom, parts, state } from './state.ts';

export { makeItem, starter } from './roll.ts';
export { scrapEnded } from './smith.ts';

/** Подбор: как близко и через сколько секунд после выпадения, чтобы вещь успела вылететь. */
const REACH = 1.5, POP = 0.4;

/** Отдать находку герою. */
function grant(s: Sim, d: Drop): void {
  const p = s.w.profile, me = s.hero.actor();
  d.dead = true;
  if (d.kind === 'artifact' && p.artifacts.includes(d.ref)) return;
  if (d.kind === 'embers') earn(s, d.amount, 'drop');
  else if (d.kind === 'spark') s.combat.heal(me, me.maxHp * HERO.spark.heal * (1 + me.mods.sparkHeal), 'spark');
  else if (d.kind === 'item') give(s, d.item!);
  else if (d.kind === 'artifact') { s.artifacts.own(d.ref); reshelve(s); }
  else { const list = d.kind === 'note' ? p.notes : p.lenses; if (!list.includes(d.ref)) list.push(d.ref); }
  s.emit('pickup', { kind: d.kind, amount: d.amount, ref: d.ref, item: d.item, ...(d.item && p.wagon.includes(d.item) ? { wagon: true } : {}) });
}

function drop(s: Sim, kind: Drop['kind'], x: number, z: number, o: Partial<Drop> = {}): Drop {
  const { run, time, profile } = s.w, mine = state(s), d: Drop = { id: s.newId(), kind, x, z, from: { x, z }, amount: 0, ref: '', item: null, bornAt: time, until: FOREVER, dead: false, ...o };
  if (kind === 'embers') {
    const sum = d.amount * (1 + s.hero.actor().mods.embers) * (1 + mine.bonus) + mine.change;
    d.amount = Math.floor(sum);
    mine.change = sum - d.amount;
  }
  if ((mine.barren && kind !== 'spark') || (kind === 'embers' && d.amount <= 0) || (kind === 'item' && !d.item)) { d.dead = true; return d; }
  if (d.item) named(profile, d.item);
  // Рядом, но не в стене, воде или пропасти. Угол от номера: несколько находок не ложатся друг на друга.
  const a = d.id * 2.4, at = s.nav.nearest(x + cos(a) * 0.7, z + sin(a) * 0.7, 0.3);
  d.x = at.x;
  d.z = at.z;
  s.w.drops.push(d);
  s.emit('drop', { drop: d.id, kind, x: d.x, z: d.z });
  // В лагере и на итогах подбирать некому.
  if (run.kind === 'camp' || run.over) grant(s, d);
  return d;
}

function xp(s: Sim, amount: number): void {
  const p = s.w.profile;
  p.xp += amount;
  s.w.run.xp += amount;
  s.emit('xp', { amount, level: p.level });
  while (p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    if (p.level < HERO.maxLevel) { p.level++; s.emit('levelUp', { level: p.level }); continue; }
    // Дар огня.
    const me = s.hero.actor(), item = s.loot.rollItem(s.w.run.power, 'elite', 'rare');
    s.emit('cue', { id: 'loot.gift', actor: me.id, x: me.x, z: me.z, value: 0 });
    s.loot.drop('item', me.x, me.z, { item });
  }
}

const api = (s: Sim): LootApi => ({
  drop: (kind, x, z, o) => drop(s, kind, x, z, o),
  rollItem(power: number, rank: Rank, rarity?: Rarity, slot?: Slot) {
    const { run, profile, rng } = s.w, plan = rank === 'plain' && !rarity && !slot && power === run.power ? planOf(s) : null;
    const next = plan?.chests.shift();
    if (next && plan!.hammer) { plan!.hammer = false; parts(profile).hammer = true; }
    return named(profile, next ?? roll(rng.loot, profile, memoryOf(profile), { power, rank, rarity, slot, from: lootFrom(s), limit: limitOf(s) }));
  },
  give: (item) => give(s, item),
  embers(amount, why) {
    const whole = Math.floor(amount);
    if (whole < 0) return spend(s, -whole, why);
    if (whole > 0) earn(s, whole, why);
    return true;
  },
  xp: (amount) => { if (amount > 0) xp(s, amount); },
  find: (uid) => find(s.w.profile, uid),
  junk: () => junk(s),
  settleScrap: () => scrapCommit(s),
  lend: (slot, family, power) => lend(s, slot, family, power),
  lose: (uids) => lose(s, uids),
  complete: (run) => { complete(s, run); },
});

function pickup(s: Sim): void {
  const me = s.hero.actor(), { time, drops } = s.w;
  if (me.hp <= 0) return;
  for (const d of [...drops]) {
    if (d.dead || time - d.bornAt < POP || hypot(d.x - me.x, d.z - me.z) > REACH || (d.kind === 'spark' && me.hp >= me.maxHp)) continue;
    grant(s, d);
  }
}

/** Вылазка завершена: счёт до обещанной легендарной и новый завоз у Галки. */
function complete(s: Sim, run: Run): boolean {
  const p = s.w.profile, mine = parts(p);
  if (mine.done || state(s).idle || run.kind === 'camp') return false;
  mine.done = true;
  // Вещь на земле ещё станет находкой. found: поднятое за прежнюю вылазку уже в лагере.
  const lucky = mine.legend === run.kind || run.found.some((uid) => find(p, uid)?.rarity === 'legendary') || s.w.drops.some((d) => !d.dead && d.item?.rarity === 'legendary');
  mine.dry = lucky ? 0 : mine.dry + 1;
  mine.legend = '';
  restock(s, wares(s, run));
  return true;
}

export const loot: Module<'loot'> = {
  name: 'loot', api,
  start(s) {
    s.w.mod.loot = freshState();
    const mine = parts(s.w.profile), { kind } = s.w.run;
    scrapCommit(s);
    unlend(s);
    // Спуск в Бездну это много этажей, у остальных вылазок счёт свой.
    // Лагерь счёт не трогает: оборванную вылазку завершают уже из него.
    if (kind !== 'camp') mine.done = false;
    if (kind !== 'camp' && kind !== 'abyss') mine.legend = '';
  },
  steps: {
    // На первом шаге, а не в start: abyss и trials успевают поставить bonus, barren и idle.
    input(s) { planOf(s); if (state(s).idle) parts(s.w.profile).done = true; },
    settle(s) {
      settleDrops(s);
      pickup(s);
      const { scrap: wait } = parts(s.w.profile);
      if (wait && wait.until <= s.w.time) scrapCommit(s);
    },
  },
  on: {
    kill(s, e) {
      const { run, rng } = s.w;
      if (e.reward <= 0) return;
      // Голод: искра чаще.
      const luck = run.conditions.reduce((v, id) => Math.max(v, data.conditions[id]?.numbers.spark ?? 0), HERO.spark.chance);
      if (chance(rng.loot, luck)) s.loot.drop('spark', e.x, e.z);
      if (state(s).barren || run.kind === 'camp') return;
      const weight = (e.rank === 'plain' ? WEIGHT[e.weight] : WEIGHT[e.rank]) * e.reward, plan = planOf(s)!;
      s.loot.xp(weight * xpPerWeight(run.power, s.hero.power()));
      s.loot.drop('embers', e.x, e.z, { amount: weight * embersPerWeight(run.power) });
      const final = e.rank === 'guard' || e.rank === 'boss';
      for (const item of final ? plan.final.splice(0) : e.rank === 'elite' ? (plan.elites.shift() ?? []) : []) s.loot.drop('item', e.x, e.z, { item });
      if (final && plan.artifact) { s.loot.drop('artifact', e.x, e.z, { ref: plan.artifact }); plan.artifact = ''; }
    },
    prop(s, e) {
      if (e.def !== 'chest' || e.state !== 'open') return;
      const ref = planOf(s)?.boxes.shift();
      if (ref) s.loot.drop('artifact', e.x, e.z, { ref });
    },
    // Вещь и линзу первой победы вручает campaign.
    beacon(s) {
      if (!complete(s, s.w.run)) return;
      const me = s.hero.actor();
      s.loot.drop('embers', me.x, me.z, { amount: incomePerRun(s.w.run.power) * incomeOf(s.w.run).beacon });
    },
    runOver(s, e) {
      // Что выпало, то найдено: забывать на земле нечего.
      for (const d of [...s.w.drops]) if (!d.dead && d.kind !== 'spark') grant(s, d);
      if (e.result === 'win') s.loot.complete(s.w.run);
      else parts(s.w.profile).legend = '';
      if (s.w.run.kind === 'trial') unlend(s);
    },
    equipped(s, e) { keep(s, e.uid); },
  },
  commands: { take, scrap, scrapUndo, scrapCommit, upgrade, transfer, buy, refreshShop, lock, seen },
};
