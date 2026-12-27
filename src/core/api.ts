import type { Command, CommandMap, CommandType, Input } from './commands.ts';
import type { EventMap, EventType, GameEvent } from './events.ts';
import type { HealCtx, HookArgs, HookName, PerkBehaviour } from './hooks.ts';
import type {
  Action, Actor, Blow, Difficulty, Drop, GameMap, Hit, Id, Item, Layer, Mods, Platform, Profile, Prop, Rank, Run, RunSpec, Shape, Shot, StatusSpec,
  Stream, Team, TempWall, Timer, Vec, World, Zone,
} from './types.ts';

// ───────────── Content behavior: registries by id

export interface MobBehaviour {
  spawn?(s: Sim, me: Actor): void;
  /** Decides what to do: writes me.move, calls s.ai.attack. Not called during drive, stun or freeze. */
  think?(s: Sim, me: Actor, dt: number): void;
  died?(s: Sim, me: Actor, hit: Hit): void;
  /** Whether this strike can be chosen now. No: the frame picks another. */
  can?(s: Sim, me: Actor, id: string): boolean;
  /** Guardian only. Fight start, all bodies already stand; me is the main one, the rest have body === me.id. */
  start?(s: Sim, me: Actor, again: boolean): void;
  /** Guardian only. Fight restarted after leaving the game, start is not called: restore arena items. */
  resume?(s: Sim, me: Actor): void;
  /** Guardian only. Attacks in which all bodies strike at once. */
  together?: string[];
}
/** Foe attack. ai runs windup, zone and queue, numbers come from data. */
export interface AttackBehaviour {
  windup: number;
  tail: number;
  /** Slot in the attack queue. free — outside the queue (boss, support). */
  seat: 'melee' | 'ranged' | 'free';
  /** Ground warning, drawn from the start of windup. */
  warn?: Partial<Shape>;
  /** Zone stands at the target, not at the foe. */
  atTarget?: boolean;
  start?(s: Sim, me: Actor, act: Action): void;
  /** Windup broken: interrupted or the owner died. Instead of touch and end. */
  cancel?(s: Sim, me: Actor, act: Action): void;
  /** Every windup tick. */
  windupStep?(s: Sim, me: Actor, act: Action, dt: number): void;
  /** Hit. Absent — blow over the warn shape. */
  touch?(s: Sim, me: Actor, act: Action): void;
  blow?: Blow;
  /** Hit travels along the ground: a wall between it and the target does not block. Only for blow, in touch the attack checks the wall itself. */
  ground?: boolean;
  tailStep?(s: Sim, me: Actor, act: Action, dt: number): void;
  end?(s: Sim, me: Actor, act: Action): void;
}
export interface BossBehaviour {
  /** Health thresholds of next phases: [0.65, 0.30]. boss runs the change, 1.5 s invulnerability, hpFloor and hpCap. */
  phases: number[];
  start?(s: Sim, me: Actor, again: boolean): void;
  /** Run resumed, the fight restarts: boss already reset health, phase and summons, start is not called. Items and traits are in place, return them to the beginning. */
  resume?(s: Sim, me: Actor): void;
  phase?(s: Sim, me: Actor, phase: number): void;
  think(s: Sim, me: Actor, phase: number, dt: number): void;
}
export interface ShotBehaviour {
  step?(s: Sim, shot: Shot, dt: number): void;
  hit?(s: Sim, shot: Shot, target: Actor): void;
  wall?(s: Sim, shot: Shot): void;
  /** Fell, ran out of range or was caught. */
  end?(s: Sim, shot: Shot, why: EventMap['shotEnd']['why']): void;
}
export interface ZoneBehaviour {
  step?(s: Sim, zone: Zone, dt: number): void;
  /** Warning filled. */
  hit?(s: Sim, zone: Zone): void;
  /** Tick on a creature inside (once per every), before blow damage. */
  tick?(s: Sim, zone: Zone, a: Actor): void;
  end?(s: Sim, zone: Zone): void;
}
export interface PropBehaviour {
  /** E action. hold — seconds to hold; no use — no hint. */
  use?(s: Sim, prop: Prop, by: Actor): void;
  hold?: number;
  usable?(s: Sim, prop: Prop): boolean;
  /** Hit, projectile, flash, fire. */
  hit?(s: Sim, prop: Prop, hit: Hit): void;
  step?(s: Sim, prop: Prop, dt: number): void;
  touch?(s: Sim, prop: Prop, a: Actor): void;
  /** Time until has come. */
  expire?(s: Sim, prop: Prop): void;
}
export interface PlatformBehaviour {
  /** Arrived at point at. Stands until moving is set again. */
  arrive?(s: Sim, p: Platform): void;
  step?(s: Sim, p: Platform, dt: number): void;
}
/** use returned false: could not be used, cooldown is not spent. */
export interface ArtifactBehaviour { use(s: Sim, me: Actor, aim: Vec): boolean | void }
export interface LensBehaviour { flash(s: Sim, me: Actor, r: number): void }
export interface PotionBehaviour { drink(s: Sim, me: Actor): void }
/** Abyss condition: traits for all foes or the hero and own ticks. */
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
/** What a content folder exports. A repeated id is an error at startup. */
export type Content = { [K in keyof Registry]?: Registry[K] };

