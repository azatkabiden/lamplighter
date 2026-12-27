// Shared by legendary ranged weapons: grip, bones and hold as the family's, everything the item is recognized by is own.
import { at, box, cone, define, node, prism, smax, torus, tube, U, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import type { Defined } from '../../kit/define.ts';
import { BOW_BONES } from '../../../src/view/hero/bow.ts';
import { CHAIN } from '../../../src/view/hero/flail.ts';
import { collar, gold, iron, pommel, ring, shaft } from '../../melee/parts.ts';
import { arrow, BOW, DISC, limb } from '../../ranged/parts.ts';

type Trim = Partial<Part>;
type Spot = [number, number, number];
type Put = (n: Sdf) => Sdf;
interface Look { wood: string; leather: string; trim?: Trim }
const ROOT = { name: 'root', parent: -1, at: [0, 0, 0] as Spot };
const own = (bone: string, parts: Part[]): Part[] => parts.map((p) => ({ ...p, bone, loose: true }));

/** Bow. half: upper limb parts in bow axes (arrow along +X), the lower one mirrors itself; up tells them apart if the limbs differ. */
export function bow(size: V3, o: Look & { string: string }, half: (up: boolean) => Part[]): Defined {
  const { trim = gold } = o, [tx, ty] = BOW.tip, on: Put = (n) => at(n, [0, 0, 0], [0, BOW.turn, 0]);
  const curve = [[0.004, 0.1], [0.03, 0.2], [0.035, 0.31], [0.005, 0.43], [-0.055, 0.52], [tx, ty], [-0.085, 0.605], [-0.045, 0.635]] as const;
  return define({
    kind: 'weapon', size, reach: 0.8, points: { grip: [0, 0, 0], hit: [0, BOW.rest, 0] }, bones: [ROOT, ...BOW_BONES.map((name) => ({ name, parent: 0, at: [0, 0, 0] as Spot }))],
    parts: () => [
      shaft(-0.13, 0.115, -0.115, 0.085, o).map((p) => ({ ...p, tris: 260 })),
      { name: 'circles', n: U(0, ring(-0.138, -0.118, 0.046), ring(0.09, 0.11, 0.046)), ...trim, h: 0.0085, tris: 260 },
      ...[true, false].map((up) => {
        const s = up ? 1 : -1, flip: Put = (n) => on(up ? n : at(n, [0, 0, 0], [Math.PI, 0, 0]));
        return [
          ...own(up ? 'limb.T' : 'limb.B', [
            { name: 'shoulder', n: limb(curve, [0.042, 0.019], [0.025, 0.014]), mat: 'wood', col: o.wood, h: 0.0095, tris: 420, wear: 0.02 } as Part,
            { name: 'magazine', n: limb([[0.012, 0.13], [0.03, 0.19]], [0.047, 0.045], [0.031, 0.029]), ...trim, h: 0.0085, tris: 180 }, ...half(up),
          ].map((p) => ({ ...p, n: flip(p.n!) }))),
          ...own(up ? 'string.T' : 'string.B', [{ name: 'bowstring', n: on(cone([tx, ty * s, 0], [-BOW.brace, BOW.rest, 0], 0.0078, 0.0078)), mat: 'cloth', col: o.string, shine: 0.4, h: 0.0055, tris: 60 }]),
        ];
      }),
      arrow(BOW.long, 'ammo', (n) => on(at(n, [-BOW.brace, BOW.rest, 0], [0, Math.PI / 2, 0]))),
    ],
  });
}

/** Face up, toward the camera: an object along Y is laid with its axis along X. */
export const top = (n: Sdf, p: V3): Sdf => at(n, p, [0, 0, -Math.PI / 2]);
/** Crossbow: stock, butt, forend and lever are shared; the bow and what is on top (+X) are own. */
export function crossbow(size: V3, o: Look, parts: () => Part[]): Defined {
  const { trim = gold, wood, leather } = o;
  return define({
    kind: 'weapon', size, points: { grip: [0, 0, 0], grip2: [0, 0.3, 0], hit: [0.05, 0.62, 0] }, bones: [ROOT],
    parts: () => [
      shaft(-0.17, 0.21, -0.14, 0.12, o), collar(0.125, trim), collar(0.4, trim),
      { name: 'forend', n: at(prism(0.2, 0.0405, 0.0405, 14, 0.006), [0, 0.195, 0]), mat: 'leather', col: leather, h: 0.01, tris: 170 },
      { name: 'buttstock', n: U(0.012, at(box(0.034, 0.075, 0.026, 0.012), [-0.012, -0.2, 0]), at(box(0.055, 0.02, 0.032, 0.01), [-0.012, -0.27, 0])), mat: 'wood', col: wood, h: 0.0115, tris: 260, wear: 0.02 },
      { name: 'stock', n: at(box(0.03, 0.13, 0.034, 0.01), [0.008, 0.52, 0]), mat: 'wood', col: wood, h: 0.0115, tris: 200, wear: 0.02 },
      { name: 'lever', n: U(0.006, ...[0.045, -0.045].map((z) => tube([[0.022, 0.36, z * 0.75], [0.075, 0.335, z], [0.13, 0.27, z], [0.15, 0.2, z]], [0.012, 0.012, 0.011, 0.012], 0.003)), cone([0.15, 0.2, 0.055], [0.15, 0.2, -0.055], 0.017, 0.017)), ...iron, h: 0.0085, tris: 420 }, ...parts(),
    ],
  });
}
/** Crossbow limb across the stock by points [sideways, along]. */
export const arm = (p: readonly (readonly [number, number])[], w: readonly [number, number], t: readonly [number, number]): Sdf => U(0, ...[1, -1].map((s) => at(limb(p.map(([z, y]) => [z * s, y] as const), w, t), [0, 0, 0], [0, -Math.PI / 2, 0])));
export const cord = (z: number, y: number, col: string): Part => {
  const from = 0.37, l = Math.hypot(y - from, z), turn = Math.atan2(z, y - from);
  return { name: 'bowstring', n: U(0, ...[1, -1].map((s) => at(box(0.0075, l / 2, 0.0075, 0.003), [0.046, (y + from) / 2, (s * z) / 2], [s * turn, 0, 0]))), mat: 'plain', col, shine: 0.3, h: 0.0055, tris: 120, loose: true };
};

const { top: START, step, links } = CHAIN, END = START + step * links;
/** Sling: a strap of bones, a cup and a bomb. Cup and bomb are described around the bomb center; on a hanging sling +Y points down. */
export function sling(size: V3, o: Look, strap: Trim & { wide?: number }, cup: Part[], ammo: Part[]): Defined {
  const { trim = gold } = o, { wide = 0.021, ...skin } = strap, on = (p: Part): Part => ({ ...p, n: at(p.n!, [0, END + 0.12, 0]) });
  return define({
    kind: 'weapon', size, points: { grip: [0, 0, 0], hit: [0, END + 0.12, 0] },
    bones: [ROOT, ...Array.from({ length: links + 1 }, (_, i) => ({ name: i < links ? `chain${i}` : 'bowl', parent: i, at: [0, START + step * i, 0] as Spot })), { name: 'ammo', parent: links + 1, at: [0, END, 0] }],
    parts: () => [
      shaft(-0.15, 0.185, -0.14, 0.14, o), pommel(-0.165, trim, 0.048), collar(0.14, trim),
      { name: 'axe eye', n: U(0.006, at(prism(0.05, 0.043, 0.024, 8, 0.008), [0, 0.165, 0]), at(torus(0.02, 0.0095), [0, 0.226, 0], [Math.PI / 2, 0, 0])), ...trim, h: 0.0085, tris: 200 },
      ...Array.from({ length: links }, (_, i): Part[] => own(`chain${i}`, [{ name: 'strap', n: at(box(wide, step / 2 + 0.008, 0.0105, 0.006), [0, START + step * (i + 0.5), 0]), h: 0.0085, tris: 90, ...skin }])),
      own('bowl', cup.map(on)), own('ammo', ammo.map(on)),
    ],
  });
}

/** The disc lies in the XZ plane, the fist takes it at point (0, −R) by a round rod along X. held: in hand, otherwise in flight around the middle mid. */
export function flat(held: boolean, size: V3, mid: readonly [number, number], parts: Part[]): Defined {
  const put: Put = (n) => (held ? at(at(n, [0, 0, 0], [0, 0, Math.PI / 2]), [0, 0, DISC]) : at(n, [-mid[0], 0, -mid[1]]));
  return define({ kind: 'weapon', size, points: { grip: [0, 0, 0], hit: [0, 0, held ? DISC * 2 : DISC] }, bones: [ROOT], parts: () => parts.map((p) => ({ ...p, n: put(p.n!) })) });
}
/** Flat shape by plan [x, z], thickness to both sides. */
export const plan = (d2: (x: number, z: number) => number, c: V3, r: number, t: number, k = 0.005): Sdf => node((x, y, z) => smax(Math.abs(y) - t, d2(x, z), k) * 0.9, c, r);
/** Slit with light: a column over a flat shape, cut by the body surface. side: which side, along Z. */
export const carve = (body: Sdf, d2: (x: number, y: number) => number, side: number, out = 0.004): Sdf => node((x, y, z) => smax(Math.max(d2(x * side, y), body.r * 0.35 - z * side), body.f(x, y, z) - out, 0.008) * 0.8, body.c, body.r + out);
export { DISC };
