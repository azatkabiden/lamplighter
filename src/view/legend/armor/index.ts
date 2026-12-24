// Облик 16 легендарных броней. Голова у всех одна, без капюшона: шляпу, маску и венок несёт сама броня (models/legend/armor).
import { data } from '../../../data/index.ts';
import type { ViewContent } from '../../stage/types.ts';
import { effects } from './effects.ts';

const HEAD = 'legend/armor/head';
export const look: ViewContent = {
  ...effects,
  armor: Object.fromEntries(Object.values(data.legends).filter((l) => l.slot === 'armor').map((l) => [l.id, { model: `legend/armor/${l.id}`, head: HEAD }])),
};
