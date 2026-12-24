import { TAU } from '../core/math.ts';
import type { ArmorKit, MeleeFamily, MeleeHit, RangedFamily } from './types.ts';
import { byId, deg } from './units.ts';

/** Удар сектором или кругом (degrees = 360). */
const hit = (damage: number, time: number, reach: number, degrees: number): MeleeHit =>
  ({ damage, time, reach, arc: degrees === 360 ? TAU : deg(degrees), shape: degrees === 360 ? 'circle' : 'sector' });
const family = (id: string, name: string, about: string, hits: MeleeHit[], numbers: Record<string, number> = {}, walk = 0.4): MeleeFamily =>
  ({ id, name, hits, touch: 0.45, walk, about, numbers });

export const melee = byId<MeleeFamily>([
  family('sword', 'Меч', 'Легко шагаешь в ударе, третий на 30% шире.', [hit(15, 0.38, 2.2, 110), hit(15, 0.38, 2.2, 110), hit(22, 0.54, 2.2, 143)], {}, 0.6),
  family('daggers', 'Кинжалы', 'Почти не мешают бежать. В спину и по оглушённым +25%.', [hit(10, 0.22, 1.3, 80), hit(10, 0.22, 1.3, 80), hit(10, 0.22, 1.3, 80), hit(18, 0.34, 1.3, 80)],
    { bonus: 0.25, backArc: deg(120) }, 0.8),
  family('hammer', 'Молот', 'Третий удар бьёт кругом и сбивает щиты.', [hit(27, 0.75, 2.2, 120), hit(27, 0.75, 2.2, 120), hit(41, 1, 2.5, 360)]),
  family('spear', 'Копьё', 'Протыкает всех на линии.', [hit(18, 0.42, 4, 30), hit(18, 0.42, 4, 30), hit(26, 0.56, 4, 30)]),
  // edge: ширина края лезвия, м.
  family('scythe', 'Коса', 'Край лезвия бьёт на 20% сильнее.', [hit(22, 0.65, 2.8, 225), hit(22, 0.65, 2.8, 225), hit(31, 0.9, 2.8, 225)], { bonus: 0.2, edge: 0.6 }),
  family('axe', 'Топор', 'Бьёшь стоя, зато в ударе получаешь на 30% меньше. Дальше 1,6 м урон по тяжёлым +15%.', [hit(20, 0.5, 2.2, 120), hit(20, 0.5, 2.2, 120), hit(36, 0.8, 2.2, 120)], { bonus: 0.15, from: 1.6, steady: 0.3 }, 0),
  // Урон в hits полный: now сразу, smolder тлением за time секунд.
  family('censer', 'Кадило на цепи', '60% урона сразу, 40% тлением за 3 с.', [hit(13, 0.5, 3.2, 120), hit(13, 0.5, 3.2, 120), hit(28, 0.7, 3.2, 360)], { now: 0.6, smolder: 0.4, time: 3 }),
  family('gloves', 'Угольные перчатки', 'Длинная серия с сильным концом, бьёшь на бегу.',
    [hit(7, 0.2, 1.6, 80), hit(7, 0.2, 1.6, 80), hit(8, 0.2, 1.6, 80), hit(8, 0.2, 1.6, 80), hit(10, 0.2, 1.6, 80), hit(29, 0.5, 1.6, 80)], {}, 0.8),
]);

