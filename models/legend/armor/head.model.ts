// Hero head without the hood: face, hair, yellow scarf. One for all legendary armor, each brings its own hat or mask.
import { BONES } from '../../../src/view/hero/rig.ts';
import { at, define, disp, ell, hexMix, node, smax, U, type Part } from '../../kit/index.ts';
import { face, hair, scarf } from '../../hero/head.model.ts';
import { HEAD, K } from '../../hero/palette.ts';

/** Back of the head: unseen under a hood, but visible under a wreath and hat. */
function nape(): Part[] {
  const strand = (x: number, y: number, z: number): number => 0.0055 * Math.min(1, (x * x + (z + 0.03) ** 2) / 0.012) * Math.sin(Math.atan2(x, -z - 0.03) * 11 + y * 14 + 1.3 * Math.sin(x * 21));
  const cap = disp(U(0.05, at(ell(0.243, 0.268, 0.238), [0, 0.025, -0.035]), at(ell(0.185, 0.12, 0.13), [0, -0.12, -0.09])), strand, 0.02), n = node((x, y, z) => smax(cap.f(x, y, z), (z * 0.93 - y * 0.37 - 0.055), 0.012), cap.c, cap.r);
  return [
    { name: 'nape', X: HEAD, local: true, bone: 'head', n: at(n, HEAD.t), mat: 'hair', col: (_x, _y, _z, up) => hexMix(K.hair, '#8a4a2c', 0.1 + up * 0.35), h: 0.0115, tris: 1000, wear: 0.03, soft: [0.012, 0.5], asym: true },
  ];
}

export default define({
  kind: 'hero', tris: 8900, size: [0.55, 1.12, 0.62], bones: BONES, reach: 0.6,
  points: { face: [0, 1.435, 0.235] }, options: { symmetric: true },
  parts: () => [face(), hair().slice(0, 1), nape(), scarf()],
});
