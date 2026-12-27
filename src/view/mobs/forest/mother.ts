// Spore Mother: shuffles on roots, sacs sway. Releases a cloud from the belly, flings a spore ring off six sacs with a swing of the cap.
import { mobKind, type Bend, type ClipKey, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, type Clips } from '../common/moves.ts';

const REST = calm('body', 'belly', 'cap', 'jaw', 'arm*', 'fore*', 'leg*', 'hind*', 'sac0*', 'sac1*', 'sac2*');
/** All six sacs: sway back and sideways, growth. */
const sacs = (pitch: number, roll: number, grow = 1): Record<string, Bend> => ({ ...both('sac0', [pitch, 0, roll, 0, 0, 0, grow]), ...both('sac1', [pitch * 0.8, 0, roll * 1.2, 0, 0, 0, grow]), ...both('sac2', [pitch * 1.2, 0, roll, 0, 0, 0, grow]) });
export const MOTHER: Clips = {
  idle: { loop: true, keys: [
    { at: 0, ...REST, body: [0, 0.03, 0.01] },
    { at: 0.3, body: [-0.02, 0, 0, 0, 0.02, 0, 1.015], belly: [0, 0, 0, 0, 0.02, 0.02, 0.92], cap: [-0.03, 0.02, 0.02, 0, 0.03, 0, 0.98], jaw: [0.14, 0, 0], ...sacs(0.08, 0.06), ...both('arm', [-0.08, 0, 0.1]), ...both('fore', [-0.12, 0, 0]) },
    { at: 0.55, body: [0.02, -0.03, -0.01], belly: [0, 0, 0, 0, 0, 0, 1.01], cap: [0.02, 0, -0.02, 0, 0, 0, 1.01], jaw: [0.03, 0, 0], ...sacs(-0.06, -0.04), ...both('arm', [0.04, 0, 0]), ...both('fore', [0, 0, 0]) },
    { at: 0.8, body: [-0.02, 0, 0, 0, 0.02, 0, 1.015], belly: [0, 0, 0, 0, 0.02, 0.02, 0.93], cap: [-0.03, -0.02, 0, 0, 0.025, 0, 0.985], jaw: [0.1, 0, 0], ...sacs(0.06, 0.05) },
  ] },
  // roots step crosswise, cap lags behind
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]): ClipKey[] => {
    const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'], up: Bend = [0.1, 0, 0, 0, 0.16, 0];
    return [
      { at, body: [0.05, 0.08 * k, 0.05 * k, 0.05 * k, -0.04, 0, 0.98], belly: [0, 0, 0, 0, 0, 0, 0.95], cap: [-0.06, -0.05 * k, -0.08 * k], ...sacs(-0.16, 0.1 * k), [`leg.${A}`]: [0, 0.32 * k, 0], [`hind.${B}`]: [0, -0.32 * k, 0], [`leg.${B}`]: [0, 0.3 * k, 0], [`hind.${A}`]: [0, -0.3 * k, 0], [`arm.${A}`]: [0.2, 0, 0.06 * k], [`arm.${B}`]: [-0.35, 0, -0.06 * k], jaw: [0.06, 0, 0] },
      { at: at + 0.25, body: [0.02, 0, 0.03 * k, 0.03 * k, 0.04, 0, 1.02], belly: [0, 0, 0, 0, 0, 0, 1.05], cap: [0.05, 0, 0.05 * k, 0, 0.03, 0], ...sacs(0.16, -0.08 * k), [`leg.${B}`]: up, [`hind.${A}`]: up, [`leg.${A}`]: [0, 0, 0], [`hind.${B}`]: [0, 0, 0], [`arm.${A}`]: [-0.05, 0, 0.06 * k], [`arm.${B}`]: [-0.05, 0, -0.06 * k], jaw: [0.14, 0, 0] },
    ];
  }) },
  stun: { loop: true, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * 6.2832), c = Math.cos(at * 6.2832); return { at, body: [0.05 * c, 0, 0.07 * s, 0.05 * s, -0.08, 0, 0.96], cap: [0.14 * c, 0, 0.16 * s], jaw: [0.4, 0, 0], ...sacs(0.25 * c, 0.2 * s), ...both('arm', [0.2, 0, 0.3]), ...both('fore', [0.15, 0, 0]) }; }) },
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.05, 0, 0, 0, -0.16, 0, 0.96], belly: [0, 0, 0, 0, 0, 0, i ? 0.92 : 1], cap: [0.16, 0, 0, 0, -0.22, 0.06, i ? 1.02 : 0.98], jaw: [i ? 0.12 : 0, 0, 0], ...sacs(i ? 0.06 : -0.04, 0.05), ...both('arm', [0.4, 0, -0.1]), ...both('fore', [-0.4, 0, -0.2]) })) },
  spawn: { fade: 0.01, keys: [{ at: -1, body: [0, 0.6, 0, 0, -1.6, 0, 0.7], cap: [0.2, 0, 0, 0, -0.3, 0, 0.8] }, { at: -0.05, body: [-0.06, 0, 0, 0, 0.12, 0, 1.1], cap: [-0.1, 0, 0, 0, 0.14, 0, 1.08], jaw: [0.7, 0, 0], ...both('arm', [-1, 0, 0.5]), ...sacs(0.4, 0.3) }, { at: 1, ...REST }] },
  'sporeling.cloud': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.7, body: [-0.05, 0, 0, 0, -0.06, 0, 0.97], belly: [0, 0, 0, 0, 0, 0.05, 0.86], cap: [-0.1, 0, 0, 0, 0.04, 0], jaw: [-0.02, 0, 0], ...both('arm', [-0.3, 0, 0.35]) },
    ...[-0.5, -0.38, -0.27, -0.17, -0.09].map((at, i) => ({ at, body: [-0.08, 0, (i % 2 ? 1 : -1) * 0.025, 0, 0, 0, 0.97] as const, belly: [0, 0, 0, 0, 0.04, 0.1, 0.8 - 0.065 * i] as const, cap: [-0.12, 0, (i % 2 ? 1 : -1) * 0.03, 0, 0.06 + 0.02 * i, 0, 1] as const, ...sacs(i % 2 ? 0.1 : -0.1, 0.12), ...both('arm', [-0.55, 0, 0.5 + 0.05 * i]) })),
    { at: 0, body: [0.05, 0, 0, 0, 0.06, 0, 1.06], belly: [0, 0, 0, 0, -0.02, -0.02, 1.22], cap: [0.08, 0, 0, 0, 0.2, 0, 0.94], jaw: [0.8, 0, 0], ...sacs(-0.35, 0.35), ...both('arm', [-0.9, 0, 0.9]) },
    { at: 0.4, body: [0.05, 0, 0, 0, -0.06, 0, 0.95], belly: [0, 0, 0, 0, 0, 0, 1.06], cap: [0.05, 0, 0, 0, -0.05, 0, 1.03], jaw: [0.25, 0, 0], ...sacs(0.2, -0.1), ...both('arm', [0.1, 0, 0.1]) },
    { at: 1, ...REST },
  ] },
  'guard.swing': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.45, body: [-0.06, -0.4, 0.05, 0, 0, -0.05], cap: [-0.05, 0.15, -0.06], jaw: [0.35, 0, 0], 'arm.R': [-0.9, -0.2, -0.85], 'fore.R': [-0.6, 0, -0.1], 'arm.L': [0.2, 0, 0.1], ...sacs(0.15, 0.1) },
    { at: -0.14, body: [-0.08, -0.52, 0.07, 0, 0, -0.08], jaw: [0.5, 0, 0], 'arm.R': [-1.15, -0.25, -1.05], 'fore.R': [-0.8, 0, -0.1] },
    { at: 0, body: [0.1, 0.25, -0.03, 0, -0.04, 0.08], cap: [0.05, -0.2, 0.06], jaw: [0.2, 0, 0], 'arm.R': [-0.75, 0.3, -0.1], 'fore.R': [-0.35, 0.1, 0.1], 'arm.L': [0.3, 0, 0.2], ...sacs(-0.25, -0.3) },
    { at: 0.25, body: [0.08, 0.5, -0.04, 0, -0.05, 0.06], cap: [0.02, -0.1, 0], 'arm.R': [-0.5, 0.6, 0.25], 'fore.R': [-0.15, 0.1, 0.2], ...sacs(-0.1, -0.4) },
    { at: 1, ...REST },
  ] },
  // sacs swell, cap twists and snaps back: spores fly off all round
  'mother.ring': { fade: 0.12, keys: [
    { at: -1, ...REST },
    { at: -0.55, body: [0, -0.2, 0, 0, -0.1, 0, 0.94], cap: [0.06, -0.45, 0, 0, -0.08, 0, 1.04], jaw: [0.1, 0, 0], ...sacs(0.05, -0.12, 0.84), ...both('arm', [0.1, 0, 0.4]), ...both('fore', [-0.5, 0, 0]) },
    { at: -0.14, body: [0, -0.3, 0, 0, -0.18, 0, 0.88], cap: [0.08, -0.75, 0, 0, -0.14, 0, 1.08], ...sacs(0.05, -0.2, 0.7), ...both('arm', [0.2, 0, 0.6]) },
    { at: 0, body: [-0.04, 0.15, 0, 0, 0.1, 0, 1.08], cap: [-0.05, 0.4, 0, 0, 0.18, 0, 0.92], jaw: [0.85, 0, 0], ...sacs(0, 0.95, 1.2), ...both('arm', [-0.8, 0, 1]), ...both('fore', [-0.2, 0, 0.1]) },
    { at: 0.25, body: [0, 0.1, 0, 0, 0.02, 0, 1], cap: [0, 0.6, 0, 0, 0.04, 0, 1], jaw: [0.5, 0, 0], ...sacs(0, 0.5, 1.35), ...both('arm', [-0.4, 0, 0.6]) },
    { at: 0.6, cap: [0.03, 0.1, 0], jaw: [0.15, 0, 0], ...sacs(0.1, -0.1, 1.15) },
    { at: 1, ...REST },
  ] },
  // deflates: belly sagged, cap slid forward
  death: { fade: 0.08, keys: [
    { at: -1, body: [-0.12, 0, 0, 0, 0.05, 0, 1.04], jaw: [0.9, 0, 0], cap: [-0.2, 0, 0, 0, 0.1, 0], ...both('arm', [-0.9, 0, 0.9]), ...sacs(0.4, 0.4) },
    { at: -0.2, body: [0.05, 0, 0.1, 0, 0, 0, 1], belly: [0, 0, 0, 0, 0, 0.1, 0.74], cap: [-0.1, 0.2, 0.12, 0, 0.12, 0], ...sacs(-0.2, 0.5, 0.75) },
    { at: 0.1, belly: [0, 0, 0, 0, -0.1, 0, 1.15], body: [0.08, 0, 0.05, 0, -0.12, 0, 0.8], cap: [0.15, 0.2, -0.1, 0, -0.1, 0.05], ...sacs(0.2, 0.1, 1.3) },
    { at: 0.55, body: [0.1, 0, 0.08, 0, -0.35, 0, 0.6], cap: [0.42, 0.2, 0.12, 0, -0.3, 0.2, 1], jaw: [0.5, 0, 0], ...both('arm', [0.3, 0, 0.8]), ...both('fore', [0.3, 0, 0.3]) },
    { at: 1, body: [0.1, 0, 0.08, 0, -0.42, 0, 0.5], cap: [0.5, 0.2, 0.14, 0, -0.34, 0.24, 0.94], jaw: [0.3, 0, 0] },
  ] },
};
export const motherKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), MOTHER, { stride: 1.7, breath: 3.2 });
