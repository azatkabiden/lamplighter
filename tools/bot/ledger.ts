import type { Sim } from '../../src/core/api.ts';
import type { Command } from '../../src/core/commands.ts';
import type { GameEvent } from '../../src/core/events.ts';
import type { Charm, Item, Slot } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { charmCost, embersPerWeight, incomeOf, incomePerRun, MAX_UPGRADES, recutCost, scrapValue, transferCost, upgradeCost, WEIGHT, xpPerWeight, xpToNext, achievementReward } from '../../src/data/formulas.ts';
import { ABYSS, ARTIFACT_GIFTS, HERO, SHOP, STORAGE, TRIALS } from '../../src/data/rules.ts';
import type { Deed } from './game.ts';
import type { Kind } from './guard.ts';

/*
 * Счётная книга: что было у героя до действия, что положено получить и отдать за него, и что вышло.
 * Цены и правила берутся из data, а не из sim: ошибка в sim не попадёт в обе стороны сверки.
 */
export type Fault = { kind: Kind; what: string } | null;
interface Row { slot: Slot; rarity: Item['rarity']; power: number; upgrades: number; invested: number; locked: boolean; temporary: boolean; starter: boolean; legend: string; charms: string }
interface Book {
  camp: boolean; embers: number; level: number; xp: number;
  items: Map<string, Row>;
  /** Уже найденное и открытое: пропасть не может ничто. */
  kept: string[];
  slots: string[]; worn: Record<Slot, string>;
  waiting: string[]; free: boolean; recut: { uid: string; place: number; options: readonly string[] } | null;
  /** Чары каждой вещи, как они есть: команда меняет одну из них. */
  charms: Map<string, Pick<Charm, 'options' | 'pick' | 'level'>[]>;
  /** Артефакты в плане вылазки: у стража и в следующем сундуке. */
  gift: string; box: string; owned: string[];
  shop: { items: ({ uid: string; price: number } | null)[]; artifact: { id: string; price: number } | null; refresh: number } | null;
  /** На земле: угольков всего и вещи. */
  lying: number; ground: string[];
  /** Украшения, обещанные за достижения. */
  gifts: number;
  done: boolean; barren: boolean;
  /** Спуск в Бездну: сколько угольков и какие находки на кону. Идущее испытание: его плата. */
  stake: { embers: number; found: string[] } | null; trial: number;
}
/** Проверка целиком раз в столько шагов, если ничего не случилось. */
const EVERY = 60;
const HEARD = new Set(['pickup', 'embers', 'xp', 'kill', 'prop', 'beacon', 'equipped', 'runOver', 'drop', 'levelUp', 'secret', 'cue']);

/** Чары строкой: варианты, выбор и ступень. */
const charmsOf = (list: readonly Pick<Charm, 'options' | 'pick' | 'level'>[]): string => list.map((c) => `${c.options.join('/')}:${c.pick}:${c.level}`).join(' ');
const rowOf = (it: Item): Row => ({ slot: it.slot, rarity: it.rarity, power: it.power, upgrades: it.upgrades, invested: it.invested, locked: it.locked, temporary: it.temporary, starter: !!it.starter, legend: it.legend, charms: charmsOf(it.charms) });

