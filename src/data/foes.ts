import type { AttackDef, FoeDef, GuardDef } from './types.ts';
import { byId, circleWarn as circle, deg, lineWarn as line, sectorWarn as sector } from './units.ts';

const attack = (id: string, damage: number, windup: number, o: Partial<AttackDef> = {}): AttackDef =>
  ({ id, damage, windup, tail: 0.4, seat: 'melee', warn: null, atTarget: false, heavy: false, element: 'none', numbers: {}, ...o });
const foe = (id: string, name: string, world: FoeDef['world'], weight: FoeDef['weight'], hp: number, damage: number, speed: number, attacks: string[], about: string, weakness: string, numbers: Record<string, number> = {}): FoeDef =>
  ({ id, name, world, weight, hp, damage, speed, r: { small: 0.35, normal: 0.45, heavy: 0.75 }[weight], attacks: attacks.map((a) => `${id}.${a}`), about, weakness, numbers });

export const foes = byId<FoeDef>([
  foe('shoroh', 'Шорох', 'all', 'small', 30, 9, 4.2, ['bite', 'leap'], 'Кусает вплотную, издали прыгает сверху.', 'Бей толпой.'),
  foe('plevun', 'Плевун', 'all', 'normal', 70, 10, 3, ['spit', 'fan', 'shove'], 'Плюётся по одному и веером, вблизи толкает и отскакивает.', 'Догони или отбей снаряд.', { near: 7, far: 10 }),
  // guard: какую долю урона держит спереди, arc: ширина щита.
  foe('schitnik', 'Щитник', 'all', 'normal', 110, 9, 2.8, ['push', 'rush'], 'Спереди щит держит 80% урона. С разбега бьёт щитом.', 'Зайди сзади или сбей щит: тяжёлым ударом или серией в лоб.', { guard: 0.8, arc: deg(120), hold: 0.25 }),
  // every: раз в 6 с; shield и heal доли здоровья соседа.
  foe('svechkoduv', 'Свечкодув', 'all', 'normal', 60, 2, 3.2, ['thread', 'gust'], 'Даёт соседям щит или лечит их, нить видна. Подошедшего сдувает.', 'Бей первым. Вспышка рвёт нити.', { every: 6, shield: 0.2, heal: 0.2, elite: 0.5, radius: 8, targets: 3, time: 6 }),

  foe('kustar', 'Кустарь', 'forest', 'normal', 80, 14, 4.5, ['lunge', 'spin'], 'Сидит в кусте и выпрыгивает. Вплотную кружит колючками.', 'Смотри на глаза и дрожь листьев.', { reach: 4 }),
  foe('rogach', 'Рогач', 'forest', 'heavy', 210, 17, 2.6, ['charge', 'gore', 'stomp'], 'Издали несётся по прямой, вблизи метёт рогами и бьёт копытами.', 'Замани в стену: оглохнет на 2,5 с. Встал на дыбы — отойди вбок, между камнями.', { wallStun: 2.5 }),
  foe('sporovik', 'Споровик', 'forest', 'small', 26, 12, 3.4, ['cloud'], 'Раздувается рядом и при гибели, облако ранит всех.', 'Добей среди своих и отойди.', { near: 1.6 }),

  foe('utopets', 'Утопец', 'swamp', 'normal', 100, 12, 2.4, ['grab', 'wave'], 'Хватает рукой на 5 м, вблизи гонит волну.', 'Вырвись перекатом.', { hold: 1 }),
  foe('golovastik', 'Головастик', 'swamp', 'small', 16, 6, 5, ['leap'], 'Нападает роем по шесть.', 'Вымани на сушу: там он вдвое медленнее.', { swarm: 6, land: 0.5 }),
  foe('gnilushka', 'Гнилушка', 'swamp', 'normal', 90, 8, 2.6, ['puddle', 'slap'], 'Кидает лужу яда, вблизи шлёпает гнилью вокруг себя.', 'Не стой в луже. Яд горит.', { near: 5, far: 9 }),

  foe('oskolok', 'Осколок', 'mines', 'normal', 80, 11, 3.6, ['lunge', 'fan'], 'Издали кидает веер осколков. Погибнув, распадается на двух малых.', 'Встань между осколками, оставь силы на малых.', { shards: 2, shardHp: 20 }),
  foe('kamenschik', 'Каменщик', 'mines', 'heavy', 240, 18, 2.2, ['slam', 'throw', 'sweep'], 'Бьёт кувалдой в пол, по линии идёт трещина. Издали бросает глыбу, вблизи машет по дуге.', 'Уйди из круга вбок, от взмаха — за спину.'),
  foe('letuchka', 'Летучка', 'mines', 'small', 22, 9, 5.5, ['dive'], 'Пикирует из темноты с писком.', 'Держись света: там она мечется.'),

  foe('snezhnik', 'Снежник', 'pass', 'normal', 85, 10, 2.8, ['ball', 'wall'], 'Лепит стенку и кидает ледяные комья.', 'Обойди стенку.', { near: 5, far: 9 }),
  foe('ledorub', 'Ледоруб', 'pass', 'normal', 75, 11, 4.8, ['lunge', 'second', 'leap'], 'Два выпада подряд или прыжок сверху.', 'Бей после второго выпада и пока он дёргает ледоруб изо льда.'),
  foe('vyuga', 'Вьюга', 'pass', 'normal', 70, 4, 3, ['field', 'icicles'], 'Издали роняет сосульки туда, куда ты идёшь, вблизи плывёт в поле холода.', 'Бей, когда поле погаснет, или издали.', { drift: 0.5 }),

  foe('ten', 'Тень', 'city', 'normal', 115, 20, 4.6, ['strike', 'blink'], 'Повторяет твой перекат и бьёт. Исчезает и нападает из-за спины.', 'В свете окна замирает. Где появится, видно по дыму.', { delay: 0.3 }),
  foe('maneken', 'Манекен', 'city', 'heavy', 270, 30, 5.2, ['slam', 'spin'], 'Идёт, пока на него не смотришь, вплотную кружится, раскинув руки.', 'Смотри на него.', { view: deg(100) }),
  // dark: радиус его темноты, damage: прибавка урона другим в ней.
  foe('fonarnik', 'Фонарник', 'city', 'normal', 115, 16, 3.2, ['strike', 'toss', 'snuff'], 'Гасит окна, издали кидает тёмный фонарь. В его темноте другие бьют сильнее.', 'Бей первым и зажигай окна.', { dark: 5, damage: 0.15 }),
]);

