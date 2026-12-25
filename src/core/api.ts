import type { Command, CommandMap, CommandType, Input } from './commands.ts';
import type { EventMap, EventType, GameEvent } from './events.ts';
import type { HealCtx, HookArgs, HookName, PerkBehaviour } from './hooks.ts';
import type {
  Action, Actor, Blow, Difficulty, Drop, GameMap, Hit, Id, Item, Layer, Mods, Platform, Profile, Prop, Rank, Run, RunSpec, Shape, Shot, StatusSpec,
  Stream, Team, TempWall, Timer, Vec, World, Zone,
} from './types.ts';

// ───────────── Поведение содержимого: реестры по id

export interface MobBehaviour {
  spawn?(s: Sim, me: Actor): void;
  /** Решает, что делать: пишет me.move, зовёт s.ai.attack. Не зовётся в drive, под оглушением и заморозкой. */
  think?(s: Sim, me: Actor, dt: number): void;
  died?(s: Sim, me: Actor, hit: Hit): void;
  /** Можно ли сейчас выбрать этот удар. Нет: каркас возьмёт другой. */
  can?(s: Sim, me: Actor, id: string): boolean;
  /** Только страж. Начало боя, все тела уже стоят; me — главное, у остальных body === me.id. */
  start?(s: Sim, me: Actor, again: boolean): void;
  /** Только страж. Бой начат заново после выхода из игры, start не зовётся: вернуть предметы арены. */
  resume?(s: Sim, me: Actor): void;
  /** Только страж. Атаки, в которых все тела бьют разом. */
  together?: string[];
}
/** Атака врага. Замах, зону и очередь ведёт ai, числа берёт из данных. */
export interface AttackBehaviour {
  windup: number;
  tail: number;
  /** Место в очереди атак. free — вне очереди (босс, поддержка). */
  seat: 'melee' | 'ranged' | 'free';
  /** Предупреждение на земле, рисуется с начала замаха. */
  warn?: Partial<Shape>;
  /** Зона стоит у цели, а не у врага. */
  atTarget?: boolean;
  start?(s: Sim, me: Actor, act: Action): void;
  /** Замах сорван: прерван или хозяин погиб. Вместо touch и end. */
  cancel?(s: Sim, me: Actor, act: Action): void;
  /** Каждый шаг замаха. */
  windupStep?(s: Sim, me: Actor, act: Action, dt: number): void;
  /** Удар. Нет — blow по фигуре warn. */
  touch?(s: Sim, me: Actor, act: Action): void;
  blow?: Blow;
  /** Удар идёт по земле: стена между ним и целью не помеха. Только для blow, в touch стену проверяет сама атака. */
  ground?: boolean;
  tailStep?(s: Sim, me: Actor, act: Action, dt: number): void;
  end?(s: Sim, me: Actor, act: Action): void;
}
export interface BossBehaviour {
  /** Пороги здоровья следующих фаз: [0.65, 0.30]. Смену, неуязвимость 1,5 с, hpFloor и hpCap ведёт boss. */
  phases: number[];
  start?(s: Sim, me: Actor, again: boolean): void;
  /** Продолжение вылазки, бой начинается заново: здоровье, фазу и призванных boss уже сбросил, start не зовётся. Предметы и черты на месте, вернуть их в начало. */
  resume?(s: Sim, me: Actor): void;
  phase?(s: Sim, me: Actor, phase: number): void;
  think(s: Sim, me: Actor, phase: number, dt: number): void;
}
export interface ShotBehaviour {
  step?(s: Sim, shot: Shot, dt: number): void;
  hit?(s: Sim, shot: Shot, target: Actor): void;
  wall?(s: Sim, shot: Shot): void;
  /** Упал, кончилась дальность или пойман. */
  end?(s: Sim, shot: Shot, why: EventMap['shotEnd']['why']): void;
}
export interface ZoneBehaviour {
  step?(s: Sim, zone: Zone, dt: number): void;
  /** Предупреждение заполнилось. */
  hit?(s: Sim, zone: Zone): void;
  /** Тик по существу внутри (раз в every), до урона blow. */
  tick?(s: Sim, zone: Zone, a: Actor): void;
  end?(s: Sim, zone: Zone): void;
}
export interface PropBehaviour {
  /** Действие по E. hold — сколько секунд держать; нет use — подсказки нет. */
  use?(s: Sim, prop: Prop, by: Actor): void;
  hold?: number;
  usable?(s: Sim, prop: Prop): boolean;
  /** Удар, снаряд, вспышка, огонь. */
  hit?(s: Sim, prop: Prop, hit: Hit): void;
  step?(s: Sim, prop: Prop, dt: number): void;
  touch?(s: Sim, prop: Prop, a: Actor): void;
  /** Дошло время until. */
  expire?(s: Sim, prop: Prop): void;
}
export interface PlatformBehaviour {
  /** Доехала до точки at. Стоит, пока снова не поставят moving. */
  arrive?(s: Sim, p: Platform): void;
  step?(s: Sim, p: Platform, dt: number): void;
}
/** use вернул false: применить было нельзя, перезарядка не тратится. */
export interface ArtifactBehaviour { use(s: Sim, me: Actor, aim: Vec): boolean | void }
export interface LensBehaviour { flash(s: Sim, me: Actor, r: number): void }
export interface PotionBehaviour { drink(s: Sim, me: Actor): void }
/** Условие Бездны: черты всем врагам или герою и свои шаги. */
export interface ConditionBehaviour { hero?: string; foe?: string; start?(s: Sim): void; step?(s: Sim, dt: number): void }
export interface LevelBehaviour { start?(s: Sim): void; step?(s: Sim, dt: number): void }

