// Zahar, the blacksmith: a mountain in a leather apron, a ginger spade beard, rolled sleeves, hammer and tongs.
import { at, box, cone, curve, cut, ell, fell, isect, join, limb, M, mirror, mix, node, offset, rope, smax, ss, sub, torus, U, V, type Part, type V3 } from '../kit/index.ts';
import { belt, boots, cloth, combed, face, gripOf, hands, held, human, locks, onHead, person, rolled, shell, stud, trousers, wear } from './human.ts';

const b = human({ leg: 1.12, arm: 1.42, head: 1.08, stance: 0.055, shoulder: [0.37, 1.34, -0.01], neck: [0, 1.45, 0.03], extra: [['beard', 'head', [0, 1.5, 0.24]], ['apron', 'hips', [0, 0.78, 0.3]]] });
const SKIN = '#e8a377', HAIR = '#a8481f', APRON = '#7a4526', SHIRT = '#d9b777';
const torso = shell([[0.6, 0.29, 0.25], [0.74, 0.325, 0.285, 0.015], [0.95, 0.365, 0.315, 0.03], [1.16, 0.385, 0.29, 0.02], [1.34, 0.33, 0.215, -0.005], [1.46, 0.17, 0.14, 0]], { k: 0.05 });
const R = gripOf(b);

function apron(): Part[] {
  // apron: a plate over the shirt in front, chest narrower than the hem
  const wide = (y: number): number => mix(0.31, 0.2, ss(0.86, 1.08, y)), bib = node((x, y, z) => smax(smax(Math.abs(torso.f(x, y, z) - 0.013) - 0.012, Math.abs(x) - wide(y), 0.012), smax(-z, Math.abs(y - 0.99) - 0.27, 0.012), 0.012), [0, 0.99, 0.2], 0.46);
  const lap = node((x, y, z) => { const t = ss(0.76, 0.3, y), r = Math.hypot(x / (0.335 + t * 0.05), z / (0.31 + t * 0.06)) - 1; return smax(smax(Math.abs(r * 0.3 - 0.012) - 0.013, Math.abs(x) - 0.31, 0.012), smax(0.05 - z, Math.abs(y - 0.55) - 0.24 + 0.1 * x * x * 4, 0.014), 0.012); }, [0, 0.55, 0.2], 0.45, 1.3);
  const paint = (x: number, y: number): V3 => [x, 0.27 - Math.abs(y - 0.99), 0];
  return [
    { name: 'apron', n: bib, mat: 'strap', paint, col: APRON, h: 0.0115, tris: 700, wear: 0.02, asym: true, skin: wear(b, 0) },
    { name: 'apron hem', n: lap, mat: 'strap', paint: (x, y) => [x, Math.min(y - 0.31, 0.31 - Math.abs(x)), 0], col: APRON, h: 0.0125, tris: 520, wear: 0.02, asym: true, skin: (_x, y) => ['hips', 'apron', ss(0.6, 0.78, y)] },
    { name: 'braces', n: mirror(isect(0.008, node((x, y, z) => Math.abs(torso.f(x, y, z) - 0.014) - 0.013, [0, 1.25, 0], 0.5), node((x, y) => smax(Math.abs(x - 0.17 - (y - 1.22) * 0.1) - 0.035, 1.17 - y, 0.01), [0, 1.3, 0], 0.5))), mat: 'strap', paint: (x) => [x, 0.03, 0], col: '#5c321c', h: 0.0115, tris: 420, wear: 0.014, bone: 'chest' },
    ...[-1, 1].map((s) => stud(torso, b, s * 0.17, 1.2, 0.024, '#c98f3c', { skin: undefined, bone: 'chest', n: at(ell(0.026, 0.026, 0.014), torso.front(s * 0.17, 1.2, 0.028)) })),
    { name: 'pocket', n: node((x, y, z) => smax(smax(Math.abs(torso.f(x, y, z) - 0.032) - 0.012, Math.abs(x) - 0.13, 0.014), smax(Math.abs(y - 0.93) - 0.085 + x * x * 1.6, -z, 0.014), 0.014), [0, 0.93, 0.3], 0.2), mat: 'strap', paint: (x, y) => [x, 0.085 - Math.abs(y - 0.93), 0], col: '#8b5430', h: 0.0105, tris: 220, wear: 0.016, skin: wear(b, 0) },
  ];
}
function head(): Part[] {
  // spade beard from ear to ear, parted moustache, short bristly hair, a sweatband
  const beard = combed(sub(0.02, U(0.07, at(ell(0.235, 0.15, 0.17), [0, -0.165, 0.055]), at(ell(0.19, 0.17, 0.115), [0, -0.29, 0.13]), at(ell(0.11, 0.13, 0.07), [0, -0.42, 0.155])), at(ell(0.2, 0.125, 0.3), [0, 0.02, 0.2]), at(ell(0.05, 0.022, 0.12), [0, -0.143, 0.24])), 0.009, 40);
  const tash = mirror(U(0.012, cone([0.008, -0.1, 0.225], [0.07, -0.115, 0.215], 0.021, 0.026), cone([0.07, -0.115, 0.215], [0.145, -0.15, 0.17], 0.026, 0.006)));
  const crop = combed(cut(0.012, at(ell(0.235, 0.26, 0.232), [0, 0.022, -0.02]), [[0, -0.55, 0.83, 0.06]]), 0.0035, 40);
  const wrap = node((x, y, z) => { const Y = y - 0.142 - (z + 0.02) * 0.12, r = Math.hypot(x / 0.236, (z + 0.018) / 0.236) - Math.sqrt(Math.max(0.05, 1 - ((y - 0.022) / 0.262) ** 2)); return smax(Math.abs(r * 0.21 - 0.006) - 0.012, Math.abs(Y) - 0.027, 0.012); }, [0, 0.14, 0], 0.27);
  return [
    ...face(b, { skin: SKIN, iris: '#7a4a22', brow: HAIR, browW: 1.7, browTilt: -0.008, nose: 1.55, jaw: 1.08, cheek: 1.12, smile: 0.4, ears: true }),
    onHead(b, { name: 'beard', n: beard, mat: 'hair', col: (_x, y) => V.mix([0.42, 0.13, 0.035], [0.3, 0.075, 0.02], ss(1.35, 1.1, y)), h: 0.012, tris: 1500, wear: 0.03, asym: true, skin: (_x, y) => ['head', 'beard', ss(-0.36, -0.18, (y - 1.435))] }),
    onHead(b, { name: 'whiskers', n: tash, mat: 'hair', col: '#bb5626', h: 0.009, tris: 260, wear: 0.02 }),
    onHead(b, { name: 'hair', n: crop, mat: 'hair', col: HAIR, h: 0.012, tris: 800, wear: 0.03 }),
    onHead(b, { name: 'bandage', n: wrap, mat: 'tunic', paint: (x, y, z) => [x, 0.5 + y, z], col: '#3f6f8a', h: 0.0105, tris: 460, wear: 0.02 }),
    locks(b, [[[[0.02, 0.27, 0.02], [-0.02, 0.31, 0.06], [-0.06, 0.3, 0.11]], 0.034, 0.02], [[[-0.03, 0.27, -0.02], [-0.07, 0.31, 0], [-0.12, 0.3, 0.02]], 0.03, 0.018], [[[0.05, 0.265, -0.02], [0.06, 0.315, 0.02], [0.04, 0.33, 0.07]], 0.03, 0.018]], HAIR),
  ];
}
/** Hammer: handle through the fist, head above the thumb, strikes toward the hand's −Z… the side does not matter, it is symmetric. */
const hammer = (): Part[] => held(b, -1, [
  { name: 'hilt', n: limb([0, -0.22, 0], [0, 0.36, 0], R * 0.99, R * 0.9, 8, 0.012), mat: 'wood', col: '#8a5d3b', h: 0.013, tris: 150, wear: 0.02, X: M.id() },
  { name: 'binding', n: at(torus(R * 0.9, 0.014, 0.014), [0, -0.2, 0]), mat: 'leather', col: '#54301f', h: 0.011, tris: 90, wear: 0.012 },
  { name: 'striker', n: U(0.012, at(box(0.17, 0.085, 0.085, 0.024), [0, 0.4, 0]), at(box(0.035, 0.1, 0.1, 0.018), [0.115, 0.4, 0]), at(box(0.035, 0.1, 0.1, 0.018), [-0.115, 0.4, 0])), mat: 'metal', col: '#6d6e7c', h: 0.013, tris: 420, wear: 0.022, X: M.euler([0, 0.4, 0]) },
  { name: 'wedge', n: at(box(0.03, 0.02, 0.03, 0.008), [0, 0.49, 0]), mat: 'metal', col: '#c98f3c', h: 0.01, tris: 60, wear: 0.01 },
]);
/** Tongs: two handles in the fist, a red-hot blank in the jaws. */
const tongs = (): Part[] => held(b, 1, [
  { name: 'tongs', mesh: join(...[-1, 1].map((s) => rope(curve([[s * 0.036, -0.17, 0], [s * 0.032, 0.1, 0], [-s * 0.034, 0.32, 0], [-s * 0.052, 0.42, 0], [-s * 0.028, 0.52, 0]], 12), 7, (t, a) => [Math.cos(a) * (0.03 - 0.013 * t), Math.sin(a) * (0.03 - 0.013 * t)]))), mat: 'metal', col: '#5a5663' },
  { name: 'tongs axle', n: at(ell(0.028, 0.028, 0.03), [0, 0.21, 0]), mat: 'metal', col: '#8b8794', h: 0.01, tris: 60, wear: 0.01 },
  { name: 'blank', n: at(box(0.026, 0.13, 0.022, 0.008), [0, 0.6, 0]), glow: 'fire', col: '#ff7a2a', h: 0.012, tris: 60, noAO: true, cull: false },
]);