const shoot = (speed: number, range: number, o: Record<string, number> = {}): Partial<AttackDef> => ({ seat: 'ranged', numbers: { speed, range, ...o } });

/** Удар стража: основа из foeAttacks идёт с уроном 12 или 22, см. guardDamage. */
const own = (id: string, windup: number, o: Partial<AttackDef>): AttackDef => attack(id, 22, windup, { seat: 'free', tail: 0.6, heavy: true, ...o });

export const foeAttacks: AttackDef[] = [
  attack('shoroh.bite', 9, 0.4, { tail: 0.3, warn: sector(1.9, 80), numbers: { leap: 1.5 } }),
  attack('shoroh.leap', 9, 0.6, { tail: 0.45, warn: circle(1.2), atTarget: true, numbers: { from: 2.6, to: 4.3, rest: 6, dash: 0.3 } }),
  attack('plevun.spit', 10, 0.6, shoot(9, 14, { parry: 1 })),
  attack('plevun.fan', 7, 0.85, shoot(6, 11, { parry: 1, shots: 3, spread: deg(22), from: 3.5, to: 9.5, rest: 7 })),
  attack('plevun.shove', 5, 0.5, { warn: sector(2.2, 110), numbers: { to: 2.3, rest: 5, push: 2, back: 2.5 } }),
  attack('schitnik.push', 9, 0.7, { warn: sector(2, 90), numbers: { push: 2 } }),
  attack('schitnik.rush', 9, 0.8, { tail: 0.7, warn: line(4, 1.1), numbers: { from: 2.6, to: 4.3, rest: 6, dash: 0.35, push: 2 } }),
  attack('svechkoduv.thread', 0, 0.8, { seat: 'free' }),
  attack('svechkoduv.gust', 2, 0.6, { seat: 'free', warn: sector(3.2, 100), numbers: { near: 2.6, rest: 6, push: 3 } }),
  attack('kustar.lunge', 14, 0.5, { warn: line(4, 1), numbers: { dash: 0.2 } }),
  attack('kustar.spin', 14, 0.6, { tail: 0.35, warn: circle(2), numbers: { to: 1.9, rest: 4 } }),
  attack('rogach.charge', 17, 1, { tail: 0.7, heavy: true, warn: line(9, 1.6), numbers: { dash: 0.7, from: 4.5 } }),
  attack('rogach.gore', 16, 0.75, { tail: 0.5, warn: sector(3, 150), numbers: { to: 3, rest: 3, push: 2.5 } }),
  attack('rogach.stomp', 15, 1.05, { tail: 0.6, warn: circle(2.4), numbers: { to: 5.4, rest: 5, stones: 3, spread: deg(32), skip: 3.2, len: 3.4, width: 0.8, delay: 0.18 } }),
  attack('sporovik.cloud', 12, 0.9, { warn: circle(2.5), numbers: { everyone: 1 } }),
  attack('utopets.grab', 12, 0.6, { warn: line(5, 0.9), numbers: { hold: 1 } }),
  attack('utopets.wave', 9, 0.7, { tail: 0.5, warn: sector(3.2, 120), numbers: { to: 3, rest: 5, push: 1.5 } }),
  attack('golovastik.leap', 6, 0.35, { tail: 0.3, warn: sector(1.6, 80), numbers: { leap: 1.5 } }),
  attack('gnilushka.puddle', 8, 0.7, { seat: 'ranged', warn: circle(2), atTarget: true, element: 'poison', numbers: { time: 6, puddle: 4, flight: 0.5 } }),
  attack('gnilushka.slap', 6, 0.65, { warn: circle(2.4), element: 'poison', numbers: { to: 2.4, rest: 5, push: 1 } }),
  attack('oskolok.lunge', 11, 0.5, { warn: line(2.5, 1), numbers: { dash: 0.15 } }),
  attack('oskolok.fan', 13, 0.6, { tail: 0.3, ...shoot(10, 7, { parry: 1, shots: 3, spread: deg(20), width: 0.5, from: 3.4, to: 6.5, rest: 7 }) }),
  attack('kamenschik.slam', 18, 1.05, { tail: 0.7, heavy: true, warn: circle(3.3), numbers: { crack: 7, crackWidth: 1 } }),
  attack('kamenschik.throw', 18, 1.5, { tail: 0.6, seat: 'ranged', warn: circle(1.8), atTarget: true, numbers: { from: 5.5, to: 10, rest: 5 } }),
  attack('kamenschik.sweep', 20, 0.8, { tail: 0.8, warn: sector(3.1, 200), numbers: { to: 3, rest: 5, push: 2 } }),
  attack('letuchka.dive', 9, 0.5, { tail: 0.3, warn: line(5, 0.8), numbers: { dash: 0.3 } }),
  attack('snezhnik.ball', 10, 0.6, { ...shoot(10, 13, { stacks: 1, parry: 1 }), element: 'cold' }),
  attack('snezhnik.wall', 0, 0.6, { seat: 'free', numbers: { length: 3, time: 8, every: 10 } }),
  attack('ledorub.lunge', 11, 0.55, { tail: 0, warn: line(5, 1), numbers: { dash: 0.2 } }),
  attack('ledorub.second', 11, 0.5, { warn: line(5, 1), numbers: { dash: 0.2, follow: 1 } }),
  attack('ledorub.leap', 26, 0.8, { tail: 0.9, warn: circle(1.8), atTarget: true, numbers: { from: 3.6, to: 6.5, rest: 9, dash: 0.36 } }),
  attack('vyuga.field', 4, 0.7, { seat: 'free', element: 'cold', warn: circle(4), numbers: { every: 1, stacks: 1, time: 3.5, rest: 2.5 } }),
  // follow: каркас её не выбирает, Вьюга зовёт сама. gap: через сколько следующая, lead: на сколько секунд вперёд она целит, pause: раньше поле не раскроет, это окно для удара.
  attack('vyuga.icicles', 4, 0.75, { tail: 0.95, seat: 'ranged', element: 'cold', numbers: { r: 1.1, count: 3, gap: 0.45, lead: 0.45, from: 6.5, to: 10, rest: 10, pause: 5.5, follow: 1 } }),
  attack('ten.strike', 20, 0.45, { warn: sector(2, 100) }),
  // Появляется на back метров за героем или сбоку, slide секунд скользит туда лужей.
  attack('ten.blink', 26, 0.85, { tail: 0.4, warn: line(4.2, 1.1), numbers: { from: 2.6, to: 6.5, rest: 8, back: 2.2, slide: 0.3 } }),
  attack('maneken.slam', 30, 0.7, { tail: 0.6, heavy: true, warn: sector(2.4, 110) }),
  attack('maneken.spin', 26, 0.85, { tail: 0.7, heavy: true, warn: circle(2.6), numbers: { to: 2.2, rest: 6, push: 2.5 } }),
  attack('fonarnik.strike', 16, 0.5, { warn: sector(1.8, 90) }),
  attack('fonarnik.toss', 18, 1, { tail: 0.3, seat: 'ranged', warn: circle(1.9), atTarget: true, numbers: { from: 4.5, to: 9, rest: 7 } }),
  attack('fonarnik.snuff', 0, 1.5, { seat: 'free', numbers: { reach: 2 } }),
];

