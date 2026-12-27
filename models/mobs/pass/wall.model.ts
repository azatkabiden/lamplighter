// Snow wall: three lumps and a crest, slapped together, paw prints show. Stands across the view, wide side along X.
import { at, cone, define, ell, fell, hex, sub, U, V, ss, type Part, type V3 } from '../../kit/index.ts';
import { drift, ice, iced, shard, snowTone } from './snow.ts';

function parts(): Part[] {
  const wall = drift([[-0.95, 0.3, 0, 0.56, 0.4, 0.42], [0, 0.34, 0.02, 0.6, 0.46, 0.46], [0.95, 0.3, 0, 0.56, 0.4, 0.42], [-0.5, 0.68, 0, 0.5, 0.3, 0.34], [0.48, 0.7, 0.02, 0.5, 0.3, 0.34], [0.02, 0.92, 0, 0.36, 0.22, 0.28]], 0.06);
  const palm = (x: number, y: number): ReturnType<typeof ell>[] => [at(ell(0.1, 0.1, 0.05), [x, y, 0.4]), ...[-1, 0, 1].map((k) => at(ell(0.03, 0.08, 0.05), [x + k * 0.075, y + 0.13, 0.36]))];
  return [
    { name: 'snow', n: sub(0.02, wall, ...palm(-0.62, 0.52), ...palm(0.5, 0.56)), mat: 'plain', col: snowTone(0.05, 0.9), h: 0.0265, tris: 1500, wear: 0.06, cull: 0.08 },
    ...([[[-1.25, 0.5, 0.05], [-0.6, 1, 0.1], 0.5], [[1.2, 0.5, 0.0], [0.5, 1, -0.1], 0.56], [[0.3, 0.95, -0.05], [0.2, 1, -0.1], 0.44], [[-0.36, 0.9, 0.02], [-0.3, 1, 0], 0.36]] as const).map(([p, d, l]): Part => ({ ...ice, name: 'ice', n: shard([...p], [...d], l), col: iced([...p], [...d], l), h: 0.0175, tris: 70, wear: 0.014, cull: 0.03 })),
    { ...ice, name: 'merlons', n: U(0.02, [-1.1, -0.7, -0.2, 0.3, 0.8, 1.15].map((x, i) => cone([x, 0.2, 0.38], [x * 1.02, 0.12, 0.62 + (i % 2) * 0.1], 0.06, 0.012))), col: (_x: number, _y: number, z: number): V3 => V.mix(hex('#4f86b8'), hex('#b4d9ee'), ss(0.38, 0.65, z)), h: 0.0155, tris: 200, wear: 0.014, cull: 0.02 },
    { name: 'scatter', n: U(0, [[-1.5, 0.08, 0.3], [1.52, 0.09, 0.2], [0.7, 0.07, 0.6], [-0.4, 0.06, 0.66]].map((p, i) => at(fell(0.12, 0.09, 0.11, 10, 0.03, i + 2), p as V3))), mat: 'plain', col: '#a3b5d4', h: 0.0205, tris: 130, wear: 0.03 },
  ];
}
export default define({ kind: 'prop', size: [3.25, 1.4, 1.2], slack: 0.4, options: { ground: 0 }, parts });