// ───────────── Modules

/** Tick order. Within a phase modules run in list order from sim/modules.ts. */
export const PHASES = ['input', 'mods', 'act', 'think', 'world', 'zones', 'move', 'shots', 'settle'] as const;
export type Phase = (typeof PHASES)[number];

export interface Module<Name extends keyof Apis = keyof Apis> {
  name: Name;
  /** Called once when Sim is created. Keep no private state here: only s.w.mod. */
  api(s: Sim): Apis[Name];
  /** New world: put own initial state. Not called on load. */
  start?(s: Sim): void;
  /** Run resume (loadSim with resume: true): in module order, before the first tick. */
  resume?(s: Sim): void;
  steps?: { [P in Phase]?: (s: Sim, dt: number, input: Input) => void };
  on?: { [K in EventType]?: (s: Sim, e: EventMap[K]) => void };
  commands?: { [K in CommandType]?: (s: Sim, c: CommandMap[K]) => void };
  content?: Content;
}

export interface SpawnOptions { rank?: Rank; power?: number; team?: Team; master?: Id; face?: number; group?: number; elite?: string[]; layer?: Layer }

export interface HeroApi {
  actor(): Actor;
  /** Rebuild traits and health from what is worn. Health and stock shares are kept. */
  refresh(): void;
  addFlash(amount: number): void;
  inCombat(): boolean;
  /** Full health, potion, return point. */
  rest(prop: Prop): void;
  weapon(slot: 'melee' | 'ranged' | 'armor'): Item | null;
  /** Hero Power: average over three items. */
  power(): number;
}
export interface CombatApi {
  /** The only way to deal damage. Returns the result. x, z — where the hit came from. */
  hit(target: Actor, blow: Blow, from: HitFrom): number;
  /** Hit all enemies inside the shape and items. Returns how many creatures were touched. */
  strike(shape: Shape, x: number, z: number, face: number, blow: Blow, from: HitFrom): number;
  heal(target: Actor, amount: number, why: HealCtx['why']): number;
  status(target: Actor, spec: StatusSpec, source: Id, damage: number): void;
  cleanse(target: Actor): void;
  has(target: Actor, id: StatusSpec['id']): boolean;
  shield(target: Actor, amount: number, time: number): void;
  kill(target: Actor, source: Id, tag: string): void;
  /** Whether it can be wounded now: layer, death, team. */
  canHit(team: Team, target: Actor, blow: Blow): boolean;
  /** Owner's growth and bonus sum now: ranged.fire puts them into the projectile. Optional until it is in combat. */
  bake?(blow: Blow, source: Actor): { grown: number; add: number };
}
export interface HitFrom { source: Id; team: Team; x: number; z: number; via?: Id; swing?: Id; mul?: number; index?: number; hits?: Id[] | null; secondary?: boolean; /** Baked at projectile launch: growth instead of the source's growth and its bonus sum instead of mods. */ grown?: number; add?: number }
export interface MeleeApi { cancel(why: 'dodge' | 'flash' | 'down' | 'swap'): void; busy(): boolean }
export interface RangedApi {
  /** Any projectile, hero's and foes'. */
  fire(spec: ShotSpec): Shot;
  addAmmo(amount: number): void;
  cancel(): void;
  reflect(shot: Shot, by: Actor): void;
}
export interface ShotSpec extends Partial<Omit<Shot, 'id' | 'dead' | 'hits' | 'vx' | 'vz'>> { def: string; owner: Id; team: Team; x: number; z: number; face: number; speed: number; blow: Blow }
export interface NavApi {
  /** Whether the circle is free: walls, items, water and chasm. */
  free(x: number, z: number, r: number): boolean;
  /** Nearest free spot. */
  nearest(x: number, z: number, r: number): Vec;
  /** Share of the segment 0…1 up to a wall. 1 — path clear. low — count low walls too. */
  ray(x: number, z: number, x2: number, z2: number, low: boolean): number;
  /** Wall normal of the last ray: for ricochet. */
  normal(): Vec;
  sees(a: Actor, b: Actor): boolean;
  ground(x: number, z: number): 'floor' | 'shallow' | 'deep' | 'pit' | 'lava' | 'ice' | 'rail';
  dash(a: Actor, x: number, z: number, time: number, ghost?: boolean): void;
  /** Jump: air layer, landing at a point. */
  leap(a: Actor, x: number, z: number, time: number): void;
  pull(a: Actor, x: number, z: number, time: number): void;
  /** Path length through passages, FOREVER — no path. */
  distance(from: Vec, to: Vec): number;
}
export interface AiApi {
  spawn(def: string, x: number, z: number, o?: SpawnOptions): Actor;
  /** Start an attack if there is a slot in the queue. */
  attack(me: Actor, id: string, target?: Vec): boolean;
  /** Break a windup: attack's cancel, event, and unfired zones with the same swing go out. */
  interrupt(me: Actor): void;
  /** Repeat a started attack after delay seconds with a new warning (Echo). */
  repeat(me: Actor, act: Action, delay: number): void;
  /** Decoy: enemies in the circle hit this creature. Bosses do not fall for it unless stated. */
  lure(by: Actor, r: number, time: number, bosses?: boolean): void;
  /** Whom to hit now: decoy, target, hero. null — nobody. */
  target(me: Actor): Actor | null;
  alive(group?: number): number;
  /** A fight is on in its piece and the hero is inside: no going home from here. */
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
  /** Whether the spot is lit: the hero's lantern does not count. */
  lit(x: number, z: number): boolean;
  /** The first 1-1 chest still owes a hammer. */
  owesHammer(): boolean;
}
export interface LootApi {
  drop(kind: Drop['kind'], x: number, z: number, o?: Partial<Drop>): Drop;
  rollItem(power: number, rank: Rank): Item;
  give(item: Item): void;
  embers(amount: number, why: string): boolean;
  xp(amount: number): void;
  find(uid: string): Item | null;
  /** Run finished successfully: new stock at Galka's and count toward a legendary. Once per run, repeat does nothing. run may be the previous one: the world is already camp. */
  complete(run: Run): void;
}
export interface EnchantsApi { perksOf(item: Item): { id: string; level: number }[]; points(): number; flash(): boolean; drink(): boolean }
export interface ArtifactsApi { use(slot: 0 | 1 | 2): boolean; own(id: string): void }
export interface CampaignApi { beacon(): void; over(result: 'win' | 'lost' | 'left'): void; unlocked(id: string): boolean }
export interface AbyssApi { depth(): number }
export interface TrialsApi { active(): boolean }
export interface DifficultyApi { /** Whose behavior rules apply: in the Abyss and trials depends on P. */ rules(): Difficulty }
export interface MetaApi { count(id: string, add: number): void }

