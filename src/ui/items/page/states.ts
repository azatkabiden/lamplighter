import type { Sim } from '../../../core/api.ts';
import type { Item, Profile, Rarity, RunSpec, Slot } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import type { Tools } from '../../kit/page/states.ts';
import type { Items } from '../index.ts';

export interface Stage { t: Tools; s: Sim; p: Profile; items: Items }
export interface State { id: string; name: string; spec?: Partial<RunSpec>; /** До создания мира. */ profile?(p: Profile, t: Tools): void; set(x: Stage): void }

const FAMILIES: [Slot, string][] = [...Object.keys(data.melee).map((f) => ['melee', f] as [Slot, string]), ...Object.keys(data.ranged).map((f) => ['ranged', f] as [Slot, string]), ...Object.keys(data.armor).map((f) => ['armor', f] as [Slot, string])];
export function make(x: { t: Tools; p: Profile }, slot: Slot, family: string, power: number, rarity: Rarity = 'common', legend = '', o: Partial<Item> = {}): Item {
  const it = x.t.makeItem(x.p, slot, family, power, rarity, legend), all = Object.values(data.charms).filter((c) => c.slot === slot), n = { common: 1, rare: 2, legendary: 3 }[rarity];
  it.charms = Array.from({ length: n }, (_, i) => ({ options: [all[(power + i * 2) % all.length].id, all[(power + i * 2 + 1) % all.length].id], pick: -1, level: 0 }));
  return Object.assign(it, { fresh: false }, o);
}
const many = (x: Stage, n: number, from = 18): Item[] => Array.from({ length: n }, (_, i) => {
  const [slot, family] = FAMILIES[(i * 5 + 1) % FAMILIES.length], legend = i % 13 === 7 ? Object.values(data.legends).find((l) => l.family === family) : undefined;
  return make(x, slot, family, from + ((i * 7) % 23), legend ? 'legendary' : i % 4 === 2 ? 'rare' : 'common', legend?.id ?? '', { fresh: i % 9 === 0, locked: i % 11 === 5 });
});
const wear = (x: Stage, it: Item): Item => { x.p.bag.push(it); x.p.worn[it.slot] = it.uid; return it; };
const spend = (it: Item, ...levels: number[]): Item => { levels.forEach((l, i) => { it.charms[i].pick = 0; it.charms[i].level = l as 0 | 1 | 2 | 3; }); return it; };
/** Середина игры: хорошие вещи, угольки, все жители на месте. */
function rich(x: Stage, bag = 14): void {
  const { p, s } = x;
  p.level = 21; p.embers = 12_400;
  p.artifacts = ['top', 'bell', 'thunder-jar', 'hook', 'owl-feather', 'warm-stone'];
  p.artifactSlots = ['top', 'thunder-jar', 'bell'];
  p.lenses = ['plain', 'heat', 'tide'];
  p.bag.length = 0;
  wear(x, spend(make(x, 'melee', 'hammer', 34, 'legendary', 'forge', { upgrades: 3, invested: 1800 }), 3, 2, 0));
  wear(x, spend(make(x, 'ranged', 'crossbow', 31, 'rare'), 2, 1));
  wear(x, spend(make(x, 'armor', 'jacket', 29, 'rare'), 1, 0));
  p.bag.push(...many(x, bag));
  if (p.parts.loot) p.parts.loot.freeUpgrade = false;
  s.hero.refresh();
}
const CAMP: Partial<RunSpec> = { kind: 'camp', level: 'camp', power: 30 };
const lights = (n: number) => (p: Profile): void => { p.beacons.dusk = n; };
const stocked = (x: Stage, o: { bought?: number[]; dear?: boolean; artifact?: string | null; refreshed?: boolean } = {}): void => {
  const goods = [make(x, 'melee', 'daggers', 33, 'rare'), make(x, 'armor', 'herbalist', 28), make(x, 'ranged', 'disc', 32, 'common')];
  x.p.parts.loot!.shop = { power: 30, items: goods.map((item, i) => (o.bought?.includes(i) ? null : { item, price: [2122, 1831, 2061][i] })), artifact: o.artifact === null ? null : { id: o.artifact ?? 'glow-jar', price: 3187 }, refresh: 365, refreshed: !!o.refreshed };
  if (o.dear) x.p.embers = 340;
};
const fight = (x: Stage): void => { x.s.w.hero.combatUntil = x.s.w.time + 1e6; };
const longest = Object.values(data.legends).sort((a, b) => b.name.length + b.about.length + b.joke.length - a.name.length - a.about.length - a.joke.length)[0];
const worst = (x: Stage): Item => spend(make(x, longest.slot, longest.family, 142, 'legendary', longest.id, { upgrades: 12, invested: 1e6, fresh: true }), 3, 3, 3);
/** Полно всё, числа огромные. */
function huge(x: Stage): void {
  rich(x, 0);
  const { p } = x;
  p.level = 60; p.embers = 1_284_560;
  p.artifacts = Object.keys(data.artifacts); p.lenses = Object.keys(data.lenses);
  p.bag.push(worst(x), ...many(x, 56, 108)); p.chest.push(...many(x, 120, 100)); p.wagon.push(...many(x, 27, 95));
}
export function clickText(text: string): void { [...document.querySelectorAll<HTMLElement>('.items button')].find((b) => b.textContent?.includes(text))?.click(); }

