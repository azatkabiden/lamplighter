// Stretching marsh arm: hand offset in world axes, however shoulder and elbow are turned.
import type { Bend } from '../../anim/clips.ts';

/** pitch: sum of tilts of all bones above the hand (rad), to: where to move the hand from rest, m. hand: the hand's own tilt in world. */
export const reach = (pitch: number, to: readonly [number, number, number], hand = -0.9): Bend => { const c = Math.cos(pitch), s = Math.sin(pitch); return [hand - pitch, 0, 0, to[0], to[1] * c + to[2] * s, to[2] * c - to[1] * s]; };
