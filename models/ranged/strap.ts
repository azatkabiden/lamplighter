// Sling: handle, leather strap of bones and a cup with a bomb. Sizes and physics shared with the censer (src/view/hero/flail.ts), the bomb is on its own bone and vanishes after the throw.
import { at, box, define, ell, prism, sub, torus, U, type Part, type Sdf } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { CHAIN } from '../../src/view/hero/flail.ts';
import { collar, pommel, shaft } from '../melee/parts.ts';
import { bomb, trim } from './parts.ts';

const { top, step, links } = CHAIN, base = top + step * links;
export function strap(rare: boolean): Defined {
  const T = trim(rare), leather = rare ? '#7a2f2a' : '#7b5132', on = (n: Sdf): Sdf => at(n, [0, base + 0.12, 0]);
  const cup: Part[] = [
    { name: 'bowl', n: on(sub(0.006, U(0.01, ell(0.13, 0.13, 0.112), at(box(0.02, 0.05, 0.05, 0.01), [0, -0.12, 0])), ell(0.106, 0.106, 0.092), at(box(0.2, 0.1, 0.2, 0.01), [0, 0.13, 0]))), mat: 'leather', col: leather, h: 0.0095, tris: 720, wear: 0.02, cull: false },
    { name: 'lining', n: on(U(0, [1, -1].map((s) => at(torus(0.021, 0.0105), [s * 0.114, 0.025, 0], [Math.PI / 2, 0, 0])))), ...T, h: 0.0085, tris: 150 },
    ...(rare ? [{ name: 'golden leaf', n: on(U(0, [0, 1, 2].map((i) => at(ell(0.016, 0.036, 0.012), [(i - 1) * 0.055, -0.075 + Math.abs(i - 1) * 0.022, 0.085 - Math.abs(i - 1) * 0.012])))), ...T, h: 0.0085, tris: 210 } as Part] : []),
  ];
  return define({
    kind: 'weapon', size: [0.29, 1.25, 0.22], points: { grip: [0, 0, 0], hit: [0, base + 0.12, 0] },
    bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }, ...Array.from({ length: links + 1 }, (_, i) => ({ name: i < links ? `chain${i}` : 'bowl', parent: i, at: [0, top + step * i, 0] as [number, number, number] })), { name: 'ammo', parent: links + 1, at: [0, base, 0] }],
    parts: () => [
      shaft(-0.15, 0.185, -0.14, 0.14, rare ? { wood: '#4a3038', leather } : {}), pommel(-0.165, T, 0.048), collar(0.14, T),
      { name: 'axe eye', n: U(0.006, at(prism(0.05, 0.043, 0.024, 8, 0.008), [0, 0.165, 0]), at(torus(0.02, 0.0095), [0, 0.226, 0], [Math.PI / 2, 0, 0])), ...T, h: 0.0085, tris: 200 },
      ...Array.from({ length: links }, (_, i): Part => ({ name: 'strap', n: at(box(0.021, step / 2 + 0.008, 0.0095, 0.006), [0, top + step * (i + 0.5), 0]), mat: 'leather', col: leather, h: 0.0085, tris: 70, bone: `chain${i}`, loose: true })),
      cup.map((p): Part => ({ ...p, bone: 'bowl', loose: true })), bomb(0.094, 'ammo', on),
    ],
  });
}
