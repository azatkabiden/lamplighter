// Договор: как содержимое попадает на экран. Папка отдаёт `look: ViewContent`, общий список в content.ts, примеры в docs/VIEW.md.
// Имена ключей это `def` из sim: врага, предмета, зоны, платформы, стены, снаряда. Сцена сама найдёт запись, загрузит модель, поставит и уберёт.
import type { Actor, DeepReadonly, Shot, World5 } from '../../core/types.ts';
import type { MobKind } from '../anim/clips.ts';
import type { Book, Fx } from '../fx/index.ts';
import type { Ink } from '../fx/inks.ts';
import type { View } from '../render/index.ts';
import type { Bone, Model } from '../render/model.ts';

export type Place = World5 | 'camp' | 'abyss';
export type V3 = readonly [number, number, number];

/**
 * Имя модели без расширения: 'mobs/common/shoroh' это public/models/mobs/common/shoroh.bin.
 * Список: варианты, у каждой вещи свой и всегда один и тот же.
 */
export type ModelName = string | readonly string[];

/**
 * Ключ любого раздела можно уточнить местом: 'chest@swamp' важнее 'chest'. Так один вид выглядит по-своему в каждом мире:
 *   mobs: { shoroh: base, 'shoroh@swamp': { ...base, model: 'mobs/common/shoroh-swamp' } }
 * Ключ со звёздочкой на конце подходит ко всем именам с таким началом: 'camp.*'. Точное имя важнее.
 */
export type Looks<T> = Readonly<Record<string, T>>;

export interface ViewContent {
  /** Враги, стражи, боссы, приманка: по actor.def. */
  mobs?: Looks<MobLook>;
  /** Предметы sim: сундук, привал, рычаг, ствол, маяк. По prop.def. */
  props?: Looks<ThingLook>;
  /** Постройки-стены и двери: по wall.def ('camp.forge', 'secret.crack', 'gate'). */
  walls?: Looks<ThingLook>;
  /** Плоты, клети, трамваи: по platform.def. */
  platforms?: Looks<ThingLook>;
  /** То, что стоит в зоне: куст, дым, шляпка. Рисунок на земле делают эффекты (fx, раздел zones). */
  zones?: Looks<ThingLook>;
  /** Вид без действия: первая метка места `decor` ('logs', 'bench'). */
  decor?: Looks<ThingLook>;
  /** Жители: первая метка места `npc` и предмет `rescue` (по уровню: 'zahar'). */
  people?: Looks<ThingLook>;
  /** То, что лежит на земле: 'embers', 'spark', 'note', 'lens', 'item', 'item.legendary', 'artifact.<id>'. */
  drops?: Looks<ThingLook>;
  /** Земля, стены, растения, вода одного места. */
  /** 'место' или 'место@ключ' поверх него: ключ это уровень, в Бездне прежний мир этажа. */
  places?: Partial<Record<Place | `${Place}@${string}`, PlaceLook>>;
  /** Оружие в руках: по семейству ('sword') или легенде ('last-lantern'). Легенды без записи берут вид семейства. */
  weapons?: Looks<WeaponLook>;
  /** Броня: по комплекту или легенде. */
  armor?: Looks<ArmorLook>;
  /** Снаряды: по shot.def. Без записи снаряд рисуют эффекты (fx, раздел shots). */
  shots?: Looks<ShotLook>;
  /** Что в левой руке на время жеста: 'potion' или id артефакта. Хват как у оружия, см. MODELS. */
  held?: Looks<string>;
  /** Свои эффекты: язык в src/view/fx/look.ts, играются сами по именам событий. */
  fx?: readonly Book[];
  /**
   * Звук события: имя как у эффекта, значение это звук из src/audio.
   *   'windup.<атака>', 'touch.<атака>', 'voice.<враг>', 'kill.<враг>', 'hit.<враг>' (материал: 'bark' и т. п.), 'step.<враг>',
   *   'prop.<def>.<состояние>', 'cue.<id>', 'shot.<снаряд>', 'end.<снаряд>', 'artifact.<id>', 'phase.<босс>', 'platform.<def>'.
   */
  sounds?: Readonly<Record<string, string>>;
}

