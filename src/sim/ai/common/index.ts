import type { Content } from '../../../core/api.ts';
import { shieldbearer } from './shieldbearer.ts';
import { spitter, rustle } from './simple.ts';
import { candlesnuff } from './candlesnuff.ts';

const all: Content[] = [rustle, spitter, shieldbearer, candlesnuff];
export const content: Content = {
  mobs: Object.assign({}, ...all.map((c) => c.mobs)),
  attacks: Object.assign({}, ...all.map((c) => c.attacks)),
  perks: Object.assign({}, ...all.map((c) => c.perks)),
  zones: Object.assign({}, ...all.map((c) => c.zones)),
};