/** Общий простой удар стража вблизи. */
export const guardAttacks: AttackDef[] = [
  attack('guard.swing', 12, 0.6, { seat: 'free', warn: sector(3, 100) }),
  own('kosolap.roar', 1, { damage: 0, heavy: false, numbers: { summon: 3 } }),
  own('matka.ring', 1, { heavy: false, numbers: { spores: 6, radius: 2, distance: 5 } }),
  own('omutnik.hands', 0.9, { numbers: { hands: 4, len: 7, width: 1.4 } }),
  own('zvonar.bell', 1.5, { damage: 10, heavy: false, numbers: { waves: 3, gap: 1.7, speed: 6, radius: 10 } }),
  own('prikazchik.whistle', 1.2, { numbers: { width: 2, speed: 14 } }),
  own('hor.beat', 0.9, { warn: circle(2.5), numbers: { gap: 0.5, hits: 3 } }),
  own('konduktor.run', 0.8, { warn: line(20, 2), numbers: { runs: 3, dash: 0.5 } }),
  own('lavinschik.ball', 1.1, { warn: line(20, 3), numbers: { speed: 9 } }),
  own('dvornik.sweep', 0.9, { warn: sector(6, 160), numbers: { dark: 4 } }),
  own('bliznetsy.pincer', 0.9, { warn: circle(3), atTarget: true }),
];

