import type { RngState } from './rng.ts';

/** Всё в этом файле — обычные данные без функций, ссылок друг на друга, NaN и Infinity: мир целиком пишется в JSON. */

export type Id = number;
/** «Никогда не кончится»: Infinity в JSON не пишется. */
export const FOREVER = 1e9;
export const DT = 1 / 60;
export const NONE: Id = 0;

export interface Vec { x: number; z: number }

export type World5 = 'forest' | 'swamp' | 'mines' | 'pass' | 'city';
export type Difficulty = 'dusk' | 'night' | 'dark';
export type Rarity = 'common' | 'rare' | 'legendary';
export type Slot = 'melee' | 'ranged' | 'armor';
export type Weight = 'small' | 'normal' | 'heavy';
export type Rank = 'plain' | 'elite' | 'guard' | 'boss';
export type Team = 'hero' | 'foe' | 'none';
/** ground — обычный; air — прыжок и полёт: удары по земле не достают; under — под землёй: не достаёт ничто. */
export type Layer = 'ground' | 'air' | 'under';

// ───────────── Фигуры

/** Круг r; сектор r, arc (полный угол), r0; полоса len × w от точки вперёд; кольцо r0…r с проходами gaps [угол, ширина, …] в радианах от face. */
export interface Shape {
  kind: 'circle' | 'sector' | 'line' | 'ring';
  r: number; r0: number; arc: number; len: number; w: number;
  gaps: number[];
}

// ───────────── Урон

export type DamageKind =
  | 'melee' | 'ranged' | 'flash' | 'artifact'
  | 'status'   // тик огня, яда, тления
  | 'zone'     // лужи, горящая земля
  | 'hazard'   // опасность уровня: газ, вагонетка, пропасть
  | 'thorns' | 'echo';
export type Element = 'none' | 'fire' | 'cold' | 'poison' | 'light' | 'shock';
/** Чьим ростом умножать base. raw — уже готовое число. percent — доля полного здоровья цели, с потолками BALANCE. */
export type Scale = 'melee' | 'ranged' | 'hero' | 'foe' | 'raw' | 'percent';

export type StatusId = 'fire' | 'cold' | 'frozen' | 'chill-immune' | 'poison' | 'stun' | 'slow' | 'light' | 'smolder';
export interface StatusSpec {
  id: StatusId;
  /** Шанс 0…1. */
  chance: number;
  stacks: number;
  /** Секунды; 0 — обычное время состояния. */
  time: number;
  /** Сила: доля урона удара для огня и яда, доля замедления для slow; 0 — обычная. */
  power: number;
  /** Оглушение из самого боя (ствол, колокол): полное и для босса. */
  scripted: boolean;
}
export interface Status { id: StatusId; stacks: number; until: number; power: number; source: Id; nextTick: number; scripted: boolean }

/** Описание удара до попадания. Лежит в атаках, снарядах и зонах. */
export interface Blow {
  /** Что ударило: 'hammer', 'kustar.lunge', 'legend.gorn'. */
  tag: string;
  kind: DamageKind;
  element: Element;
  scale: Scale;
  base: number;
  /** Вторичный (рикошет, эхо, взрыв, шипы, молния): не запускает другие вторичные и не лечит. */
  secondary: boolean;
  /** По площади: действует спад после пятой цели. */
  area: boolean;
  /** Сбивает щит щитника и героя с ног. */
  heavy: boolean;
  /** Урон наносится и цели в воздухе. */
  hitsAir: boolean;
  /** Отталкивание, м. Отрицательное притягивает. */
  push: number;
  critBonus: number;
  /** Номер удара серии с 0, −1 вне серии. */
  step: number;
  last: boolean;
  statuses: StatusSpec[];
}

/** Одно попадание. Объект один на все вызовы: крючки меняют поля, но не хранят его. */
export interface Hit {
  blow: Blow;
  /** Кому засчитан урон. */
  source: Id;
  target: Id;
  /** Снаряд, зона или предмет, через который пришёл урон, иначе 0. */
  via: Id;
  /** Взмах или выстрел: общие правила «один раз за взмах» и «не больше 120%». */
  swing: Id;
  x: number; z: number;
  /** Направление толчка. */
  dirX: number; dirZ: number;
  /** Какая по счёту цель взмаха, с 0. */
  index: number;
  /** blow.secondary или from.secondary. Крючки смотрят сюда, а не в blow. */
  secondary: boolean;
  /** Прибавки одного рода складываются, роды перемножаются. */
  add: number;
  cond: number;
  mul: number;
  critChance: number;
  critMul: number;
  crit: boolean;
  /** Итог. До крючка dealt равен 0. */
  amount: number;
  /** Сколько ушло в щит. */
  absorbed: number;
  /** Крючок отменил удар целиком (зеркало, перекат). */
  cancelled: boolean;
}