export const ranged = byId<RangedFamily>([
  // targets: скольких всего ранит натянутая стрела.
  { id: 'bow', name: 'Лук', mode: 'draw', damage: 20, drawnDamage: 42, time: 0.55, drawTime: 0.9, burst: 1, ammo: 12, ammoPerSwing: 0.5, speed: 24, range: 16, spread: 0, spreadMoving: 0, area: 0,
    about: 'Натянутый выстрел пробивает двоих.', numbers: { targets: 2 } },
  // damage одного болта, gap: пауза между болтами. splash: как далеко от раненого летят осколки третьего болта, share: доля его урона.
  { id: 'crossbow', name: 'Арбалет', mode: 'burst', damage: 14, drawnDamage: 0, time: 0.8, drawTime: 0, burst: 3, ammo: 8, ammoPerSwing: 0.34, speed: 28, range: 14, spread: deg(3), spreadMoving: deg(7), area: 0,
    about: 'Три болта подряд, каждый пробивает двоих. Третий рассыпается на осколки.', numbers: { gap: 0.1, targets: 2, splash: 2.5, share: 0.6 } },
  // core: доля радиуса с полным уроном, дальше до края edge.
  { id: 'sling', name: 'Праща с бомбами', mode: 'lob', damage: 48, drawnDamage: 0, time: 1.1, drawTime: 0, burst: 1, ammo: 5, ammoPerSwing: 0.3, speed: 0, range: 11, spread: 0, spreadMoving: 0, area: 2.2,
    about: 'Бомба по дуге. В середине круга бьёт в полную силу, у края на 60% слабее.', numbers: { flight: 0.65, core: 0.5, edge: 0.4 } },
  // damage за тик, time между тиками, ammo и ammoPerSwing в секундах луча.
  { id: 'wand', name: 'Жезл искр', mode: 'beam', damage: 9, drawnDamage: 0, time: 0.2, drawTime: 0, burst: 1, ammo: 4, ammoPerSwing: 0.35, speed: 0, range: 7, spread: 0, spreadMoving: 0, area: 0,
    about: 'Луч цепляет двух соседей.', numbers: { chain: 2, share: 0.5, radius: 4 } },
  // damage в одну сторону, обратно столько же. seek: на сколько метров диск свернёт с пути назад, чтобы задеть уже раненого.
  { id: 'disc', name: 'Возвратные диски', mode: 'disc', damage: 11, drawnDamage: 0, time: 0.75, drawTime: 0, burst: 1, ammo: 3, ammoPerSwing: 0, speed: 15, range: 9, spread: 0, spreadMoving: 0, area: 0,
    about: 'Бьют туда и обратно, один раз отскакивают к соседу. На обратном пути сами находят раненого.', numbers: { bounce: 1, radius: 5, seek: 3 } },
]);

export const armor = byId<ArmorKit>([
  { id: 'cloak', name: 'Плащ фонарщика', health: 1, move: 0, about: 'Вспышка копится на 15% быстрее.', numbers: { flashGain: 0.15 } },
  { id: 'jacket', name: 'Стёганка гонца', health: 0.85, move: 0.08, about: 'Третий заряд переката.', numbers: { dodges: 1 } },
  { id: 'shell', name: 'Панцирь смотрителя', health: 1.3, move: -0.08, about: 'Тяжёлый удар не сбивает с ног.', numbers: { steady: 1 } },
  { id: 'chain', name: 'Кольчуга звонаря', health: 1.15, move: -0.03, about: 'Получив удар, отбрасывает врагов в 3 м, раз в 8 с.', numbers: { radius: 3, push: 2, cooldown: 8 } },
  { id: 'hunter', name: 'Охотничья куртка', health: 0.9, move: 0.03, about: 'Запас дальнего оружия +25%.', numbers: { ammo: 0.25 } },
  { id: 'herbalist', name: 'Роба травника', health: 0.95, move: 0, about: 'Зелье перезаряжается на 5 с быстрее.', numbers: { potion: 5 } },
  { id: 'miner', name: 'Шахтёрская роба', health: 1.1, move: 0, about: 'Урон по площади −20%, свет вокруг шире.', numbers: { areaTaken: 0.2, light: 0.3 } },
  { id: 'mantle', name: 'Мантия искр', health: 0.85, move: 0, about: 'Артефакты перезаряжаются на 15% быстрее.', numbers: { artifactRate: 0.15 } },
]);