function read(s: Sim): Book {
  const p = s.w.profile, loot = p.parts.loot, all = [...p.bag, ...p.chest, ...p.wagon], drops = s.w.drops.filter((d) => !d.dead);
  return {
    camp: s.w.run.kind === 'camp', embers: p.embers, level: p.level, xp: p.xp,
    items: new Map(all.map((it) => [it.uid, rowOf(it)])),
    kept: [p.artifacts, p.lenses, p.potions, p.notes, p.unlocked, p.decor, p.achievements].flatMap((list, i) => list.map((id) => `${i}:${id}`)).concat(Object.entries(p.beacons).flatMap(([d, n]) => Array.from({ length: n }, (_, i) => `${d}:${i}`))),
    slots: [...p.artifactSlots], worn: { ...p.worn },
    waiting: [...(loot?.scrap?.uids ?? [])], free: loot?.freeUpgrade ?? true, recut: p.parts.enchants?.recut ? { ...p.parts.enchants.recut } : null,
    charms: new Map(all.map((it) => [it.uid, it.charms.map((c) => ({ options: [...c.options], pick: c.pick, level: c.level }))])),
    gift: s.w.mod.loot?.plan?.artifact ?? '', box: s.w.mod.loot?.plan?.boxes[0] ?? '', owned: [...p.artifacts],
    shop: loot?.shop ? { items: loot.shop.items.map((it) => it && { uid: it.item.uid, price: it.price }), artifact: loot.shop.artifact && { ...loot.shop.artifact }, refresh: loot.shop.refresh } : null,
    lying: drops.reduce((v, d) => v + (d.kind === 'embers' ? d.amount : 0), 0), ground: drops.flatMap((d) => (d.item ? [d.item.uid] : [])),
    stake: s.w.run.kind === 'abyss' ? { embers: s.w.run.embers, found: [...s.w.run.found] } : null, trial: p.parts.trials?.run?.trial.embers ?? 0,
    done: loot?.done ?? false, barren: s.w.mod.loot?.barren ?? false, gifts: p.parts.meta?.free ?? 0,
  };
}

/** Что положено за команду: сколько угольков, какие вещи пришли, ушли и изменились. */
interface Due { pay: number; born: string[]; gone: string[]; edits: Map<string, Partial<Row>>; fault: string }

function dueOf(s: Sim, c: Command, was: Book): Due {
  const due: Due = { pay: 0, born: [], gone: [], edits: new Map(), fault: '' }, bad = (why: string): Due => { due.fault = why; return due; };
  const worn = (uid: string): boolean => Object.values(was.worn).includes(uid);
  if (c.type === 'scrap') {
    for (const uid of c.uids) {
      const it = was.items.get(uid);
      if (!it) return bad(`в разбор принята чужая вещь ${uid}`);
      if (it.locked || it.temporary || worn(uid) || uid === was.recut?.uid || was.waiting.includes(uid)) return bad(`в разбор принята вещь ${uid}: ${it.locked ? 'под замком' : worn(uid) ? 'надета' : 'занята'}`);
    }
    due.gone = was.waiting;
  } else if (c.type === 'scrapCommit') due.gone = was.waiting;
  else if (c.type === 'upgrade') {
    const it = was.items.get(c.uid);
    if (!it || !was.camp || it.temporary || it.upgrades >= MAX_UPGRADES || was.waiting.includes(c.uid)) return bad(`улучшена вещь ${c.uid}, которую нельзя`);
    due.pay = was.free ? 0 : upgradeCost(it.power, it.upgrades);
    due.edits.set(c.uid, { power: it.power + 1, upgrades: it.upgrades + 1, invested: it.invested + due.pay });
  } else if (c.type === 'transfer') {
    const to = was.items.get(c.legend), from = was.items.get(c.from);
    if (!to || !from || c.legend === c.from || to.rarity !== 'legendary' || to.slot !== from.slot || from.power <= to.power || from.locked || worn(c.from) || was.waiting.includes(c.from)) return bad(`переплавлены ${c.from} в ${c.legend}, а нельзя`);
    due.pay = transferCost(to.power, from.power);
    due.gone = [c.from];
    due.edits.set(c.legend, { power: from.power, upgrades: from.upgrades, invested: from.invested });
  } else if (c.type === 'buy') {
    const ware = c.index === SHOP.items && (was.shop?.items.length ?? 0) <= SHOP.items ? was.shop?.artifact : was.shop?.items[c.index];
    if (!ware) return bad(`куплено место ${c.index}, а там пусто`);
    due.pay = ware.price;
    if ('uid' in ware) due.born = [ware.uid];
    else if (!s.w.profile.artifacts.includes(ware.id)) return bad(`артефакт ${ware.id} оплачен и не получен`);
  } else if (c.type === 'refreshShop') due.pay = was.shop?.refresh ?? 0;
  else if (c.type === 'recut') due.pay = recutCost(was.items.get(c.uid)?.power ?? 1);
  else if (c.type === 'decor') {
    const def = data.decor[c.id];
    if (!def?.price || !was.camp || was.kept.includes(`5:${c.id}`)) return bad(`украшение ${c.id} куплено, а нельзя`);
    // Подарок за достижение берётся вместо платы.
    due.pay = was.gifts > 0 ? 0 : def.price;
  }
  else if (c.type === 'charmPick' || c.type === 'charmLevel' || c.type === 'charmsReset' || c.type === 'recutPick') {
    const uid = c.type === 'recutPick' ? (was.recut?.uid ?? '') : c.uid, list = was.charms.get(uid)?.map((it) => ({ ...it }));
    if (!list) return bad(`${c.type} принята для чужой вещи ${uid}`);
    if (c.type === 'charmPick') list[c.place].pick = c.option;
    else if (c.type === 'charmLevel') list[c.place].level = c.level;
    else if (c.type === 'charmsReset') for (const it of list) it.level = 0;
    else if (c.option !== 2) Object.assign(list[was.recut!.place], { options: was.recut!.options, pick: c.option });
    due.edits.set(uid, { charms: charmsOf(list) });
  } else if (c.type === 'lock') due.edits.set(c.uid, { locked: c.on });
  else if (c.type === 'travel') {
    const p = s.w.profile, def = data.levels[c.level];
    if (!def || def.number > p.beacons[c.difficulty] || (c.difficulty !== 'dusk' && !p.unlocked.includes(`difficulty:${c.difficulty}`))) return bad(`пустили на закрытый уровень ${c.level} ${c.difficulty}`);
    if (p.wagon.filter((it) => !was.waiting.includes(it.uid)).length > STORAGE.wagon) return bad('уехали с переполненной повозкой');
  } else if (c.type === 'equip' && s.w.profile.worn[was.items.get(c.uid)?.slot ?? 'melee'] !== c.uid) return bad(`вещь ${c.uid} не наделась`);
  else if (c.type === 'equip' && [...was.items].some(([uid, it]) => it.temporary && uid !== c.uid && it.slot === was.items.get(c.uid)?.slot)) return bad(`вещь ${c.uid} надета вместо выданной на испытание`);
  else if (c.type === 'artifactSlot' && s.w.profile.artifactSlots[c.slot] !== c.id) return bad(`артефакт ${c.id} не встал на место ${c.slot}`);
  return due;
}