// ───────────── Характеристики

/** Прибавки к характеристикам: 0,1 значит +10%, у *Flat абсолютное число. Каждый шаг собираются заново крючком mods, потолки ставит combat. */
export const STATS = [
  'damage', 'meleeDamage', 'rangedDamage', 'areaDamage', 'flashDamage', 'artifactDamage',
  'attackSpeed', 'shotSpeed', 'critChance', 'critMul', 'area', 'reach',
  'health', 'taken', 'move', 'attackMove', 'light',
  'dodgeRate', 'dodgeFlat', 'potionFlat', 'artifactRate', 'flashGain', 'flashFlat', 'ammo',
  'statusTime', 'potionFull', 'regen', 'sparkHeal', 'embers', 'windup', 'steady',
] as const;
export type Stat = (typeof STATS)[number];
export type Mods = Record<Stat, number>;

// ───────────── Существа

/** Особое свойство на существе: чара, вещь, свойство элитного, черта босса, условие Бездны. Поведение лежит в реестре perks по id. */
export interface Perk {
  id: string;
  /** Ступень чары или 1. */
  level: number;
  /** uid вещи или '' . */
  from: string;
  data: Record<string, number>;
}

/** Замах → касание → хвост. Время копится с учётом темпа: t += dt × tempo × speed. */
export interface Action {
  id: string;
  /** Номер удара в серии или в связке. */
  step: number;
  phase: 'windup' | 'hold' | 'tail';
  t: number;
  windup: number;
  total: number;
  speed: number;
  held: number;
  /** Множители этого удара: площадь и урон. Меняют крючки до касания. */
  area: number; power: number;
  swing: Id;
  face: number;
  /** Куда нацелен. */
  x: number; z: number;
  /** Нарисованная опасная зона. */
  zone: Id;
  data: Record<string, number>;
}

/** Навязанное движение: перекат, рывок, прыжок, крюк. Двигает nav, остальное движение на это время молчит. */
export interface Drive {
  mode: 'dash' | 'leap' | 'pull';
  /** Начало и цель. */
  x0: number; z0: number; x: number; z: number;
  t: number; time: number;
  /** Проходит сквозь существ. */
  ghost: boolean;
  /** Останавливается у стены и ставит hitWall. Законченный drive (t = time) виден ещё один шаг, потом null. */
  hitWall: boolean;
  /** Сквозь кого уже прошёл. */
  passed: Id[];
}

/** Просьба идти. Пишет ai или hero, исполняет nav. */
export interface Move {
  mode: 'stay' | 'dir' | 'to';
  /** Направление (длина до 1) или точка. */
  x: number; z: number;
  /** Доля своей скорости. */
  speed: number;
  /** Остановиться на таком расстоянии от точки. */
  stop: number;
  /** Пишет nav: сколько секунд не удаётся приблизиться. */
  stuck: number;
}

export interface Actor {
  id: Id;
  /** Вид из данных: 'hero', 'shoroh', 'boss.toad', 'decoy'. */
  def: string;
  team: Team;
  rank: Rank;
  weight: Weight;
  /** Рекомендованная сила, по ней рост. У героя не используется. */
  power: number;
  bornAt: number;

  x: number; z: number; face: number;
  /** Прошлый шаг: картинка сглаживает между ними. */
  px: number; pz: number; pface: number;
  vx: number; vz: number;
  /** Внешняя сила этого шага, м/с: ветер, вдох, лента. Складывают зоны, обнуляет мир. */
  fx: number; fz: number;
  /** Толчок, гаснет сам. */
  kx: number; kz: number;
  r: number;
  speed: number;
  layer: Layer;
  platform: Id;
  /** Последнее безопасное место на суше. */
  safeX: number; safeZ: number;