// ───────────── Общее

/** Лампа вещи. Без цвета тёплая. cold и warm: доля силы до маяка и после (по умолчанию 1 и 1). */
export interface LampLook { at?: V3; color?: string; power?: number; range?: number; under?: number; cold?: number; warm?: number; flicker?: number; prism?: boolean }

/** Сдвиг вещи или её части в этом кадре. Сцена обнуляет его перед каждым вызовом; оси и повороты самой модели, рад. */
export interface Pose3 { x: number; y: number; z: number; /** наклон вперёд */ pitch: number; /** поворот */ yaw: number; /** завал */ roll: number; scale: number; /** Белая вспышка 0…1. */ flash: number; /** Цвет модели множителем, 1 не меняет. */ tint: number; visible: boolean }

/** Кадр: общие часы и мир. */
export interface Frame {
  /** Время мира между шагами, с: им меряют since и until. */
  time: number;
  /** Время картинки: дыхание, качание. Стоит на паузе. */
  clock: number;
  dt: number;
  /** Настоящие секунды кадра: идут и тогда, когда удар остановил картинку (dt 0). */
  real: number;
  /** 0 холод … 1 тепло. */
  warm: number;
  wind: number;
  /** Где герой, как нарисован. */
  hero: { readonly x: number; readonly z: number };
}

// ───────────── Вещи

/** Вещь для вида: предмет, стена, платформа, зона, украшение, житель одинаково. Чего у неё в sim нет, то 0 или ''. */
export interface Thing {
  readonly id: number; readonly def: string;
  /** Место в этом кадре, сглажено между шагами. face в углах sim. */
  readonly x: number; readonly z: number; readonly face: number;
  /** Радиус предмета и зоны; длина и толщина стены; стороны платформы. */
  readonly r: number; readonly w: number; readonly d: number;
  readonly state: string;
  /** Когда вошла в это состояние и когда из него выйдет. */
  readonly since: number; readonly until: number;
  readonly hp: number; readonly uses: number; readonly light: number; readonly moving: boolean;
  /** Последний сигнал cue без существа (actor 0) в этом месте: имя после точки ('rustle' у forest.rustle) и когда пришёл. */
  readonly cue: string; readonly cueAt: number;
  readonly data: Readonly<Record<string, number>>;
  /** Метки места: 'w=4', 'ugolyok'. */
  readonly tags: readonly string[];
}

export interface PartLook {
  /** Сквозная вещь, рёбра да стойки: героя не прячет и прозрачной не становится. */
  airy?: boolean;
  model: ModelName;
  /** Ось части в модели: вокруг неё её крутит move. */
  at?: V3;
  /** Только в этих состояниях. Нет: всегда. */
  states?: readonly string[];
  /** Положение в этом кадре. Нет: стоит. */
  move?: (out: Pose3, t: Thing, f: Frame) => void;
}

