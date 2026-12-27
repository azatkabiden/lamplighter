// Look of 16 legendary armors. All share one head without hood: the armor itself carries hat, mask and wreath (models/legend/armor).
import { data } from '../../../data/index.ts';
import type { ViewContent } from '../../stage/types.ts';
import { effects } from './effects.ts';

const HEAD = 'legend/armor/head';
export const look: ViewContent = {
  ...effects,
  armor: Object.fromEntries(Object.values(data.legends).filter((l) => l.slot === 'armor').map((l) => [l.id, { model: `legend/armor/${l.id}`, head: HEAD }])),
};
