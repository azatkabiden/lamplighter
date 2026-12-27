import type { RngState } from './rng.ts';

/** Everything in this file is plain data without functions, cross references, NaN or Infinity: the whole world is written to JSON. */

export type Id = number;
/** "Never ends": Infinity is not written to JSON. */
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
/** ground — normal; air — jump and flight: ground hits do not reach; under — underground: nothing reaches. */
export type Layer = 'ground' | 'air' | 'under';

// ───────────── Shapes

/** Circle r; sector r, arc (full angle), r0; strip len × w forward from a point; ring r0…r with passages gaps [angle, width, …] in radians from face. */
export interface Shape {
  kind: 'circle' | 'sector' | 'line' | 'ring';
  r: number; r0: number; arc: number; len: number; w: number;
  gaps: number[];
}

// ───────────── Damage

export type DamageKind =
  | 'melee' | 'ranged' | 'flash' | 'artifact'
  | 'status'   // fire, poison, smolder tick
  | 'zone'     // puddles, burning ground
  | 'hazard'   // level hazard: gas, minecart, chasm
  | 'thorns' | 'echo';
export type Element = 'none' | 'fire' | 'cold' | 'poison' | 'light' | 'shock';
/** Whose growth multiplies base. raw — already a finished number. percent — share of the target's full health, with BALANCE caps. */
export type Scale = 'melee' | 'ranged' | 'hero' | 'foe' | 'raw' | 'percent';

export type StatusId = 'fire' | 'cold' | 'frozen' | 'chill-immune' | 'poison' | 'stun' | 'slow' | 'light' | 'smolder';
export interface StatusSpec {
  id: StatusId;
  /** Chance 0…1. */
  chance: number;
  stacks: number;
  /** Seconds; 0 — the status's usual time. */
  time: number;
  /** Strength: share of hit damage for fire and poison, slow share for slow; 0 — usual. */
  power: number;
  /** Stun from the combat itself (trunk, bell): full even for a boss. */
  scripted: boolean;
}
export interface Status { id: StatusId; stacks: number; until: number; power: number; source: Id; nextTick: number; scripted: boolean }

/** Hit description before impact. Lives in attacks, projectiles and zones. */
export interface Blow {
  /** What hit: 'hammer', 'bushling.lunge', 'legend.gorn'. */
  tag: string;
  kind: DamageKind;
  element: Element;
  scale: Scale;
  base: number;
  /** Secondary (ricochet, echo, blast, thorns, lightning): triggers no other secondaries and does not heal. */
  secondary: boolean;
  /** Area: falloff after the fifth target applies. */
  area: boolean;
  /** Knocks down the shieldbearer's shield and the hero off their feet. */
  heavy: boolean;
  /** Damage applies to an airborne target too. */
  hitsAir: boolean;
  /** Knockback, m. Negative pulls. */
  push: number;
  critBonus: number;
  /** Combo hit number from 0, −1 outside a combo. */
  step: number;
  last: boolean;
  statuses: StatusSpec[];
}

/** One impact. One object for all calls: hooks change fields but do not keep it. */
export interface Hit {
  blow: Blow;
  /** Who is credited with the damage. */
  source: Id;
  target: Id;
  /** Projectile, zone or item through which the damage came, else 0. */
  via: Id;
  /** Swing or shot: common rules "once per swing" and "no more than 120%". */
  swing: Id;
  x: number; z: number;
  /** Push direction. */
  dirX: number; dirZ: number;
  /** Which target of the swing, from 0. */
  index: number;
  /** blow.secondary or from.secondary. Hooks look here, not at blow. */
  secondary: boolean;
  /** Bonuses of one kind add, kinds multiply. */
  add: number;
  cond: number;
  mul: number;
  critChance: number;
  critMul: number;
  crit: boolean;
  /** Result. Before the hook dealt is 0. */
  amount: number;
  /** How much went into the shield. */
  absorbed: number;
  /** A hook cancelled the hit entirely (mirror, roll). */
  cancelled: boolean;
}

// ───────────── Stats

/** Stat bonuses: 0.1 means +10%, *Flat is an absolute number. Rebuilt every tick by hook mods, combat sets caps. */
export const STATS = [
  'damage', 'meleeDamage', 'rangedDamage', 'areaDamage', 'flashDamage', 'artifactDamage',
  'attackSpeed', 'shotSpeed', 'critChance', 'critMul', 'area', 'reach',
  'health', 'taken', 'move', 'attackMove', 'light',
  'dodgeRate', 'dodgeFlat', 'potionFlat', 'artifactRate', 'flashGain', 'flashFlat', 'ammo',
  'statusTime', 'potionFull', 'regen', 'sparkHeal', 'embers', 'windup', 'steady',
] as const;
export type Stat = (typeof STATS)[number];
export type Mods = Record<Stat, number>;

