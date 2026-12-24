import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import type { Item, Profile, RunSpec, Slot, StatusId } from '../../../core/types.ts';
import type { emptyInput, fightInput } from '../../../sim/examples/fight.ts';
import type { makeItem, starter } from '../../../sim/loot/index.ts';
import type { createSim, newProfile } from '../../../sim/sim.ts';
import { data } from '../../../data/index.ts';
import type { Hud } from '../../hud/index.ts';
import type { Kit } from '../../hud/host.ts';
import type { MenuKey } from '../index.ts';

export interface Tools { createSim: typeof createSim; newProfile: typeof newProfile; starter: typeof starter; makeItem: typeof makeItem; emptyInput: typeof emptyInput; fightInput: typeof fightInput;
  /** Настоящий ввод: слой ui его типов не знает. */
  makeInput(aim: () => { x: number; z: number }, o: { onMenu(k: MenuKey): boolean; onLabels(): void }): { enabled: boolean; controls: { keys: Record<string, string> }; label(code: string): string } }
export interface Stage { t: Tools; kit: Kit; hud: Hud; s: Sim; p: Profile; quitFails: boolean; emit(e: GameEvent): void }
export interface State { id: string; name: string; /** На каком месте идёт вылазка. */ spec?: Partial<RunSpec>; /** До создания мира. */ profile?(p: Profile, t: Tools): void; set(x: Stage): void }

const steps = (x: Stage, n: number): void => { for (let i = 0; i < n; i++) x.s.step(x.t.emptyInput()); };
const item = (x: { t: Tools; p: Profile }, slot: Slot, family: string, power: number, rarity: Item['rarity'] = 'common', legend = ''): Item => {
  const it = x.t.makeItem(x.p, slot, family, power, rarity, legend), all = Object.values(data.charms).filter((c) => c.slot === slot);
  const n = rarity === 'common' ? 1 : rarity === 'rare' ? 2 : 3;
  it.charms = Array.from({ length: n }, (_, i) => ({ options: [all[(power + i * 2) % all.length].id, all[(power + i * 2 + 1) % all.length].id], pick: i === 2 ? -1 : 0, level: ((power + i) % 4) as 0 | 1 | 2 | 3 }));
  it.fresh = true;
  return it;
};
const give = (x: Stage, list: Item[]): void => { x.p.bag.push(...list); x.s.w.run.found.push(...list.map((i) => i.uid)); };
const wear = (x: { p: Profile }, it: Item): void => { x.p.bag.push(it); x.p.worn[it.slot] = it.uid; };
const status = (x: Stage, id: StatusId, stacks: number, time: number, power = 0.3): void => { x.s.hero.actor().statuses.push({ id, stacks, until: x.s.w.time + time, power, source: 0, nextTick: 1e9, scripted: false }); };
const cool = (x: Stage, key: string, whole: number, left: number): void => { x.s.w.cooldowns[key] = { from: x.s.w.time - whole + left, ready: x.s.w.time + left }; };
/** Герой ушёл вглубь уровня: на мини-карте есть что показать. */
const explore = (x: Stage, rooms: number): void => {
  const { s } = x, last = Math.min(rooms, s.map.pieces.length) - 1, at = s.map.pieces[last];
  s.w.mod.level.seen = Array.from({ length: last + 1 }, (_, i) => i);
  const free = s.nav.nearest(at.x, at.z, 0.4);
  s.place(s.hero.actor(), free.x, free.z);
};
const rich = (x: Stage): void => {
  const { s, p } = x;
  p.level = 14; p.embers = 12_400;
  Object.assign(p, { artifacts: ['top', 'bell', 'thunder-jar'], artifactSlots: ['top', 'bell', 'thunder-jar'] });
  wear(x, item(x, 'melee', 'hammer', 34, 'legendary', 'forge'));
  wear(x, item(x, 'ranged', 'crossbow', 31, 'rare'));
  wear(x, item(x, 'armor', 'jacket', 29, 'rare'));
  s.hero.refresh();
  explore(x, 4);
};
const boss = (x: Stage, def: string, hp: number, phase = 0): void => {
  // Чьё поведение ещё не написано, тот просто стоит.
  x.s.reg.bosses[def] ??= { phases: data.bosses[def]?.phases ?? [], think() {} };
  const me = x.s.hero.actor(), a = x.s.boss.start(def, me.x + 4, me.z - 5);
  steps(x, 1);
  x.s.w.mod.boss.introUntil = 0;
  Object.assign(a, { hp: a.maxHp * hp, wardUntil: 0 });
  a.data.phase = phase;
  x.s.w.mod.boss.away = false;
};
const over = (x: Stage, result: 'win' | 'lost' | 'left', seconds: number, o: Partial<{ kills: number; secrets: number; xp: number; embers: number; levelFrom: number }> = {}): void => {
  const { s, p } = x;
  Object.assign(s.w.run, { kills: 112, secrets: 1, xp: 460, embers: 1240, ...o });
  s.campaign.over(result);
  s.w.run.startedAt = s.w.time - seconds;
  steps(x, 1);
  const sum = s.w.mod.campaign.summary!;
  Object.assign(sum, { seconds, kills: s.w.run.kills, secrets: s.w.run.secrets, xp: s.w.run.xp, embers: s.w.run.embers, levelFrom: o.levelFrom ?? p.level, levelTo: p.level });
};
const pickup = (x: Stage, it: Item): void => { give(x, [it]); x.emit({ type: 'pickup', kind: 'item', amount: 1, ref: '', item: it }); };
/** Находка при полной сумке. */
const carted = (x: Stage, it: Item): void => { x.p.wagon.push(it); x.s.w.run.found.push(it.uid); x.emit({ type: 'pickup', kind: 'item', amount: 1, ref: '', item: it, wagon: true }); };
const saveFailed = (x: Stage): void => x.kit.notices.show({ id: 'save', kind: 'error', title: 'Запись не удалась', text: 'Игра идёт дальше, повтор каждые 10 с. Освободи место на диске.', time: 0 });
const ABYSS: Partial<RunSpec> = { kind: 'abyss', level: 'floor-7', power: 68, difficulty: 'night' }, TRIAL: Partial<RunSpec> = { kind: 'trial', level: '1-2', power: 14, conditions: ['gale'] };
const mixed = (x: Stage, n: number): Item[] => {
  const kinds: [Slot, string][] = [...Object.keys(data.melee).map((f) => ['melee', f] as [Slot, string]), ...Object.keys(data.ranged).map((f) => ['ranged', f] as [Slot, string]), ...Object.keys(data.armor).map((f) => ['armor', f] as [Slot, string])];
  return Array.from({ length: n }, (_, i) => { const [slot, family] = kinds[(i * 5) % kinds.length], rarity = i % 5 === 2 ? 'rare' : 'common'; return item(x, slot, family, 26 + ((i * 7) % 14), rarity); });
};

