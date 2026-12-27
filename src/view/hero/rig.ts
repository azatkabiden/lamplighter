// Hero skeleton: one for all armor and weapon kinds. Rest pose: arms spread and bent, all bone rotations zero.
// Must not change: models, solved arms and tests are built on these positions.
type P3 = [number, number, number];
export type Bone = { name: string; parent: number; at: P3 };

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mad = (a: P3, b: P3, s: number): P3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: P3): P3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

/** Upper arm and forearm length; from wrist to grip axis: along the hand and from the back side. */
export const ARM = { upper: 0.29, fore: 0.24, palm: 0.215, back: 0.075 };
/** Grip thickness (radius) at the hold. One for all items: the fist is sculpted for it. */
export const GRIP_R = 0.041;
/** Fist half-width along the grip. */
export const FIST = 0.13;

// Rest left arm. The right one mirrors it.
const S: P3 = [0.225, 1.075, 0], U = norm([0.66, -0.74, 0.1]), F = norm([0.42, -0.52, 0.74]);
const E = mad(S, U, ARM.upper), W = mad(E, F, ARM.fore);
// Grip axis across the forearm, thumb up and in
const Y = norm(mad([-0.25, 0.9, 0.3], F, -(F[0] * -0.25 + F[1] * 0.9 + F[2] * 0.3))), Z = cross(F, Y);
const hand = (x: number, y: number, z: number): P3 => mad(mad(mad(mad(mad(W, F, ARM.palm), Z, ARM.back), F, x), Y, y), Z, z);
/** Left arm at rest: shoulder, elbow, wrist, grip center and hand axes (X to fingers, Y along grip to thumb, Z out of palm). */
export const REST = { shoulder: S, elbow: E, wrist: W, grip: hand(0, 0, 0), u: U, f: F, X: F, Y, Z };
export const HIP: P3 = [0.1, 0.62, 0], KNEE: P3 = [0.125, 0.36, 0.075], ANKLE: P3 = [0.13, 0.13, 0];
/** Foot yaw at rest, rad. */
export const TOE = 0.22;
/** Face center. */
export const FACE: P3 = [0, 1.435, 0.035];

const list: [string, string, P3][] = [
  ['hips', '', [0, 0.64, 0]], ['spine', 'hips', [0, 0.76, 0]], ['chest', 'spine', [0, 0.92, 0]], ['head', 'chest', [0, 1.19, 0.01]],
  ['lids', 'head', [0, FACE[1] + 0.052, 0.18]], ['hood1', 'head', [0, 1.68, -0.25]], ['hood2', 'hood1', [0.02, 1.61, -0.42]],
  ['scarf1', 'chest', [0.13, 1.13, 0.27]], ['scarf2', 'scarf1', [0.165, 0.95, 0.285]], ['scarfB', 'chest', [0.085, 1.12, 0.27]],
  ['cloak1', 'chest', [0, 1.1, -0.2]], ['cloak2', 'cloak1', [0, 0.86, -0.28]], ['cloak3', 'cloak2', [0, 0.62, -0.35]], ['cloak4', 'cloak3', [0, 0.4, -0.41]],
  ['bag', 'hips', [0.29, 0.7, 0.03]],
  ...(['L', 'R'] as const).flatMap((s): [string, string, P3][] => {
    const m = (p: P3): P3 => (s === 'L' ? p : [-p[0], p[1], p[2]]), n = (b: string): string => `${b}.${s}`;
    return [
      [n('clav'), 'chest', m([0.08, 1.09, 0])], [n('arm'), n('clav'), m(S)], [n('fore'), n('arm'), m(E)], [n('twist'), n('fore'), m(W)], [n('hand'), n('twist'), m(W)],
      [n('fingers'), n('hand'), m(hand(0.036, 0, -0.07))], [n('tips'), n('fingers'), m(hand(0.079, 0, 0))], [n('thumb'), n('hand'), m(hand(-0.082, 0.052, -0.05))],
      [n('thigh'), 'hips', m(HIP)], [n('shin'), n('thigh'), m(KNEE)], [n('foot'), n('shin'), m(ANKLE)],
    ];
  }),
];
export const BONES: readonly Bone[] = list.map(([name, parent, at]) => ({ name, parent: list.findIndex((b) => b[0] === parent), at }));
/** Bone index by name. */
export const B: Readonly<Record<string, number>> = Object.fromEntries(BONES.map((b, i) => [b.name, i]));
export const relative = (b: Bone): P3 => (b.parent < 0 ? b.at : sub(b.at, BONES[b.parent].at));