export interface Registry {
  perks: Record<string, PerkBehaviour>;
  mobs: Record<string, MobBehaviour>;
  attacks: Record<string, AttackBehaviour>;
  bosses: Record<string, BossBehaviour>;
  shots: Record<string, ShotBehaviour>;
  zones: Record<string, ZoneBehaviour>;
  props: Record<string, PropBehaviour>;
  platforms: Record<string, PlatformBehaviour>;
  timers: Record<string, (s: Sim, timer: Timer) => void>;
  artifacts: Record<string, ArtifactBehaviour>;
  lenses: Record<string, LensBehaviour>;
  potions: Record<string, PotionBehaviour>;
  conditions: Record<string, ConditionBehaviour>;
  levels: Record<string, LevelBehaviour>;
}
/** Что папка содержимого отдаёт наружу. Повтор id — ошибка при запуске. */
export type Content = { [K in keyof Registry]?: Registry[K] };

// ───────────── Модули

/** Порядок шага. Внутри фазы модули идут в порядке списка из sim/modules.ts. */
export const PHASES = ['input', 'mods', 'act', 'think', 'world', 'zones', 'move', 'shots', 'settle'] as const;
export type Phase = (typeof PHASES)[number];

export interface Module<Name extends keyof Apis = keyof Apis> {
  name: Name;
  /** Вызывается один раз при создании Sim. Закрытое состояние здесь не хранить: только s.w.mod. */
  api(s: Sim): Apis[Name];
  /** Новый мир: положить своё начальное состояние. При загрузке не зовётся. */
  start?(s: Sim): void;
  /** Продолжение вылазки (loadSim с resume: true): по порядку модулей, до первого шага. */
  resume?(s: Sim): void;
  steps?: { [P in Phase]?: (s: Sim, dt: number, input: Input) => void };
  on?: { [K in EventType]?: (s: Sim, e: EventMap[K]) => void };
  commands?: { [K in CommandType]?: (s: Sim, c: CommandMap[K]) => void };
  content?: Content;
}

export interface SpawnOptions { rank?: Rank; power?: number; team?: Team; master?: Id; face?: number; group?: number; elite?: string[]; layer?: Layer }

