import type { Content, Sim } from '../../core/api.ts';
import { data } from '../../data/index.ts';
import { EARLY, FIRST_RUN } from '../../data/rules.ts';

const SOFT = 'level.soft', MILD = 'level.early';
/** The very first run: teaches, doesn't crush. Ends with the first beacon, 1-1 replays are normal. */
export const isFirst = (s: Sim): boolean => s.w.run.kind === 'campaign' && s.w.run.level === '1-1' && s.w.profile.beacons.dusk === 0;
/** 1-2 and 1-3 before their beacon: same number of foes, but the most painful hits are weaker. */
const isEarly = ({ w: { run, profile } }: Sim): boolean => run.kind === 'campaign' && run.difficulty === 'dusk' && run.level in EARLY && profile.beacons.dusk <= data.levels[run.level].number;

/** How many fight foes stand at once. */
export const crowdOf = (room: number): number => (room <= FIRST_RUN.lessons ? FIRST_RUN.few : FIRST_RUN.alive);
/** Who comes instead of a map foe: no heavies in the first pieces. */
export const foeOf = (id: string, room: number): string => (room <= FIRST_RUN.lessons && data.foes[id]?.weight === 'heavy' ? FIRST_RUN.instead : id);
export const traitsOf = (list: string[]): string[] => [...new Set(list.map((id) => FIRST_RUN.trait[id] ?? id))];
export function soften(s: Sim, id: number): void {
  const a = s.actor(id);
  if (!a || !FIRST_RUN.weak.includes(a.def)) return;
  if (isFirst(s)) s.addPerk(a, SOFT);
  else if (isEarly(s)) s.addPerk(a, MILD);
}
export const perks: Content['perks'] = { [SOFT]: { mods: (_s, _me, _p, m) => { m.damage -= 1 - FIRST_RUN.damage; } }, [MILD]: { mods: (s, _me, _p, m) => { m.damage -= 1 - (EARLY[s.w.run.level] ?? 1); } } };