export interface ThingLook extends Partial<PartLook> {
  /** Подвижные и сменные части: крышка, рычаг, пламя. */
  parts?: readonly PartLook[];
  /** Сдвиг и поворот модели относительно места, рад. */
  offset?: V3; turn?: number; scale?: number;
  /** Всегда лицом к камере, как бы ни лёг кусок карты: turn считается от юга. */
  south?: boolean;
  /** Растянуть модель: 'width' по длине стены (размер модели size), 'radius' по радиусу зоны или предмета. */
  fit?: 'width' | 'radius'; size?: number;
  /** Никогда не меняется и не двигается: склеится с окружением, почти бесплатно. */
  still?: boolean;
  /** Висит на канате или стоит в провале: держится на уровне краёв, а не дна. */
  aloft?: boolean;
  /** Высокая постройка: склеить, даже если sim может её убрать. Прозрачным перед героем становится всё выше метра само, по силуэту модели. */
  tall?: number;
  /** По состоянию: до какой доли бледнеет, когда кого-то закрывает (обычно 0,25). Угроза должна остаться видимой. */
  pale?: Readonly<Record<string, number>>;
  /** Лампа: всегда или по состоянию. Предмету с light > 0 лампа ставится сама. */
  lamp?: LampLook | Readonly<Record<string, LampLook>>;
  /** Модель с костями: движения по образцу src/view/anim/shoroh.ts. Имя движения это состояние вещи, иначе idle. run не нужен: подставьте idle. */
  kind?: (bones: readonly Bone[]) => MobKind;
  /** Какое движение играть, если правило «по состоянию» не подходит. null: idle. */
  act?: (t: Thing, f: Frame) => string | null;
  /** Полностью своя вещь. Модели, которых нет в model и parts, перечислите в uses. */
  make?: (kit: Kit, t: Thing) => Own<Thing>;
  uses?: readonly string[];
}

// ───────────── Враги

export type Foe = DeepReadonly<Actor>;
/**
 * Движения вида (clips) узнаются по имени. Обязательны idle, run, death и атаки ('shoroh.bite').
 * По желанию, без них сцена обходится сама: sleep (круговое, ai.state 'sleep'), spawn (появление), stun (круговое, оглушён и заморожен),
 * air (круговое, layer 'air'), dig (уходит под землю), out (выныривает).
 * Сигнал sim cue 'kustar.rustle' с actor врага играет движение 'rustle' (имя после точки) value секунд, при value 0 — 0,6 с. Удар важнее сигнала.
 */
export interface MobLook {
  model: string;
  /** Скелет и движения: (bones) => mobKind(skeleton(bones), CLIPS, { stride, paws }). Строится один раз на уровень. */
  kind?: (bones: readonly Bone[]) => MobKind;
  scale?: number;
  /** Высота для полоски здоровья и тени обзора, м. Нет: по весу. */
  tall?: number;
  /** Парит на такой высоте; в прыжке (layer 'air') к ней прибавляется air. */
  fly?: number; air?: number;
  /** Секунд лежит после гибели, пока идёт death. По умолчанию 0,7. */
  death?: number;
  /** Модель элитного с узором. Рост ×1,25, цвет и контур свойства сцена добавит в любом случае. */
  elite?: string;
  /** Вещи без костей при враге: щит, свеча, кокон. bone: кость, за которой едет. */
  parts?: readonly MobPart[];
  lamp?: LampLook;
  /** Под землёй: 'hide' (по умолчанию) не видно, 'show' рисуется всё равно. */
  under?: 'hide' | 'show';
  /** Полностью свой враг: боссы из кусков, рой, манекен. Модели сверх model перечислите в uses. */
  make?: (kit: Kit, a: Foe) => Own<Foe>;
  uses?: readonly string[];
}
export interface MobPart {
  model: string; bone?: string; at?: V3; when?: (a: Foe, f: Frame) => boolean;
  /** Летит сама, отдельно от тела: брошенная глыба. it уже стоит на месте врага, at это он сам, height высота земли. */
  move?: (it: Copy['actor'], a: Foe, at: { readonly x: number; readonly z: number }, height: Kit['height']) => void;
}

