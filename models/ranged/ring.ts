// Returning disc: a ring with a blade outside. In hand the rim stands before the fist in the YZ plane, in flight it lies flat.
import { at, define, U, type Part, type Sdf } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { ember } from '../melee/parts.ts';
import { DISC, hoop, metal, trim } from './parts.ts';

export function disc(rare: boolean, held: boolean): Defined {
  const h = hoop(rare, held ? -Math.PI / 2 : undefined), put = (n: Sdf): Sdf => (held ? at(at(n, [0, 0, 0], [0, 0, Math.PI / 2]), [0, 0, DISC]) : n), D = (DISC + 0.075) * 2;
  const parts = (): Part[] => [
    { name: 'rim', n: put(h.rim), ...(held ? { mat: 'leather', col: rare ? '#7a2f2a' : '#6b4630' } : trim(rare)), h: 0.0105, tris: 560 } as Part,
    { name: 'edge blade', n: put(h.edge), ...metal(rare), col: rare ? '#a9b4da' : '#cfd9e8', shine: 0.03, h: 0.009, tris: 1100, wear: 0.012 },
    { name: 'light inset', n: put(h.glow), mat: 'gem', col: rare ? '#ff5a1c' : '#ffa321', shine: rare ? 0.5 : 0.42, h: 0.0075, tris: 760, wear: 0.004 },
    { name: 'plates', n: put(h.studs), ...trim(rare), h: 0.0095, tris: rare ? 320 : 240 },
    ...(rare ? [ember(put(U(0, Array.from({ length: 4 }, (_, i) => { const a = (i / 4) * Math.PI * 2 + (held ? -Math.PI / 2 : 0) + 0.45; return at({ f: (x, y, z) => Math.hypot(x, y * 1.2, z * 0.5) - 0.012, c: [0, 0, 0], r: 0.03 }, [Math.cos(a) * (DISC + 0.03), 0, Math.sin(a) * (DISC + 0.03)], [0, -a, 0]); }))), 200)] : []),
  ];
  return define({ kind: 'weapon', size: held ? [0.07, D, 0.48] : [D, 0.07, D], points: { grip: [0, 0, 0], hit: held ? [0, 0, DISC * 2] : [0, 0, DISC] }, bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }], parts: () => [parts()] });
}