  hp: number; maxHp: number;
  shield: number; shieldUntil: number;
  /** Урон не опускает здоровье ниже (порог фазы, конец Гасильщика). */
  hpFloor: number;
  /** Лечение не поднимает выше (порог фазы). */
  hpCap: number;
  /** Общее здоровье: урон получает это существо (Хор, Близнецы). */
  body: Id;
  /** Перекат и передышка после удара: закрывает прямые удары, но не состояния и лужи. */
  safeUntil: number;
  /** Закрывает любой урон, включая состояния и лужи: Дверь маяка, смена фазы, возврат к привалу. */
  wardUntil: number;
  /** Множитель времени: замедление, песочные часы. Ставит combat. */
  tempo: number;
  statuses: Status[];
  perks: Perk[];
  mods: Mods;

  move: Move;
  drive: Drive | null;
  action: Action | null;
  /** Раньше этого времени новую атаку не начинать. */
  restUntil: number;
  /** Кого бьёт. Приманка: lure важнее target, пока время не вышло. */
  target: Id;
  lure: Id; lureUntil: number;
  /** Спрятан: куст, тьма, стелс. Показан насильно до revealUntil. */
  hidden: boolean; revealUntil: number;
  ai: { state: string; since: number; homeX: number; homeZ: number; group: number };
  /** Хозяин призванного. Призванный не даёт наград. */
  master: Id;
  /** Доля награды и заряда вспышки: 1, призванный 0 и 0,5. */
  reward: number; charge: number;
  /** Мертво, в конце шага уйдёт из списка. */
  dead: boolean;
  data: Record<string, number>;
}

// ───────────── Снаряды, зоны, предметы

export interface Shot {
  id: Id; def: string; owner: Id; team: Team;
  x: number; z: number; px: number; pz: number;
  vx: number; vz: number; r: number;
  /** Дуга: летит над всем и падает в точку tx, tz за время total. 0 — прямой полёт. */
  total: number; tx: number; tz: number;
  t: number; dist: number; maxDist: number;
  pierce: number; bounce: number;
  /** Возврат к хозяину (диски, копьё). */
  returning: boolean;
  /** Можно отбить ударом. */
  parry: boolean;
  /** Проходит сквозь стены. */
  ghost: boolean;
  tempo: number;
  blow: Blow;
  /** Множитель урона этого полёта: пробой, рикошет, натяжение. */
  mul: number;
  /** Рост и сумма прибавок хозяина в миг пуска, идут в HitFrom. grown 0 — не запечено. */
  grown: number; add: number;
  /** World.chain в миг рождения, ставит sim. */
  chain?: number;
  swing: Id;
  hits: Id[];
  dead: boolean;
  data: Record<string, number>;
}

/** Зона на земле: предупреждение, лужа, свет, тьма, куст, ветер, вдох, волна. */
export interface Zone {
  id: Id;
  /** Поведение и вид: 'warn', 'fire', 'poison', 'light', 'bush', 'wind', … */
  def: string;
  owner: Id;
  /** Чья зона: вредит чужим; 'none' вредит всем. */
  team: Team;
  shape: Shape;
  x: number; z: number; face: number;
  px: number; pz: number;
  vx: number; vz: number;
  /** Рост радиуса, м/с: кольцевая волна. */
  grow: number;
  /** Едет вместе с существом. */
  follow: Id;
  from: number;
  /** Заполнение предупреждения заканчивается здесь, тогда же удар. */
  hitAt: number;
  until: number;
  /** Тик урона раз в every секунд; 0 — урона нет. */
  every: number; nextTick: number;
  blow: Blow | null;
  /** Множитель урона зоны. */
  mul: number;
  /** Рост и прибавки героя в миг создания, как у снаряда. 0 — не запечено. chain: World.chain в тот же миг. Ставит sim. */
  grown?: number; add?: number; chain?: number;
  /** Множитель времени: зона замаха идёт вместе с замахом (ai ставит tempo × speed). Сдвигает from, hitAt, until, nextTick. */
  tempo: number;
  /** Ветер: постоянная сила. Вдох: pull к центру (минус отталкивает), м/с. */
  windX: number; windZ: number; pull: number;
  /** Свет: здесь светло. */
  light: boolean;
  /** Прячет стоящих внутри. */
  cover: boolean;
  /** Кого уже ударила (волна бьёт один раз). null — бьёт каждый тик. */
  hits: Id[] | null;
  swing: Id;
  dead: boolean;
  data: Record<string, number>;
}

