// Snuffer motions. A tired old man with a sharpened hand: at rest leans on the pole, in a hit straight and precise, after it stoops again.
import type { MobKind } from '../../anim/clips.ts';
import type { Bone } from '../../render/model.ts';
import { walk } from '../../camp/acts.ts';
import { puppet, type Act, type Hold, type Key } from '../../camp/puppet.ts';
import { sit } from '../../cinema/acts.ts';

type P3 = readonly [number, number, number];
const h = (at: P3, y: P3, open = 0, elbow?: P3): Hold => ({ at, y, open, elbow });
const bow = (hips: number, spine: number, head: number, yaw = 0, down = 0, fwd = 0) => ({ hips: [hips, yaw * 0.35, 0, 0, -0.02 - down * 0.5, fwd * 0.6], spine: [spine, yaw * 0.3, 0], chest: [spine * 0.6, yaw * 0.35, 0], head: [head - 0.16, -yaw * 0.75, 0] }) as const;
/** Pole by his foot, lantern lowered. */
const ROD = h([0.5, -0.4, 0.4], [0.05, 1, 0.06], 0, [0.8, -0.8, -0.4]), LAMP = h([0.42, -0.72, 0.26], [-1, 0, 0.3], 0, [0.6, -0.8, -0.7]);
/** Pole leveled: stretched forward, elbow out. up: upward tilt. */
const thrust = (x: number, y: number, z: number, up = 0.1): Hold => h([x, y, z], [-0.15, up, 1], 0, [1, 0.1, -0.35]);
/** Raised behind the shoulder. */
const OVER = h([0.45, 0.42, -0.02], [0.35, 0.75, -0.75], 0, [1, 0.2, 0.2]);
const STAND: Key = { at: -1, R: ROD, L: LAMP, FL: [0, 0, 0.04], FR: [0.02, 0, -0.05], lids: 0, mouth: 0, bend: bow(0.05, 0.09, 0.02) };
const key = (at: number, o: Omit<Key, 'at'>): Key => ({ ...o, at }), end = (at = 1): Key => ({ ...STAND, at });
const once = (keys: Key[], fade = 0.1): Act => ({ time: 1, once: true, fade, keys }), loop = (time: number, keys: Key[], fade = 0.25): Act => ({ time, fade, keys });

/** Slanted swing: shoulders carry the pole from one sector edge to the other. k 1 right to left, −1 back. */
const sweep = (k: 1 | -1, deep: number): Act => once([
  STAND,
  key(-0.55, { R: thrust(0.5, -0.16, 0.42, 0.3), L: h([0.5, -0.5, -0.2], [-1, 0, 0.3]), FL: [0.05, 0, k > 0 ? 0.2 : -0.12], FR: [0.05, 0, k > 0 ? -0.2 : 0.18], bend: bow(0.02, 0.02, 0, -1.15 * k, 0.05) }),
  key(-0.16, { R: thrust(0.52, -0.05, 0.46, 0.34), bend: bow(-0.02, -0.03, 0.04, -1.5 * k, 0.07, -0.05) }),
  key(0.03, { R: thrust(0.3, -0.26, 0.66, -0.02), L: h([0.6, -0.35, -0.3], [-1, 0, 0.3]), FL: [0.05, 0, 0.26], FR: [0.05, 0, -0.18, 0.4], bend: bow(0.12 + deep, 0.12, -0.12, 0.35 * k, 0.12 + deep * 0.3, 0.12) }),
  key(0.35, { R: thrust(0.2, -0.36, 0.62, -0.06), bend: bow(0.14 + deep, 0.12, -0.1, 1.45 * k, 0.12, 0.1) }),
  end(),
]);
/** Both hands up: calls darkness. */
const UPR = h([0.42, 0.3, 0.3], [0.1, 1, 0.1], 0, [1, -0.3, -0.2]), UPL = h([0.5, 0.42, 0.3], [-1, 0, 0.2], 0, [1, -0.3, -0.2]);
const LEAN = { R: h([0.12, -0.22, 0.56], [0, 1, 0.02], 0, [1, -0.6, 0]), L: h([-0.02, -0.52, 0.5], [-1, 0, 0.3], 0, [1, -0.5, 0]) };
const SEAT = { ...sit({ deep: 0.6, out: 0.6, seed: 5, hands: 'knees' }), fade: 0.4 }, seat = SEAT.keys[0];