export default person(b, {
  size: [1.75, 2.02, 1.1], slack: 0.35, tris: 19500,
  points: { hit: [0, 0, 0] },
  parts: () => [
    head(), cloth(b, torso, SHIRT, { tris: 1300 }), belt(b, torso, 0.79, 0.045, '#4a2c1c'), apron(),
    trousers(b, '#4b4258'), boots(b, '#5a3a28', '#7b4a2c', '#8b8794'), rolled(b, SHIRT, SKIN), hands(b, { skin: SKIN }), hammer(), tongs(),
    { name: 'pants upper', n: at(ell(0.29, 0.13, 0.245), [0, 0.63, 0]), mat: 'tunic', paint: (x, y, z) => [x, 0.5 + y, z], col: '#4b4258', h: 0.018, tris: 200, wear: 0.03, bone: 'hips' },
    { name: 'clout', n: offset(at(box(0.05, 0.12, 0.012, 0.016), torso.on(1.9, 0.68, 0.03), [0.08, 1.9, 0]), 0.004), mat: 'tunic', paint: (x, y, z) => [x + z, 0.5 + y, 0], col: '#b8483a', h: 0.012, tris: 110, wear: 0.02, asym: true, bone: 'hips' },
    { name: 'rivet', n: at(fell(0.03, 0.03, 0.014, 10, 0.006, 2), torso.front(0, 0.79, 0.026)), mat: 'metal', col: '#c98f3c', h: 0.009, tris: 70, wear: 0.01, bone: 'hips' },
  ],
});