/** Предмет арены или уровня с состояниями: сундук, колокол, жаровня, кристалл, ствол, рычаг, вагонетка, привал, маяк. */
export interface Prop {
  id: Id; def: string;
  x: number; z: number; face: number; px: number; pz: number;
  vx: number; vz: number; r: number;
  state: string;
  since: number;
  /** Когда сработает крючок expire: лампа гаснет, кристалл тускнеет. */
  until: number;
  /** 0 — нельзя бить или бьётся без счёта. */
  hp: number;
  uses: number;
  /** Радиус света, 0 — тёмный. */
  light: number;
  solid: boolean;
  /** Место на карте, по нему помнят открытые сундуки. */
  spot: string;
  dead: boolean;
  data: Record<string, number>;
}

/** Плот, клеть, вагончик, трамвай. Везёт стоящих на нём, вода и пропасть под ним не опасны. */
export interface Platform {
  id: Id; def: string;
  x: number; z: number; px: number; pz: number;
  /** Половины сторон и поворот. */
  hw: number; hd: number; face: number;
  speed: number;
  path: Vec[];
  /** Следующая точка пути. */
  at: number;
  moving: boolean;
  /** Борта: сойти нельзя, пока едет. */
  closed: boolean;
  dead: boolean;
  data: Record<string, number>;
}

/** Отрезок толщиной r или круг (концы совпадают). */
export interface Wall { x: number; z: number; x2: number; z2: number; r: number; low: boolean }
/** Временная стена: семечко, снежная стенка, ворота. low пропускает снаряды и взгляд. Разбиваемая: рядом предмет, чей hit зовёт dropWall. */
export interface TempWall extends Wall { id: Id; def: string; owner: Id; until: number; dead: boolean }

export interface Drop {
  id: Id;
  kind: 'item' | 'embers' | 'spark' | 'artifact' | 'note' | 'lens';
  x: number; z: number; from: Vec;
  amount: number;
  /** Артефакт, записка, линза. */
  ref: string;
  item: Item | null;
  bornAt: number; until: number;
  dead: boolean;
}

/** Отложенное дело: поведение в реестре timers. */
export interface Timer {
  id: Id; def: string; at: number; owner: Id; target: Id;
  x: number; z: number;
  data: Record<string, number>;
  dead: boolean;
  /** World.chain в миг, когда завели. */
  chain: number;
}

// ───────────── Карта (строится по зерну, в сохранение не входит)

export type GroundKind = 'floor' | 'shallow' | 'deep' | 'pit' | 'lava' | 'ice' | 'rail';
/** Прямоугольник с поворотом. Затоплен, когда level ниже env.water: floor → shallow → deep. */
export interface Ground { kind: GroundKind; x: number; z: number; hw: number; hd: number; face: number; level: number }
export interface Spot { id: string; kind: string; x: number; z: number; face: number; tags: string[] }
/** Поставленный кусок карты: по нему картинка рисует, а мини-карта открывает. */
export interface Placed { piece: string; x: number; z: number; quarter: 0 | 1 | 2 | 3; mirror: boolean; w: number; d: number; layout: number; role: string }
export interface GameMap {
  /** Версия генератора и отпечаток: загрузка сверяет их. */
  version: number;
  world: World5 | 'camp';
  bounds: { x0: number; z0: number; x1: number; z1: number };
  walls: Wall[];
  grounds: Ground[];
  spots: Spot[];
  pieces: Placed[];
}

export interface Env {
  water: number; waterTarget: number; waterSpeed: number;
  /** Сколько видно вокруг героя, м; FOREVER — без тумана. */
  sight: number;
  /** Дальше стрелки не бьют. */
  shootRange: number;
  /** Темно: вне света враги и опасности не видны. */
  dark: boolean;
  /** 0 холодный мир … 1 тёплый. */
  warm: number; warmTarget: number;
  weather: string;
  /** Множители времени: враги и их снаряды, отдельно стражи и боссы (песочные часы). */
  foeTempo: number; bossTempo: number;
  /** Секунд на разгон и остановку: гололёд 0,5. */
  accel: number;
}

// ───────────── Прогресс

export interface Charm {
  /** Два варианта с выпадения, выбранный: 0, 1 или −1. */
  options: [string, string];
  pick: -1 | 0 | 1;
  level: 0 | 1 | 2 | 3;
}
export interface Item {
  uid: string;
  slot: Slot;
  /** Семейство или комплект. */
  family: string;
  /** Легендарная вещь или ''. */
  legend: string;
  rarity: Rarity;
  power: number;
  charms: Charm[];
  upgrades: number;
  invested: number;
  locked: boolean;
  fresh: boolean;
  /** Выдана на время испытания. */
  temporary: boolean;
  /** Стартовая замена пропавшей в Бездне вещи: разбирается за 0. Поля нет у обычных вещей. */
  starter?: true;
}

