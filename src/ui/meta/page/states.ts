import type { Sim } from '../../../core/api.ts';
import type { Item, Profile, RunSpec, Slot } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import type { makeItem, starter } from '../../../sim/loot/index.ts';
import type { createSim, newProfile } from '../../../sim/sim.ts';
import type { Meta } from '../index.ts';
import type { AbyssPart, AbyssRun, Trial, TrialsDay } from '../needs.ts';

export interface Tools { createSim: typeof createSim; newProfile: typeof newProfile; starter: typeof starter; makeItem: typeof makeItem }
export interface Stage { t: Tools; s: Sim; p: Profile; meta: Meta }
export interface State { id: string; name: string; spec?: Partial<RunSpec>; set(x: Stage): void }

const keys = (o: object): string[] => Object.keys(o);
/** Кампания пройдена до уровня n на Сумерках. */
const progress = (x: Stage, n: number): void => { x.p.beacons.dusk = n; x.p.unlocked = [...new Set(data.unlocks.filter((u) => u.difficulty === 'dusk' && data.levels[u.level].number < n).flatMap((u) => u.gives))]; for (const id of ['flags', 'bench']) if (n > 0 && !x.p.decor.includes(id)) x.p.decor.push(id); };
const wear = (x: Stage, power: number): void => {
  for (const [slot, family] of [['melee', 'hammer'], ['ranged', 'crossbow'], ['armor', 'jacket']] as [Slot, string][]) { const it = x.t.makeItem(x.p, slot, family, power, 'rare'); x.p.bag.push(it); x.p.worn[slot] = it.uid; }
  x.s.hero.refresh();
};
const some = (list: string[], every: number): string[] => list.filter((_, i) => i % every === 0);
function part(x: Stage): void {
  progress(x, 5); wear(x, 18);
  const { p } = x;
  p.level = 9; p.embers = 2140;
  p.seenFoes = { shoroh: 214, plevun: 63, schitnik: 31, kustar: 22, sporovik: 48, utopets: 9, kosolap: 1, matka: 2, stump: 1, toad: 0 };
  p.seenItems = [...some(keys(data.melee), 2), ...some(keys(data.ranged), 2), 'cloak', 'jacket', 'forge', 'whisper'];
  p.artifacts = ['top', 'bell']; p.lenses = ['plain', 'heat'];
  p.notes = ['1-1.1', '1-1.2', '1-2.1', '1-3.2', '2-1.1'];
  p.achievements = ['first-beacon', 'world-forest', 'first-legend'];
  p.counters = { beacons: 5, 'beacons.forest': 3, 'beacons.swamp': 2, kills: 391, 'flash.best': 6, 'streak.best': 17, dodges: 22, legends: 2, 'legends.melee': 2, kits: 2, artifacts: 2, lenses: 2, 'upgrade.best': 4, secrets: 7, notes: 5, foes: 7, cats: 1, pieces: 31 };
}
function everything(x: Stage): void {
  progress(x, 15); wear(x, 128);
  const { p } = x;
  p.beacons = { dusk: 15, night: 15, dark: 15 }; p.level = 60; p.embers = 1_284_560;
  p.seenFoes = Object.fromEntries([...keys(data.foes), ...keys(data.guards), ...keys(data.bosses)].map((id, i) => [id, i ? 1240 + i * 37 : 128_460]));
  p.seenItems = [...keys(data.melee), ...keys(data.ranged), ...keys(data.armor), ...keys(data.legends)];
  p.artifacts = keys(data.artifacts); p.lenses = keys(data.lenses); p.potions = keys(data.potions);
  p.notes = keys(data.levels).flatMap((l) => [`${l}.1`, `${l}.2`]);
  p.achievements = keys(data.achievements); p.decor = keys(data.decor);
  p.counters = Object.fromEntries(Object.values(data.achievements).map((a) => [a.counter, a.goal * 3]));
}
const book = (id: string, name: string, page: Parameters<Meta['book']>[0], fill?: (x: Stage) => void, after?: (x: Stage) => void): State => ({ id, name, set(x) { fill?.(x); after?.(x); x.meta.book(page); } });

