// Причины отказа сверены с настоящим sim: пусто значит команда проходит, слова значат отказ.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import { chance, int, makeRng, pick } from '../../core/rng.ts';
import type { Item, Rarity, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { quiet } from '../../sim/examples/fight.ts';
import { makeItem } from '../../sim/loot/index.ts';
import { everything, whyBuy, whyEquip, whyLens, whyLevel, whyLock, whyPick, whyPotion, whyRecut, whyRefresh, whyReset, whyScrap, whySlot, whyTake, whyTransfer, whyUpgrade } from './why.ts';

const SLOTS: Slot[] = ['melee', 'ranged', 'armor'], SERVICES = ['service:scrap', 'service:upgrade', 'service:transfer', 'service:shop', 'shop:artifacts', 'service:recut', 'service:potions'];

/** Случайный, но возможный прогресс: разные места, бой, пустота и полнота. */
function scene(seed: number): Sim {
  const r = makeRng(seed, 'why'), kind = pick(r, ['camp', 'camp', 'camp', 'campaign'] as const), s = quiet({}, { kind, level: kind === 'camp' ? 'camp' : 'test', conditions: chance(r, 0.2) ? ['swap'] : [] }), p = s.w.profile;
  p.unlocked = SERVICES.filter(() => chance(r, 0.85));
  p.level = int(r, 1, 40);
  p.embers = pick(r, [0, 300, 3000, 1e6]);
  const make = (): Item => {
    const slot = pick(r, SLOTS), legend = chance(r, 0.25) ? pick(r, Object.values(data.legends).filter((l) => l.slot === slot)) : null, rarity: Rarity = legend ? 'legendary' : pick(r, ['common', 'rare'] as const);
    const it = makeItem(p, slot, legend?.family ?? pick(r, Object.keys(data[slot])), int(r, 1, 60), rarity, legend?.id ?? ''), pool = Object.values(data.charms).filter((c) => c.slot === slot).map((c) => c.id);
    it.charms = Array.from({ length: { common: 1, rare: 2, legendary: 3 }[rarity] }, (_, i) => { const chosen = chance(r, 0.7); return { options: [pool[i * 2], pool[i * 2 + 1]], pick: chosen ? 0 : -1, level: (chosen ? int(r, 0, 1) : 0) as 0 | 1 }; });
    return Object.assign(it, { locked: chance(r, 0.15), upgrades: pick(r, [0, 3, 12]), temporary: chance(r, 0.05) });
  };
  for (const [list, n] of [[p.bag, pick(r, [4, 57])], [p.chest, pick(r, [2, 120])], [p.wagon, pick(r, [0, 5])]] as const) for (let i = 0; i < n; i++) list.push(make());
  s.command({ type: 'refreshShop' });
  p.parts.loot!.freeUpgrade = chance(r, 0.2);
  p.parts.loot!.shop = chance(r, 0.8) ? { power: 10, items: [{ item: make(), price: 900 }, null, { item: make(), price: 90 }], artifact: chance(r, 0.7) ? { id: 'drum', price: 1500 } : null, refresh: 200, refreshed: chance(r, 0.3) } : null;
  p.artifacts = ['top', 'bell', 'hook'];
  p.artifactSlots = ['top', '', ''];
  p.lenses = ['plain', 'heat'];
  p.potions = ['resin', ...(chance(r, 0.5) ? ['boiler'] : [])];
  if (chance(r, 0.3)) s.command({ type: 'recut', uid: pick(r, p.bag).uid, place: 0 });
  if (chance(r, 0.5)) s.command({ type: 'scrap', uids: [pick(r, everything(p)).uid] });
  if (kind !== 'camp' && chance(r, 0.4)) s.w.hero.combatUntil = 1e6;
  return s;
}
/** Прошла ли команда на точной копии: сам мир не меняется. */
function denied(seed: number, prepare: (s: Sim) => Command): { no: boolean; why: string; what: string } {
  const s = scene(seed), emit = s.emit, c = prepare(s), why = reasons.get(c)!;
  let no = false;
  s.emit = ((type: never, e: never) => { if (type === 'denied') no = true; emit(type, e); }) as Sim['emit'];
  s.command(c);
  return { no, why, what: JSON.stringify(c) };
}
const reasons = new Map<Command, string>();
const say = (c: Command, why: string): Command => { reasons.set(c, why); return c; };

test('каждая причина отказа совпадает с решением sim', () => {
  const seen = new Map<string, Set<string>>();
  let n = 0;
  for (let seed = 1; seed <= 220; seed++) {
    const r = makeRng(seed, 'pick'), i = int(r, 0, 1e6);
    const any = (s: Sim): Item => { const all = everything(s.w.profile); return all[i % all.length]; };
    const asks: ((s: Sim) => Command)[] = [
      (s) => { const it = any(s); return say({ type: 'equip', uid: it.uid }, whyEquip(s, it)); },
      (s) => { const it = any(s); return say({ type: 'scrap', uids: [it.uid] }, whyScrap(s, it)); },
      (s) => { const p = s.w.profile, from = p.bag.includes(any(s)) ? 'bag' : p.chest.includes(any(s)) ? 'chest' : 'wagon', to = from === 'bag' ? 'chest' : 'bag'; return say({ type: 'take', uid: any(s).uid, from, to }, whyTake(s, any(s), to)); },
      (s) => say({ type: 'lock', uid: any(s).uid, on: true }, whyLock(s, any(s))),
      (s) => say({ type: 'upgrade', uid: any(s).uid }, whyUpgrade(s, any(s))),
      (s) => { const all = everything(s.w.profile), legends = all.filter((it) => it.rarity === 'legendary'), to = legends[i % legends.length] ?? any(s), fit = all.filter((it) => it.slot === to.slot && it.power > to.power), from = fit[i % (fit.length || 1)] ?? any(s); return say({ type: 'transfer', legend: to.uid, from: from.uid }, whyTransfer(s, to, from)); },
      (s) => say({ type: 'charmPick', uid: any(s).uid, place: 0, option: 1 }, whyPick(s, any(s), 0)),
      (s) => { const level = (i % 4) as 0 | 1 | 2 | 3; return say({ type: 'charmLevel', uid: any(s).uid, place: 0, level }, whyLevel(s, any(s), 0, level)); },
      (s) => say({ type: 'charmsReset', uid: any(s).uid }, whyReset(s, any(s))),
      (s) => say({ type: 'recut', uid: any(s).uid, place: 0 }, whyRecut(s, any(s))),
      (s) => say({ type: 'buy', index: i % 4 }, whyBuy(s, i % 4)),
      (s) => say({ type: 'refreshShop' }, whyRefresh(s)),
      (s) => { const id = i % 2 ? 'resin' : 'boiler'; return say({ type: 'potion', id }, whyPotion(s, id)); },
      (s) => { const id = i % 2 ? 'heat' : 'tide'; return say({ type: 'lens', id }, whyLens(s, id)); },
      (s) => { const c = { slot: (i % 3) as 0 | 1 | 2, id: ['bell', 'drum', ''][Math.floor(i / 3) % 3] }; return say({ type: 'artifactSlot', ...c }, whySlot(s, c)); },
    ];
    for (const ask of asks) {
      const { no, why, what } = denied(seed, ask), kind = JSON.parse(what).type as string;
      n++;
      // Нажатие, которое ничего не меняет, sim пропускает молча, а игроку говорим словами.
      if (/^(Уже|Пусто$|Очков здесь нет)/.test(why) && !no) continue;
      assert.equal(why !== '', no, `зерно ${seed}, ${what}: «${why}», sim ${no ? 'отказал' : 'принял'}`);
      if (!seen.has(kind)) seen.set(kind, new Set());
      seen.get(kind)!.add(why.replace(/[\d\s]+/g, ' '));
    }
  }
  for (const [kind, set] of seen) if (kind !== 'lock') assert.ok(set.has('') && set.size > 1, `${kind}: проверены и согласие, и отказ`);
  assert.equal(seen.size, 15);
  console.log(`сверено ${n} команд`);
});