export const states: State[] = [
  // ─── Бой
  { id: 'fight-start', name: 'Бой: первая минута', set(x) { x.s.w.hero.flash = 0; } },
  { id: 'fight-full', name: 'Бой: всё полно', spec: { level: '1-2' }, set(x) { rich(x); x.s.w.hero.flash = 100; steps(x, 2); } },
  { id: 'fight-busy', name: 'Бой: перезарядки, состояния, мало здоровья', spec: { level: '1-2' }, set(x) {
    rich(x); steps(x, 2);
    const me = x.s.hero.actor(); me.hp = me.maxHp * 0.19; me.shield = me.maxHp * 0.22; me.shieldUntil = x.s.w.time + 5;
    cool(x, 'potion', 25, 17.4); cool(x, 'artifact:top', 18, 9.2); cool(x, 'artifact:thunder-jar', 16, 1.6);
    Object.assign(x.s.w.hero, { flash: 64, ammo: 0 }); x.s.w.hero.dodge = { charges: 1, refillAt: x.s.w.time + 1.4 };
    status(x, 'fire', 1, 2.4); status(x, 'cold', 4, 3); status(x, 'poison', 3, 4); status(x, 'slow', 1, 1, 0.2); status(x, 'slow', 1, 3, 0.3);
    x.s.ai.spawn('shoroh', me.x - 22, me.z + 3); const foe = x.s.w.actors.at(-1)!;
    x.emit({ type: 'windup', actor: foe.id, def: 'shoroh', id: 'shoroh.bite', time: 60, x: foe.x, z: foe.z });
  } },
  { id: 'fight-huge', name: 'Бой: огромные числа', spec: { level: '1-2' }, set(x) {
    rich(x); x.p.embers = 1_284_560; const it = item(x, 'ranged', 'wand', 130, 'legendary'); wear(x, it); wear(x, item(x, 'armor', 'shell', 130, 'legendary')); x.s.hero.refresh(); steps(x, 2);
    x.s.w.hero.ammo = 2.7; const me = x.s.hero.actor(); me.shield = 2450; me.shieldUntil = 1e9; x.s.w.hero.flash = 99;
  } },
  { id: 'fight-empty', name: 'Бой: пустые места', spec: { level: '1-2' }, set(x) { x.p.worn.ranged = ''; x.p.level = 5; steps(x, 1); } },
  { id: 'guard', name: 'Страж', spec: { level: '1-1' }, set(x) { boss(x, 'kosolap', 0.72); } },
  { id: 'boss', name: 'Босс: вторая фаза', spec: { level: '1-3' }, set(x) { rich(x); boss(x, 'stump', 0.52, 1); x.s.w.hero.flash = 100; } },
  { id: 'boss-shield', name: 'Босс: щит и свойства, Тьма', spec: { level: '5-3', difficulty: 'dark' }, set(x) { rich(x); boss(x, 'snuffer', 0.21, 2); const a = x.s.boss.active()!; a.shield = a.maxHp * 0.3; a.shieldUntil = 1e9; a.wardUntil = 1e9; x.s.w.mod.boss.props.snuffer = ['elite.fire-trail', 'elite.last-breath']; } },
  { id: 'boss-intro', name: 'Босс: вступление', spec: { level: '3-3' }, set(x) { rich(x); boss(x, 'drill', 1); x.s.w.mod.boss.introUntil = 1e9; } },
  { id: 'boss-away', name: 'Страж ждёт', spec: { level: '4-2' }, set(x) { rich(x); boss(x, 'lavinschik', 0.4); x.s.w.mod.boss.away = true; } },
  { id: 'loot', name: 'Находки', spec: { level: '1-2' }, set(x) {
    rich(x); steps(x, 1);
    pickup(x, item(x, 'ranged', 'sling', 28)); pickup(x, item(x, 'melee', 'daggers', 37, 'legendary', 'whisper')); pickup(x, item(x, 'armor', 'herbalist', 29, 'rare')); x.emit({ type: 'pickup', kind: 'artifact', amount: 1, ref: 'glow-jar', item: null });
  } },
  { id: 'loot-wagon', name: 'Находка в повозку', spec: { level: '1-2' }, set(x) { rich(x); steps(x, 1); carted(x, item(x, 'melee', 'daggers', 37, 'legendary', 'whisper')); } },
  { id: 'worst', name: 'Всё сразу: босс, четыре находки, «открылось», сбой записи', spec: { level: '1-3', difficulty: 'dark' }, set(x) {
    rich(x); boss(x, 'stump', 0.52, 1); x.s.w.mod.boss.props.stump = ['elite.fire-trail', 'elite.last-breath']; x.s.boss.active()!.wardUntil = 1e9;
    const me = x.s.hero.actor(), chest = x.s.level.prop('chest', me.x - 0.5, me.z); steps(x, 1); Object.assign(x.s.w.hero, { useProp: chest.id, useTime: 0, useLeft: 0 });
    status(x, 'fire', 1, 2.4); status(x, 'cold', 4, 3);
    for (const it of [item(x, 'ranged', 'sling', 28), item(x, 'melee', 'daggers', 37, 'legendary', 'whisper'), item(x, 'armor', 'herbalist', 29, 'rare'), item(x, 'ranged', 'crossbow', 41)]) pickup(x, it);
    for (const id of ['camp:map', 'person:zahar', 'service:upgrade', 'service:scrap']) x.emit({ type: 'unlock', id });
    saveFailed(x);
  } },
  { id: 'news-one', name: 'Новый уровень', spec: { level: '1-2' }, set(x) { rich(x); x.emit({ type: 'levelUp', level: 15 }); } },
  { id: 'news-many', name: 'Сразу несколько событий', spec: { level: '1-1' }, set(x) { boss(x, 'kosolap', 0.05); for (const id of ['camp:map', 'person:zahar', 'service:upgrade', 'service:scrap', 'decor:flags', 'decor:bench']) x.emit({ type: 'unlock', id }); } },
  { id: 'news-achievement', name: 'Достижение', spec: { level: '1-2' }, set(x) { rich(x); x.emit({ type: 'achievement', id: 'others-hands' }); } },
  { id: 'use', name: 'Подсказка действия', spec: { level: '1-2' }, set(x) { rich(x); const me = x.s.hero.actor(), p = x.s.level.prop('mound', me.x + 1, me.z - 0.6); steps(x, 1); Object.assign(x.s.w.hero, { useProp: p.id, useTime: 1.5, useLeft: 0.6 }); } },
  { id: 'use-spent', name: 'Удержание потрачено', spec: { level: '1-2' }, set(x) { rich(x); const me = x.s.hero.actor(), p = x.s.level.prop('chest', me.x + 1, me.z - 0.6); steps(x, 1); Object.assign(x.s.w.hero, { useProp: p.id, useTime: 1.5, useLeft: -1 }); } },
  { id: 'walk', name: 'Прогулка после маяка', spec: { level: '1-2' }, set(x) { rich(x); x.s.campaign.beacon(); steps(x, 1); x.hud.world(x.s); } },
  // ─── Гибель
  { id: 'down', name: 'Гибель: две попытки', spec: { level: '1-2' }, set(x) { rich(x); x.s.w.run.rest = 'rest-1'; x.s.hero.actor().hp = 0; steps(x, 1); } },
  { id: 'down-last', name: 'Гибель: последняя попытка', spec: { level: '1-2' }, set(x) { rich(x); x.s.w.run.tries = 2; x.s.hero.actor().hp = 0; steps(x, 1); } },
  { id: 'down-over', name: 'Гибель: попытки кончились', spec: { level: '1-2' }, set(x) { rich(x); x.s.w.run.tries = 1; x.s.hero.actor().hp = 0; steps(x, 1); } },
  { id: 'down-warm', name: 'Гибель на прогулке', spec: { level: '1-2' }, set(x) { rich(x); x.s.campaign.beacon(); x.s.hero.actor().hp = 0; steps(x, 1); x.hud.world(x.s); } },
  { id: 'down-abyss', name: 'Гибель в Бездне', spec: ABYSS, profile(p) { p.beacons.dusk = 15; }, set(x) { rich(x); x.s.w.run.tries = 1; x.s.hero.actor().hp = 0; steps(x, 1); } },
  { id: 'down-trial', name: 'Гибель на испытании', spec: TRIAL, profile(p) { p.beacons.dusk = 5; }, set(x) { rich(x); x.s.w.run.tries = 1; x.s.hero.actor().hp = 0; steps(x, 1); } },
  // ─── Пауза
  { id: 'pause', name: 'Пауза', spec: { level: '1-2' }, profile(p) { p.beacons.dusk = 1; }, set(x) { rich(x); Object.assign(x.s.w.run, { kills: 57, embers: 641, tries: 2 }); give(x, mixed(x, 3)); steps(x, 1); x.hud.pause(); } },
  { id: 'pause-first', name: 'Пауза до первого маяка', set(x) { x.hud.pause(); } },
  { id: 'pause-abyss', name: 'Пауза в Бездне', spec: { kind: 'abyss', level: 'floor-7', power: 68, difficulty: 'night' }, profile(p) { p.beacons.dusk = 15; }, set(x) { rich(x); Object.assign(x.s.w.run, { kills: 1310, embers: 128_400 }); x.hud.pause(); } },
  { id: 'pause-trial', name: 'Пауза на испытании', spec: TRIAL, profile(p) { p.beacons.dusk = 5; }, set(x) { rich(x); Object.assign(x.s.w.run, { kills: 31 }); x.hud.pause(); } },
  { id: 'pause-camp', name: 'Пауза в лагере', spec: { kind: 'camp', level: 'camp' }, profile(p) { p.beacons.dusk = 2; }, set(x) { x.hud.pause(); } },
  { id: 'pause-confirm', name: 'Уйти: вопрос', spec: { level: '1-2' }, profile(p) { p.beacons.dusk = 1; }, set(x) { rich(x); Object.assign(x.s.w.run, { embers: 641 }); give(x, mixed(x, 2)); steps(x, 1); x.hud.pause(); clickText('Вернуться в лагерь'); } },
  { id: 'pause-error', name: 'Выход: не сохранилось', spec: { level: '1-2' }, profile(p) { p.beacons.dusk = 1; }, set(x) { rich(x); x.quitFails = true; x.hud.pause(); clickText('Сохранить и выйти'); } },
  // ─── Итоги
  { id: 'results-win', name: 'Итоги: победа', spec: { level: '1-3' }, profile(p) { p.beacons.dusk = 2; p.unlocked = ['service:scrap', 'service:upgrade', 'slot:2', 'slot:3', 'camp:map', 'person:zahar', 'decor:flags', 'decor:bench', 'person:galka', 'service:shop']; }, set(x) { rich(x); give(x, [item(x, 'melee', 'daggers', 37, 'legendary', 'whisper'), ...mixed(x, 7)]); steps(x, 1); over(x, 'win', 623, { levelFrom: 13 }); } },
  { id: 'results-lost', name: 'Итоги: гибель, находок нет', spec: { level: '1-2' }, profile(p) { p.beacons.dusk = 1; }, set(x) { rich(x); steps(x, 1); over(x, 'lost', 95, { kills: 14, secrets: 0, xp: 41, embers: 87 }); } },
  { id: 'results-left', name: 'Итоги: первый уровень, ушёл сам', set(x) { give(x, [item(x, 'melee', 'hammer', 3, 'rare')]); over(x, 'left', 304, { kills: 41, secrets: 0, xp: 60, embers: 133 }); } },
  { id: 'results-full', name: 'Итоги: полная сумка, много всего', spec: { level: '5-1', difficulty: 'dark', power: 110 }, profile(p) { p.beacons = { dusk: 15, night: 15, dark: 12 }; }, set(x) {
    rich(x); give(x, [item(x, 'melee', 'spear', 128, 'legendary', 'hitch'), ...mixed(x, 44)]); x.p.wagon.push(...x.p.bag.splice(20, 27)); x.p.embers = 1_284_560; steps(x, 1);
    over(x, 'win', 4025, { kills: 12_460, secrets: 1, xp: 1_402_300, embers: 128_400, levelFrom: 11 });
    x.s.w.mod.campaign.news = ['achievement:others-hands', 'achievement:all-dark', 'artifact:hourglass', 'lens:sunrise', 'difficulty:dark', 'service:abyss', 'person:ignat'];
  } },
  { id: 'results-lost-data', name: 'Итоги: не сохранились', spec: { level: '1-2' }, profile(p) { p.beacons.dusk = 1; }, set(x) { rich(x); over(x, 'left', 10); x.s.w.mod.campaign.summary = null; } },
  { id: 'results-abyss', name: 'Итоги Бездны: погиб, часть осталась внизу', spec: ABYSS, profile(p) { p.beacons.dusk = 15; p.unlocked = ['service:scrap']; }, set(x) { rich(x); give(x, mixed(x, 2)); x.s.w.run.found.push('gone-1', 'gone-2', 'gone-3', 'gone-4', 'gone-5', 'gone-6'); steps(x, 1); over(x, 'lost', 1910, { kills: 1310, secrets: 0, xp: 48_200, embers: 32_100 }); } },
  { id: 'results-abyss-empty', name: 'Итоги Бездны: внизу осталось всё', spec: ABYSS, profile(p) { p.beacons.dusk = 15; }, set(x) { rich(x); x.s.w.run.found.push('gone-1', 'gone-2'); steps(x, 1); over(x, 'lost', 210, { kills: 80, secrets: 0, xp: 900, embers: 300 }); } },
  { id: 'results-trial', name: 'Итоги испытания: пройдено', spec: TRIAL, profile(p) { p.beacons.dusk = 5; p.unlocked = ['service:scrap']; }, set(x) { rich(x); give(x, [item(x, 'melee', 'axe', 36, 'rare')]); steps(x, 1); over(x, 'win', 540); x.s.w.mod.campaign.news = ['reward:571', 'key:trials']; } },
  { id: 'results-first', name: 'Итоги: первый маяк', set(x) { give(x, mixed(x, 4)); x.s.campaign.beacon(); over(x, 'win', 435, { kills: 58, secrets: 0, xp: 300, embers: 210, levelFrom: 1 }); const { news } = x.s.w.mod.campaign; if (!news.includes('achievement:first-beacon')) news.push('achievement:first-beacon'); } },
  { id: 'results-trial-lost', name: 'Итоги испытания: не пройдено', spec: TRIAL, profile(p) { p.beacons.dusk = 5; }, set(x) { rich(x); steps(x, 1); over(x, 'lost', 140, { kills: 20, secrets: 0, xp: 0, embers: 0 }); } },
  { id: 'results-wagon', name: 'Итоги: вещь в повозке', spec: { level: '1-2' }, profile(p) { p.beacons.dusk = 1; p.unlocked = ['service:scrap']; }, set(x) { rich(x); const it = item(x, 'melee', 'daggers', 37, 'legendary', 'whisper'); x.p.wagon.push(it); x.s.w.run.found.push(it.uid); give(x, mixed(x, 2)); steps(x, 1); over(x, 'win', 623); } },
  // ─── Сообщения
  { id: 'notices', name: 'Сообщения: сбой записи и отмена', spec: { level: '1-2' }, set(x) {
    rich(x); saveFailed(x);
    x.kit.notices.show({ id: 'scrap', icon: 'ember', title: 'Разобрано 7 вещей', text: '+310 угольков', time: 10, action: { label: 'Вернуть', code: 'KeyZ', key: () => x.kit.host.key('KeyZ'), onPress() {} } });
  } },
];
export function clickText(text: string): void { [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(text))?.click(); }
