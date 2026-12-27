// Rustle motions: a template for any foe. Bone names from models/mobs/common/rustle.model.ts.
import type { Bone } from '../render/model.ts';
import { mobKind, type ClipDef, type MobKind, type Paw } from './clips.ts';
import { skeleton } from './skeleton.ts';

const both = (name: string, b: readonly number[]): Record<string, readonly [number, number, number, number?, number?, number?, number?]> => ({ [`${name}.L`]: b as never, [`${name}.R`]: [b[0], -b[1], -b[2], -(b[3] ?? 0), b[4] ?? 0, b[5] ?? 0, b[6] ?? 1] });
export const RUSTLE: Readonly<Record<string, ClipDef>> = {
  // breathes with its flanks, glances aside, flicks ears
  idle: { loop: true, keys: [
    { at: 0, body: [0.06, 0.04, 0.02, 0, 0, 0, 1], jaw: [0.05, 0, 0], tuft: [0, 0, 0], ...both('arm', [0.05, 0, 0.05]), ...both('fore', [-0.1, 0, 0]), ...both('ear', [0, 0, 0]), ...both('leg', [0, 0, 0]), ...both('foot', [0, 0, 0]) },
    { at: 0.25, body: [0.02, 0.09, 0.03, 0.01, 0.012, 0, 1.035], jaw: [0.14, 0, 0], tuft: [-0.12, 0, 0.05], ...both('arm', [-0.08, 0, 0.12]), ...both('fore', [-0.22, 0, 0]) },
    { at: 0.5, body: [0.08, -0.05, -0.02, 0, -0.004, 0, 0.985], jaw: [0.02, 0, 0], tuft: [0.08, 0, 0], ...both('arm', [0.08, 0, 0.02]), 'ear.L': [0.3, 0, 0.25], 'ear.R': [0, 0, 0] },
    { at: 0.62, 'ear.L': [0, 0, 0], 'ear.R': [0.3, 0, -0.25] },
    { at: 0.76, body: [0.03, -0.09, -0.03, -0.01, 0.01, 0, 1.03], jaw: [0.12, 0, 0], tuft: [-0.1, 0, -0.05], ...both('arm', [-0.06, 0, 0.1]), 'ear.R': [0, 0, 0] },
  ] },
  // hops: push off hind, flight, landing on front
  run: { loop: true, keys: [
    { at: 0, body: [0.28, 0, 0, 0, -0.05, 0, 0.86], jaw: [0.1, 0, 0], tuft: [0.35, 0, 0], ...both('arm', [0.25, 0, 0.15]), ...both('fore', [0.25, 0, 0]), ...both('leg', [-0.55, 0, 0.05]), ...both('foot', [0.35, 0, 0]), ...both('ear', [0.1, 0, 0.2]) },
    { at: 0.22, body: [-0.22, 0, 0, 0, 0.06, 0, 1.12], tuft: [-0.35, 0, 0], ...both('arm', [-0.75, 0, 0.2]), ...both('fore', [-0.5, 0, 0]), ...both('leg', [0.6, 0, 0]), ...both('foot', [-0.2, 0, 0]), ...both('ear', [0.35, 0, -0.35]) },
    { at: 0.5, body: [-0.04, 0, 0, 0, 0.25, 0, 1.05], jaw: [0.35, 0, 0], ...both('arm', [-1, 0, 0.25]), ...both('fore', [-0.35, 0, 0]), ...both('leg', [0.5, 0, 0]), ...both('foot', [0.45, 0, 0]), ...both('ear', [0.2, 0, -0.1]) },
    { at: 0.8, body: [0.3, 0, 0, 0, 0.02, 0, 0.95], jaw: [0.12, 0, 0], tuft: [0.2, 0, 0], ...both('arm', [-0.25, 0, 0.1]), ...both('fore', [0, 0, 0]), ...both('leg', [-0.4, 0, 0]), ...both('foot', [0.1, 0, 0]), ...both('ear', [0, 0, 0.35]) },
  ] },
  // crouches, gapes its maw, jumps and snaps teeth right at touch
  'rustle.bite': { fade: 0.08, keys: [
    { at: -1, body: [0.05, 0, 0] },
    { at: -0.5, body: [-0.3, 0, 0, 0, -0.1, -0.12, 0.76], jaw: [0.35, 0, 0], tuft: [-0.4, 0, 0], ...both('arm', [-0.9, 0, 0.55]), ...both('fore', [-0.9, 0, 0.2]), ...both('leg', [-0.25, 0, 0.12]), ...both('foot', [0.2, 0, 0]), ...both('ear', [0.4, 0, -0.5]) },
    { at: -0.22, body: [-0.36, 0, 0, 0, -0.08, -0.15, 0.8], jaw: [0.6, 0, 0], ...both('arm', [-1.15, 0, 0.7]) },
    { at: -0.06, body: [0.02, 0, 0, 0, 0.22, 0.12, 1.16], jaw: [0.75, 0, 0], tuft: [-0.3, 0, 0], ...both('arm', [-1.45, 0, 0.35]), ...both('fore', [-0.4, 0, 0]), ...both('leg', [0.8, 0, 0]), ...both('foot', [0.5, 0, 0]), ...both('ear', [0.4, 0, 0.1]) },
    { at: 0, body: [0.34, 0, 0, 0, 0.13, 0.2, 1.02], jaw: [0.03, 0, 0], tuft: [0.45, 0, 0], ...both('arm', [-0.45, 0, -0.15]), ...both('fore', [0.35, 0, -0.1]), ...both('leg', [0.5, 0, 0]) },
    { at: 0.3, body: [0.2, 0, 0, 0, -0.07, 0.08, 0.82], jaw: [0.16, 0, 0], tuft: [0.2, 0, 0], ...both('arm', [0.1, 0, 0.2]), ...both('fore', [0, 0, 0]), ...both('leg', [-0.2, 0, 0.1]), ...both('foot', [0.05, 0, 0]), ...both('ear', [0, 0, 0.3]) },
    { at: 1, body: [0.06, 0.04, 0.02], jaw: [0.05, 0, 0], tuft: [0, 0, 0], ...both('arm', [0.05, 0, 0.05]), ...both('fore', [-0.1, 0, 0]), ...both('leg', [0, 0, 0]), ...both('foot', [0, 0, 0]), ...both('ear', [0, 0, 0]) },
  ] },
  // jump from above: presses into ground, flies up in a ball above neighbors and drops on all paws
  'rustle.leap': { fade: 0.08, keys: [
    { at: -1, body: [0.05, 0, 0] },
    { at: -0.72, body: [0.12, 0, 0, 0, -0.14, -0.1, 0.62], jaw: [0.1, 0, 0], tuft: [0.3, 0, 0], ...both('arm', [0.3, 0, 0.5]), ...both('fore', [0.2, 0, 0]), ...both('leg', [-0.5, 0, 0.2]), ...both('foot', [0.4, 0, 0]), ...both('ear', [0.7, 0, -0.6]) },
    { at: -0.54, body: [0.2, 0, 0, 0, -0.16, -0.12, 0.56], tuft: [0.45, 0, 0] },
    { at: -0.4, body: [-0.5, 0, 0, 0, 0.55, 0, 1.25], jaw: [0.5, 0, 0], tuft: [-0.5, 0, 0], ...both('arm', [-1.9, 0, 0.5]), ...both('fore', [-0.4, 0, 0]), ...both('leg', [0.9, 0, 0]), ...both('foot', [0.6, 0, 0]), ...both('ear', [0.2, 0, 0.3]) },
    { at: -0.2, body: [0.1, 0, 0, 0, 0.95, 0, 0.95], jaw: [0.8, 0, 0], tuft: [-0.2, 0, 0], ...both('arm', [-2.1, 0, 0.9]), ...both('fore', [-0.8, 0, 0]), ...both('leg', [-0.4, 0, 0.35]), ...both('foot', [0.2, 0, 0]) },
    { at: 0, body: [0.3, 0, 0, 0, -0.12, 0.08, 0.6], jaw: [0.05, 0, 0], tuft: [0.6, 0, 0], ...both('arm', [-0.4, 0, 0.7]), ...both('fore', [0.3, 0, 0.2]), ...both('leg', [-0.4, 0, 0.35]), ...both('foot', [0.1, 0, 0]), ...both('ear', [0.5, 0, 0.7]) },
    { at: 0.35, body: [0.05, 0.1, 0.06, 0, 0.03, 0, 1.12], jaw: [0.3, 0, 0], tuft: [-0.3, 0, 0], ...both('arm', [-0.1, 0, 0.3]), ...both('fore', [0, 0, 0]), ...both('leg', [0, 0, 0.1]), ...both('ear', [0.1, 0, -0.3]) },
    { at: 1, body: [0.06, 0.04, 0.02], jaw: [0.05, 0, 0], tuft: [0, 0, 0], ...both('arm', [0.05, 0, 0.05]), ...both('fore', [-0.1, 0, 0]), ...both('leg', [0, 0, 0]), ...both('foot', [0, 0, 0]), ...both('ear', [0, 0, 0]) },
  ] },
  // flies back, swells and sags: then an effect scatters it
  death: { fade: 0.05, keys: [
    { at: -1, body: [-0.3, 0, 0, 0, 0.05, -0.05, 1.05], jaw: [0.5, 0, 0], ...both('arm', [-1.2, 0, 0.8]), ...both('leg', [-0.4, 0, 0.3]) },
    { at: -0.4, body: [-0.75, 0.2, 0.15, 0, 0.16, -0.22, 1.12], jaw: [0.7, 0, 0], tuft: [-0.5, 0, 0], ...both('arm', [-1.9, 0, 0.9]), ...both('fore', [-0.5, 0, 0]), ...both('leg', [-0.9, 0, 0.35]), ...both('foot', [-0.3, 0, 0]), ...both('ear', [0.4, 0, 0.5]) },
    { at: 0, body: [-1.35, 0.25, 0.25, 0, 0.12, -0.42, 0.82], jaw: [0.45, 0, 0], ...both('arm', [-1.5, 0, 1.2]), ...both('leg', [-0.6, 0, 0.45]) },
    { at: 0.35, body: [-1.45, 0.25, 0.22, 0, 0.13, -0.44, 0.95], jaw: [0.3, 0, 0] },
    { at: 1, body: [-1.5, 0.25, 0.22, 0, 0.08, -0.44, 0.7], jaw: [0.2, 0, 0], ...both('arm', [-1.3, 0, 1.35]), ...both('fore', [-0.2, 0, 0]), ...both('leg', [-0.35, 0, 0.5]) },
  ] },
};
/** Soles: running, hind stand at cycle start, front at end, otherwise all just not below ground. */
const SOLE = [[0.19, 0, 0.05], [0.25, 0.01, 0.22], [0.16, 0.01, -0.07], [0.3, 0.01, 0.17], [0.09, 0.01, 0]], PALM = [[0.46, 0.22, 0.33], [0.45, 0.19, 0.42], [0.57, 0.19, 0.39], [0.44, 0.2, 0.25], [0.52, 0.26, 0.22], [0.42, 0.34, 0.1]];
const side = (at: readonly number[][], s: number): Paw['at'] => at.map((p) => [p[0] * s, p[1], p[2]]);
export const PAWS: readonly Paw[] = [['L', 1], ['R', -1]].flatMap(([n, s]) => [{ bone: `foot.${n}`, at: side(SOLE, +s), on: [-0.06, 0.18] as const }, { bone: `fore.${n}`, at: side(PALM, +s), on: [0.74, 0.94] as const }]);
/** bones are taken from the finished model. */
export const rustleKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), RUSTLE, { stride: 1.15, breath: 1.7, paws: PAWS });
