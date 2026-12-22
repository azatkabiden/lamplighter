import type { Sim } from './api.ts';
import type { Action, Actor, Hit, Mods, Perk, Shot, StatusSpec, Timer, Zone } from './types.ts';

export interface AmmoCtx { amount: number }
export interface PotionCtx { id: string; heal: number; time: number; cooldown: number }
export interface FlashCtx { lens: string; x: number; z: number; r: number; base: number; cost: number }
export interface ArtifactCtx { id: string; slot: number; x: number; z: number; cooldown: number }
export interface HealCtx { amount: number; why: 'potion' | 'rest' | 'hit' | 'spark' | 'zone' | 'regen' | 'other' }
export interface ComboCtx { id: string; steps: number; hits: number }

/** Аргументы крючков после (s, me, perk). Крючок меняет только переданное и своё perk.data, остальное делает через s. */
export interface HookArgs {
  /** Каждый шаг: сложить прибавки. */
  mods: [mods: Mods];
  step: [dt: number];
  equip: [];
  unequip: [];
  spawned: [];

  swingStart: [act: Action];
  /** Кнопку держат в замахе, act.held растёт. Можно удлинить act.windup и act.total, поднять act.area и act.power. */
  swingHold: [act: Action];
  /** Касание: до поиска целей. */
  swingTouch: [act: Action];
  /** Касание прошло, act.data.targets — сколько задето. */
  swingDone: [act: Action];
  swingEnd: [act: Action];
  comboEnd: [ctx: ComboCtx];

  shotFire: [shot: Shot];
  shotHit: [shot: Shot, target: Actor];
  /** В меня летит чужой снаряд. Отразил — перевернул скорость и team, поставил shot.owner. */
  shotMeet: [shot: Shot];
  shotReturn: [shot: Shot];
  shotEnd: [shot: Shot];
  ammoSpend: [ctx: AmmoCtx];
  ammoGain: [ctx: AmmoCtx];

  dodgeStart: [];
  /** Перекат сквозь атаку: hit отменён неуязвимостью. */
  dodgeThrough: [hit: Hit];
  /** Перекат сквозь врага, один раз на врага за перекат. */
  dodgePass: [other: Actor];
  dodgeEnd: [];

  potion: [ctx: PotionCtx];
  flash: [ctx: FlashCtx];
  artifact: [ctx: ArtifactCtx];
  rest: [];
  timer: [timer: Timer];

  /** Я бью: менять add, cond, mul, critChance, blow нельзя. */
  dealing: [hit: Hit, target: Actor];
  /** По мне бьют. source может уже не быть. */
  taking: [hit: Hit, source: Actor | null];
  dealt: [hit: Hit, target: Actor];
  taken: [hit: Hit, source: Actor | null];
  /** Здоровье кончилось. Поставить me.hp > 0 — спасти. */
  lethal: [hit: Hit];
  /** Я погиб. */
  died: [hit: Hit];
  kill: [hit: Hit, victim: Actor];
  healing: [ctx: HealCtx];
  /** На меня вешают состояние: spec можно менять, chance = 0 отменяет. */
  statusOn: [spec: StatusSpec];
  /** Моя зона появилась. */
  zoneMade: [zone: Zone];
}
export type HookName = keyof HookArgs;
export type PerkBehaviour = { [K in HookName]?: (s: Sim, me: Actor, perk: Perk, ...args: HookArgs[K]) => void };
