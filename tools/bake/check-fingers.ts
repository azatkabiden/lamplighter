// Fingers on grip per the ready glove: no farther than 3 mm and no deeper than 2 mm (docs/GRIP.md).
import { UNIT, type Model } from '../../src/view/render/model.ts';
import { RIG } from '../../src/view/hero/body.ts';
import { GRIP_R, REST } from '../../src/view/hero/rig.ts';
import type { Shape } from '../../src/view/hero/hands.ts';

export type Touch = { /** Closest point of a hand part to the grip surface, mm: below zero inside. */ fingers: number; tips: number; thumb: number; palm: number };
/** Distances of the left hand to a grip of radius GRIP_R − thin in shape h. */
export function fingers(glove: Model, h: Shape): Touch {
  const out: Touch = { fingers: 9e3, tips: 9e3, thumb: 9e3, palm: 9e3 }, { X, Y, Z, grip } = REST, r = GRIP_R - h.thin;
  const local = (p: readonly number[], o: ArrayLike<number>, at = 0): number[] => { const d = [p[0] - o[at], p[1] - o[at + 1], p[2] - o[at + 2]]; return [X, Y, Z].map((a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2]); };
  // joints in hand axes: x to fingers, y along grip, z out of palm; grip axis shifted to palm by thin
  const joint = (n: string): number[] => local([0, 1, 2].map((k) => RIG.rest[RIG.index[`${n}.L`] * 3 + k]), grip), J = { fingers: joint('fingers'), tips: joint('tips'), thumb: joint('thumb') };
  const spin = (p: number[], c: number[], a: number): number[] => { const s = Math.sin(a), q = Math.cos(a), x = p[0] - c[0], z = p[2] - c[2]; return [c[0] + x * q + z * s, p[1], c[2] - x * s + z * q]; };
  const bones = { fingers: RIG.index['fingers.L'], tips: RIG.index['tips.L'], thumb: RIG.index['thumb.L'], palm: RIG.index['hand.L'] };
  for (const g of Object.values(glove.lods[0])) if (g.skin) for (let i = 0; i < g.position.length / 4; i++) {
    const w: number = g.skin[i * 4 + 2] / 255, parts: [number, number][] = [[g.skin[i * 4], w], [g.skin[i * 4 + 1], 1 - w]], main: number = w >= 0.5 ? parts[0][0] : parts[1][0], name = (Object.keys(bones) as (keyof Touch)[]).find((k) => bones[k] === main);
    if (!name) continue;
    const p = local([0, 1, 2].map((k) => g.position[i * 4 + k] * UNIT), grip), q = [0, 0, 0];
    for (const [b, k] of parts) { const v = b === bones.fingers ? spin(p, J.fingers, -h.fingers) : b === bones.tips ? spin(spin(p, J.tips, -h.tips), J.fingers, -h.fingers) : b === bones.thumb ? spin(p, J.thumb, h.thumb) : p; for (let c = 0; c < 3; c++) q[c] += v[c] * k; }
    if (Math.abs(q[1]) > 0.15) continue;
    out[name] = Math.min(out[name], (Math.hypot(q[0], q[2] + h.thin) - r) * 1000);
  }
  return out;
}
