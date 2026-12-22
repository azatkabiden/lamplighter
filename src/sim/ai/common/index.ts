import type { Content } from '../../../core/api.ts';
import { schitnik } from './schitnik.ts';
import { plevun, shoroh } from './simple.ts';
import { svechkoduv } from './svechkoduv.ts';

const all: Content[] = [shoroh, plevun, schitnik, svechkoduv];
export const content: Content = {
  mobs: Object.assign({}, ...all.map((c) => c.mobs)),
  attacks: Object.assign({}, ...all.map((c) => c.attacks)),
  perks: Object.assign({}, ...all.map((c) => c.perks)),
  zones: Object.assign({}, ...all.map((c) => c.zones)),
};