export interface HeroApi {
  actor(): Actor;
  /** Пересобрать черты и здоровье по надетому. Доля здоровья и запаса сохраняется. */
  refresh(): void;
  addFlash(amount: number): void;
  inCombat(): boolean;
  /** Полное здоровье, зелье, точка возврата. */
  rest(prop: Prop): void;
  weapon(slot: 'melee' | 'ranged' | 'armor'): Item | null;
  /** Сила героя: среднее по трём вещам. */
  power(): number;
}
export interface CombatApi {
  /** Единственный путь нанести урон. Возвращает итог. x, z — откуда пришёл удар. */
  hit(target: Actor, blow: Blow, from: HitFrom): number;
  /** Удар по всем чужим внутри фигуры и по предметам. Возвращает, сколько существ задето. */
  strike(shape: Shape, x: number, z: number, face: number, blow: Blow, from: HitFrom): number;
  heal(target: Actor, amount: number, why: HealCtx['why']): number;
  status(target: Actor, spec: StatusSpec, source: Id, damage: number): void;
  cleanse(target: Actor): void;
  has(target: Actor, id: StatusSpec['id']): boolean;
  shield(target: Actor, amount: number, time: number): void;
  kill(target: Actor, source: Id, tag: string): void;
  /** Можно ли сейчас ранить: слой, смерть, сторона. */
  canHit(team: Team, target: Actor, blow: Blow): boolean;
  /** Рост и сумма прибавок хозяина сейчас: ranged.fire кладёт их в снаряд. Необязателен, пока его нет в combat. */
  bake?(blow: Blow, source: Actor): { grown: number; add: number };
}
export interface HitFrom { source: Id; team: Team; x: number; z: number; via?: Id; swing?: Id; mul?: number; index?: number; hits?: Id[] | null; secondary?: boolean; /** Запечено при пуске снаряда: рост вместо роста источника и сумма его прибавок вместо mods. */ grown?: number; add?: number }
export interface MeleeApi { cancel(why: 'dodge' | 'flash' | 'down' | 'swap'): void; busy(): boolean }
export interface RangedApi {
  /** Любой снаряд, героя и врагов. */
  fire(spec: ShotSpec): Shot;
  addAmmo(amount: number): void;
  cancel(): void;
  reflect(shot: Shot, by: Actor): void;
}
export interface ShotSpec extends Partial<Omit<Shot, 'id' | 'dead' | 'hits' | 'vx' | 'vz'>> { def: string; owner: Id; team: Team; x: number; z: number; face: number; speed: number; blow: Blow }
export interface NavApi {
  /** Свободен ли круг: стены, предметы, вода и пропасть. */
  free(x: number, z: number, r: number): boolean;
  /** Ближайшее свободное место. */
  nearest(x: number, z: number, r: number): Vec;
  /** Доля отрезка 0…1 до стены. 1 — путь чист. low — считать и низкие стены. */
  ray(x: number, z: number, x2: number, z2: number, low: boolean): number;
  /** Нормаль стены последнего ray: для рикошета. */
  normal(): Vec;
  sees(a: Actor, b: Actor): boolean;
  ground(x: number, z: number): 'floor' | 'shallow' | 'deep' | 'pit' | 'lava' | 'ice' | 'rail';
  dash(a: Actor, x: number, z: number, time: number, ghost?: boolean): void;
  /** Прыжок: слой air, приземление в точке. */
  leap(a: Actor, x: number, z: number, time: number): void;
  pull(a: Actor, x: number, z: number, time: number): void;
  /** Длина пути по проходам, FOREVER — пути нет. */
  distance(from: Vec, to: Vec): number;
}
export interface AiApi {
  spawn(def: string, x: number, z: number, o?: SpawnOptions): Actor;
  /** Начать атаку, если есть место в очереди. */
  attack(me: Actor, id: string, target?: Vec): boolean;
  /** Сорвать замах: cancel атаки, событие, и гаснут не сработавшие зоны с тем же swing. */
  interrupt(me: Actor): void;
  /** Повторить начатую атаку через delay секунд с новым предупреждением (Эхо). */
  repeat(me: Actor, act: Action, delay: number): void;
  /** Приманка: чужие в круге бьют это существо. Боссы не поддаются, если не сказано. */
  lure(by: Actor, r: number, time: number, bosses?: boolean): void;
  /** Кого бить сейчас: приманка, цель, герой. null — некого. */
  target(me: Actor): Actor | null;
  alive(group?: number): number;
  /** Идёт бой в его куске, и герой внутри: отсюда домой не уходят. */
  besieged(me: Actor): boolean;
}
export interface EliteApi { make(a: Actor, props: string[]): void; roll(count: number, rank: Rank): string[] }
export interface BossApi { start(def: string, x: number, z: number): Actor; phase(a: Actor): number; active(): Actor | null; summon(a: Actor, def: string, count: number): number }
export interface LevelApi {
  build(spec: RunSpec): GameMap;
  spot(kind: string): GameMap['spots'];
  prop(def: string, x: number, z: number, o?: Partial<Prop>): Prop;
  setProp(p: Prop, state: string, time?: number): void;
  platform(o: Partial<Platform> & { def: string; path: Vec[] }): Platform;
  wall(o: Partial<TempWall> & { def: string; x: number; z: number; x2: number; z2: number }): TempWall;
  dropWall(id: Id): void;
  water(level: number, speed: number): void;
  /** Освещено ли место: фонарь героя не считается. */
  lit(x: number, z: number): boolean;
  /** Первый сундук 1-1 ещё должен молот. */
  owesHammer(): boolean;
}
export interface LootApi {
  drop(kind: Drop['kind'], x: number, z: number, o?: Partial<Drop>): Drop;
  rollItem(power: number, rank: Rank): Item;
  give(item: Item): void;
  embers(amount: number, why: string): boolean;
  xp(amount: number): void;
  find(uid: string): Item | null;
  /** Вылазка завершена удачно: новый завоз у Галки и счёт до легендарной. Один раз на вылазку, повтор ничего не делает. run может быть прежней: мир уже лагерь. */
  complete(run: Run): void;
}
export interface EnchantsApi { perksOf(item: Item): { id: string; level: number }[]; points(): number; flash(): boolean; drink(): boolean }
export interface ArtifactsApi { use(slot: 0 | 1 | 2): boolean; own(id: string): void }
export interface CampaignApi { beacon(): void; over(result: 'win' | 'lost' | 'left'): void; unlocked(id: string): boolean }
export interface AbyssApi { depth(): number }
export interface TrialsApi { active(): boolean }
export interface DifficultyApi { /** Чьи правила поведения действуют: в Бездне и испытаниях зависит от Р. */ rules(): Difficulty }
export interface MetaApi { count(id: string, add: number): void }