/** Всё, что переживает вылазку. Отдельные разделы ведут свои модули, см. CONTRACTS. */
export interface Profile {
  version: number;
  createdAt: number;
  playSeconds: number;
  level: number; xp: number; embers: number;
  nextUid: number;
  bag: Item[]; chest: Item[]; wagon: Item[];
  worn: Record<Slot, string>;
  artifacts: string[]; artifactSlots: [string, string, string];
  lenses: string[]; lens: string;
  potions: string[]; potion: string;
  beacons: Record<Difficulty, number>;
  unlocked: string[];
  notes: string[]; seenItems: string[]; seenFoes: Record<string, number>; seenPieces: string[];
  achievements: string[]; decor: string[];
  counters: Record<string, number>;
  /** Собственные разделы модулей. */
  parts: ProfileParts;
}

export type RunKind = 'camp' | 'campaign' | 'abyss' | 'trial';
export interface RunSpec {
  kind: RunKind;
  /** '1-1' … '5-3', 'camp', для Бездны 'floor-7'. */
  level: string;
  difficulty: Difficulty;
  power: number;
  seed: number;
  conditions: string[];
}
export interface Run extends RunSpec {
  startedAt: number;
  tries: number;
  /** Последний привал: место спауна. */
  rest: string;
  /** Маяк зажжён, испытание пройдено или «забрать». */
  done: boolean;
  over: '' | 'win' | 'lost' | 'left';
  opened: string[];
  kills: number; secrets: number;
  xp: number; embers: number; found: string[];
}

/** Состояние героя сверх Actor. */
export interface Hero {
  id: Id;
  aimX: number; aimZ: number;
  /** Кнопки, нажатые чуть раньше времени: время нажатия, −1 — нет. */
  buffered: Record<Button, number>;
  held: Record<Button, boolean>;
  dodge: { charges: number; refillAt: number };
  flash: number;
  /** Запас дальнего оружия; следующий заряд сам. */
  ammo: number; ammoMax: number; ammoRefillAt: number;
  combo: number; comboUntil: number;
  combatUntil: number;
  downUntil: number; downAgainAt: number;
  /** Мёртв и ждёт возврата к привалу. */
  reviveAt: number;
  /** Что под E и сколько ещё держать. */
  useProp: Id; useLeft: number; useTime: number;
}

export type Button = 'melee' | 'ranged' | 'dodge' | 'flash' | 'potion' | 'use' | 'art1' | 'art2' | 'art3';
export const BUTTONS: readonly Button[] = ['melee', 'ranged', 'dodge', 'flash', 'potion', 'use', 'art1', 'art2', 'art3'];

/** Перезарядка: ключ 'uid вещи:свойство', 'artifact:hook', 'potion', 'flash'. Переживает снятие вещи. */
export interface Cooldown { from: number; ready: number }

export type Stream = 'level' | 'loot' | 'combat' | 'ai' | 'boss' | 'shop';
export const STREAMS: readonly Stream[] = ['level', 'loot', 'combat', 'ai', 'boss', 'shop'];

/** Модуль дополняет через declare module и кладёт своё состояние под своим именем. */
export interface ModuleState {}
export interface ProfileParts {}

export interface World {
  tick: number;
  /** Секунды: tick / 60. Все until, at, since считаются в них. */
  time: number;
  nextId: Id;
  /** Чьи крючки идут сейчас: 0 ничьи, 1 первичного удара, 2 вторичного, 3 тика состояния. Ведёт combat, между шагами 0. */
  chain: number;
  rng: Record<Stream, RngState>;
  run: Run;
  env: Env;
  hero: Hero;
  profile: Profile;
  cooldowns: Record<string, Cooldown>;
  actors: Actor[];
  shots: Shot[];
  zones: Zone[];
  props: Prop[];
  platforms: Platform[];
  walls: TempWall[];
  drops: Drop[];
  timers: Timer[];
  /** Растёт при каждом изменении проходимости: стены, вода, двери. */
  navVersion: number;
  mod: ModuleState;
}

/** Мир для картинки, звука и интерфейса: менять нельзя. */
export type DeepReadonly<T> = T extends (infer U)[] ? readonly DeepReadonly<U>[] : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;
export type WorldView = DeepReadonly<World>;
