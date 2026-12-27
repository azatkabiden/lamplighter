// Two-handed maul hits: shared by Stonemason and Overseer. The maul is bone maul, fists sit on the shaft and follow it themselves.
import type { Bend } from '../../anim/clips.ts';
import { both, calm, type Clips } from '../common/moves.ts';

/** up: z rotation that stands the shaft head up (depends on how the maul lies at rest). rise: how far fists go above the head, m. */
export type Haft = { up: number; rise: number; rest: Record<string, Bend> };
/** Maul stands vertical, tilted forward by tilt: −0.7 behind, 2 near the ground in front. */
export const over = (h: Haft, tilt: number, y: number, z: number): Record<string, Bend> => ({ maul: [tilt, 0, h.up, 0, y, z] });
/** Maul lies in the air, head turned from the right side (0) through front (1.57) to the left. */
export const flat = (h: Haft, turn: number, y: number, z: number): Record<string, Bend> => ({ maul: [0.1, turn, h.up + 1.57, 0, y, z] });

export const strikes = (h: Haft): Clips => ({
  // all weight on back leg, maul hangs long overhead, falls instantly
  'stonemason.slam': { fade: 0.1, keys: [
    { at: -1, ...h.rest },
    { at: -0.72, body: [0.04, -0.12, 0, 0, -0.08, 0], chest: [0.1, -0.2, 0], head: [-0.05, 0.2, 0], jaw: [0.2, 0, 0], maul: [0, -0.3, -0.5, -0.1, 0.2, 0.05], ...both('arm', [-0.2, 0, 0.05]) },
    { at: -0.46, body: [-0.1, 0, 0, 0, 0, -0.1], chest: [-0.12, 0, 0], head: [0.05, 0, 0], jaw: [0.35, 0, 0], ...over(h, 0.1, h.rise * 0.7, -0.1), ...both('arm', [-1.4, 0, 0.1]), 'leg.L': [-0.3, 0, 0.05], 'leg.R': [0.25, 0, 0] },
    { at: -0.12, body: [-0.18, 0, 0, 0, 0.04, -0.16, 1.03], chest: [-0.24, 0, 0], head: [0.12, 0, 0], jaw: [0.65, 0, 0], ...over(h, -0.65, h.rise, -0.4), ...both('arm', [-2, 0, 0.15]), ...both('fore', [-0.3, 0, 0]) },
    { at: 0, body: [0.2, 0, 0, 0, -0.16, 0.18, 0.95], chest: [0.3, 0, 0], head: [-0.3, 0, 0], jaw: [0.15, 0, 0], ...over(h, 1.36, 0.2, 0.12), ...both('arm', [-0.75, 0, -0.1]), ...both('fore', [-0.1, 0, 0]), 'leg.L': [-0.45, 0, 0.05], 'leg.R': [0.35, 0, 0], 'foot.R': [0.3, 0, 0] },
    { at: 0.07, body: [0.18, 0, 0, 0, -0.12, 0.17, 0.98], ...over(h, 1.28, 0.22, 0.12) },
    { at: 0.45, body: [0.19, 0, 0, 0, -0.16, 0.15], chest: [0.28, 0, 0], head: [-0.2, 0.1, 0], jaw: [0.35, 0, 0], ...over(h, 1.36, 0.2, 0.12) },
    { at: 0.72, body: [0.08, -0.05, 0, 0, -0.06, 0.04], chest: [0.1, -0.08, 0], ...flat(h, 0.7, 0, 0.05), ...both('arm', [-0.25, 0, 0]), 'leg.L': [-0.1, 0, 0], 'leg.R': [0.1, 0, 0], 'foot.R': [0, 0, 0] },
    { at: 1, ...h.rest },
  ] },
  'guard.swing': { fade: 0.1, keys: [
    { at: -1, ...h.rest },
    { at: -0.45, body: [-0.03, -0.25, 0.03, 0, -0.03, -0.08], chest: [-0.05, -0.45, -0.05], head: [0, 0.45, 0], jaw: [0.35, 0, 0], ...flat(h, -0.35, 0.3, -0.1), ...both('arm', [-0.4, 0, 0]), 'leg.L': [-0.25, 0, 0.05], 'leg.R': [0.2, 0, 0] },
    { at: -0.14, body: [-0.04, -0.34, 0.04, 0, -0.05, -0.12], chest: [-0.06, -0.58, -0.06], head: [0, 0.6, 0], jaw: [0.55, 0, 0], ...flat(h, -0.6, 0.36, -0.15) },
    { at: 0, body: [0.08, 0.14, 0, 0, -0.08, 0.12], chest: [0.14, 0.25, 0.03], head: [-0.05, -0.25, 0], jaw: [0.2, 0, 0], ...flat(h, 1.35, 0.1, 0.05), ...both('arm', [-0.6, 0, -0.05]), 'leg.L': [-0.3, 0, 0], 'leg.R': [0.3, 0, 0] },
    { at: 0.22, body: [0.08, 0.26, 0, 0, -0.08, 0.12], chest: [0.14, 0.5, 0.04], head: [0, -0.4, 0], ...flat(h, 2.0, 0.1, 0) },
    { at: 0.6, body: [0.03, 0.1, 0, 0, -0.03, 0.04], chest: [0.05, 0.15, 0], head: [0, -0.1, 0], ...flat(h, 1.0, 0.02, 0), ...both('arm', [-0.2, 0, 0]), 'leg.L': [0, 0, 0], 'leg.R': [0, 0, 0] },
    { at: 1, ...h.rest },
  ] },
});
/** Shared bones of bipeds with a maul. */
export const MAUL_REST = calm('body', 'chest', 'head', 'jaw', 'maul', 'gripL', 'gripR', 'arm*', 'fore*', 'leg*', 'foot*');
/** Heavy step: torso rolls, maul drags by the leg. extra: what else dangles. */
export const trudge = (extra: (k: number, up: boolean) => Record<string, Bend>): Clips['run'] => ({ loop: true, keys: ([[0, 1], [0.5, -1]] as const).flatMap(([at, k]) => {
  const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'];
  return [
    { at, body: [0.12, 0.1 * k, -0.05 * k, 0, -0.06, 0, 0.98] as Bend, chest: [0.08, -0.12 * k, 0] as Bend, head: [-0.12, 0.05 * k, 0.04 * k] as Bend, jaw: [0.06, 0, 0] as Bend, maul: [0.05, 0.08 * k, -0.12, 0, 0.1, 0.02] as Bend, ...both('arm', [-0.05, 0, 0.02]), [`leg.${A}`]: [-0.5, 0, 0] as Bend, [`foot.${A}`]: [0.2, 0, 0] as Bend, [`leg.${B}`]: [0.45, 0, 0] as Bend, [`foot.${B}`]: [0.35, 0, 0] as Bend, ...extra(k, false) },
    { at: at + 0.25, body: [0.08, 0, 0.1 * k, 0.03 * k, 0.03, 0, 1.02] as Bend, chest: [0.04, 0, 0] as Bend, head: [-0.06, 0, -0.05 * k] as Bend, jaw: [0.18, 0, 0] as Bend, maul: [-0.03, 0, -0.18, 0, 0.16, 0] as Bend, ...both('arm', [-0.1, 0, 0.05]), [`leg.${A}`]: [0, 0, 0] as Bend, [`foot.${A}`]: [0, 0, 0] as Bend, [`leg.${B}`]: [-0.1, 0, 0, 0, 0.09, 0] as Bend, [`foot.${B}`]: [0.3, 0, 0] as Bend, ...extra(k, true) },
  ];
}) });
/** Sleep kneeling, stun, spawn and death: the maul is always with it. low: how far it sinks, m. */
export const heavy = (rest: Record<string, Bend>, low: number, extra: Record<string, Bend> = {}): Clips => ({
  stun: { loop: true, keys: [0, 0.25, 0.5, 0.75].map((at) => { const s = Math.sin(at * 6.2832), c = Math.cos(at * 6.2832); return { at, body: [0.08 * c, 0.05 * s, 0.1 * s, 0.05 * s, -0.1, 0], chest: [0.14, 0, 0.08 * s], head: [0.2 + 0.1 * s, 0.2 * c, 0.24 * c], jaw: [0.5, 0, 0], maul: [0.05, 0, 0.12 + 0.05 * s, 0, -0.08, 0], ...both('arm', [0.05, 0, 0.05]), ...both('leg', [0, 0, 0.12]) }; }) },
  // sleeps sitting, leaning on the shaft
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.05, 0, 0, 0, -low, 0, i ? 1.02 : 0.97], chest: [0.22, 0, 0], head: [0.36, 0.05, 0.12, 0, -0.06, 0], jaw: [i ? 0.22 : 0.03, 0, 0], maul: [-0.2, 0, 0.3, 0, 0.1, 0.05], ...both('arm', [-0.1, 0, 0]), ...both('leg', [-0.9, 0, 0.3]) })) },
  spawn: { fade: 0.01, keys: [{ at: -1, body: [0.3, 0, 0, 0, -2, 0, 0.8] }, { at: -0.1, body: [-0.12, 0, 0, 0, 0.12, 0, 1.06], chest: [-0.15, 0, 0], head: [-0.1, 0, 0], jaw: [0.7, 0, 0], maul: [0, 0, -0.6, 0, 0.4, 0], ...both('arm', [-0.5, 0, 0.1]) }, { at: 1, ...rest }] },
  // maul falls, itself sits and topples onto its back
  death: { fade: 0.08, keys: [
    { at: -1, body: [-0.12, 0, 0, 0, 0.03, -0.08], chest: [-0.15, 0, 0], head: [-0.35, 0, 0], jaw: [0.8, 0, 0], maul: [0, 0, -0.4, 0, 0.3, 0.05] },
    { at: -0.3, body: [-0.25, 0.15, 0.1, 0, 0.02, -0.25, 1.03], chest: [-0.2, 0, 0], head: [-0.4, 0.2, 0.2], jaw: [0.95, 0, 0], maul: [0.4, 0.3, -0.7, 0, 0.35, 0.1], ...both('arm', [-0.7, 0, 0.3]), ...both('leg', [-0.3, 0, 0.1]), ...extra },
    { at: 0.1, body: [-0.75, 0.12, 0.05, 0, -low * 0.9, -0.55, 0.96], chest: [-0.1, 0, 0], head: [0.1, 0.1, 0.1], jaw: [0.5, 0, 0], maul: [0.7, 0.2, 0.25, 0.1, -0.05, 0.1], ...both('arm', [-0.3, 0, 0.3]), ...both('leg', [-0.8, 0, 0.3]) },
    { at: 0.42, body: [-1.3, 0.1, 0.05, 0, -low * 0.75, -0.9, 0.93], chest: [-0.15, 0, 0], head: [0.05, 0.25, 0.2], jaw: [0.35, 0, 0], ...both('leg', [-0.5, 0, 0.35]) },
    { at: 1, body: [-1.38, 0.1, 0.05, 0, -low * 0.8, -0.92, 0.84], head: [0.12, 0.3, 0.25], jaw: [0.2, 0, 0], ...both('leg', [-0.35, 0, 0.4]) },
  ] },
});