export interface Apis {
  hero: HeroApi; combat: CombatApi; melee: MeleeApi; ranged: RangedApi; nav: NavApi; ai: AiApi; elite: EliteApi; boss: BossApi;
  level: LevelApi; loot: LootApi; enchants: EnchantsApi; artifacts: ArtifactsApi; campaign: CampaignApi; abyss: AbyssApi; trials: TrialsApi; meta: MetaApi; difficulty: DifficultyApi;
}

// ───────────── Sim: мир и всё, чем им пользуются модули

export interface ZoneSpec extends Partial<Omit<Zone, 'id' | 'shape' | 'dead'>> { def: string; x: number; z: number; shape: Partial<Shape> }

export interface Sim extends Apis {
  readonly w: World;
  readonly map: GameMap;
  readonly reg: Registry;
  /** События этого шага: живут до начала следующего. */
  readonly events: GameEvent[];

  step(input: Input): void;
  /** Команда вне шага: на паузе в инвентаре. */
  command(c: Command): void;
  save(): string;

  emit<K extends EventType>(type: K, data: EventMap[K]): void;
  /** Крючок всем чертам существа. */
  fire<K extends HookName>(a: Actor, hook: K, ...args: HookArgs[K]): void;
  rnd(stream: Stream): number;

  actor(id: Id): Actor | null;
  prop(id: Id): Prop | null;
  platform(id: Id): Platform | null;
  zone(id: Id): Zone | null;
  newId(): Id;

  /** Живые существа в круге (по краю тела). Массив переиспользуется: вложенный поиск только со своим out. */
  near(x: number, z: number, r: number, out?: Actor[]): Actor[];
  /** Поставить существо мимо nav: телепорт, возврат. Картинка не тянет след. */
  place(a: Actor, x: number, z: number): void;
  /** Пустое существо из пула: обычно нужен s.ai.spawn. */
  addActor(def: string, x: number, z: number): Actor;
  /** Пустой снаряд из пула: обычно нужен s.ranged.fire. */
  addShot(o: Partial<Shot>): Shot;
  addZone(spec: ZoneSpec): Zone;
  addPerk(a: Actor, id: string, level?: number, from?: string): void;
  dropPerk(a: Actor, id: string, from?: string): void;
  after(seconds: number, def: string, o?: Partial<Omit<Timer, 'id' | 'def' | 'at' | 'dead'>>): Timer;

  ready(key: string): boolean;
  cooldown(key: string, seconds: number): void;
}

export type NewWorld = { spec: RunSpec; profile: Profile };
export type { Mods };