/** Своя вещь или свой враг. Сцена зовёт update каждый кадр, free при уходе. */
export interface Own<T> {
  /** x, y, z, turn: место и поворот модели в этом кадре (turn уже в осях модели). */
  update(it: T, at: { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; /** Вспышка удара 0…1, только у врага: в actor.flash. */ readonly flash?: number }, f: Frame): void;
  /** По врагу попали: направление толчка и сила 0…1. */
  flinch?(dx: number, dz: number, force: number): void;
  /** Сигнал sim (cue) с этим существом: имя после точки и секунды. */
  cue?(name: string, time: number): void;
  /** Враг погиб: сцена зовёт update ещё столько секунд. */
  death?: number;
  free(): void;
}
/** Что даёт сцена своим функциям. Толпы (addCrowd) берите через crowd: они общие на модель и уберутся сами. */
export interface Kit {
  readonly view: View; readonly fx: Fx; readonly place: Place;
  /** Модель, уже загруженная для уровня. */
  model(name: string): Model;
  /** Копия модели: kind 'mob' с костями, 'prop' без. Возвращённое free() кладёт её в запас. */
  copy(name: string, kind: 'mob' | 'prop'): Copy;
  height(x: number, z: number): number;
}
export interface Copy { readonly crowd: ReturnType<View['addCrowd']>; readonly actor: ReturnType<ReturnType<View['addCrowd']>['add']>; readonly bones: ReturnType<View['addCrowd']>['bones']; free(): void }

// ───────────── Место

/** Точка земли и что вокруг. Расстояния в метрах, далёкое 99. */
export interface Around {
  readonly x: number; readonly z: number;
  /** До ближайшей стены; внутри стены меньше 0. */
  readonly wall: number;
  /** До воды, льда, лавы и пропасти; внутри меньше 0. */
  readonly water: number;
  readonly road: number;
  /** До ближайшего места врага, босса, сундука, привала: где дерутся и ходят. */
  readonly busy: number;
  /** За границей карты: сколько метров, внутри 0. */
  readonly outside: number;
  /** Настил моста или бревно: здесь ничего не растёт. */
  readonly deck: boolean;
  /** Ближайшая «вода» на деле пропасть или лава. */
  readonly pit: boolean;
  /** Плавный шум 0…1, соседи похожи: им собирают в пятна. */
  readonly patch: number;
}
/** Россыпь: трава, грибы, деревья, камни. Один вызов на модель. */
export interface ScatterLook {
  model: ModelName;
  /** Штук на 100 м² там, где thick равно 1. */
  per: number;
  /** Густота 0…1 в точке. «У боя реже, по краям гуще» это edges(a). */
  thick: (a: Around) => number;
  /** Ступень модели, одна на всю россыпь: от расстояния она не зависит, иначе облик менялся бы на глазах. Обычно 0, самая подробная. На Низком берётся следующая. */
  step?: number;
  size?: readonly [number, number];
  /** Высота с запасом, м. */
  height?: number;
  /** Не ближе этого друг к другу, м. */
  apart?: number;
  /** Лежит на воде, а не на дне: кувшинки. */
  float?: boolean;
  /** Огонёк у копий: свет на траве вокруг. Лампы не ближе every друг к другу, м. */
  lamp?: LampLook & { every: number };
  /** Трава: слушается дальности травы из качества. */
  grass?: boolean;
  shadow?: boolean;
  /** Наклон наугад, рад; разброс цвета 0…1; утопить в землю, м. */
  lean?: number; tint?: number; sink?: number;
}
/** Кусок стены. Ось X модели вдоль стены, середина в нуле. */
export interface WallPiece { model: string; /** длина вдоль стены, толщина, высота, м */ long: number; deep: number; high: number; weight?: number; /** Пропуск у концов стены, чтобы косая не торчала. */ inset?: number }
export interface PlaceLook {
  ground?: {
    /** Размах кочек, м (по умолчанию 0,05). У дороги и воды земля ровная. */
    bumps?: number;
    /** Ширина дороги, м (по умолчанию 2). 0: без дороги. */
    road?: number;
    /** Глубина пропасти внутри куска, м (по умолчанию 7). Мельче: сверху видно, что на дне. */
    pit?: number;
    /** Рваная кромка пропасти: край отступает внутрь не дальше стольких метров, снаружи снежный валик. На карте и в ходьбе пропасть прежняя. */
    ragged?: number;
    /** Земля за краем карты и пропасти уходят вниз на столько метров. way: доля пути 0…1 у ближнего куска. Пол, по которому ходят, остаётся на месте. */
    fall?: (way: number) => number;
    /** Арена на вершине круглая: за этим радиусом от места босса земля обрывается ровно по дуге, м. Стены вокруг неё лица не получают, его рисует сам вид арены. */
    round?: number;
    /** Затенить землю: 0 темно, 1 открыто. Цвета и роспись земли лежат в Mood.soil (src/view/world/moods.ts). */
    shade?: (a: Around) => number;
  };
  /** Обычные и низкие стены. Стена толще модели закрывается в несколько рядов. У круглой стены (колонна) берётся post. */
  walls?: { high: readonly WallPiece[]; low?: readonly WallPiece[]; post?: readonly WallPiece[]; /** Стена у обрыва (ground.fall): парапет сверху и лицо под ним, верх модели в нуле, лицо к +Z, ставится ярусами до дна. */ edge?: readonly WallPiece[]; face?: readonly WallPiece[]; /** Стены обзор не закрывают: сделать низ прозрачным. */ blocks?: boolean };
  scatter?: readonly ScatterLook[];
  /** Только в записи 'место@ключ': россыпь сверх обычной. */
  more?: readonly ScatterLook[];
  /** Вокруг места босса россыпи нет, м: там лежит вид 'arena.<босс>'. */
  bare?: number;
  /** Земля поверх воды и пропасти. long вдоль моста, deep поперёк. */
  bridge?: WallPiece;
  /** Рельсы, доски по прямоугольнику rail. */
  rail?: WallPiece;
  /** Модели, нужные этому месту сверх перечисленных. */
  uses?: readonly string[];
}

