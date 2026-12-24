// Ком лавинщика: метра три в поперечнике, набрал по дороге лёд, сапог, лыжу и ёлку. Начало координат в середине: крутится.
import { at, cone, cut, define, fell, hex, limb, U, V, ss, type Part, type V3 } from '../../kit/index.ts';
import { ice, iced, shard } from './snow.ts';

function parts(): Part[] {
  const dirs: readonly V3[] = [[0.6, 0.7, 0.3], [-0.8, 0.4, 0.4], [0.2, -0.6, 0.8], [-0.3, 0.6, -0.8], [0.9, -0.3, -0.3], [-0.5, -0.8, -0.2], [0.1, 0.9, 0.4]];
  const spin = (p: V3, d: V3, l: number): V3 => V.add(p, V.mul(V.norm(d), l));
  const fir: V3 = V.mul(V.norm([-0.5, 0.5, 0.7]), 1.18), up = V.norm(fir), ski: V3 = V.mul(V.norm([0.7, 0.2, 0.7]), 1.3), boot: V3 = V.mul(V.norm([0.2, 0.9, -0.5]), 1.2);
  return [
    { name: 'ком', n: U(0.12, at(fell(1.28, 1.24, 1.28, 34, 0.12, 3, 0.2)), dirs.map((d, i) => at(fell(0.55, 0.5, 0.55, 16, 0.09, i + 4, 0.3), V.mul(V.norm(d), 0.95)))), mat: 'plain', col: (x, y, z) => V.mix(hex('#6f88bc'), hex('#b4c4de'), 0.5 + 0.5 * Math.sin(x * 3.1 + y * 2.3) * Math.cos(z * 2.7 - y)), h: 0.052, tris: 2300, wear: 0.09, cull: 0.15 },
    ...dirs.map((d, i): Part => { const p = V.mul(V.norm(d), 1.22), l = 0.5 + 0.12 * (i % 3), q = V.add(V.norm(d), [0.2 * (i % 2), 0.1, -0.2]); return { ...ice, name: 'лёд', n: shard(p, q, l), col: iced(p, q, l), h: 0.0205, tris: 70, wear: 0.016, cull: 0.04 }; }),
    { name: 'ёлка', n: U(0.01, [0, 0.2, 0.4].map((t) => cone(spin(fir, up, t), spin(fir, up, t + 0.4), 0.3 - t * 0.4, 0.02))), mat: 'moss', col: '#2f6a52', h: 0.0255, tris: 260, wear: 0.03 },
    { name: 'лыжа', n: limb(V.add(ski, [-0.6, 0.35, 0.1]), V.add(ski, [0.5, -0.5, 0.12]), 0.09, 0.09, 4, 0.02, { sz: 0.3 }), mat: 'wood', col: '#b3403a', h: 0.0245, tris: 90, wear: 0.03, loose: true },
    { name: 'сапог', n: U(0.03, limb(boot, spin(boot, boot, 0.34), 0.12, 0.13, 8, 0.02), cut(0.02, at(fell(0.13, 0.11, 0.22, 12, 0.03, 3), V.add(spin(boot, boot, 0.38), [0, 0.02, -0.1])), [])), mat: 'boot', col: '#5a3626', h: 0.0215, tris: 170, wear: 0.03 },
  ];
}
export default define({ kind: 'prop', size: [3.1, 3.1, 3.1], slack: 0.7, parts });