export const states: State[] = [
  // ─── Инвентарь
  { id: 'bag-start', name: 'Инвентарь: начало игры', set(x) { x.items.open('bag'); } },
  { id: 'bag', name: 'Инвентарь: обычно', spec: { level: '1-2' }, profile: lights(1), set(x) { rich(x); x.items.open('bag'); } },
  { id: 'bag-empty', name: 'Инвентарь: пусто', spec: { level: '1-2' }, profile: lights(1), set(x) { x.p.bag.length = 0; Object.assign(x.p.worn, { melee: '', ranged: '', armor: '' }); x.items.open('bag'); } },
  { id: 'bag-full', name: 'Инвентарь: полно, худший случай', spec: CAMP, profile: lights(15), set(x) { huge(x); x.items.open('bag'); } },
  { id: 'bag-fight', name: 'Инвентарь: в бою', spec: { level: '1-2' }, profile: lights(1), set(x) { rich(x); const it = make(x, 'armor', 'shell', 47, 'legendary', 'stone-word', { fresh: true }); x.p.bag.push(it); fight(x); x.items.open('bag'); } },
  { id: 'bag-trial', name: 'Инвентарь: оружие дано на испытание', spec: { kind: 'trial', level: '1-2' }, profile: lights(12), set(x) { rich(x); x.s.loot.lend('melee', 'scythe', 34); x.p.bag.push(make(x, 'melee', 'axe', 41, 'rare', '', { fresh: true })); x.items.open('bag'); } },
  { id: 'bag-scrap', name: 'Инвентарь: вещь ждёт разбора', spec: { level: '1-2' }, profile: lights(1), set(x) { rich(x); x.p.bag.push(make(x, 'armor', 'chain', 24, 'rare', '', { fresh: true })); x.items.open('bag'); clickText('Разобрать'); } },
  { id: 'bag-ask', name: 'Инвентарь: вопрос перед разбором', spec: CAMP, profile: lights(15), set(x) { huge(x); x.p.bag.find((it) => it.legend === longest.id)!.fresh = true; x.items.open('bag'); clickText('Разобрать'); } },
  // ─── Чары
  { id: 'charms', name: 'Чары: обычно', spec: { level: '1-2' }, profile: lights(1), set(x) { rich(x); x.items.open('bag', { tab: 'charms' }); } },
  { id: 'charms-new', name: 'Чары: ещё не выбраны', set(x) { x.p.level = 4; x.items.open('bag', { tab: 'charms' }); } },
  { id: 'charms-none', name: 'Чары: очков нет, вещь слабее надетой', spec: { level: '1-2' }, profile: lights(1), set(x) { rich(x); x.p.level = 16; const it = spend(make(x, 'melee', 'sword', 22, 'rare', '', { fresh: true }), 1); for (const o of x.p.bag) o.fresh = false; x.p.bag.push(it); x.items.open('bag'); clickText('Чары'); } },
  { id: 'charms-fight', name: 'Чары: вещь выпала в бою', spec: { level: '1-2' }, profile: lights(1), set(x) { rich(x); x.p.bag.push(make(x, 'melee', 'spear', 38, 'rare', '', { fresh: true })); for (const o of x.p.bag.slice(0, -1)) o.fresh = false; fight(x); x.items.open('bag'); clickText('Чары'); } },
  { id: 'charms-full', name: 'Чары: всё вложено, худший случай', spec: CAMP, profile: lights(15), set(x) { huge(x); const it = worst(x); x.p.bag.push(it); x.p.worn[it.slot] = it.uid; for (const o of x.p.bag) if (o !== it) o.fresh = false; x.items.open('bag', { tab: 'charms' }); } },
  // ─── Артефакты
  { id: 'relics', name: 'Артефакты: обычно', spec: { level: '1-2' }, profile: lights(1), set(x) { rich(x); x.s.cooldown('artifact:top', 18); x.items.open('bag', { tab: 'relics' }); } },
  { id: 'relics-none', name: 'Артефакты: ещё нет', set(x) { x.items.open('bag', { tab: 'relics' }); } },
  { id: 'relics-one', name: 'Артефакты: один, места закрыты', profile: lights(1), set(x) { x.p.artifacts = ['top']; x.items.open('bag', { tab: 'relics' }); } },
  { id: 'relics-full', name: 'Артефакты: все найдены, бой', spec: { level: '1-2' }, profile: lights(15), set(x) { huge(x); fight(x); x.items.open('bag', { tab: 'relics' }); } },
  // ─── Сундук
  { id: 'chest', name: 'Сундук: обычно', spec: CAMP, profile: lights(3), set(x) { rich(x); x.p.chest.push(...many(x, 31, 8)); x.items.open('chest'); } },
  { id: 'chest-empty', name: 'Сундук: пусто', spec: CAMP, profile: lights(3), set(x) { rich(x, 0); x.items.open('chest'); } },
  { id: 'chest-full', name: 'Сундук: полны оба, повозка ждёт', spec: CAMP, profile: lights(15), set(x) { huge(x); x.items.open('chest'); } },
  { id: 'chest-wagon', name: 'Сундук: в повозке немного', spec: CAMP, profile: lights(3), set(x) { rich(x); x.p.wagon.push(...many(x, 3, 20)); x.items.open('chest'); } },
  // ─── Кузница
  { id: 'forge', name: 'Кузница: улучшить', spec: CAMP, profile: lights(3), set(x) { rich(x); x.items.open('forge'); } },
  { id: 'forge-free', name: 'Кузница: первый раз бесплатно', spec: CAMP, profile: lights(1), set(x) { x.items.open('forge'); } },
  { id: 'forge-poor', name: 'Кузница: не хватает', spec: CAMP, profile: lights(3), set(x) { rich(x); x.p.embers = 120; x.items.open('forge'); } },
  { id: 'forge-top', name: 'Кузница: предел 12', spec: CAMP, profile: lights(15), set(x) { huge(x); const it = worst(x); x.p.bag.push(it); x.p.worn.melee = it.slot === 'melee' ? it.uid : x.p.worn.melee; s12(x); x.items.open('forge'); } },
  { id: 'forge-empty', name: 'Кузница: вещей нет', spec: CAMP, profile: lights(3), set(x) { x.p.bag.length = 0; Object.assign(x.p.worn, { melee: '', ranged: '', armor: '' }); x.items.open('forge'); } },
  { id: 'melt', name: 'Переплавка: обычно', spec: CAMP, profile: lights(4), set(x) { rich(x); x.items.open('forge', { tab: 'transfer' }); } },
  { id: 'melt-none', name: 'Переплавка: легендарных нет', spec: CAMP, profile: lights(4), set(x) { x.items.open('forge', { tab: 'transfer' }); } },
  { id: 'melt-closed', name: 'Переплавка: ещё закрыта', spec: CAMP, profile: lights(1), set(x) { rich(x); x.items.open('forge', { tab: 'transfer' }); } },
  { id: 'melt-ask', name: 'Переплавка: вопрос', spec: CAMP, profile: lights(4), set(x) { rich(x); x.items.open('forge', { tab: 'transfer' }); [...document.querySelectorAll<HTMLElement>('.items .deed.main')][0]?.click(); } },
  { id: 'scrap', name: 'Разбор: обычное отмечено', spec: CAMP, profile: lights(3), set(x) { rich(x, 24); x.items.open('forge', { tab: 'scrap' }); clickText('Отметить всё'); } },
  { id: 'scrap-none', name: 'Разбор: надета, нечего отмечать', spec: CAMP, profile: lights(3), set(x) { x.items.open('forge', { tab: 'scrap' }); } },
  { id: 'scrap-full', name: 'Разбор: 200 вещей', spec: CAMP, profile: lights(15), set(x) { huge(x); x.items.open('forge', { tab: 'scrap' }); clickText('Отметить всё'); } },
  { id: 'scrap-wait', name: 'Разбор: можно вернуть', spec: CAMP, profile: lights(3), set(x) { rich(x, 24); x.items.open('forge', { tab: 'scrap' }); clickText('Отметить всё'); clickText('Разобрать 1'); } },
  { id: 'scrap-ask', name: 'Разбор: среди отмеченных дорогие', spec: CAMP, profile: lights(15), set(x) { huge(x); x.items.open('forge', { tab: 'scrap' }); clickText('Отметить всё'); document.querySelectorAll<HTMLElement>('.items .list .tile.legendary:not(:has(.on))').forEach((n) => n.click()); clickText('Разобрать 1'); } },
  // ─── Лавка
  { id: 'shop', name: 'Лавка: обычно', spec: CAMP, profile: lights(4), set(x) { rich(x); stocked(x); x.items.open('shop'); } },
  { id: 'shop-early', name: 'Лавка: артефактов ещё нет, угольков мало', spec: CAMP, profile: lights(2), set(x) { rich(x); stocked(x, { dear: true, refreshed: true }); x.items.open('shop'); } },
  { id: 'shop-sold', name: 'Лавка: всё куплено', spec: CAMP, profile: lights(15), set(x) { rich(x); x.p.artifacts = Object.keys(data.artifacts); stocked(x, { bought: [0, 1, 2], artifact: null, refreshed: true }); x.items.open('shop'); } },
  { id: 'shop-four', name: 'Лавка: артефакты кончились, четвёртая вещь', spec: CAMP, profile: lights(15), set(x) { rich(x); x.p.artifacts = Object.keys(data.artifacts); stocked(x, { artifact: null }); x.p.parts.loot!.shop!.items.push({ item: make(x, 'melee', 'axe', 33, 'rare'), price: 2122 }); x.items.open('shop'); } },
  { id: 'shop-full', name: 'Лавка: некуда класть', spec: CAMP, profile: lights(15), set(x) { huge(x); while (x.p.bag.length < 60) x.p.bag.push(make(x, 'melee', 'axe', 90)); stocked(x); x.p.parts.loot!.shop!.items[0]!.price = 37_402; x.items.open('shop'); } },
  { id: 'shop-none', name: 'Лавка: товара ещё нет', spec: CAMP, profile: lights(2), set(x) { rich(x); x.items.open('shop'); } },
  // ─── Травница
  { id: 'herbs', name: 'Травница: обычно', spec: CAMP, profile: lights(4), set(x) { rich(x); x.items.open('herbs'); } },
  { id: 'herbs-one', name: 'Травница: только Живица', spec: CAMP, profile: lights(2), set(x) { x.items.open('herbs'); } },
  // ─── Огранщица
  { id: 'gems', name: 'Огранщица: обычно', spec: CAMP, profile: lights(7), set(x) { rich(x); x.items.open('gems'); } },
  { id: 'gems-poor', name: 'Огранщица: не хватает', spec: CAMP, profile: lights(7), set(x) { rich(x); x.p.embers = 90; x.items.open('gems'); } },
  { id: 'gems-pick', name: 'Огранщица: выбор из трёх', spec: CAMP, profile: lights(7), set(x) { rich(x); x.s.command({ type: 'recut', uid: x.p.worn.melee, place: 0 }); x.items.open('gems'); } },
  { id: 'gems-none', name: 'Огранщица: нечего менять', spec: CAMP, profile: lights(7), set(x) { x.p.bag.length = 0; Object.assign(x.p.worn, { melee: '', ranged: '', armor: '' }); x.items.open('gems'); } },
  { id: 'gems-full', name: 'Огранщица: худший случай', spec: CAMP, profile: lights(15), set(x) { huge(x); const it = worst(x); x.p.bag.push(it); x.p.worn.melee = it.uid; x.items.open('gems'); } },
];
function s12(x: Stage): void { const it = x.p.bag.find((o) => o.uid === x.p.worn.melee); if (it) { it.upgrades = 12; it.power = 142; } }