/** Угольки, опыт и вещи, которые мир должен выдать за убитых, сундуки и маяк. */
function earned(s: Sim, events: readonly GameEvent[], was: Book): { embers: number; xp: number; items: number; why: string } {
  const out = { embers: 0, xp: 0, items: 0, why: '' }, { run } = s.w, spots = s.map.spots;
  if (was.camp || was.barren) return out;
  const bonus = (1 + s.hero.actor().mods.embers) * (1 + (s.w.mod.loot?.bonus ?? 0)), say = (why: string): void => { out.why += (out.why && ', ') + why; };
  for (const e of events) {
    if (e.type === 'kill' && e.reward > 0) {
      const weight = (e.rank === 'plain' ? WEIGHT[e.weight] : WEIGHT[e.rank]) * e.reward;
      out.embers += weight * embersPerWeight(run.power) * bonus;
      out.xp += weight * xpPerWeight(run.power, s.hero.power());
      if (e.rank === 'guard' || e.rank === 'boss') { out.items++; say(`победа над ${e.def}`); } else say(`убит ${e.def}`);
    }
    if ((e.type === 'prop' && e.def === 'chest' && e.state === 'open') || e.type === 'secret') {
      const n = spots.filter((p) => p.kind === 'chest' || p.kind === 'secret' || p.kind === 'rescue').length;
      out.embers += Math.max(1, Math.floor((incomePerRun(run.power) * incomeOf(run).chests * (run.kind === 'abyss' ? ABYSS.share : 1)) / Math.max(1, n))) * bonus;
      if (e.type === 'prop' && spots.some((p) => p.id === s.prop(e.prop)?.spot && p.tags.includes('item'))) out.items++;
      say(e.type === 'secret' ? 'тайник' : 'сундук');
    }
    if (e.type === 'beacon' && !was.done) { out.embers += incomePerRun(run.power) * incomeOf(run).beacon * bonus; say('маяк'); }
  }
  return out;
}