const guard = (id: string, name: string, base: string, level: string, r: number, attacks: string[], about: string, numbers: Record<string, number> = {}): GuardDef =>
  ({ id, name, base, level, hp: 1400, r, attacks, about, numbers });

/** Обычная атака 12, тяжёлая 22. bodies: сколько тел с общим здоровьем. */
export const guards = byId<GuardDef>([
  guard('kosolap', 'Косолап', 'rogach', '1-1', 1.1, ['rogach.charge', 'guard.swing', 'kosolap.roar'], 'Рёв зовёт трёх Шорохов.', { wallStun: 2.5 }),
  guard('matka', 'Матка спор', 'sporovik', '1-2', 1.05, ['sporovik.cloud', 'guard.swing', 'matka.ring'], 'Выпускает облака и кольцо спор с проходами.', { scale: 3 }),
  guard('omutnik', 'Омутник', 'utopets', '2-1', 1, ['utopets.grab', 'guard.swing', 'omutnik.hands'], 'Четыре руки по кругу.'),
  guard('zvonar', 'Звонарь', 'schitnik', '2-2', 1, ['schitnik.push', 'guard.swing', 'zvonar.bell'], 'Колокол бьёт тремя кольцами.', { guard: 0.8, arc: deg(120) }),
  guard('prikazchik', 'Приказчик', 'kamenschik', '3-1', 1.1, ['kamenschik.slam', 'guard.swing', 'prikazchik.whistle'], 'Свистом зовёт вагонетку.'),
  guard('hor', 'Хор', 'oskolok', '3-2', 0.7, ['oskolok.lunge', 'guard.swing', 'hor.beat'], 'Трое бьют по очереди в такт, здоровье общее.', { bodies: 3 }),
  guard('konduktor', 'Кондуктор', 'ledorub', '4-1', 0.9, ['ledorub.lunge', 'ledorub.second', 'konduktor.run'], 'Трижды пробегает арену.'),
  guard('lavinschik', 'Старый лавинщик', 'snezhnik', '4-2', 1, ['snezhnik.ball', 'snezhnik.wall', 'lavinschik.ball'], 'Катит ком через всю арену.'),
  guard('dvornik', 'Дворник', 'fonarnik', '5-1', 1, ['fonarnik.strike', 'fonarnik.snuff', 'dvornik.sweep'], 'Метёт тьму широкой дугой.'),
  guard('bliznetsy', 'Близнецы', 'maneken', '5-2', 0.8, ['maneken.slam', 'guard.swing', 'bliznetsy.pincer'], 'Один стоит, пока смотришь, второй идёт. Здоровье общее.', { bodies: 2, view: deg(100) }),
]);

/** Урон атаки в руках стража: своя атака бьёт на сколько записано, взятая у врага тяжёлая 22, лёгкая 12, без урона 0. */
export const guardDamage = (a: { damage: number; heavy: boolean; id: string }, guardId: string): number =>
  (a.damage === 0 || a.id.startsWith(`${guardId}.`) ? a.damage : a.heavy ? 22 : 12);
