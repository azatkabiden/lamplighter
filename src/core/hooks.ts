import type { Sim } from './api.ts';
import type { Action, Actor, Hit, Mods, Perk, Shot, StatusSpec, Timer, Zone } from './types.ts';

export interface AmmoCtx { amount: number }
export interface PotionCtx { id: string; heal: number; time: number; cooldown: number }
export interface FlashCtx { lens: string; x: number; z: number; r: number; base: number; cost: number }
export interface ArtifactCtx { id: string; slot: number; x: number; z: number; cooldown: number }
export interface HealCtx { amount: number; why: 'potion' | 'rest' | 'hit' | 'spark' | 'zone' | 'regen' | 'other' }
export interface ComboCtx { id: string; steps: number; hits: number }

/** Hook arguments after (s, me, perk). A hook changes only what is passed and its own perk.data, the rest it does through s. */
export interface HookArgs {
  /** Every tick: sum up bonuses. */
  mods: [mods: Mods];
  step: [dt: number];
  equip: [];
  unequip: [];
  spawned: [];

  swingStart: [act: Action];
  /** Button is held in windup, act.held grows. May lengthen act.windup and act.total, raise act.area and act.power. */
  swingHold: [act: Action];
  /** Contact: before target search. */
  swingTouch: [act: Action];
  /** Contact passed, act.data.targets is how many were touched. */
  swingDone: [act: Action];
  swingEnd: [act: Action];
  comboEnd: [ctx: ComboCtx];

  shotFire: [shot: Shot];
  shotHit: [shot: Shot, target: Actor];
  /** An enemy projectile is flying at me. Deflected — flipped velocity and team, set shot.owner. */
  shotMeet: [shot: Shot];
  shotReturn: [shot: Shot];
  shotEnd: [shot: Shot];
  ammoSpend: [ctx: AmmoCtx];
  ammoGain: [ctx: AmmoCtx];

  dodgeStart: [];
  /** Roll through an attack: hit cancelled by invulnerability. */
  dodgeThrough: [hit: Hit];
  /** Roll through a foe, once per foe per roll. */
  dodgePass: [other: Actor];
  dodgeEnd: [];

  potion: [ctx: PotionCtx];
  flash: [ctx: FlashCtx];
  artifact: [ctx: ArtifactCtx];
  rest: [];
  timer: [timer: Timer];

  /** I hit: may change add, cond, mul, critChance, not blow. */
  dealing: [hit: Hit, target: Actor];
  /** I am being hit. source may already be gone. */
  taking: [hit: Hit, source: Actor | null];
  dealt: [hit: Hit, target: Actor];
  taken: [hit: Hit, source: Actor | null];
  /** Health ran out. Set me.hp > 0 to save. */
  lethal: [hit: Hit];
  /** I died. */
  died: [hit: Hit];
  kill: [hit: Hit, victim: Actor];
  healing: [ctx: HealCtx];
  /** A status is put on me: spec may be changed, chance = 0 cancels. */
  statusOn: [spec: StatusSpec];
  /** My zone appeared. */
  zoneMade: [zone: Zone];
}
export type HookName = keyof HookArgs;
export type PerkBehaviour = { [K in HookName]?: (s: Sim, me: Actor, perk: Perk, ...args: HookArgs[K]) => void };
