import type { Shape } from './atlas.ts';
import type { Ink } from './inks.ts';

/**
 * Язык описания эффектов: только данные. Новый эффект это запись в книге (Book), код движка трогать не нужно.
 *
 *   export const gorn: Book = {
 *     effects: { 'legend.gorn': {
 *       puffs: [{ shape: 'flame', ink: 'fire', n: 18, size: [0.35, 0.1], life: [0.4, 0.8], speed: [2, 4], lift: 0.6, from: 0.5, upright: true }],
 *       marks: [{ shape: 'ring', ink: 'fire', size: [0.6, 1], life: 0.4, wide: true }],
 *       lamp: { ink: 'fire', power: 12, range: 5, life: 0.4 },
 *     } },
 *     zones: { 'legend.gorn': { kind: 'fire', every: [{ rate: 20, puff: {…} }] } },
 *   };
 *   fx.add(gorn);  fx.play('legend.gorn', x, z, { face, r: 2.5 });
 *
 * Играются сами:
 *   cue с таким же id; 'hit.<tag>', 'kill.<вид>', 'blocked.<почему>'; 'swing.<оружие>[.удар]', 'touch.<атака>[.удар]', 'windup.<атака>';
 *   'shot.<снаряд>', 'end.<снаряд>.<why>'; 'prop.<def>.<состояние>', 'wall.<def>[.off]'; 'artifact.<id>', 'potion.<id>', 'flash.<линза>';
 *   'phase.<босс>' и 'phase'; 'layer.under', 'layer.out', 'layer.air', 'layer.land' и они же с '.<def>'.
 * Враг без своей записи берёт общую по виду атаки: 'windup', 'strike.near', 'strike.line' и черта 'windup.near | line | target | shot | cast'
 * (сектор и круг вокруг себя, полоса, место у цели, снаряд, остальное). Своя: черта 'windup.<атака>', эффект 'touch.<атака>'.
 *
 * Куда и какого размера:
 *   r: 'value'       радиус места берётся из value события cue: emit('cue', { id: 'toad.quake', …, value: 6 }) и wide-вещи вырастут до 6 м.
 *   aim              куда идут лучи и линия: 'hero' в героя, 'actor' в того, чей id в value, 'face' вперёд на r. Из кода: fx.play(…, { tx, tz }).
 *   puff.on          разовые частицы по фигуре, а не из точки: 'line' вдоль линии до цели, 'circle' и 'sector' по площади (r, arc, face), 'ring' по краю.
 *                    С per: true число n считается на метр линии и края или на квадратный метр.
 *   mark.band        кольцо постоянной толщины, м: для больших волн. Без него толщина растёт с размером.
 *   lamp у зоны, снаряда и предмета светит, пока они живы; end у зоны играет, когда она кончилась или её сорвали.
 *   throws           ком в руках врага по id атаки: растёт в замахе и падает в точку действия в миг удара.
 *   zone.priority    что рисовать поверх и что терять последним, когда зон больше 256. Без него: предупреждение врага 3, его лужа 2, своя зона 1.
 *                    При равном первой идёт ближняя к герою.
 * Зона с from в будущем видна сразу: контур от рождения, без hitAt заполняется к from, с hitAt ждёт from пустой. С data.x0, z0 к месту летит брошенное.
 *
 * Место сигнала loot.upgrade и loot.transfer мир не знает (0, 0), поэтому по cue они молчат. Лагерь зовёт сам: fx.play('loot.upgrade', кузница.x, кузница.z).
 * Длины в метрах, время в секундах, углы в радианах.
 */
export type Range = readonly [number, number];
export type { Shape };

