import { t } from '../core/text.ts';
import type { StatusDef } from './types.ts';
import { byId } from './units.ts';

const status = (id: StatusDef['id'], name: string, time: number, about: string, o: Partial<StatusDef> = {}): StatusDef =>
  ({ id, name, time, heroTime: time, max: 1, power: 0, about, numbers: {}, ...o });

/** heroTime: time on the hero, 0 means no effect. power: fire and smolder a share of hit damage over the whole time, poison a share per second, cold and slow a speed share (cold per charge), light a damage bonus. */
export const statuses = byId<StatusDef>([
  status('fire', t('Fire'), 3, t('Burns for 30% of hit damage over 3 s.'), { power: 0.3 }),
  status('cold', t('Cold'), 4, t('Slows by 10% per stack, five stacks freeze.'), { max: 5, power: 0.1 }),
  status('frozen', t('Frozen'), 1.5, t("Can't move for 1.5 s."), { heroTime: 0.8 }),
  status('chill-immune', t('Warmed'), 6, t('Immune to cold.')),
  status('poison', t('Poison'), 5, t('8% of hit damage per second per stack.'), { max: 4, power: 0.08 }),
  // half: each next one within window seconds is this many times shorter.
  status('stun', t('Stun'), 1, t("Can't move for 1 s."), { heroTime: 0, numbers: { window: 6, half: 0.5 } }),
  status('slow', t('Slow'), 3, t('Speed −30%.'), { power: 0.3 }),
  status('light', t('Light'), 4, t('Takes 10% more damage and shows through obstacles.'), { heroTime: 0, power: 0.1 }),
  status('smolder', t('Smolder'), 3, t('Censer damage spread over 3 s.'), { power: 0.4, heroTime: 0 }),
]);
/** Freeze and stun on a guardian and boss: a slow for the same time. */
export const BIG_SLOW = 0.2;