/** Угольки за достижения: звёздное вместо угольков дарит украшение, а когда дарить нечего, платит сверху. */
function prizes(s: Sim, events: readonly GameEvent[], was: Book): number {
  const missing = Object.keys(data.decor).filter((id) => !s.w.profile.decor.includes(id)).length;
  let sum = 0, gifts = was.gifts;
  for (const e of events) {
    if (e.type !== 'achievement') continue;
    sum += achievementReward(s.hero.power());
    if (data.achievements[e.id].star) { if (missing > gifts) gifts++; else sum += TRIALS.decorInstead; }
  }
  return sum;
}

const list = (v: Iterable<string>): string => [...v].slice(0, 4).join(', ');

export function makeLedger() {
  let was: Book | null = null, before = '', wait = 0, owed = 0;

  function check({ what, c, s, events }: Deed): Fault {
    const old = was!, now = (was = read(s)), p = s.w.profile, denied = !!c && events.some((e) => e.type === 'denied' && (e.what === c.type || (c.type === 'travel' && e.what === 'wagon')));
    const due = c && !denied ? dueOf(s, c, old) : { pay: 0, born: [], gone: [], edits: new Map<string, Partial<Row>>(), fault: '' }, name = c ? `${c.type}${denied ? ' с отказом' : ''}` : { step: 'шаг', reload: 'выход с возвратом', travel: 'переезд', command: '' }[what];
    if (due.fault) return { kind: 'rules', what: due.fault };
    const items = (why: string): Fault => ({ kind: 'items', what: `${name}: ${why}` });

    // Вещи: каждая пришедшая и ушедшая названа по uid.
    const picked = events.flatMap((e) => (e.type === 'pickup' && e.item ? [e.item.uid] : [])), swapped = events.flatMap((e) => (e.type === 'equipped' ? [e.uid] : []));
    const lasts = (uid: string): boolean => !Object.values(p.worn).includes(uid) && uid !== old.recut?.uid;
    // Срок разбора вышел сам: на шаге, при отъезде, а в Бездне ещё при спуске и конце вылазки.
    const melted = (!c || c.type === 'goHome' || c.type === 'abyssChoice') && old.waiting.length && !now.waiting.length ? old.waiting.filter(lasts) : due.gone.filter((uid) => old.waiting.includes(uid) ? lasts(uid) : true);
    const born = new Set([...due.born, ...picked]), gone = new Set(melted);
    // Спуск сорвался: пропадает ровно обещанная доля угольков и находок этого спуска, остальное цело.
    let sunk = 0;
    const stolen = new Set<string>();
    if (old.stake && events.some((e) => e.type === 'runOver' && e.result !== 'win')) {
      const mine = [...old.stake.found, ...picked].filter((uid) => (old.items.has(uid) || picked.includes(uid)) && !melted.includes(uid)), lost = mine.filter((uid) => !now.items.has(uid)), most = Math.floor(mine.length * ABYSS.loss);
      if (lost.length !== most) return items(`Бездна забрала ${lost.length} находок из ${mine.length}, а должна ${most}`);
      for (const uid of lost) { gone.add(uid); born.delete(uid); stolen.add(uid); }
      // Разобранное в этот же миг уже угольки, и они тоже на кону.
      const fused = melted.filter((uid) => old.stake!.found.includes(uid)).reduce((v, uid) => v + scrapValue({ ...old.items.get(uid)!, starter: old.items.get(uid)!.starter || undefined }), 0);
      sunk = Math.floor((old.stake.embers + fused + events.reduce((v, e) => v + (e.type === 'pickup' && e.kind === 'embers' ? e.amount : 0), 0)) * ABYSS.loss);
    }
    for (const uid of now.items.keys()) if (!old.items.has(uid) && !born.has(uid) && !(swapped.includes(uid) && (now.items.get(uid)!.starter || now.items.get(uid)!.temporary))) return items(`вещь ${uid} появилась из ничего`);
    for (const uid of born) if (!now.items.has(uid)) return items(`вещь ${uid} получена, а её нет`);
    for (const [uid, it] of old.items) if (!now.items.has(uid) && !gone.has(uid) && !it.temporary) return items(`вещь ${uid} пропала`);
    for (const uid of gone) if (now.items.has(uid)) return items(`вещь ${uid} отдана, а осталась`);
    for (const uid of old.ground) if (what !== 'travel' && !now.ground.includes(uid) && !picked.includes(uid)) return items(`находка ${uid} пропала с земли`);
    for (const [uid, it] of now.items) {
      const from = old.items.get(uid);
      if (!from) continue;
      const want = { ...from, ...due.edits.get(uid) };
      for (const k of ['power', 'upgrades', 'invested', 'locked', 'rarity', 'legend', 'slot', 'charms'] as const) if (it[k] !== want[k]) return items(`у вещи ${uid} ${k} стало ${it[k]}, а должно ${want[k]}`);
    }
    const all = [...p.bag, ...p.chest, ...p.wagon], spent = all.reduce((v, it) => v + it.charms.reduce((n, ch) => n + charmCost(ch.level), 0), 0);
    if (spent > p.level - 1) return { kind: 'rules', what: `в чары вложено ${spent} очков, а у героя ${p.level - 1}` };
    if (all.length !== now.items.size) return items(`вещь в двух местах: ${list(all.map((it) => it.uid).filter((u, i, l) => l.indexOf(u) !== i))}`);
    for (const [slot, uid] of Object.entries(p.worn)) {
      if (!p.bag.some((it) => it.uid === uid && it.slot === slot)) return items(`надетой вещи ${slot} ${uid} нет в сумке`);
      if (uid !== old.worn[slot as Slot] && c?.type !== 'equip' && !swapped.includes(uid) && what !== 'travel') return items(`${slot} сменилось само: ${old.worn[slot as Slot]} на ${uid}`);
    }
    const lost = old.kept.filter((id) => !now.kept.includes(id));
    if (lost.length) return items(`из прогресса пропало: ${list(lost)}`);
    if (c?.type !== 'artifactSlot' && now.slots.join() !== old.slots.join()) return items(`места артефактов сменились сами: ${old.slots} на ${now.slots}`);

    // Поднятое засчитано, обещанное планом вылазки выпало.
    for (const e of events) {
      if (e.type !== 'pickup' || !['note', 'lens', 'artifact'].includes(e.kind)) continue;
      if (!(e.kind === 'note' ? p.notes : e.kind === 'lens' ? p.lenses : p.artifacts).includes(e.ref)) return { kind: 'reward', what: `${e.kind} ${e.ref} поднята и не засчитана` };
    }
    const fell = events.some((e) => e.type === 'drop' && e.kind === 'artifact'), final = what === 'step' && events.some((e) => e.type === 'kill' && e.reward > 0 && (e.rank === 'guard' || e.rank === 'boss'));
    const promised = data.levels[s.w.run.level]?.boss ? '' : old.gift || (s.w.run.level === '1-1' && s.w.run.kind === 'campaign' && !old.owned.includes(ARTIFACT_GIFTS['1-1']) ? ARTIFACT_GIFTS['1-1'] : '');
    if (final && !old.barren && promised && !fell) return { kind: 'reward', what: `страж повержен, а артефакт ${promised} не выпал` };
    if (what === 'step' && !old.barren && old.box && events.some((e) => e.type === 'prop' && e.def === 'chest' && e.state === 'open') && !fell) return { kind: 'reward', what: `сундук открыт, а артефакт ${old.box} не выпал` };

    // Угольки: по событиям и по ценам. Разбор платит ровно за ушедшее.
    const told = events.reduce((v, e) => v + (e.type === 'embers' ? e.amount : 0), 0), taken = events.reduce((v, e) => v + (e.type === 'pickup' && e.kind === 'embers' ? e.amount : 0), 0);
    const scrap = c?.type === 'transfer' ? 0 : [...gone].filter((uid) => !stolen.has(uid)).reduce((v, uid) => v + scrapValue({ ...old.items.get(uid)!, starter: old.items.get(uid)!.starter || undefined }), 0), prize = prizes(s, events, old), paid = events.some((e) => e.type === 'embers' && e.why === 'trial') ? old.trial : 0, want = taken + scrap + prize + paid - due.pay - sunk;
    if (now.embers - old.embers !== told) return { kind: 'embers', what: `${name}: было ${old.embers}, объявлено ${told}, стало ${now.embers}` };
    if (told !== want) return { kind: 'embers', what: `${name}: ${told} угольков, а положено ${want} (поднято ${taken}, разбор ${scrap}, достижения ${prize}, испытание ${paid}, цена ${due.pay}, Бездна −${sunk})` };
    if (!(now.embers >= 0) || !Number.isInteger(now.embers)) return { kind: 'embers', what: `угольков ${now.embers}` };
    const due2 = earned(s, events, old), fresh = what === 'travel' ? 0 : now.lying + taken - old.lying;
    if (Math.abs(fresh - (what === 'travel' ? 0 : due2.embers)) > 1.001) return { kind: 'embers', what: `${due2.why || name}: выпало ${fresh} угольков, а положено ${due2.embers.toFixed(1)}` };
    // Дробь от каждой находки ждёт следующей: за вылазку не теряется ни уголька.
    owed = what === 'travel' ? 0 : owed + due2.embers - fresh;
    if (Math.abs(owed) > 1.001) return { kind: 'embers', what: `за вылазку выпало на ${owed.toFixed(1)} угольков ${owed > 0 ? 'меньше' : 'больше'} положенного` };
    if (events.reduce((v, e) => v + (e.type === 'drop' && e.kind === 'item' ? 1 : 0), 0) < due2.items) return { kind: 'reward', what: `${due2.why}: вещь не выпала` };
    const first = events.find((e) => e.type === 'beacon');
    if (first?.type === 'beacon' && first.first && data.levels[first.level].boss && !events.some((e) => e.type === 'pickup' && e.kind === 'item' && e.item && e.item.rarity !== 'common' && (first.difficulty === 'dusk' || e.item.rarity === 'legendary'))) return { kind: 'reward', what: `первая победа над боссом ${first.level} ${first.difficulty} без награды` };

    // Опыт: сколько положено за убитых, столько объявлено, и на столько вырос герой.
    const xp = events.reduce((v, e) => v + (e.type === 'xp' ? e.amount : 0), 0);
    if (Math.abs(xp - due2.xp) > 1e-6 * (1 + xp)) return { kind: 'xp', what: `${due2.why || name}: опыта ${xp.toFixed(2)}, а положено ${due2.xp.toFixed(2)}` };
    let level = old.level, sum = old.xp + xp;
    while (sum >= xpToNext(level)) { sum -= xpToNext(level); if (level < HERO.maxLevel) level++; }
    if (level !== now.level || Math.abs(sum - now.xp) > 1e-6 * (1 + sum)) return { kind: 'xp', what: `${name}: уровень ${now.level} и опыт ${now.xp.toFixed(2)}, а должно быть ${level} и ${sum.toFixed(2)}` };
    return null;
  }

  return {
    before(what: Deed['what'], s: Sim): void {
      was ??= read(s);
      if (what === 'reload') before = JSON.stringify(s.w.profile);
    },
    after(d: Deed): Fault {
      if (d.what === 'reload' && JSON.stringify(d.s.w.profile) !== before) return { kind: 'resume', what: `выход с возвратом изменил прогресс: ${differ(JSON.parse(before), JSON.parse(JSON.stringify(d.s.w.profile)))}` };
      // Тихий шаг: дешёвая сверка, полная изредка.
      const p = d.s.w.profile, quiet = d.what === 'step' && p.embers === was!.embers && p.xp === was!.xp && p.bag.length + p.chest.length + p.wagon.length === was!.items.size && !d.events.some((e) => HEARD.has(e.type)) && !(was!.waiting.length && !p.parts.loot?.scrap);
      if (quiet && ++wait < EVERY) return null;
      wait = 0;
      return check(d);
    },
  };
}

/** Первое поле, где записи различаются. */
export function differ(p: unknown, q: unknown, path = ''): string {
  if (p === q) return '';
  if (typeof p !== 'object' || typeof q !== 'object' || !p || !q) return `${path}: ${JSON.stringify(p)?.slice(0, 60)} и ${JSON.stringify(q)?.slice(0, 60)}`;
  for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) { const d = differ((p as Record<string, unknown>)[k], (q as Record<string, unknown>)[k], `${path}.${k}`); if (d) return d; }
  return '';
}
