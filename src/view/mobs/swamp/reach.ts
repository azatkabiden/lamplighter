// Тянущаяся рука топей: сдвиг кисти в осях мира, куда бы ни были повёрнуты плечо и локоть.
import type { Bend } from '../../anim/clips.ts';

/** pitch: сумма наклонов всех костей над кистью (рад), to: куда сдвинуть кисть от покоя, м. hand: наклон самой кисти в мире. */
export const reach = (pitch: number, to: readonly [number, number, number], hand = -0.9): Bend => { const c = Math.cos(pitch), s = Math.sin(pitch); return [hand - pitch, 0, 0, to[0], to[1] * c + to[2] * s, to[2] * c - to[1] * s]; };