// ───────────── Creatures

/** Special trait on a creature: charm, item, elite trait, boss trait, Abyss condition. Behavior lives in the perks registry by id. */
export interface Perk {
  id: string;
  /** Charm rank or 1. */
  level: number;
  /** Item uid or '' . */
  from: string;
  data: Record<string, number>;
}

/** Windup → contact → recovery. Time accumulates with tempo: t += dt × tempo × speed. */
export interface Action {
  id: string;
  /** Hit number in a combo or chain. */
  step: number;
  phase: 'windup' | 'hold' | 'tail';
  t: number;
  windup: number;
  total: number;
  speed: number;
  held: number;
  /** Multipliers of this hit: area and damage. Traits change them before contact. */
  area: number; power: number;
  swing: Id;
  face: number;
  /** Where it is aimed. */
  x: number; z: number;
  /** Drawn danger zone. */
  zone: Id;
  data: Record<string, number>;
}

/** Forced movement: roll, dash, jump, hook. nav moves it, other movement is silent meanwhile. */
export interface Drive {
  mode: 'dash' | 'leap' | 'pull';
  /** Start and goal. */
  x0: number; z0: number; x: number; z: number;
  t: number; time: number;
  /** Passes through creatures. */
  ghost: boolean;
  /** Stops at a wall and sets hitWall. A finished drive (t = time) is visible one more tick, then null. */
  hitWall: boolean;
  /** Whom it has already passed through. */
  passed: Id[];
}

/** Request to walk. Written by ai or hero, executed by nav. */
export interface Move {
  mode: 'stay' | 'dir' | 'to';
  /** Direction (length up to 1) or point. */
  x: number; z: number;
  /** Share of own speed. */
  speed: number;
  /** Stop at this distance from the point. */
  stop: number;
  /** Written by nav: seconds without getting closer. */
  stuck: number;
}

export interface Actor {
  id: Id;
  /** Kind from data: 'hero', 'rustle', 'boss.toad', 'decoy'. */
  def: string;
  team: Team;
  rank: Rank;
  weight: Weight;
  /** Recommended Power, growth follows it. Unused for the hero. */
  power: number;
  bornAt: number;

  x: number; z: number; face: number;
  /** Previous tick: the picture smooths between them. */
  px: number; pz: number; pface: number;
  vx: number; vz: number;
  /** External force of this tick, m/s: wind, inhale, belt. Zones add it, the world zeroes it. */
  fx: number; fz: number;
  /** Push, fades by itself. */
  kx: number; kz: number;
  r: number;
  speed: number;
  layer: Layer;
  platform: Id;
  /** Last safe spot on land. */
  safeX: number; safeZ: number;

  hp: number; maxHp: number;
  shield: number; shieldUntil: number;
  /** Damage does not lower health below (phase threshold, the Snuffer's end). */
  hpFloor: number;
  /** Healing does not raise above (phase threshold). */
  hpCap: number;
  /** Shared health: this creature takes the damage (The Choir, The Twins). */
  body: Id;
  /** Roll and breather after a hit: blocks direct hits but not statuses and puddles. */
  safeUntil: number;
  /** Blocks any damage, statuses and puddles included: Beacon Door, phase change, return to campfire. */
  wardUntil: number;
  /** Time multiplier: slow, hourglass. Set by combat. */
  tempo: number;
  statuses: Status[];
  perks: Perk[];
  mods: Mods;

  move: Move;
  drive: Drive | null;
  action: Action | null;
  /** Do not start a new attack before this time. */
  restUntil: number;
  /** Whom it hits. Decoy: lure outranks target until time runs out. */
  target: Id;
  lure: Id; lureUntil: number;
  /** Hidden: bush, darkness, stealth. Forcibly shown until revealUntil. */
  hidden: boolean; revealUntil: number;
  ai: { state: string; since: number; homeX: number; homeZ: number; group: number };
  /** Owner of a summon. A summon gives no rewards. */
  master: Id;
  /** Share of reward and flash charge: 1, summon 0 and 0.5. */
  reward: number; charge: number;
  /** Dead, leaves the list at the end of the tick. */
  dead: boolean;
  data: Record<string, number>;
}

// ───────────── Projectiles, zones, items