const ACTS: Readonly<Record<string, Act>> = {
  // breathes heavily, head bowed, raises his gaze once a cycle
  idle: loop(3.6, [
    key(0, { ...STAND }), key(0.25, { bend: { ...bow(0.06, 0.11, 0.05), chest: [0.03, 0, 0, 0, 0.012, 0, 1.02] } }), key(0.5, { L: h([0.44, -0.7, 0.3], [-1, 0, 0.3]), bend: bow(0.05, 0.09, 0.0, 0.12) }), key(0.75, { bend: { ...bow(0.06, 0.11, -0.05, -0.1), chest: [0.03, 0, 0, 0, 0.012, 0, 1.02] } }),
  ].map((k, i) => ({ ...k, at: i / 4 }))),
  run: walk({ stride: 1.5, time: 1, lift: 0.09, bob: 0.02, lean: 0.14, sway: 0.03, R: h([0.5, -0.34, 0.36], [0.05, 1, 0.3], 0, [0.8, -0.8, -0.4]), L: LAMP, swing: [0.12, 0.16] }),
  // Sat with his back to all by a dead lamp. Rose, struck with the pole, raised his head.
  wake: once([
    { ...seat, at: -1, R: ROD, L: LAMP }, key(-0.6, { bend: { hips: [0.2, 0, 0, 0, -0.5, -0.1], spine: [0.2, 0, 0], head: [0.4, 0, 0] } }), key(-0.25, { ...STAND, bend: bow(0.14, 0.2, 0.3) }), key(-0.12, { R: h([0.5, -0.1, 0.44], [0.05, 1, 0.02], 0, [0.9, -0.6, -0.3]), bend: bow(-0.02, 0, 0.2) }),
    key(0.02, { R: h([0.5, -0.44, 0.42], [0.05, 1, 0.02], 0, [0.8, -0.8, -0.4]), bend: bow(0.1, 0.06, -0.12, 0, 0.05) }), key(0.3, { bend: bow(0, -0.02, -0.14) }), key(0.6, { L: h([0.35, -0.3, 0.6], [-1, 0, 0.3], 0, [0.8, -0.8, 0]), bend: bow(0.02, 0, 0.06) }), end(),
  ], 0.01),
  rouse: once([key(-1, { ...STAND, bend: bow(0.2, 0.3, 0.4) }), key(0, { R: UPR, bend: bow(-0.04, -0.04, -0.1) }), end()], 0.01),
  'snuffer.combo': sweep(1, 0), 'combo.1': sweep(-1, 0),
  // third swing diagonally from above, with full weight
  'combo.2': once([
    STAND, key(-0.6, { R: OVER, L: h([0.4, -0.2, 0.55], [-1, 0, 0.3]), FL: [0.04, 0, 0.18], FR: [0.05, 0, -0.16], bend: bow(-0.1, -0.12, 0.12, -0.9, 0) }), key(-0.16, { R: h([0.46, 0.5, -0.08], [0.3, 0.7, -0.8], 0, [1, 0.2, 0.2]), FR: [0.05, 0, -0.16, 0.3], bend: bow(-0.16, -0.14, 0.16, -1.05, -0.03) }),
    key(0.03, { R: thrust(0.24, -0.4, 0.66, -0.35), L: h([0.6, -0.3, -0.35], [-1, 0, 0.3]), FL: [0.05, 0, 0.36], FR: [0.05, 0, -0.2, 0.6], bend: bow(0.34, 0.2, -0.3, 0.3, 0.2, 0.16) }), key(0.4, { R: thrust(0.14, -0.5, 0.6, -0.3), bend: bow(0.36, 0.22, -0.28, 1.1, 0.2, 0.14) }), end(),
  ]),
  // lantern at arm's length, darkness bursts from it
  'snuffer.bolt': once([
    STAND, key(-0.6, { L: h([0.3, -0.36, 0.36], [-1, 0, 0.3], 0, [1, -0.4, -0.2]), bend: bow(0.04, 0.06, 0.1, 0.5) }), key(-0.14, { L: h([0.42, 0.0, 0.2], [-1, 0, 0.3], 0, [1, -0.2, -0.4]), FL: [0, 0, -0.1], FR: [0.03, 0, 0.12], bend: bow(-0.06, -0.06, 0.06, 0.9) }),
    key(0.03, { L: h([0.16, 0.02, 0.9], [-1, 0, 0.1], 0, [1, -0.3, 0]), FL: [0.02, 0, 0.26], FR: [0.03, 0, -0.1, 0.3], bend: bow(0.12, 0.08, -0.14, -0.5, 0.05, 0.1) }), key(0.4, { L: h([0.16, 0.04, 0.84], [-1, 0, 0.1], 0, [1, -0.3, 0]), bend: bow(0.08, 0.05, -0.1, -0.35, 0.04, 0.08) }), end(),
  ]),
  // a ball: the flip is done by the view, here only tucked legs
  'snuffer.roll': once([
    STAND, key(-0.3, { R: h([0.4, -0.3, 0.4], [0.2, 0.3, 1], 0, [1, -0.5, -0.3]), bend: bow(0.3, 0.3, 0.3, 0, 0.3) }), key(0.05, { R: h([0.3, -0.4, 0.5], [-1, 0.2, 0.2], 0, [1, -0.5, 0]), L: h([0.2, -0.5, 0.45], [-1, 0, 0.3]), FL: [0, 0.46, 0.2, 0.4], FR: [0, 0.46, 0.2, 0.4], bend: bow(0.35, 0.5, 0.6, 0, 0.2) }),
    key(0.62, { FL: [0, 0.4, 0.2, 0.4], FR: [0, 0.4, 0.2, 0.4], bend: bow(0.35, 0.5, 0.6, 0, 0.2) }), key(0.86, { FL: [0.04, 0, 0.16], FR: [0.04, 0, -0.2, 0.5], bend: bow(0.24, 0.24, -0.1, 0, 0.28) }), end(),
  ], 0.06),
  // reaches with the pole to a lamp and covers the fire
  'snuffer.snuff': once([
    STAND, key(-0.45, { R: h([0.42, 0.22, 0.3], [0, 1, 0.3], 0, [1, -0.2, -0.2]), FL: [0, 0, 0.16], bend: bow(-0.02, -0.03, -0.16) }), key(-0.12, { R: h([0.34, 0.34, 0.5], [0, 0.85, 0.7], 0, [1, -0.1, 0]), bend: bow(0.04, 0.02, -0.2, 0, -0.03, 0.06) }), key(0.03, { R: h([0.34, 0.08, 0.62], [0, 0.7, 0.85], 0, [1, -0.1, 0]), bend: bow(0.12, 0.08, -0.12, 0, 0.05, 0.1) }), key(0.45, { bend: bow(0.14, 0.1, -0.08, 0, 0.05, 0.1) }), end(),
  ]),
  // memory of past bosses: body goes into the look, so motions are short
  'snuffer.roots': once([STAND, key(-0.5, { R: UPR, L: UPL, bend: bow(-0.06, -0.08, -0.16) }), key(0, { R: h([0.5, -0.5, 0.44], [0.05, 1, 0.02], 0, [0.8, -0.8, -0.4]), bend: bow(0.2, 0.16, 0, 0, 0.14) }), end()]),
  'snuffer.jump': once([STAND, key(-0.7, { bend: bow(0.2, 0.2, 0, 0, 0.3) }), key(-0.4, { R: UPR, L: UPL, FL: [0, 0.1, -0.1, 0.6], FR: [0, 0.16, 0.05, 0.6], bend: bow(-0.1, -0.1, 0) }), key(0, { R: h([0.5, -0.4, 0.44], [0.05, 1, 0.02]), L: LAMP, FL: [0.08, 0, 0.1], FR: [0.08, 0, -0.1], bend: bow(0.3, 0.2, -0.1, 0, 0.34) }), end()]),
  'snuffer.burrow': once([STAND, key(-0.6, { bend: bow(0.3, 0.3, 0.2, 0, 0.4) }), key(-0.1, { bend: bow(0.3, 0.3, 0.2, 0, 0.4) }), key(0, { R: UPR, L: UPL, bend: bow(-0.1, -0.12, -0.2) }), end()]),
  'snuffer.dive': once([STAND, key(-0.3, { R: OVER, L: UPL, bend: bow(-0.1, -0.12, 0) }), key(0.05, { R: thrust(0.3, -0.2, 0.8, 0), FL: [0, 0.1, 0.2], FR: [0, 0.2, -0.4, 0.9], bend: bow(0.6, 0.3, -0.6, 0, 0.1) }), key(0.6, { bend: bow(0.6, 0.3, -0.6, 0, 0.1) }), end()]),
  // spent: hung on the pole, shoulders heaving
  tired: loop(1.1, [0, 1, 2, 3].map((i) => key(i / 4, { ...LEAN, FL: [0.05, 0, 0.12], FR: [0.05, 0, -0.14], bend: { ...bow(0.3 + (i % 2) * 0.05, 0.26 + (i % 2) * 0.07, 0.26 - (i === 1 ? 0.12 : 0), 0, 0.14, -0.05), chest: [0.16, 0, 0, 0, 0, 0, i % 2 ? 1.05 : 0.98] } })), 0.22),
  // light in eyes: shielded with elbow, turned away, staggers
  stun: loop(0.9, [0, 1, 2, 3].map((i) => { const s = Math.sin((i / 4) * 6.2832); return key(i / 4, { R: h([0.6, -0.6, 0.1], [0.3, 0.8, 0.6]), L: h([-0.06, 0.24, 0.42], [-1, 0.1, 0.1], 0, [0.9, 0.4, 0.4]), FL: [0.05, 0, -0.14], FR: [0.06, 0, 0.06], bend: { hips: [-0.12, 0.4, 0.05 * s, 0.04 * s, -0.08, -0.06], spine: [-0.1, 0.2, 0.05 * s], chest: [0, 0.1, 0], head: [0.2, 0.45, 0.1 * s] } }); }), 0.12),
  call: once([STAND, key(-0.1, { L: UPL, bend: bow(-0.06, -0.06, -0.1) }), key(0.4, { L: UPL }), end()]),
  // flew to the hall middle (by −0.5), gathered darkness into the pole and struck the floor with it
  change: once([
    key(-1, { ...STAND, bend: bow(0.2, 0.2, 0, 0, 0.26) }), key(-0.72, { FL: [0, 0.12, -0.1, 0.6], FR: [0, 0.2, 0.1, 0.6], R: UPR, bend: bow(0, 0, 0) }), key(-0.46, { ...STAND, bend: bow(0.24, 0.2, 0.1, 0, 0.26) }), key(-0.14, { R: h([0.3, 0.5, 0.3], [0.05, 1, 0.02], 0, [1, 0, -0.2]), L: UPL, bend: bow(-0.12, -0.14, -0.24, 0, -0.03) }),
    key(0.02, { R: h([0.36, -0.42, 0.5], [0.05, 1, 0.02], 0, [0.9, -0.6, -0.3]), L: h([0.75, -0.1, 0.1], [-1, 0, 0.3]), bend: bow(0.24, 0.16, -0.24, 0, 0.18) }), key(0.5, { bend: bow(0.16, 0.12, -0.2, 0, 0.12) }), end(),
  ]),
  // lowered the pole, waits
  lower: once([STAND, key(-0.4, { R: h([0.5, -0.5, 0.36], [0.2, 0.7, 0.7]), bend: bow(0.02, 0.04, 0.16) }), key(0, { R: h([0.45, -0.82, 0.2], [0.25, -0.2, 1]), L: h([0.4, -0.84, 0.12], [-1, 0, 0.3]), bend: bow(0.05, 0.12, 0.34) }), key(1, { bend: bow(0.05, 0.12, 0.34) })], 0.3),
  ask: loop(4.2, [0, 1, 2, 3].map((i) => key(i / 4, { R: h([0.45, -0.82, 0.2], [0.25, -0.2, 1]), L: h([0.4, -0.84, 0.12], [-1, 0, 0.3]), FL: STAND.FL, FR: STAND.FR, bend: { ...bow(0.05, 0.12 + 0.02 * (i % 2), i === 2 ? 0.05 : 0.32), chest: [0.07, 0, 0, 0, 0, 0, 1 + 0.02 * (i % 2)] } })), 0.4),
  // warmth touched: raised his face, trembles, flash at zero, from there it's Ignat: looks at his hands, the hero, the windows and sits
  free: once([
    key(-1, { R: h([0.45, -0.82, 0.2], [0.25, -0.2, 1]), L: h([0.4, -0.84, 0.12], [-1, 0, 0.3]), FL: STAND.FL, FR: STAND.FR, lids: 0, bend: bow(0.05, 0.12, 0.3) }), key(-0.4, { R: h([0.55, -0.7, 0.3], [0.3, 0, 1], 0.4), bend: bow(-0.02, 0, -0.1) }), key(-0.05, { R: h([0.8, -0.35, 0.1], [0.3, 0.3, 1], 1), L: h([0.75, -0.45, 0.1], [-1, 0, 0.3]), bend: bow(-0.14, -0.16, -0.34) }),
    key(0.08, { R: h([0.75, -0.4, 0.1], [0.3, 0.3, 1], 1), lids: 1, bend: bow(-0.1, -0.1, -0.3) }), key(0.2, { R: h([0.12, -0.24, 0.5], [0.9, 0.3, -0.1], 0.9), L: h([0.3, -0.5, 0.56], [-1, 0, 0.25], 0, [0.6, -0.8, -0.7]), lids: 0.4, bend: bow(0.08, 0.1, 0.36) }), key(0.32, { R: h([0.12, -0.2, 0.5], [0.4, 0.8, -0.3], 0.9), lids: 0, bend: bow(0.06, 0.08, 0.3, 0.1) }),
    key(0.42, { bend: bow(0.02, 0.02, -0.08) }), key(0.52, { R: h([0.35, -0.7, 0.25], [0, 0.15, 1], 0.6), mouth: 0.25, bend: bow(-0.02, -0.02, -0.2, 0.9) }), key(0.66, { mouth: 0.25, bend: bow(-0.02, -0.02, -0.22, -0.9) }), key(0.74, { mouth: 0, bend: bow(0.02, 0.04, 0.02) }), { ...seat, at: 1, mouth: 0 },
  ], 0.15),
  /** Abyss Shadow: sagged and crumbled. */
  death: once([STAND, key(-0.4, { R: h([0.8, -0.35, 0.1], [0.3, 0.3, 1], 1), bend: bow(-0.16, -0.2, -0.4) }), key(0, { bend: bow(0.3, 0.3, 0.4, 0, 0.3) }), { ...seat, at: 0.6 }, { ...seat, at: 1 }]),
  kind: SEAT,
};
export const snufferKind = (bones: readonly Bone[]): MobKind => puppet(bones, ACTS, 1.5);
