// Sporeling: waddles in small steps. Cloud: belly and cap grow ever more, tremble and pop at contact.
import { mobKind, type ClipDef, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, sole, stride, type Clips } from '../common/moves.ts';

const NAMES = ['body', 'belly', 'cap', 'jaw', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], REST = calm('body', 'belly', 'cap', 'jaw', 'arm*', 'fore*', 'leg*', 'foot*'), base = general(NAMES, { low: 0.08, far: 0.4 });
/** Swelling toward contact: k how much the belly gains, tremble faster near the end. Body grows sideways because a lower bone makes it thicker. */
const swell: ClipDef = { fade: 0.08, keys: [
  { at: -1, ...REST },
  { at: -0.7, body: [-0.08, 0, 0, 0, -0.03, 0, 0.94], belly: [0, 0, 0, 0, 0, 0.02, 0.88], cap: [-0.1, 0, 0, 0, 0.03, 0, 1.06], jaw: [0.2, 0, 0], ...both('arm', [-0.3, 0, 0.4]) },
  ...[-0.52, -0.4, -0.29, -0.19, -0.1].map((at, i) => ({ at, body: [-0.12, 0, (i % 2 ? 1 : -1) * (0.05 + i * 0.012), 0, 0.02 * i, 0, 0.94 - 0.015 * i] as const, belly: [0, 0, 0, 0, 0.02, 0.05, 0.8 - 0.075 * i] as const, cap: [-0.16, (i % 2 ? 1 : -1) * 0.08, 0, 0, 0.05 + i * 0.012, 0, i % 2 ? 0.86 : 1.02] as const, jaw: [-0.05, 0, 0] as const, ...both('arm', [-0.5, 0, 0.75 + i * 0.1]), ...both('leg', [0, 0, 0.12]) })),
  { at: 0, body: [0.06, 0, 0, 0, 0.1, 0, 1.22], belly: [0, 0, 0, 0, 0.02, 0, 1.3], cap: [0.1, 0, 0, 0, 0.22, 0, 0.72], jaw: [0.8, 0, 0], ...both('arm', [-1.2, 0, 1.2]), ...both('leg', [0, 0, 0.3]) },
  { at: 0.35, body: [0.1, 0, 0, 0, -0.06, 0, 0.84], belly: [0, 0, 0, 0, 0, 0, 1.12], cap: [0.12, 0, 0, 0, -0.03, 0, 1.12], jaw: [0.3, 0, 0], ...both('arm', [0.1, 0, 0.2]), ...both('leg', [0, 0, 0.1]) },
  { at: 1, ...REST },
] };
export const SPORELING: Clips = {
  ...base,
  sleep: { loop: true, keys: base.sleep.keys.map((k, i) => ({ ...k, cap: [0.3, 0, 0, 0, -0.06, 0.03, i === 1 ? 1.05 : 0.97] })) },
  stun: { loop: true, keys: base.stun.keys.map((k, i) => ({ ...k, cap: [i % 2 ? 0.2 : -0.1, 0, i < 2 ? 0.3 : -0.3] })) },
  death: { ...base.death, keys: base.death.keys.map((k, i) => ({ ...k, belly: [0, 0, 0, 0, 0.02, 0, [1, 0.9, 0.76, 0.62, 0.5][i]], cap: [-0.2 * i, 0, 0.12 * i, 0, 0.03 * i, 0, 1] })) },
  idle: { loop: true, keys: [
    { at: 0, body: [0.02, 0.05, 0.03], belly: [0, 0, 0], cap: [0, 0, 0.03], jaw: [0.05, 0, 0], ...both('arm', [0, 0, 0.05]) },
    { at: 0.3, body: [-0.02, 0, 0, 0, 0.008, 0, 1.02], belly: [0, 0, 0, 0, 0, 0.01, 0.9], cap: [-0.05, 0.05, 0, 0, 0.015, 0, 0.96], jaw: [0.16, 0, 0], ...both('arm', [-0.1, 0, 0.16]) },
    { at: 0.55, body: [0.03, -0.05, -0.03], belly: [0, 0, 0, 0, 0, 0, 1.02], cap: [0.04, 0, -0.03, 0, -0.005, 0, 1.03], jaw: [0.04, 0, 0], ...both('arm', [0, 0, 0.05]) },
    { at: 0.8, body: [-0.01, 0, 0, 0, 0.008, 0, 1.02], belly: [0, 0, 0, 0, 0, 0.01, 0.92], cap: [-0.05, -0.05, 0, 0, 0.012, 0, 0.97] },
  ] },
  run: { loop: true, keys: stride({ swing: 0.8, lift: 0.06, lean: 0.16, roll: 0.2, arm: 0.6 }).map((k, i) => ({ ...k, belly: [0, 0, 0, 0, 0, 0, i % 2 ? 1.08 : 0.88], cap: [i % 2 ? -0.12 : 0.1, 0, i < 2 ? -0.12 : 0.12, 0, i % 2 ? 0.05 : -0.02, 0, i % 2 ? 1.05 : 0.94], jaw: [i % 2 ? 0.25 : 0.05, 0, 0] })) },
  'sporeling.cloud': swell,
};
export const sporelingKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), SPORELING, { stride: 0.85, breath: 1.6, paws: paws('foot', sole(0.18, 0.02), [-0.06, 0.34], [0.44, 0.84]) });