export interface Shot {
  id: Id; def: string; owner: Id; team: Team;
  x: number; z: number; px: number; pz: number;
  vx: number; vz: number; r: number;
  /** Arc: flies over everything and lands at tx, tz in time total. 0 — straight flight. */
  total: number; tx: number; tz: number;
  t: number; dist: number; maxDist: number;
  pierce: number; bounce: number;
  /** Return to owner (discs, spear). */
  returning: boolean;
  /** Can be batted back with a hit. */
  parry: boolean;
  /** Passes through walls. */
  ghost: boolean;
  tempo: number;
  blow: Blow;
  /** Damage multiplier of this flight: pierce, ricochet, draw. */
  mul: number;
  /** Owner's growth and bonus sum at launch, go into HitFrom. grown 0 — not baked. */
  grown: number; add: number;
  /** World.chain at birth, set by sim. */
  chain?: number;
  swing: Id;
  hits: Id[];
  dead: boolean;
  data: Record<string, number>;
}

/** Ground zone: warning, puddle, light, darkness, bush, wind, inhale, wave. */
export interface Zone {
  id: Id;
  /** Behavior and look: 'warn', 'fire', 'poison', 'light', 'bush', 'wind', … */
  def: string;
  owner: Id;
  /** Whose zone: harms the others; 'none' harms all. */
  team: Team;
  shape: Shape;
  x: number; z: number; face: number;
  px: number; pz: number;
  vx: number; vz: number;
  /** Radius growth, m/s: ring wave. */
  grow: number;
  /** Travels with a creature. */
  follow: Id;
  from: number;
  /** Warning fill ends here, the hit then too. */
  hitAt: number;
  until: number;
  /** Damage tick once per every seconds; 0 — no damage. */
  every: number; nextTick: number;
  blow: Blow | null;
  /** Zone damage multiplier. */
  mul: number;
  /** Hero's growth and bonuses at creation, as for a projectile. 0 — not baked. chain: World.chain at the same moment. Set by sim. */
  grown?: number; add?: number; chain?: number;
  /** Time multiplier: a windup zone moves with the windup (ai sets tempo × speed). Shifts from, hitAt, until, nextTick. */
  tempo: number;
  /** Wind: constant force. Inhale: pull to center (negative pushes), m/s. */
  windX: number; windZ: number; pull: number;
  /** Light: it is bright here. */
  light: boolean;
  /** Hides those inside. */
  cover: boolean;
  /** Whom it has already hit (a wave hits once). null — hits every tick. */
  hits: Id[] | null;
  swing: Id;
  dead: boolean;
  data: Record<string, number>;
}

/** Arena or level item with states: chest, bell, brazier, crystal, trunk, lever, minecart, campfire, beacon. */
export interface Prop {
  id: Id; def: string;
  x: number; z: number; face: number; px: number; pz: number;
  vx: number; vz: number; r: number;
  state: string;
  since: number;
  /** When hook expire fires: lamp goes out, crystal dims. */
  until: number;
  /** 0 — cannot be hit or is hit without counting. */
  hp: number;
  uses: number;
  /** Light radius, 0 — dark. */
  light: number;
  solid: boolean;
  /** Spot on the map, opened chests are remembered by it. */
  spot: string;
  dead: boolean;
  data: Record<string, number>;
}

/** Raft, cage, car, tram. Carries those standing on it, water and chasm below are harmless. */
export interface Platform {
  id: Id; def: string;
  x: number; z: number; px: number; pz: number;
  /** Half sides and rotation. */
  hw: number; hd: number; face: number;
  speed: number;
  path: Vec[];
  /** Next path point. */
  at: number;
  moving: boolean;
  /** Sides: no getting off while moving. */
  closed: boolean;
  dead: boolean;
  data: Record<string, number>;
}

/** Segment of thickness r or circle (ends coincide). */
export interface Wall { x: number; z: number; x2: number; z2: number; r: number; low: boolean }
/** Temporary wall: seed, snow wall, gate. low lets projectiles and sight pass. Breakable: an item beside whose hit calls dropWall. */
export interface TempWall extends Wall { id: Id; def: string; owner: Id; until: number; dead: boolean }

export interface Drop {
  id: Id;
  kind: 'item' | 'embers' | 'spark' | 'artifact' | 'note' | 'lens';
  x: number; z: number; from: Vec;
  amount: number;
  /** Artifact, note, lens. */
  ref: string;
  item: Item | null;
  bornAt: number; until: number;
  dead: boolean;
}

/** Deferred task: behavior in the timers registry. */
export interface Timer {
  id: Id; def: string; at: number; owner: Id; target: Id;
  x: number; z: number;
  data: Record<string, number>;
  dead: boolean;
  /** World.chain at the moment it was set. */
  chain: number;
}

// ───────────── Map (built from a seed, not saved)

