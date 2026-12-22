import type { Sim } from '../../core/api.ts';
import type { Actor, Id, Vec } from '../../core/types.ts';

export interface ArtifactState {
  /** Кнопку нажали чуть раньше конца перезарядки: сработает, как только готово. −1: никто не ждёт. */
  wait: -1 | 0 | 1 | 2;
  /** Песочные часы идут до этого времени, 0: стоят. */
  sand: number;
  /** Кого тянет крюк: замерший едет тоже. */
  hooked: Id;
  /** Стена Семечка. */
  seed: Id;
}
declare module '../../core/types.ts' { interface ModuleState { artifacts: ArtifactState } }
export const blankState = (): ArtifactState => ({ wait: -1, sand: 0, hooked: 0, seed: 0 });

/** false: применить не вышло, перезарядка не тратится. */
export type Use = (s: Sim, me: Actor, aim: Vec) => boolean | void;

/** Множитель своих луж и помощников: прибавку «урон артефактов» combat даёт только прямым ударам. */
export const boost = (me: Actor): number => 1 + me.mods.artifactDamage;
export const mine = (me: Actor) => ({ source: me.id, team: me.team, x: me.x, z: me.z });
export const cue = (s: Sim, id: string, actor: Id, at: Vec, value = 0): void => s.emit('cue', { id: `artifact.${id}`, actor, x: at.x, z: at.z, value });
