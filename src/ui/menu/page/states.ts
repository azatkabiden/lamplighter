import type { Sim } from '../../../core/api.ts';
import type { Difficulty, Profile, RunSpec } from '../../../core/types.ts';
import { copyTaken, makeSaveNotice, openEnded, openLevelMap, openNoSaves, openSaves, openSettings, openTitle, openWorldMap, cover, pictureBack } from '../index.ts';
import type { Card, MenuKit, SlotInfo, SlotNumber, Tab } from '../index.ts';
import type { Entered } from '../host.ts';

export interface Stage { kit: MenuKit; world(spec: Partial<RunSpec>, profile?: (p: Profile) => void): Sim; explore(s: Sim, rooms: number): void; /** Полная сумка и повозка на столько вещей. */ wagon(s: Sim, n: number): void }
export interface State { id: string; name: string; slots?: SlotInfo[]; enter?: Entered; run(x: Stage): unknown }

const HOUR = 3600, now = Date.now();
const card = (level: string, dusk: number, heroLevel: number, hours: number, o: Partial<Card> = {}): Card => ({ kind: level === 'camp' ? 'camp' : level.startsWith('floor') ? 'abyss' : 'campaign', level, difficulty: 'dusk', heroLevel, seconds: hours * HOUR, createdAt: 0, beacons: { dusk, night: 0, dark: 0 }, ...o });
const ok = (slot: SlotNumber, c: Card, ago: number, recovered = false): SlotInfo => ({ slot, state: 'ok', card: c, savedAt: now - ago * HOUR * 1000, recovered });
const empty = (slot: SlotNumber): SlotInfo => ({ slot, state: 'empty' });
const NONE = [empty(1), empty(2), empty(3)];
const early = card('1-2', 1, 4, 0.6), late = card('camp', 15, 31, 41.3, { beacons: { dusk: 15, night: 9, dark: 0 } }), deep = card('floor-37', 15, 60, 1312, { difficulty: 'dark', beacons: { dusk: 15, night: 15, dark: 15 } });
const FULL = [ok(1, early, 30), ok(2, late, 0), ok(3, deep, 24 * 400)];
const BAD: SlotInfo[] = [{ slot: 1, state: 'broken' }, { slot: 2, state: 'error', code: 'io', copy: { card: card('3-1', 6, 14, 9.2), savedAt: now - 5e7 } }, { slot: 3, state: 'future' }];

const press = (text: string): void => [...document.querySelectorAll<HTMLElement>('.screen button')].reverse().find((b) => b.textContent?.includes(text))?.click();
const beacons = (dusk: number, night = 0, dark = 0) => (p: Profile): void => { p.beacons = { dusk, night, dark }; if (dusk > 14) p.unlocked.push('difficulty:night'); if (night > 14) p.unlocked.push('difficulty:dark'); };
const world = (at: [number, number?, number?], difficulty: Difficulty = 'dusk', pin?: string) => (x: Stage): void => { openWorldMap(x.world({ kind: 'camp', level: 'camp', difficulty }, beacons(...at)), x.kit); if (pin) { const n = [...document.querySelectorAll<HTMLElement>('.pin')].find((b) => b.textContent === pin); n?.focus(); } };
const settings = (tab: Tab) => (x: Stage): void => openSettings(x.kit, tab);
const never = (): Promise<never> => new Promise(() => {});
const loading = (place: Parameters<typeof cover>[1]['place'], title: string, warm = false) => (x: Stage): Promise<void> => { void cover(x.kit, { place, title, warm }, (p) => { p(0.55); return never(); }); return new Promise((r) => setTimeout(r, 700)); };