/** Облачко мазков. Считается видеокартой от рождения до смерти: после вылета ничего не стоит. */
export interface Puff {
  shape: Shape; ink: Ink;
  /** Сколько, до качества и «меньше движения». */
  n: number;
  /** Размер в начале и в конце жизни. */
  size: Range; life: Range; speed?: Range;
  /** out: во все стороны; along: по face; back: против; in: к центру с расстояния from. */
  dir?: 'out' | 'along' | 'back' | 'in';
  /** Полуугол разброса для along и back. */
  cone?: number;
  /** Насколько вверх: 0 вдоль земли, 1 прямо вверх. */
  lift?: number;
  drag?: number;
  /** Ускорение вниз, м/с². Минус поднимает. */
  fall?: number;
  /** Радиус, на котором рождаются, и высота. */
  from?: number; y?: Range;
  /** Оборотов в секунду; upright: без случайного наклона; stretch: вытягивать вдоль полёта. */
  spin?: number; upright?: boolean; stretch?: number;
  /** from, speed и size умножить на радиус места r. */
  wide?: boolean;
  delay?: number;
  /** Рождаются не разом, а за столько секунд. */
  over?: number;
  /** stay: летят вместе с хозяином; hero: в конце жизни прилетают в героя. */
  to?: 'stay' | 'hero';
  /** По какой фигуре рождаются. Нет: вокруг места на расстоянии from. */
  on?: 'line' | 'circle' | 'sector' | 'ring';
  /** n на метр или квадратный метр фигуры on. */
  per?: boolean;
  /** Не прореживать и не вытеснять: без него смысл теряется. */
  key?: boolean;
}
/** Рисунок на земле: кольцо, гарь, трещины, круг света. */
export interface Mark { shape: Shape; ink: Ink; size: Range; life: number; wide?: boolean; turn?: 'face' | 'any'; spin?: number; delay?: number; stay?: boolean; alpha?: number; /** Вспышка: слабеет с «меньше вспышек». */ flash?: boolean; /** Кольцо такой толщины, м; shape не важен. */ band?: number }
/** Мазок оружия по дуге. Дугу и длину берёт у места (arc, r), если не заданы. */
export interface Slash { ink: Ink; r?: number; inner?: number; arc?: number; /** arc: дуга; thrust: укол вперёд; chop: сверху вниз. */ kind?: 'arc' | 'thrust' | 'chop'; dir?: 1 | -1; tilt?: number; y?: number; sweep: number; life: number; delay?: number; width?: number }
/** Луч от места до цели (tx, tz) или вверх на up. */
export interface Ray { style: RayStyle; ink: Ink; width: number; life: number; up?: number; delay?: number; /** Высота начала и конца. */ y?: Range; flash?: boolean }
export type RayStyle = 'beam' | 'bolt' | 'thread' | 'pillar' | 'god' | 'rope' | 'tail';
/** Лампа на миг: рендер освещает ей землю и фигуры. */
export interface Glow { ink: Ink; power: number; range: number; life: number; y?: number; delay?: number }

export interface Effect { r?: 'value'; aim?: 'hero' | 'actor' | 'face'; puffs?: readonly Puff[]; marks?: readonly Mark[]; slashes?: readonly Slash[]; rays?: readonly Ray[]; lamp?: Glow }

/** Постоянный источник: rate в секунду, на зоне с wide ещё и на квадратный метр. */
export interface Drip { rate: number; puff: Puff; perArea?: boolean }

/**
 * Зона на земле. kind задаёт рисунок внутри. danger: контур опасности (цвет из схемы игрока), safe: контур помощи,
 * soft: без контура. Не указан: чужая с уроном опасна, своя безопасна.
 */
export interface ZoneLook { kind: ZoneKind; edge?: 'danger' | 'safe' | 'soft'; every?: readonly Drip[]; /** Миг удара. */ strike?: string; /** Кончилась или сорвана без удара. */ end?: string; alpha?: number; /** Светит, пока зона живёт (life не важен). Горят четыре ближних к герою. */ lamp?: Glow; hide?: boolean; priority?: number; /** Полосы сливаются в одну дорожку: контур общий, без стыков. */ join?: boolean }
export type ZoneKind = 'warn' | 'fire' | 'poison' | 'cold' | 'light' | 'tar' | 'pull' | 'dark' | 'wind' | 'plain';

/** Снаряд: голова, хвост, капли по пути. */
export interface ShotLook { ink: Ink; head?: Shape; size?: number; /** Длина хвоста, м. */ tail?: number; width?: number; spin?: number; every?: readonly Drip[]; y?: number; /** Высота дуги брошенного. */ arc?: number; /** Пятно под брошенным, м. */ spot?: number; lamp?: Glow }
/** Состояние или черта на теле: капли и рисунок, пока длится. */
export interface AuraLook { every?: readonly Drip[]; /** Мазки, что висят вокруг тела. */ orbit?: { shape: Shape; ink: Ink; n: number; size: number; y: number; r: number; speed: number; upright?: boolean }; mark?: { shape: Shape; ink: Ink; size: number; spin?: number; alpha?: number }; start?: string; /** Растёт впереди тела к мигу удара: заряд снаряда. Только у черт замаха. */ charge?: { shape: Shape; ink: Ink; size: number; y: number; ahead: number } }
export interface PropLook { every?: readonly Drip[]; lamp?: Glow; mark?: { shape: Shape; ink: Ink; size: number; spin?: number; alpha?: number }; ray?: { style: RayStyle; ink: Ink; width: number; up: number } }

export interface Book {
  effects?: Record<string, Effect>;
  zones?: Record<string, ZoneLook>;
  shots?: Record<string, ShotLook>;
  /** По id состояния ('fire') или черты ('artifact.drum', 'elite.mirror'). Черта с data.until видна до этого времени. */
  auras?: Record<string, AuraLook>;
  /** По id атаки: ком в руках, в миг удара он падает в точку действия. */
  throws?: Record<string, ShotLook>;
  /** По 'def' или 'def.состояние'. */
  props?: Record<string, PropLook>;
  /** Из чего враг: крошка при ударе. Нет: по миру. */
  matter?: Record<string, Matter>;
}
export type Matter = 'bark' | 'slime' | 'stone' | 'ice' | 'rag' | 'metal';