export type GroundKind = 'floor' | 'shallow' | 'deep' | 'pit' | 'lava' | 'ice' | 'rail';
/** Rectangle with rotation. Flooded when level is below env.water: floor → shallow → deep. */
export interface Ground { kind: GroundKind; x: number; z: number; hw: number; hd: number; face: number; level: number }
export interface Spot { id: string; kind: string; x: number; z: number; face: number; tags: string[] }
/** Placed map piece: the picture draws by it and the minimap reveals it. */
export interface Placed { piece: string; x: number; z: number; quarter: 0 | 1 | 2 | 3; mirror: boolean; w: number; d: number; layout: number; role: string }
export interface GameMap {
  /** Generator version and fingerprint: loading checks them. */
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
  /** How far is visible around the hero, m; FOREVER — no fog. */
  sight: number;
  /** Shooters do not hit farther. */
  shootRange: number;
  /** Dark: outside light foes and hazards are invisible. */
  dark: boolean;
  /** 0 cold world … 1 warm. */
  warm: number; warmTarget: number;
  weather: string;
  /** Time multipliers: foes and their projectiles, separately guardians and bosses (hourglass). */
  foeTempo: number; bossTempo: number;
  /** Seconds to accelerate and stop: black ice 0.5. */
  accel: number;
}

// ───────────── Progress

export interface Charm {
  /** Two options from the drop, chosen: 0, 1 or −1. */
  options: [string, string];
  pick: -1 | 0 | 1;
  level: 0 | 1 | 2 | 3;
}
export interface Item {
  uid: string;
  slot: Slot;
  /** Family or set. */
  family: string;
  /** Legendary item or ''. */
  legend: string;
  rarity: Rarity;
  power: number;
  charms: Charm[];
  upgrades: number;
  invested: number;
  locked: boolean;
  fresh: boolean;
  /** Lent for the trial. */
  temporary: boolean;
  /** Starter replacement of an item lost in the Abyss: salvages for 0. Ordinary items lack the field. */
  starter?: true;
}

/** Everything that outlives a run. Separate sections are run by their modules, see CONTRACTS. */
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
  /** Modules' own sections. */
  parts: ProfileParts;
}

export type RunKind = 'camp' | 'campaign' | 'abyss' | 'trial';
export interface RunSpec {
  kind: RunKind;
  /** '1-1' … '5-3', 'camp', for the Abyss 'floor-7'. */
  level: string;
  difficulty: Difficulty;
  power: number;
  seed: number;
  conditions: string[];
}
export interface Run extends RunSpec {
  startedAt: number;
  tries: number;
  /** Last campfire: spawn spot. */
  rest: string;
  /** Beacon lit, trial passed or "take". */
  done: boolean;
  over: '' | 'win' | 'lost' | 'left';
  opened: string[];
  kills: number; secrets: number;
  xp: number; embers: number; found: string[];
}

/** Hero state beyond Actor. */
export interface Hero {
  id: Id;
  aimX: number; aimZ: number;
  /** Buttons pressed slightly early: press time, −1 — none. */
  buffered: Record<Button, number>;
  held: Record<Button, boolean>;
  dodge: { charges: number; refillAt: number };
  flash: number;
  /** Ranged weapon stock; next charge by itself. */
  ammo: number; ammoMax: number; ammoRefillAt: number;
  combo: number; comboUntil: number;
  combatUntil: number;
  downUntil: number; downAgainAt: number;
  /** Dead and waiting to return to the campfire. */
  reviveAt: number;
  /** What is under E and how long still to hold. */
  useProp: Id; useLeft: number; useTime: number;
}

export type Button = 'melee' | 'ranged' | 'dodge' | 'flash' | 'potion' | 'use' | 'art1' | 'art2' | 'art3';
export const BUTTONS: readonly Button[] = ['melee', 'ranged', 'dodge', 'flash', 'potion', 'use', 'art1', 'art2', 'art3'];

/** Cooldown: key 'item uid:perk', 'artifact:hook', 'potion', 'flash'. Survives unequipping the item. */
export interface Cooldown { from: number; ready: number }

export type Stream = 'level' | 'loot' | 'combat' | 'ai' | 'boss' | 'shop';
export const STREAMS: readonly Stream[] = ['level', 'loot', 'combat', 'ai', 'boss', 'shop'];

/** A module extends it via declare module and puts its state under its own name. */
export interface ModuleState {}
export interface ProfileParts {}

export interface World {
  tick: number;
  /** Seconds: tick / 60. All until, at, since are counted in them. */
  time: number;
  nextId: Id;
  /** Whose hooks are running now: 0 none, 1 primary hit, 2 secondary, 3 status tick. Run by combat, 0 between ticks. */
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
  /** Grows on every passability change: walls, water, doors. */
  navVersion: number;
  mod: ModuleState;
}

/** World for picture, sound and UI: must not be changed. */
export type DeepReadonly<T> = T extends (infer U)[] ? readonly DeepReadonly<U>[] : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;
export type WorldView = DeepReadonly<World>;
