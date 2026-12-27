// Check refusal reasons against real sim: empty means the command passes, words mean refusal. why.test.ts brings the world.
import type { Sim } from '../../../core/api.ts';
import type { Command } from '../../../core/commands.ts';
import { chance, int, makeRng, pick } from '../../../core/rng.ts';
import type { Item, Rarity, Slot } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { recutCost, transferCost, upgradeCost } from '../../../data/formulas.ts';
import { everything, whyBuy, whyEquip, whyLens, whyLevel, whyLock, whyPick, whyPotion, whyRecut, whyRefresh, whyReset, whyScrap, whySlot, whyTake, whyTransfer, whyUpgrade } from '../why.ts';
import type { Tools } from '../../kit/page/states.ts';

const SLOTS: Slot[] = ['melee', 'ranged', 'armor'], SERVICES = ['service:scrap', 'service:upgrade', 'service:transfer', 'service:shop', 'shop:artifacts', 'service:recut', 'service:potions'];

/** Random but possible progress: different places, combat, empty and full. */
function scene(t: Tools, seed: number): Sim {
  const r = makeRng(seed, 'why'), kind = pick(r, ['camp', 'camp', 'camp', 'campaign'] as const), s = t.createSim({ kind, level: kind === 'camp' ? 'camp' : 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: chance(r, 0.2) ? ['swap'] : [] }, t.starter(t.newProfile()), {}), p = s.w.profile;
  p.unlocked = SERVICES.filter(() => chance(r, 0.85));
  p.level = int(r, 1, 40);
  p.embers = pick(r, [0, 300, 3000, 1e6]);
  const make = (): Item => {
    const slot = pick(r, SLOTS), legend = chance(r, 0.25) ? pick(r, Object.values(data.legends).filter((l) => l.slot === slot)) : null, rarity: Rarity = legend ? 'legendary' : pick(r, ['common', 'rare'] as const);
    const it = t.makeItem(p, slot, legend?.family ?? pick(r, Object.keys(data[slot])), int(r, 1, 60), rarity, legend?.id ?? ''), pool = Object.values(data.charms).filter((c) => c.slot === slot).map((c) => c.id);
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
/** Purse exactly the price, every other time one ember short: the price on screen is what sim takes. */
function purse(s: Sim, seed: number, price: number): void { if (price > 1 && seed % 3) s.w.profile.embers = price - (seed % 3 - 1); }
/** Whether a command passed on an exact copy: the world itself doesn't change. */
function denied(t: Tools, seed: number, prepare: (s: Sim) => Command): { no: boolean; why: string; what: string } {
  const s = scene(t, seed), emit = s.emit, c = prepare(s), why = reasons.get(c)!;
  let no = false;
  s.emit = ((type: never, e: never) => { if (type === 'denied') no = true; emit(type, e); }) as Sim['emit'];
  s.command(c);
  return { no, why, what: JSON.stringify(c) };
}
const reasons = new Map<Command, string>();
const say = (c: Command, why: string): Command => { reasons.set(c, why); return c; };

/** wrong: first mismatch; seen: what answers each command met. */
export function agree(t: Tools): { n: number; wrong: string; seen: Record<string, string[]> } {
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
      (s) => { purse(s, seed, upgradeCost(any(s).power, any(s).upgrades)); return say({ type: 'upgrade', uid: any(s).uid }, whyUpgrade(s, any(s))); },
      (s) => { const all = everything(s.w.profile), legends = all.filter((it) => it.rarity === 'legendary'), to = legends[i % legends.length] ?? any(s), fit = all.filter((it) => it.slot === to.slot && it.power > to.power), from = fit[i % (fit.length || 1)] ?? any(s); if (from.power > to.power) purse(s, seed, transferCost(to.power, from.power)); return say({ type: 'transfer', legend: to.uid, from: from.uid }, whyTransfer(s, to, from)); },
      (s) => say({ type: 'charmPick', uid: any(s).uid, place: 0, option: 1 }, whyPick(s, any(s), 0)),
      (s) => { const level = (i % 4) as 0 | 1 | 2 | 3; return say({ type: 'charmLevel', uid: any(s).uid, place: 0, level }, whyLevel(s, any(s), 0, level)); },
      (s) => say({ type: 'charmsReset', uid: any(s).uid }, whyReset(s, any(s))),
      (s) => { purse(s, seed, recutCost(any(s).power)); return say({ type: 'recut', uid: any(s).uid, place: 0 }, whyRecut(s, any(s))); },
      (s) => say({ type: 'buy', index: i % 4 }, whyBuy(s, i % 4)),
      (s) => say({ type: 'refreshShop' }, whyRefresh(s)),
      (s) => { const id = i % 2 ? 'resin' : 'boiler'; return say({ type: 'potion', id }, whyPotion(s, id)); },
      (s) => { const id = i % 2 ? 'heat' : 'tide'; return say({ type: 'lens', id }, whyLens(s, id)); },
      (s) => { const c = { slot: (i % 3) as 0 | 1 | 2, id: ['bell', 'drum', ''][Math.floor(i / 3) % 3] }; return say({ type: 'artifactSlot', ...c }, whySlot(s, c)); },
    ];
    for (const ask of asks) {
      const { no, why, what } = denied(t, seed, ask), kind = JSON.parse(what).type as string;
      n++;
      // A press that changes nothing sim passes silently, but we tell the player in words.
      if (/^(Already|Empty$|No points here)/.test(why) && !no) continue;
      if ((why !== '') !== no) return { n, wrong: `seed ${seed}, ${what}: “${why}”, sim ${no ? 'refused' : 'accepted'}`, seen: {} };
      if (!seen.has(kind)) seen.set(kind, new Set());
      seen.get(kind)!.add(why.replace(/[\d\s]+/g, ' '));
    }
  }
  return { n, wrong: '', seen: Object.fromEntries([...seen].map(([kind, set]) => [kind, [...set]])) };
}
