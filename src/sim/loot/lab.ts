import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { emptyMods } from '../../core/make.ts';
import type { Item, Profile, Rank, RunSpec } from '../../core/types.ts';
import type { Input } from '../../core/commands.ts';
import { buttons } from '../../core/make.ts';

/** Общее для тестов этой папки. Сами миры тест собирает через createSim. */
export const idle = (): Input => ({ moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, held: buttons(false), pressed: [], commands: [], assist: true });
export const spec = (o: Partial<RunSpec> = {}): RunSpec => ({ kind: 'campaign', level: '2-2', difficulty: 'dusk', power: 14, seed: 7, conditions: [], ...o });
export const CAMP: Partial<RunSpec> = { kind: 'camp', level: 'camp', power: 1 };
export const all = (p: Profile): Item[] => [...p.bag, ...p.chest, ...p.wagon];
export const of = <K extends GameEvent['type']>(seen: GameEvent[], type: K) => seen.filter((e): e is Extract<GameEvent, { type: K }> => e.type === type);
/** Убить по-настоящему, через combat. */
export function slay(s: Sim, rank: Rank = 'plain', def = 'shoroh', x = 6, z = 0): void {
  const a = s.ai.spawn(def, x, z, { rank });
  a.mods = emptyMods();
  s.combat.kill(a, s.w.hero.id, 'test');
}
export function open(s: Sim): void {
  const p = s.w.props.find((it) => it.def === 'chest' && it.state === 'idle') ?? s.level.prop('chest', 8, 0, { spot: 'chest-1' });
  s.reg.props.chest.use!(s, p, s.hero.actor());
}