// ───────────── Вещи героя

export interface WeaponLook {
  /** Модель в правой руке. У лука null: он целиком в offhand. */
  model: string | null;
  /** Второй кинжал, вторая перчатка, лук. */
  offhand?: string;
  /** Семейство стойки и ударов из src/view/hero/holds.ts, если не совпадает с ключом. */
  family?: string;
  /** Снаряд, которым становится сама вещь: пока он в воздухе, рука пуста. */
  away?: string;
  /** След за клинком: две точки в осях вещи и краска. */
  trail?: { from: V3; to: V3; ink: Ink };
  /** Светится: лампа у точки вещи. */
  lamp?: LampLook;
}
export interface ArmorLook { /** Заменяет hero/body. */ model: string; /** Заменяет hero/head. */ head?: string }
export interface ShotLook {
  model: string;
  scale?: number;
  /** Высота полёта, м (по умолчанию 1,05). У дуги вершина считается сама. */
  y?: number;
  /** Оборотов в секунду вокруг: 'roll' своей оси, 'flat' вертикали (диск), 'tumble' кувырком. Нет: летит носом (+Z) вперёд. */
  spin?: { how: 'roll' | 'flat' | 'tumble'; speed: number };
  /** Полностью свой вид. */
  make?: (kit: Kit, s: DeepReadonly<Shot>) => Own<DeepReadonly<Shot>>;
  uses?: readonly string[];
}

/** «У боя реже, по краям гуще»: 0,15 посреди поляны, 1 у стен и за краем, на дороге, в воде и внутри скал пусто. */
export const edges = (a: Around): number => {
  // глубже полуметра в скале травы не видно
  if (a.road < 1.1 || a.water < 0.25 || a.wall < -0.5) return 0;
  const near = Math.max(0, 1 - Math.max(0, a.wall - 0.4) / 5), calm = Math.min(1, Math.max(0, (a.busy - 1.2) / 5));
  return Math.min(1, 0.15 + 0.85 * Math.max(near, a.outside > 0 ? 1 : 0)) * (0.35 + 0.65 * calm) * (0.35 + 1.1 * a.patch);
};