const trial = (level: string, power: number, conditions: string[], slot: 'melee' | 'ranged', family: string, embers: number, done = false, difficulty: Trial['difficulty'] = 'dusk'): Trial => ({ level, difficulty, power, conditions, slot, family, embers, done });
/** Как исполнит T89: команды меняют состояние. */
function day(x: Stage, o: Partial<TrialsDay> = {}, done = [false, false, false]): void {
  progress(x, 10); wear(x, 31);
  const list = [trial('2-3', 26, ['hotheads'], 'melee', 'scythe', 430, done[0]), trial('1-2', 31, ['fog', 'nomads'], 'ranged', 'disc', 500, done[1]), trial('3-2', 36, ['long-night', 'iron', 'hunger'], 'melee', 'gloves', 580, done[2])];
  Object.assign(x.s.w.mod.trials, { date: '2027-03-08', day: '2027-03-08', now: 0, list, nextIn: 5 * 3600 + 20 * 60, clock: 'ok', chest: 'closed', chestDay: '2027-03-08', choice: [] } satisfies Partial<TrialsDay> & { date: string; now: number }, o);
}
const choice = (x: Stage): Item[] => {
  const all = [x.t.makeItem(x.p, 'melee', 'spear', 34, 'rare'), x.t.makeItem(x.p, 'ranged', 'sling', 29, 'rare'), x.t.makeItem(x.p, 'armor', 'herbalist', 33, 'legendary', 'mint-wind')];
  all.forEach((it, i) => { const own = Object.values(data.charms).filter((c) => c.slot === it.slot); it.charms = [0, 1, 2].slice(0, i === 2 ? 3 : 2).map((n) => ({ options: [own[n * 2].id, own[n * 2 + 1].id], pick: -1, level: 0 })); });
  return all;
};
const crowd = (x: Stage, n: number): void => { for (let i = 0; i < n; i++) x.p.wagon.push(x.t.makeItem(x.p, 'melee', 'sword', 20, 'common')); };

function deep(x: Stage, best: number, starts: number[], records: Record<string, number>, power = 62): void {
  progress(x, 15); wear(x, power);
  x.p.counters['abyss.best'] = best;
  Object.assign(x.p.parts, { abyss: { records, starts } satisfies AbyssPart });
}
const floors = (from: number, power: number, step: number, conditions: string[], boss = ''): AbyssRun['ahead'] => [0, 1, 2].map((i) => ({ floor: from + i, power: power + i * step, conditions, boss: (from + i) % 10 ? '' : boss }));
const rest = (x: Stage, o: Partial<AbyssRun>): void => { x.p.beacons.dusk = 15; wear(x, 70); Object.assign(x.s.w.mod, { abyss: { rest: true, bonus: 0, nextBonus: 0.25, stake: { embers: 4210, items: 7 }, lose: { embers: 3157, items: 5 }, ahead: floors(4, 59, 3, []), ...o } satisfies AbyssRun }); x.meta.abyssRest(); };

