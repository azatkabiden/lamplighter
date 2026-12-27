// Bellringer: door in front, bell askew. Rings thrice, with the clapper on his own head, each hit staggers him.
import { mobKind, type Bend, type ClipKey, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, paws, type Clips } from '../common/moves.ts';

const REST = calm('body', 'chest', 'head', 'jaw', 'bell', 'door', 'clap', 'arm*', 'fore*', 'leg*', 'foot*');
/** Clapper drawn from the bell and on the bell. */
const OUT: Record<string, Bend> = { 'arm.R': [-1.5, 0, -0.95], 'fore.R': [-0.5, 0, 0.2], clap: [0, 0, 0.35] }, IN: Record<string, Bend> = { 'arm.R': [-1.75, 0, -0.3], 'fore.R': [-0.5, 0, 0.75], clap: [-0.1, 0, -0.5] };
/** Bell hit at moment at: head goes left, bell trembles. */
const ring = (at: number): ClipKey[] => [
  { at, ...IN, chest: [0.05, 0.05, 0.1], head: [0.1, 0, 0.22], jaw: [0.7, 0, 0], bell: [0, 0, 0.2, 0, 0, 0, 0.94] },
  { at: at + 0.06, bell: [0.04, 0, -0.14, 0, 0.03, 0, 1.06], head: [0.05, 0, 0.12] },
  { at: at + 0.13, bell: [-0.03, 0, 0.09], chest: [0, 0, 0.04], jaw: [0.35, 0, 0], ...OUT },
];
export const BELLRINGER: Clips = {
  idle: { loop: true, keys: [
    { at: 0, ...REST, body: [0.02, 0.02, 0.01], bell: [0, 0, 0] },
    { at: 0.28, body: [-0.02, 0, 0, 0, 0.02, 0, 1.015], chest: [-0.03, 0, 0, 0, 0.02, 0, 1.02], head: [0, 0.14, 0.05], jaw: [0.14, 0, 0], bell: [0.02, 0, 0.05], door: [-0.02, 0, 0, 0, 0.02, 0], ...both('arm', [-0.05, 0, 0.03]), clap: [0.1, 0, 0.1] },
    { at: 0.55, body: [0.02, -0.02, -0.01], chest: [0.02, 0, 0], head: [0.05, -0.05, 0], jaw: [0.03, 0, 0], bell: [0, 0, -0.03], door: [0, 0, 0], ...both('arm', [0, 0, 0]), clap: [0, 0, 0] },
    // fixes the slipping bell with a nod
    { at: 0.76, head: [0.16, -0.1, -0.05], bell: [0.1, 0, -0.02], body: [-0.01, 0, 0, 0, 0.015, 0, 1.01] },
    { at: 0.84, head: [-0.1, -0.05, 0], bell: [-0.08, 0, 0], jaw: [0.2, 0, 0] },
  ] },
  run: { loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]): ClipKey[] => {
    const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'];
    return [
      { at, body: [0.1, 0.08 * k, -0.05 * k, 0, -0.05, 0, 0.98], chest: [0.05, -0.06 * k, 0], head: [-0.02, 0, 0.06 * k], jaw: [0.05, 0, 0], bell: [0.05, 0, 0.12 * k], door: [-0.06, 0, 0.03 * k, 0, -0.01, 0.02], [`leg.${A}`]: [-0.5, 0, 0], [`foot.${A}`]: [0.2, 0, 0], [`leg.${B}`]: [0.45, 0, 0], [`foot.${B}`]: [0.35, 0, 0], 'arm.R': [0.25 * k, 0, 0], 'fore.R': [-0.15, 0, 0], clap: [0.15 * k, 0, 0], 'arm.L': [-0.1, 0, 0] },
      { at: at + 0.25, body: [0.07, 0, 0.1 * k, 0.03 * k, 0.03, 0, 1.02], chest: [0.02, 0, 0], head: [0.05, 0, -0.05 * k], jaw: [0.15, 0, 0], bell: [-0.06, 0, -0.1 * k], door: [-0.1, 0, 0, 0, 0.06, 0.02], [`leg.${A}`]: [0, 0, 0], [`foot.${A}`]: [0, 0, 0], [`leg.${B}`]: [-0.1, 0, 0, 0, 0.09, 0], [`foot.${B}`]: [0.3, 0, 0], 'arm.R': [0, 0, -0.08], clap: [0, 0, 0] },
    ];
  }) },
  // stunned by his own ringing: door slid away, open from the front
  stun: { loop: true, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * 6.2832), c = Math.cos(at * 6.2832); return { at, body: [0.06 * c, 0.05 * s, 0.1 * s, 0.05 * s, -0.1, 0], chest: [0.1, 0, 0.06 * s], head: [0.16 + 0.1 * s, 0.15 * c, 0.2 * c], jaw: [0.5, 0, 0], bell: [0.1 * c, 0.3 * s, 0.16 * s], door: [0.2, 0.6, 0.3, 0.5, -0.12, -0.2], 'arm.L': [0.2, 0, 0.35], 'arm.R': [0.3, 0, -0.1], 'fore.R': [0.3, 0, 0], clap: [0.5, 0, 0], ...both('leg', [0, 0, 0.12]) }; }) },
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.05, 0, 0, 0, -0.4, 0, i ? 1.02 : 0.97], chest: [0.2, 0, 0], head: [0.3, 0, 0.05, 0, -0.12, 0], jaw: [i ? 0.2 : 0.03, 0, 0], bell: [0.12, 0, i ? 0.06 : 0.02, 0, -0.12, 0.04], door: [-0.1, 0, 0, 0, 0.12, 0.05], 'arm.L': [-0.3, 0, 0], 'arm.R': [-0.2, 0, -0.1], 'fore.R': [0.2, 0, 0], clap: [0.8, 0, 0], ...both('leg', [-0.8, 0, 0.3]) })) },
  spawn: { fade: 0.01, keys: [{ at: -1, body: [0.2, 0, 0, 0, -2.3, 0, 0.8], bell: [0.1, 0, 0] }, { at: -0.1, ...OUT, body: [-0.1, 0, 0, 0, 0.12, 0, 1.06], jaw: [0.7, 0, 0], bell: [-0.1, 0, 0.1] }, { at: 1, ...REST }] },
  'shieldbearer.push': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.5, body: [-0.12, 0.2, 0, 0, -0.05, -0.18], chest: [-0.12, 0.2, 0], head: [0.1, -0.3, 0], jaw: [0.35, 0, 0], bell: [0.08, 0, 0], door: [-0.15, 0, -0.06, -0.1, 0.12, -0.12], 'arm.L': [0.35, 0, 0.1], 'fore.L': [-0.5, 0, 0], 'arm.R': [0.3, 0, -0.2], 'leg.L': [-0.3, 0, 0.05], 'leg.R': [0.35, 0, 0] },
    { at: -0.14, body: [-0.16, 0.28, 0, 0, -0.08, -0.26, 0.96], chest: [-0.16, 0.28, 0], head: [0.1, -0.4, 0], jaw: [0.5, 0, 0], door: [-0.22, 0, -0.08, -0.12, 0.2, -0.16] },
    { at: 0, body: [0.2, -0.05, 0, 0, -0.06, 0.34], chest: [0.18, -0.12, 0], head: [-0.25, 0.15, 0], jaw: [0.15, 0, 0], bell: [-0.14, 0, 0], door: [-0.3, 0, 0, -0.1, 0.1, 0.42], 'arm.L': [-0.75, 0, -0.1], 'fore.L': [-0.2, 0, 0], 'arm.R': [0.5, 0, -0.2], 'leg.L': [-0.55, 0, 0], 'leg.R': [0.5, 0, 0], 'foot.R': [0.4, 0, 0] },
    { at: 0.35, body: [0.12, 0, 0, 0, -0.06, 0.2], chest: [0.1, 0, 0], head: [-0.1, 0, 0], bell: [0.06, 0, 0], door: [-0.15, 0, 0, -0.05, 0.03, 0.2] },
    { at: 1, ...REST },
  ] },
  // clapper draws an arc before the door
  'guard.swing': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.45, body: [-0.05, -0.25, 0.04, 0, 0, -0.08], chest: [-0.12, -0.4, -0.08], head: [0, 0.4, 0], jaw: [0.4, 0, 0], bell: [0, 0, -0.08], door: [0, -0.1, 0, 0, 0, -0.1], 'arm.R': [-0.9, 0, -1.0], 'fore.R': [-0.4, 0, -0.1], clap: [-0.2, 0, 0.3] },
    { at: -0.14, body: [-0.07, -0.32, 0.05, 0, 0, -0.12], chest: [-0.15, -0.52, -0.1], head: [0, 0.5, 0], jaw: [0.6, 0, 0], 'arm.R': [-1.1, 0, -1.2], 'fore.R': [-0.5, 0, -0.1], clap: [-0.3, 0, 0.4] },
    { at: 0, body: [0.08, 0.15, 0, 0, -0.06, 0.14], chest: [0.12, 0.28, 0.05], head: [-0.05, -0.2, 0], jaw: [0.2, 0, 0], bell: [0, 0, 0.12], door: [0, 0.5, 0, 0.25, 0, -0.2], 'arm.R': [-0.5, 0.35, 0], 'fore.R': [-0.1, 0, 0.1], clap: [1.0, 0, 0] },
    { at: 0.25, body: [0.08, 0.24, 0, 0, -0.07, 0.14], chest: [0.12, 0.48, 0.05], 'arm.R': [-0.35, 0.6, 0.3], clap: [1.1, 0, 0] },
    { at: 1, ...REST },
  ] },
  'bellringer.bell': { fade: 0.12, keys: [
    { at: -1, ...REST },
    { at: -0.55, ...OUT, body: [-0.04, 0, -0.04, 0, 0.02, 0, 1.02], chest: [-0.08, -0.1, -0.1], head: [0, 0.05, -0.1], jaw: [0.3, 0, 0], door: [0, 0.2, 0, 0.1, 0, 0] },
    { at: -0.14, 'arm.R': [-1.5, 0, -1.25], 'fore.R': [-0.4, 0, 0], clap: [0, 0, 0.6], body: [-0.05, 0, -0.06, 0, 0.04, 0, 1.03], chest: [-0.1, -0.14, -0.14], head: [0, 0.05, -0.16], jaw: [0.55, 0, 0] },
    // three rings go out at contact, and 0.425 and 0.85 into the tail
    ...ring(0), { at: 0.32, 'arm.R': [-1.5, 0, -1.2], 'fore.R': [-0.4, 0, 0], clap: [0, 0, 0.6], head: [0, 0, -0.14], chest: [-0.08, -0.1, -0.12] },
    ...ring(0.425), { at: 0.75, 'arm.R': [-1.5, 0, -1.2], 'fore.R': [-0.4, 0, 0], clap: [0, 0, 0.6], head: [0, 0, -0.14], chest: [-0.08, -0.1, -0.12] },
    ...ring(0.85), { at: 1, ...REST },
  ] },
  // drops the door, sits and topples, bell covers him with a boom
  death: { fade: 0.08, keys: [
    { at: -1, body: [-0.1, 0, 0, 0, 0.03, -0.08], head: [-0.3, 0, 0], jaw: [0.8, 0, 0], ...both('arm', [-0.7, 0, 0.6]), clap: [0, 0, 0] },
    { at: -0.35, body: [-0.2, 0.15, 0.1, 0, 0.02, -0.2, 1.04], chest: [-0.15, 0, 0], head: [-0.3, 0.2, 0.2], jaw: [0.9, 0, 0], bell: [-0.25, 0, 0.2, 0, 0.12, 0], door: [0.4, 0.2, 0.2, 0.3, -0.2, 0.2], ...both('arm', [-1.0, 0, 0.9]), clap: [0.6, 0, 0] },
    { at: 0.05, body: [-0.05, 0.1, 0, 0, -0.5, -0.1, 0.94], chest: [0.15, 0, 0], head: [0.2, 0, -0.1, 0, -0.1, 0], jaw: [0.5, 0, 0], bell: [0.1, 0.3, -0.1, 0, 0.05, 0.05], door: [1.3, 0.2, 0.1, 0.35, -0.75, 0.6], ...both('arm', [0.1, 0, 0.6]), clap: [1.2, 0, 0], ...both('leg', [-1.2, 0, 0.35]) },
    { at: 0.4, body: [0, 0.1, 0, 0, -0.62, -0.1, 0.8], chest: [0.3, 0, 0, 0, -0.15, 0], head: [0.3, 0, 0, 0, -0.35, 0], jaw: [0.1, 0, 0], bell: [0.02, 0.5, 0.05, 0, -0.45, 0.1], door: [1.4, 0.2, 0.1, 0.35, -0.5, 0.7] },
    { at: 1, body: [0, 0.1, 0, 0, -0.68, -0.1, 0.72], bell: [-0.02, 0.55, -0.04, 0, -0.5, 0.1] },
  ] },
};
const FOOT: [number, number, number][] = [[0.44, 0, 0.08], [0.5, 0.01, 0.38], [0.4, 0.01, -0.24]];
export const bellringerKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), BELLRINGER, { stride: 1.8, breath: 2.8, flinch: 'chest', paws: paws('foot', FOOT, [-0.06, 0.36], [0.44, 0.86]) });