export interface Apis {
  hero: HeroApi; combat: CombatApi; melee: MeleeApi; ranged: RangedApi; nav: NavApi; ai: AiApi; elite: EliteApi; boss: BossApi;
  level: LevelApi; loot: LootApi; enchants: EnchantsApi; artifacts: ArtifactsApi; campaign: CampaignApi; abyss: AbyssApi; trials: TrialsApi; meta: MetaApi; difficulty: DifficultyApi;
}

// ───────────── Sim: the world and all modules use

export interface ZoneSpec extends Partial<Omit<Zone, 'id' | 'shape' | 'dead'>> { def: string; x: number; z: number; shape: Partial<Shape> }

export interface Sim extends Apis {
  readonly w: World;
  readonly map: GameMap;
  readonly reg: Registry;
  /** Events of this tick: live until the start of the next. */
  readonly events: GameEvent[];

  step(input: Input): void;
  /** Command outside a tick: on pause in the inventory. */
  command(c: Command): void;
  save(): string;

  emit<K extends EventType>(type: K, data: EventMap[K]): void;
  /** Hook to all traits of a creature. */
  fire<K extends HookName>(a: Actor, hook: K, ...args: HookArgs[K]): void;
  rnd(stream: Stream): number;

  actor(id: Id): Actor | null;
  prop(id: Id): Prop | null;
  platform(id: Id): Platform | null;
  zone(id: Id): Zone | null;
  newId(): Id;

  /** Living creatures in a circle (by body edge). The array is reused: a nested search only with its own out. */
  near(x: number, z: number, r: number, out?: Actor[]): Actor[];
  /** Place a creature bypassing nav: teleport, return. The picture drags no trail. */
  place(a: Actor, x: number, z: number): void;
  /** Empty creature from the pool: usually s.ai.spawn is what you want. */
  addActor(def: string, x: number, z: number): Actor;
  /** Empty projectile from the pool: usually s.ranged.fire is what you want. */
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
