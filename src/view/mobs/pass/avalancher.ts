// Old Avalancher: barely drags his feet, the slope on his hump rides behind late. Throws snow with a shovel, and lowers a big ball off the hump with the whole body.
import { mobKind, type Bend, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, paws, type Clips } from '../common/moves.ts';
import { flat, heavy, MAUL_REST, over, trudge, type Haft } from '../mines/maul.ts';

const REST = { ...MAUL_REST, ...calm('beard', 'brim', 'hump', 'peak') }, HAFT: Haft = { up: -2.17, rise: 1.1, rest: REST };
const hump = (x: number, z: number, s = 1, y = 0): Record<string, Bend> => ({ hump: [x, 0, z, 0, y, 0, s], peak: [x * 1.4, 0, z * 1.6] });
export const AVALANCHER: Clips = {
  ...heavy(REST, 0.4, { ...hump(0.2, 0.1), beard: [-0.8, 0, 0.2], brim: [-0.2, 0, 0, 0, 0.1, 0] }),
  // sleeps, visor buried in beard, fists on knees
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.05, 0, 0, 0, -0.4, 0, i ? 1.02 : 0.98] as Bend, chest: [0.16, 0, 0] as Bend, head: [i ? 0.2 : 0.27, 0, 0.1] as Bend, jaw: [i ? 0.2 : 0.03, 0, 0] as Bend, beard: [0.1, 0, 0] as Bend, ...hump(-0.04, 0, i ? 1.03 : 1), maul: [0.1, 0, 0.1, 0, -0.2, 0.12] as Bend, ...both('arm', [0.1, 0, 0]), ...both('leg', [-0.9, 0, 0.3]) })) },
  idle: { loop: true, keys: [
    { at: 0, ...REST, body: [0.04, 0.03, 0.03] },
    { at: 0.28, body: [0, 0, 0, 0, 0.02, 0, 1.015], chest: [-0.04, 0.02, 0], head: [0.05, 0.2, 0.05], jaw: [0.14, 0, 0], beard: [0.06, 0, 0.05], ...hump(0.03, -0.02, 1.02), ...both('arm', [-0.03, 0, 0.03]) },
    { at: 0.5, body: [0.04, -0.03, -0.03], chest: [0.02, 0, 0], head: [0.04, -0.2, -0.05], jaw: [0.02, 0, 0], beard: [-0.04, 0, -0.05], ...hump(0, 0.03), ...both('arm', [0, 0, 0]) },
    // clears his throat, snow falls off the visor
    { at: 0.66, head: [0.2, 0, 0], jaw: [0.05, 0, 0], brim: [0.05, 0, 0] }, { at: 0.7, head: [-0.12, 0, 0], jaw: [0.5, 0, 0], brim: [0.16, 0, 0, 0, 0.04, 0.02], beard: [-0.35, 0, 0], ...hump(-0.05, 0, 1, 0.04) }, { at: 0.75, head: [0.12, 0, 0], jaw: [0.15, 0, 0], beard: [0.15, 0, 0] }, { at: 0.79, head: [-0.08, 0, 0], jaw: [0.45, 0, 0], brim: [0.12, 0, 0, 0, 0.03, 0], beard: [-0.25, 0, 0] }, { at: 0.88, head: [0, 0, 0], jaw: [0.04, 0, 0], brim: [0, 0, 0], beard: [0, 0, 0], ...hump(0, 0) },
  ] },
  run: trudge((k, up) => ({ ...hump(up ? -0.06 : 0.09, (up ? -0.1 : 0.03) * k, 1, up ? 0.03 : -0.04), beard: [up ? 0.2 : 0.35, 0, 0.12 * k], brim: [up ? -0.04 : 0.08, 0, 0] })),
  // scooped from the side, raised and flung over himself
  'snowling.ball': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.62, body: [0.16, -0.25, 0.04, 0, -0.12, -0.05], chest: [0.14, -0.4, 0], head: [-0.15, 0.5, 0], jaw: [0.2, 0, 0], ...hump(0.05, 0.08), beard: [0.2, 0, -0.1], ...flat(HAFT, -0.5, -0.1, -0.05), ...both('arm', [-0.1, 0, 0]), 'leg.L': [-0.25, 0, 0.05], 'leg.R': [0.2, 0, 0] },
    { at: -0.16, body: [-0.12, -0.38, 0.05, 0, 0.02, -0.14], chest: [-0.14, -0.6, -0.05], head: [0.05, 0.75, 0], jaw: [0.55, 0, 0], ...hump(-0.1, -0.08), beard: [-0.1, 0, 0.1], maul: [-0.5, -0.5, HAFT.up + 0.9, -0.1, 0.75, -0.2], ...both('arm', [-0.9, 0, 0.1]) },
    { at: 0, body: [0.2, 0.25, -0.04, 0, -0.08, 0.14], chest: [0.24, 0.4, 0], head: [-0.25, -0.4, 0], jaw: [0.25, 0, 0], ...hump(0.2, 0.06, 1, 0.03), beard: [0.4, 0, 0], maul: [0.75, 0.2, HAFT.up + 0.1, -0.05, 0.45, 0.1], ...both('arm', [-1.0, 0, -0.05]), 'leg.L': [-0.4, 0, 0], 'leg.R': [0.35, 0, 0], 'foot.R': [0.3, 0, 0] },
    { at: 0.35, body: [0.2, 0.3, -0.04, 0, -0.1, 0.12], chest: [0.24, 0.45, 0], ...hump(-0.04, 0), beard: [0, 0, 0], ...over(HAFT, 1.15, 0.2, 0.08) },
    { at: 1, ...REST },
  ] },
  // shovel flat overhead and into the snow: a wall rises from the hit
  'snowling.wall': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.5, body: [-0.08, 0, 0, 0, 0, -0.1], chest: [-0.14, 0, 0], head: [0.05, 0, 0], jaw: [0.35, 0, 0], ...hump(-0.05, 0), ...over(HAFT, 0.15, 0.8, -0.05), ...both('arm', [-1.4, 0, 0.1]) },
    { at: -0.15, body: [-0.16, 0, 0, 0, 0.05, -0.14, 1.03], chest: [-0.22, 0, 0], head: [0.1, 0, 0], jaw: [0.7, 0, 0], ...hump(-0.12, 0), beard: [-0.2, 0, 0], ...over(HAFT, -0.45, 1.15, -0.35), ...both('arm', [-1.9, 0, 0.15]) },
    { at: 0, body: [0.26, 0, 0, 0, -0.18, 0.16, 0.96], chest: [0.32, 0, 0], head: [-0.35, 0, 0], jaw: [0.15, 0, 0], ...hump(0.2, 0, 1, 0.05), beard: [0.35, 0, 0], brim: [0.15, 0, 0, 0, 0.05, 0], ...over(HAFT, 1.2, 0.3, 0.1), ...both('arm', [-0.7, 0, -0.05]), 'leg.L': [-0.35, 0, 0.05], 'leg.R': [0.3, 0, 0] },
    { at: 0.45, body: [0.24, 0, 0, 0, -0.18, 0.14], ...hump(-0.02, 0), beard: [0, 0, 0], brim: [0, 0, 0], ...over(HAFT, 1.12, 0.32, 0.1) },
    { at: 1, ...REST },
  ] },
  // hump shakes and grows, then the old man bows to the floor and launches the avalanche over his head
  'avalancher.ball': { fade: 0.12, keys: [
    { at: -1, ...REST },
    { at: -0.7, body: [-0.08, 0, 0.05, 0, -0.08, -0.12], chest: [-0.16, 0, 0], head: [-0.05, 0, 0], jaw: [0.3, 0, 0], ...hump(-0.1, 0.08, 1.05), beard: [-0.1, 0, 0], ...over(HAFT, 0.3, 0.1, 0.1), ...both('arm', [-0.4, 0, 0.1]), ...both('leg', [-0.1, 0, 0.12]) },
    ...[-0.58, -0.46, -0.34, -0.24].map((at, i) => ({ at, body: [-0.1 - i * 0.03, 0, i % 2 ? 0.04 : -0.04, 0, -0.12, -0.14 - i * 0.02] as Bend, ...hump(-0.12, i % 2 ? 0.12 : -0.12, 1.08 + i * 0.03, 0.04 * i), jaw: [0.35 + i * 0.12, 0, 0] as Bend })),
    { at: -0.12, body: [-0.26, 0, 0, 0, -0.1, -0.24, 1.02], chest: [-0.26, 0, 0], head: [-0.05, 0, 0], jaw: [0.95, 0, 0], ...hump(-0.2, 0, 1.2, 0.12), beard: [-0.3, 0, 0], ...over(HAFT, -0.2, 0.35, -0.05) },
    { at: 0, body: [0.5, 0, 0, 0, -0.3, 0.3, 0.96], chest: [0.42, 0, 0], head: [-0.4, 0, 0], jaw: [0.4, 0, 0], ...hump(0.4, 0, 0.94, 0.1), beard: [0.3, 0, 0], brim: [0.25, 0, 0, 0, 0.1, 0.05], ...over(HAFT, 1.2, -0.1, 0.1), ...both('arm', [-0.6, 0, 0]), 'leg.L': [-0.55, 0, 0.08], 'leg.R': [0.45, 0, -0.05], 'foot.R': [0.35, 0, 0] },
    { at: 0.4, body: [0.46, 0, 0, 0, -0.3, 0.26], ...hump(-0.03, 0, 0.85), brim: [0, 0, 0], jaw: [0.6, 0, 0], beard: [0, 0, 0] },
    { at: 0.7, body: [0.2, 0, 0, 0, -0.12, 0.08], chest: [0.15, 0, 0], head: [-0.1, 0, 0], ...hump(0, 0, 0.93), ...over(HAFT, 0.9, 0, 0.05), 'leg.L': [-0.1, 0, 0], 'leg.R': [0.1, 0, 0], 'foot.R': [0, 0, 0] },
    { at: 1, ...REST },
  ] },
};
const FOOT: [number, number, number][] = [[0.54, 0, 0.1], [0.6, 0.01, 0.4], [0.54, 0.01, -0.2]];
export const avalancherKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), AVALANCHER, { stride: 1.5, breath: 3.4, flinch: 'chest', paws: paws('foot', FOOT, [-0.06, 0.38], [0.44, 0.88]) });
