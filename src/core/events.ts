import type { DamageKind, Difficulty, Element, Id, Item, Layer, Rank, RunSpec, StatusId, Weight } from './types.ts';

/** What happened in a tick. Listened to by picture, sound, UI and sim modules (field on). They change nothing themselves. */
export interface EventMap {
  // Combat
  hit: { source: Id; target: Id; targetDef: string; tag: string; kind: DamageKind; element: Element; amount: number; absorbed: number; crit: boolean; heavy: boolean; secondary: boolean; last: boolean; x: number; z: number; dirX: number; dirZ: number };
  blocked: { source: Id; target: Id; why: 'shield' | 'dodge' | 'mirror' | 'invulnerable'; x: number; z: number };
  kill: { source: Id; target: Id; def: string; rank: Rank; weight: Weight; kind: DamageKind; tag: string; reward: number; charge: number; power: number; x: number; z: number; elite: string[] };
  heal: { target: Id; amount: number; why: string };
  shield: { target: Id; amount: number; broken: boolean };
  status: { target: Id; status: StatusId; stacks: number; on: boolean };
  interrupted: { actor: Id; id: string };
  // Actions
  swing: { actor: Id; id: string; step: number; windup: number; total: number; face: number };
  touch: { actor: Id; id: string; step: number; targets: number };
  /** Foe windup: time seconds until the hit. Sound and off-screen marker. */
  windup: { actor: Id; def: string; id: string; time: number; x: number; z: number };
  shot: { shot: Id; def: string; owner: Id; x: number; z: number };
  shotEnd: { shot: Id; def: string; why: 'hit' | 'wall' | 'range' | 'caught' | 'landed' | 'parried'; x: number; z: number };
  dodge: { actor: Id; dirX: number; dirZ: number };
  dodgedThrough: { actor: Id; source: Id };
  flash: { x: number; z: number; r: number; lens: string };
  potion: { id: string };
  artifact: { id: string; slot: number; x: number; z: number };
  denied: { what: string };
  // Foes and bosses
  spawn: { actor: Id; def: string; rank: Rank; x: number; z: number };
  noticed: { actor: Id };
  layer: { actor: Id; layer: Layer };
  phase: { actor: Id; phase: number };
  bossStart: { actor: Id; def: string; again: boolean };
  bossEnd: { actor: Id; def: string };
  // World
  zone: { zone: Id; def: string; x: number; z: number };
  prop: { prop: Id; def: string; state: string; x: number; z: number };
  wall: { wall: Id; def: string; on: boolean };
  water: { level: number };
  platform: { platform: Id; moving: boolean };
  fall: { actor: Id; ground: string; x: number; z: number };
  wave: { room: string; wave: number; state: 'start' | 'clear' };
  secret: { spot: string };
  // Run
  heroDown: { triesLeft: number };
  revive: { x: number; z: number };
  rest: { prop: Id };
  /** Level passed. wait: seconds until the beacon lights (event lit), before that the boss dies at x, z. */
  beacon: { level: string; difficulty: Difficulty; first: boolean; wait: number; x: number; z: number };
  /** Beacon lit. */
  lit: { level: string; first: boolean };
  runOver: { result: 'win' | 'lost' | 'left' };
  /** Request to app to change place. */
  travel: { spec: RunSpec };
  // Progress
  drop: { drop: Id; kind: string; x: number; z: number };
  /** wagon: bag is full, the item went to the wagon. */
  pickup: { kind: string; amount: number; ref: string; item: Item | null; wagon?: boolean };
  embers: { amount: number; total: number; why: string };
  xp: { amount: number; level: number };
  levelUp: { level: number };
  unlock: { id: string };
  achievement: { id: string };
  equipped: { slot: string; uid: string };
  /** Line, hint, note. */
  say: { who: string; id: string };
  /** Whatever else only the picture and sound of own content need: ids like 'toad.inhale'. */
  cue: { id: string; actor: Id; x: number; z: number; value: number };
}
export type EventType = keyof EventMap;
export type GameEvent = { [K in EventType]: { type: K } & EventMap[K] }[EventType];
export type EventOf<K extends EventType> = { type: K } & EventMap[K];
