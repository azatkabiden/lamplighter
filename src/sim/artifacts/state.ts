import type { Sim } from '../../core/api.ts';
import type { Actor, Id, Vec } from '../../core/types.ts';

export interface ArtifactState {
  /** Button pressed just before cooldown ended: fires once ready. −1: nothing waiting. */
  wait: -1 | 0 | 1 | 2;
  /** Hourglass runs until this time, 0: stopped. */
  sand: number;
  /** Who the hook pulls: a frozen one moves too. */
  hooked: Id;
  /** Seed wall. */
  seed: Id;
}
declare module '../../core/types.ts' { interface ModuleState { artifacts: ArtifactState } }
export const blankState = (): ArtifactState => ({ wait: -1, sand: 0, hooked: 0, seed: 0 });

/** false: use failed, no cooldown spent. */
export type Use = (s: Sim, me: Actor, aim: Vec) => boolean | void;

/** Multiplier of own puddles and helpers: combat applies the "artifact damage" bonus only to direct hits. */
export const boost = (me: Actor): number => 1 + me.mods.artifactDamage;
export const mine = (me: Actor) => ({ source: me.id, team: me.team, x: me.x, z: me.z });
export const cue = (s: Sim, id: string, actor: Id, at: Vec, value = 0): void => s.emit('cue', { id: `artifact.${id}`, actor, x: at.x, z: at.z, value });
