// Street Sweeper: steps heavy and wide, lanterns in the bin rattle, hat flaps slap. Works the broom with the whole body, with a pull-back.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, paws, type Clips } from '../common/moves.ts';
import { flat, heavy, MAUL_REST, over, trudge, type Haft } from '../mines/maul.ts';

const REST = { ...MAUL_REST, ...calm('tash', 'hat', 'ear*', 'bin', 'lid', 'apron') }, HAFT: Haft = { up: -2.27, rise: 0.85, rest: REST };
export const SWEEPER: Clips = {
  ...heavy(REST, 0.42, { hat: [-0.4, 0, 0.3, 0, 0.25, -0.1], lid: [-0.8, 0, 0], bin: [0.15, 0, 0.1], ...both('ear', [0, 0, 0.7]) }),
  idle: { loop: true, keys: [
    { at: 0, ...REST, body: [0, 0.04, 0.02] },
    { at: 0.25, body: [-0.03, 0, 0, 0, 0.02, 0, 1.012], chest: [-0.04, 0, 0, 0, 0.01, 0, 1.02], head: [0.03, 0.14, 0.03], jaw: [0.1, 0, 0], tash: [0, 0, 0.04], bin: [0.02, 0, 0.02], lid: [-0.1, 0, 0], ...both('ear', [0, 0, 0.12]) },
    { at: 0.5, body: [0, -0.04, -0.02], chest: [0, 0, 0], head: [0.02, -0.16, -0.03], jaw: [0.02, 0, 0], tash: [0, 0, 0], bin: [0, 0, -0.02], lid: [0, 0, 0], ...both('ear', [0, 0, 0]) },
    // shushes the flames in the bin: knocks the handle
    { at: 0.62, head: [0, 0.75, 0.1], chest: [0, 0.12, 0], jaw: [0.35, 0, 0], maul: [0, 0, 0, 0, 0.12, 0] }, { at: 0.67, maul: [0, 0, 0, 0, -0.03, 0], bin: [0, 0, 0.07], lid: [-0.35, 0, 0], ...both('ear', [0, 0, 0.35]) }, { at: 0.72, maul: [0, 0, 0, 0, 0.1, 0], bin: [0, 0, -0.05], lid: [0, 0, 0] }, { at: 0.77, maul: [0, 0, 0, 0, -0.03, 0], bin: [0, 0, 0.04], ...both('ear', [0, 0, 0.2]) }, { at: 0.88, head: [0, 0, 0], chest: [0, 0, 0], jaw: [0.03, 0, 0], maul: [0, 0, 0], bin: [0, 0, 0], ...both('ear', [0, 0, 0]) },
  ] },
  run: trudge((k, up) => ({ bin: [up ? -0.05 : 0.08, 0, (up ? -0.09 : 0.03) * k], lid: [up ? -0.4 : 0.05, 0, 0], tash: [up ? 0.1 : -0.08, 0, 0], hat: [up ? -0.04 : 0.05, 0, 0.03 * k], apron: [up ? -0.25 : -0.1, 0, 0.1 * k], ...both('ear', [0, 0, up ? 0.4 : -0.15]) })),
  // jabs with the handle: short, mean hit
  'lampthief.strike': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.45, body: [-0.05, -0.35, 0, 0, -0.03, -0.1], chest: [-0.05, -0.5, 0], head: [0, 0.6, 0], jaw: [0.35, 0, 0], tash: [-0.1, 0, 0], ...flat(HAFT, -0.4, 0.15, -0.05), ...both('arm', [-0.3, 0, 0]), 'leg.L': [-0.25, 0, 0.05], 'leg.R': [0.2, 0, 0] },
    { at: -0.15, body: [-0.08, -0.45, 0, 0, -0.05, -0.16], chest: [-0.08, -0.62, 0], head: [0, 0.75, 0], jaw: [0.7, 0, 0], bin: [0.08, 0, 0.08], ...flat(HAFT, -0.65, 0.2, -0.1), ...both('ear', [0, 0, 0.25]) },
    { at: 0, body: [0.14, 0.2, 0, 0, -0.1, 0.14], chest: [0.16, 0.3, 0], head: [-0.1, -0.3, 0], jaw: [0.2, 0, 0], tash: [0.2, 0, 0], bin: [-0.12, 0, -0.08], lid: [-0.5, 0, 0], apron: [-0.3, 0, 0], ...flat(HAFT, 1.4, 0, 0), ...both('arm', [-0.4, 0, 0]), ...both('ear', [0, 0, -0.2]), 'leg.L': [-0.3, 0, 0], 'leg.R': [0.3, 0, 0] },
    { at: 0.25, body: [0.12, 0.3, 0, 0, -0.1, 0.12], chest: [0.14, 0.5, 0], ...flat(HAFT, 1.9, 0, 0) },
    { at: 1, ...REST },
  ] },
  // brings the broom to the flame and swats it like a fly
  'lampthief.snuff': { fade: 0.12, keys: [
    { at: -1, ...REST },
    { at: -0.6, body: [0, 0, 0], chest: [-0.08, 0, 0], head: [0.05, 0, 0.1], jaw: [0.2, 0, 0], tash: [-0.1, 0, 0], ...over(HAFT, 0.1, 0.45, 0), ...both('arm', [-1.0, 0, 0.1]) },
    { at: -0.12, body: [-0.12, 0, 0, 0, 0.04, -0.12, 1.02], chest: [-0.2, 0, 0], head: [0.1, 0, 0], jaw: [0.7, 0, 0], tash: [-0.3, 0, 0], bin: [0.12, 0, 0], lid: [-0.3, 0, 0], ...over(HAFT, -0.4, 0.8, -0.3), ...both('arm', [-1.6, 0, 0.15]), ...both('ear', [0, 0, 0.3]) },
    { at: 0, body: [0.2, 0, 0, 0, -0.14, 0.14, 0.97], chest: [0.26, 0, 0], head: [-0.3, 0, 0], jaw: [0.05, 0, 0], tash: [0.25, 0, 0], bin: [-0.15, 0, 0], lid: [-0.7, 0, 0], apron: [-0.4, 0, 0], ...over(HAFT, 1.2, 0.15, 0.1), ...both('arm', [-0.6, 0, -0.05]), ...both('ear', [0, 0, -0.25]), 'leg.L': [-0.35, 0, 0.05], 'leg.R': [0.3, 0, 0] },
    { at: 0.4, body: [0.18, 0, 0, 0, -0.14, 0.12], jaw: [0.35, 0, 0], lid: [0, 0, 0], bin: [0, 0, 0] },
    { at: 1, ...REST },
  ] },
  // draws the broom all the way back, on one leg, and sweeps an arc side to side, spinning after it
  'sweeper.sweep': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [0.12, -0.6, 0.06, 0, -0.16, -0.1], chest: [0.12, -0.55, 0], head: [-0.12, 0.8, 0], jaw: [0.35, 0, 0], tash: [-0.15, 0, 0], bin: [0.05, 0, 0.12], apron: [-0.1, 0, 0.2], ...flat(HAFT, -0.6, -0.15, -0.1), ...both('arm', [0, 0, 0.1]), 'leg.L': [-0.5, 0, 0.1], 'leg.R': [0.4, 0, -0.1] },
    { at: -0.14, body: [0.16, -0.95, 0.08, 0, -0.22, -0.14], chest: [0.14, -0.7, 0], head: [-0.15, 1.1, 0], jaw: [0.85, 0, 0], tash: [-0.35, 0, 0], ...flat(HAFT, -0.85, -0.2, -0.15), ...both('ear', [0, 0, 0.3]) },
    { at: 0, body: [0.2, 0.25, -0.05, 0, -0.2, 0.1], chest: [0.16, 0.2, 0], head: [-0.2, -0.1, 0], jaw: [0.5, 0, 0], tash: [0.3, 0, 0], bin: [-0.1, 0, -0.2], lid: [-0.7, 0, 0], apron: [-0.3, 0, -0.35], ...flat(HAFT, 1.1, -0.25, 0.1), ...both('arm', [-0.15, 0, 0]), ...both('ear', [0, 0, -0.35]), 'leg.L': [-0.2, 0, 0.1], 'leg.R': [0.2, 0, -0.1] },
    { at: 0.18, body: [0.18, 1.05, -0.05, 0, -0.18, 0.05], chest: [0.12, 0.6, 0], head: [-0.15, -0.6, 0], ...flat(HAFT, 1.7, -0.2, 0.05), apron: [-0.2, 0, -0.5] },
    { at: 0.5, body: [0.12, 1.0, 0, 0, -0.1, 0], chest: [0.08, 0.5, 0], head: [-0.08, -0.7, 0], jaw: [0.25, 0, 0], tash: [0, 0, 0], lid: [0, 0, 0], apron: [0, 0, 0.1], ...both('ear', [0, 0, 0.1]) },
    { at: 1, ...REST },
  ] },
};
const FOOT: [number, number, number][] = [[0.34, 0, 0.06], [0.34, 0.01, 0.42], [0.34, 0.01, -0.12]];
export const sweeperKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), SWEEPER, { stride: 2.1, breath: 3, flinch: 'chest', paws: paws('foot', FOOT, [-0.06, 0.38], [0.44, 0.88]) });