export const states: State[] = [
  { id: 'title-first', name: 'Меню: первый запуск', slots: NONE, run: (x) => openTitle(x.kit) },
  { id: 'title-saved', name: 'Меню: есть сохранение', slots: [ok(1, early, 3), empty(2), empty(3)], run: (x) => openTitle(x.kit) },
  { id: 'title-full', name: 'Меню: все места заняты', slots: FULL, run: (x) => openTitle(x.kit) },
  { id: 'title-broken', name: 'Меню: сохранение повреждено', slots: [ok(1, early, 3), { slot: 2, state: 'broken' }, empty(3)], run: (x) => openTitle(x.kit) },
  { id: 'title-bad', name: 'Меню: ни одно не открывается', slots: BAD, run: (x) => openTitle(x.kit) },
  { id: 'title-bye', name: 'Меню: вышли в браузере', slots: NONE, async run(x) { await openTitle(x.kit); press('Выход'); } },
  { id: 'saves-empty', name: 'Сохранения: пусто', slots: NONE, run: (x) => openSaves(x.kit) },
  { id: 'saves-mixed', name: 'Сохранения: занято, из копии, пусто', slots: [ok(1, late, 0), ok(2, early, 26, true), empty(3)], run: (x) => openSaves(x.kit) },
  { id: 'saves-full', name: 'Сохранения: новой игре нет места', slots: FULL, run: (x) => openSaves(x.kit, { full: true }) },
  { id: 'saves-bad', name: 'Сохранения: испорчено, копия, новее игры', slots: BAD, run: (x) => openSaves(x.kit) },
  { id: 'saves-unread', name: 'Сохранения: не читается, копии нет', slots: [{ slot: 1, state: 'error', code: 'io', copy: null }, empty(2), empty(3)], run: (x) => openSaves(x.kit) },
  { id: 'saves-delete', name: 'Сохранения: удалить', slots: FULL, async run(x) { await openSaves(x.kit); press('Удалить'); } },
  { id: 'saves-copy', name: 'Сохранения: взять копию', slots: BAD, async run(x) { await openSaves(x.kit); press('Взять копию'); } },
  { id: 'saves-busy', name: 'Сохранения: открыто в другом окне', slots: FULL, enter: 'busy', async run(x) { await openSaves(x.kit); press('Продолжить'); await new Promise((r) => setTimeout(r, 50)); } },
  ...(['picture', 'sound', 'game', 'ease', 'keys'] as const).map((t): State => ({ id: `settings-${t}`, name: `Настройки: ${t}`, run: settings(t) })),
  { id: 'settings-twins', name: 'Настройки: двойная клавиша', run(x) { x.kit.options.bind('flash', 'KeyE'); x.kit.options.bind('potion', 'ShiftRight'); openSettings(x.kit, 'keys'); } },
  { id: 'settings-wait', name: 'Настройки: ждём клавишу', run(x) { openSettings(x.kit, 'keys'); press('Перекат'); } },
  { id: 'settings-reset', name: 'Настройки: сброс', run(x) { openSettings(x.kit, 'keys'); press('Как было'); } },
  { id: 'world-early', name: 'Карта мира: горит один маяк', run: world([1]) },
  { id: 'world-boss', name: 'Карта мира: впереди босс, Сила мала', run: world([5]) },
  { id: 'world-done', name: 'Карта мира: пройденный', run: world([8], 'dusk', '1-2') },
  { id: 'world-closed', name: 'Карта мира: закрытый', run: world([4], 'dusk', '4-3') },
  { id: 'world-locked', name: 'Карта мира: сложность закрыта', run(x) { world([7])(x); press('Ночь'); } },
  { id: 'world-night', name: 'Карта мира: Ночь', run: world([15, 4], 'night') },
  { id: 'world-last', name: 'Карта мира: Гасильщик на Сумерках', run: world([14]) },
  { id: 'world-all', name: 'Карта мира: всё горит', run: world([15, 15, 15], 'dark') },
  { id: 'world-wagon', name: 'Карта мира: повозка переполнена', run(x) { const s = x.world({ kind: 'camp', level: 'camp' }, beacons(3)); x.wagon(s, 27); openWorldMap(s, x.kit); } },
  { id: 'map-start', name: 'Карта уровня: только вошли', run(x) { const s = x.world({ level: '1-1' }); x.explore(s, 1); openLevelMap(s, x.kit); } },
  { id: 'map-half', name: 'Карта уровня: полпути', run(x) { const s = x.world({ level: '1-2' }, beacons(1)); x.explore(s, 5); s.w.run.secrets = 1; openLevelMap(s, x.kit); } },
  { id: 'map-all', name: 'Карта уровня: всё открыто', run(x) { const s = x.world({ level: '2-3', difficulty: 'dark' }, beacons(15, 15)); x.explore(s, 99); openLevelMap(s, x.kit); } },
  { id: 'map-abyss', name: 'Карта этажа Бездны', run(x) { const s = x.world({ kind: 'abyss', level: 'floor-7', difficulty: 'night', power: 68 }, beacons(15)); x.explore(s, 3); openLevelMap(s, x.kit); } },
  { id: 'load-forest', name: 'Загрузка: лес', run: loading('forest', 'Старая тропа') },
  { id: 'load-swamp', name: 'Загрузка: топи', run: loading('swamp', 'Затонувшая часовня') },
  { id: 'load-mines', name: 'Загрузка: штольни', run: loading('mines', 'Поющая жила') },
  { id: 'load-pass', name: 'Загрузка: перевал', run: loading('pass', 'Белый скат') },
  { id: 'load-city', name: 'Загрузка: город', run: loading('city', 'Часовая площадь', true) },
  { id: 'load-camp', name: 'Загрузка: лагерь', run: loading('camp', 'Лагерь', true) },
  { id: 'load-abyss', name: 'Загрузка: Бездна', run: loading('abyss', 'Бездна, этаж 7') },
  { id: 'err-nosaves', name: 'Сохранения недоступны', run(x) { void openNoSaves(x.kit.screens, () => Promise.reject(new Error('io'))); } },
  { id: 'err-again', name: 'Сохранения недоступны: снова нет', async run(x) { void openNoSaves(x.kit.screens, () => Promise.reject(new Error('io'))); for (let i = 0; i < 2; i++) { press('Попробовать'); await new Promise((r) => setTimeout(r, 30)); } } },
  { id: 'err-ended', name: 'Вылазка закончена: ушёл', run(x) { void openEnded(x.kit.screens, { why: 'generator', over: 'left', run: { kind: 'campaign', level: '2-2', done: false } }); } },
  { id: 'err-ended-win', name: 'Вылазка закончена: победа', run(x) { void openEnded(x.kit.screens, { why: 'version', over: 'win', run: { kind: 'campaign', level: '1-3', done: true } }); } },
  { id: 'err-ended-lost', name: 'Вылазка закончена: гибель', run(x) { void openEnded(x.kit.screens, { why: 'content', over: 'lost', run: { kind: 'abyss', level: 'floor-12', done: false } }); } },
  { id: 'err-notices', name: 'Сообщения: место, картинка, копия', run(x) { makeSaveNotice(x.kit.notices, '~/Library/Application Support/Fonarshik')({ failed: 'nospace' }); pictureBack(x.kit.notices); copyTaken(x.kit.notices, { savedAt: now - HOUR * 1000, lost: 125 }); } },
  { id: 'err-write', name: 'Сообщения: сбой записи над меню', slots: FULL, async run(x) { await openTitle(x.kit); makeSaveNotice(x.kit.notices)({ failed: 'io' }); } },
];