export const states: State[] = [
  book('book-foes-none', 'Книга: врагов нет', 'foes'), book('book-foes', 'Книга: враги, часть', 'foes', part), book('book-foes-all', 'Книга: враги, все', 'foes', everything),
  book('book-items-none', 'Книга: вещей нет', 'items'), book('book-items', 'Книга: вещи, часть', 'items', part), book('book-items-all', 'Книга: вещи, все', 'items', everything),
  book('book-notes-none', 'Книга: записок нет', 'notes'), book('book-notes', 'Книга: записки, часть', 'notes', part), book('book-notes-all', 'Книга: записки, все', 'notes', everything),
  book('book-goals-none', 'Книга: достижений нет', 'goals'), book('book-goals', 'Книга: достижения, часть', 'goals', part), book('book-goals-all', 'Книга: достижения, все', 'goals', everything),
  book('book-goals-huge', 'Книга: достижения, огромная награда', 'goals', everything, (x) => { x.p.achievements = []; x.p.counters = { kills: 999 }; }),
  book('book-people-none', 'Книга: жителей нет', 'people'), book('book-people', 'Книга: жители, часть', 'people', part), book('book-people-all', 'Книга: жители, все', 'people', everything),

  { id: 'trials-locked', name: 'Испытания: закрыты', set(x) { progress(x, 4); x.meta.trials(); } },
  { id: 'trials-wait', name: 'Испытания: доска пуста', set(x) { progress(x, 10); x.meta.trials(); } },
  { id: 'trials-new', name: 'Испытания: новый день', set(x) { day(x); x.meta.trials(); } },
  { id: 'trials-part', name: 'Испытания: одно пройдено, часы спешат', set(x) { day(x, { clock: 'early', nextIn: 3 * 3600 }, [true, false, false]); x.meta.trials(); } },
  { id: 'trials-key', name: 'Испытания: ключ получен', set(x) { day(x, { chest: 'open', choice: choice(x) }, [true, true, true]); x.meta.trials(); } },
  { id: 'trials-chest', name: 'Испытания: сундук Тихона', set(x) { day(x, { chest: 'open', choice: choice(x) }, [true, true, true]); x.meta.trials(); document.querySelector<HTMLButtonElement>('.reward button')!.click(); } },
  { id: 'trials-old', name: 'Испытания: вчерашний сундук ждёт', set(x) { day(x, { chest: 'open', chestDay: '2027-03-07', choice: choice(x) }); x.meta.trials(); } },
  { id: 'trials-done', name: 'Испытания: всё взято, часы назад', set(x) { day(x, { chest: 'taken', clock: 'back', nextIn: 40 }, [true, true, true]); x.meta.trials(); } },
  { id: 'trials-worst', name: 'Испытания: повозка полна, самое длинное', set(x) {
    day(x); progress(x, 15); wear(x, 120); crowd(x, 27);
    (x.s.w.mod.trials as unknown as TrialsDay).list = [trial('2-3', 115, ['black-ice'], 'melee', 'censer', 29_960, false, 'dark'), trial('2-2', 120, ['hunger', 'silence'], 'ranged', 'sling', 34_710, false, 'dark'), trial('3-3', 125, ['long-night', 'hunger', 'swap'], 'melee', 'gloves', 40_240, false, 'dark')];
    for (const t of (x.s.w.mod.trials as unknown as TrialsDay).list) t.tried = true;
    x.meta.trials();
  } },

  { id: 'abyss-locked', name: 'Бездна: закрыта', set(x) { progress(x, 9); x.meta.abyss(); } },
  { id: 'abyss-first', name: 'Бездна: первый раз', set(x) { progress(x, 15); wear(x, 47); x.meta.abyss(); } },
  { id: 'abyss-some', name: 'Бездна: есть рекорды', set(x) { deep(x, 34, [1, 11, 21, 31], { hammer: 34, sword: 12, spear: 7 }, 95); x.meta.abyss(); } },
  { id: 'abyss-worst', name: 'Бездна: глубоко, повозка полна', set(x) { deep(x, 127, Array.from({ length: 13 }, (_, i) => i * 10 + 1), Object.fromEntries(keys(data.melee).map((f, i) => [f, 127 - i * 9])), 131); crowd(x, 31); x.meta.abyss(); } },
  { id: 'rest-first', name: 'Привал: первый', spec: { kind: 'abyss', level: 'floor-3', power: 56 }, set(x) { rest(x, {}); } },
  { id: 'rest-empty', name: 'Привал: добычи нет', spec: { kind: 'abyss', level: 'floor-3', power: 56 }, set(x) { rest(x, { stake: { embers: 0, items: 0 }, lose: { embers: 0, items: 0 } }); } },
  { id: 'rest-worst', name: 'Привал: глубоко, прибавка до предела', spec: { kind: 'abyss', level: 'floor-48', power: 147 }, set(x) { crowd(x, 38); rest(x, { bonus: 1, nextBonus: 1, stake: { embers: 1_402_300, items: 124 }, lose: { embers: 1_051_725, items: 93 }, ahead: floors(49, 148, 1, ['long-night', 'hunger', 'swap'], 'snuffer') }); } },

  { id: 'decor-none', name: 'Украшения: до первого маяка', set(x) { x.p.embers = 120; x.meta.decor(); } },
  { id: 'decor-some', name: 'Украшения: часть по карману', set(x) { progress(x, 5); x.p.embers = 1640; x.p.decor.push('flowerbed'); x.meta.decor(); } },
  { id: 'decor-gift', name: 'Украшения: подарки', set(x) { progress(x, 15); x.p.embers = 90; Object.assign(x.p.parts, { meta: { free: 2 } }); x.meta.decor(); } },
  { id: 'decor-all', name: 'Украшения: все', set(x) { everything(x); x.meta.decor(); } },
  { id: 'decor-ask', name: 'Украшения: вопрос', set(x) { progress(x, 9); x.p.embers = 12_400; x.meta.decor(); [...document.querySelectorAll<HTMLElement>('.ware')].at(-1)!.click(); } },
];
