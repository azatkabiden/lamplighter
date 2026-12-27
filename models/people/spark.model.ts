// Spark, the gem cutter: straight as a ruler, a violet bun on crystal pins, round glasses, a loupe on the forehead, a long smock, a stone and a little hammer.
import { at, box, cone, ell, limb, M, mirror, node, poly, smax, ss, torus, tube, U, V, type Part, type Sdf, type V3 } from '../kit/index.ts';
import { belt, cloth, face, gripOf, hands, held, human, locks, onHead, panel, person, shell, shoes, sleeves, stud, wear } from './human.ts';

const b = human({ leg: 1.08, arm: 0.96, head: 0.97, shoulder: [0.185, 1.15, 0], neck: [0, 1.25, 0.005], extra: [['tail', 'head', [0, 1.55, -0.22]]] });
const SKIN = '#e9b592', HAIR = '#6d479c', ROBE = '#5a3f7e', APRON = '#3f7f86', R = gripOf(b);
const robe = shell([[0.13, 0.275, 0.26], [0.42, 0.225, 0.21], [0.7, 0.165, 0.15], [0.81, 0.143, 0.125], [0.98, 0.17, 0.14], [1.14, 0.155, 0.115], [1.25, 0.085, 0.08]], { pleats: [6, 0.01, 0.75], open: 0.62 });
const collar = shell([[1.17, 0.13, 0.115], [1.24, 0.1, 0.1], [1.32, 0.128, 0.13, 0.005]], { open: 1.4 });
const flat = (x: number, y: number, z: number): V3 => [x + z, 0.5 + y, z];
/** Cut stone: girdle, crown and pavilion. */
export const gem = (r: number, h: number, n = 6): Sdf => { const P: V3[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = V.norm([c, r / h, s]), d = V.norm([c, -r / (h * 0.9), s]); P.push([c, 0, s, r * 0.9], [...u, r * 0.86], [...d, r * 0.86]); } return poly(P, 0.002, h * 1.3); };
function head(): Part[] {
  const lens = (r: number, a: number, out: number, y = 0): Sdf => mirror(at(torus(r, a), [0.106, y, out], [Math.PI / 2 - 0.04, 0, -0.27])), bun = node((x, y, z) => (Math.hypot(x / 0.125, y / 0.105, z / 0.125) - 1) * 0.105 + 0.006 * Math.sin(Math.atan2(x, z) * 3 + y * 40), [0, 0, 0], 0.15);
  const pin = (p: V3, r: V3, col: string): Part[] => [onHead(b, { name: 'hairpin', n: at(limb([0, -0.14, 0], [0, 0.13, 0], 0.009, 0.008, 6, 0.002), p, r), mat: 'metal', col: '#dba23d', h: 0.007, tris: 70, asym: true }), onHead(b, { name: 'hairpin stone', n: at(gem(0.032, 0.052), V.add(p, M.dir(M.euler([0, 0, 0], r), [0, 0.16, 0])), r), mat: 'gem', col, shine: 0.35, h: 0.008, tris: 60, asym: true, loose: true })];
  return [
    ...face(b, { skin: SKIN, iris: '#7b4fc0', brow: '#4f3277', browW: 0.85, browTilt: 0.006, nose: 0.9, jaw: 0.94, smile: 0.35, lash: '#2b1838' }),
    onHead(b, { name: 'hair', n: node((x, y, z) => smax((Math.hypot(x / 0.236, (y - 0.03) / 0.252, (z + 0.03) / 0.236) - 1) * 0.236 + 0.0035 * Math.sin(Math.atan2(x, y - 0.1) * 22), 0.83 * z - 0.55 * y - 0.075, 0.012), [0, 0.03, -0.03], 0.27), mat: 'hair', col: HAIR, h: 0.0125, tris: 760, wear: 0.03 }),
    onHead(b, { name: 'tuft knot', n: at(bun, [0, 0.25, -0.13], [-0.5, 0, 0]), mat: 'hair', col: '#7d56ad', h: 0.0115, tris: 480, wear: 0.03, asym: true }), onHead(b, { name: 'hair tie', n: at(torus(0.085, 0.02), [0, 0.195, -0.095], [-0.5, 0, 0]), mat: 'metal', col: '#dba23d', h: 0.01, tris: 150, wear: 0.01 }),
    ...pin([0.02, 0.27, -0.14], [0.2, 0, -1.05], '#5fd6e8'), ...pin([-0.02, 0.27, -0.14], [0.2, 0, 1.0], '#e86fc0'),
    locks(b, [[[[-0.05, 0.225, 0.12], [-0.02, 0.19, 0.215], [0.08, 0.13, 0.225], [0.165, 0.06, 0.19]], 0.05, 0.02], [[[-0.06, 0.225, 0.12], [-0.12, 0.175, 0.19], [-0.19, 0.06, 0.16]], 0.05, 0.022], [[[0.16, 0.14, 0.13], [0.215, 0.02, 0.13], [0.21, -0.14, 0.13], [0.185, -0.26, 0.14]], 0.03, 0.02], [[[-0.16, 0.14, 0.13], [-0.215, 0.02, 0.13], [-0.21, -0.12, 0.13], [-0.19, -0.2, 0.14]], 0.03, 0.02]], HAIR),
    onHead(b, { name: 'setting', n: U(0.006, lens(0.088, 0.0085, 0.226), tube([[-0.024, 0.012, 0.25], [0, 0.022, 0.252], [0.024, 0.012, 0.25]], 0.007), mirror(tube([[0.186, 0.02, 0.2], [0.225, 0.02, 0.1], [0.238, 0.01, -0.02]], 0.007))), mat: 'metal', col: '#e0ad48', h: 0.0068, tris: 760, wear: 0.006, loose: true }),
    onHead(b, { name: 'loupe strap', n: node((x, y, z) => { const Y = y - 0.155 - (z + 0.03) * 0.1, r = (Math.hypot(x / 0.236, (y - 0.03) / 0.252, (z + 0.03) / 0.236) - 1) * 0.236; return smax(Math.abs(r - 0.008) - 0.01, Math.abs(Y) - 0.02, 0.008); }, [0, 0.15, -0.03], 0.27), mat: 'leather', col: '#54301f', h: 0.01, tris: 380, wear: 0.012 }),
    onHead(b, { name: 'loupe', n: U(0.012, at(cone([0, -0.03, 0], [0, 0.03, 0], 0.048, 0.04), [-0.09, 0.185, 0.21], [1.1, 0, 0.3]), at(torus(0.047, 0.012), [-0.095, 0.2, 0.24], [1.1, 0, 0.3])), mat: 'metal', col: '#c98f3c', h: 0.0065, tris: 360, wear: 0.01, asym: true }),
    onHead(b, { name: 'loupe glass', n: at(ell(0.036, 0.012, 0.036), [-0.099, 0.206, 0.25], [1.1, 0, 0.3]), mat: 'gem', col: '#6fd8e6', shine: 0.3, h: 0.008, tris: 90, asym: true, loose: true }),
  ];
}
export default person(b, {
  size: [0.9, 1.95, 0.85], slack: 0.4, tris: 19500,
  parts: () => [
    head(), cloth(b, robe, ROBE, { tris: 1700 }),
    { name: 'collar', n: collar.body, mat: 'tunic', paint: (x, y, z) => [x, 1.32 - y, z], col: '#7d56ad', h: 0.0105, tris: 460, wear: 0.02, bone: 'chest', asym: true },
    { name: 'apron', n: panel(robe, 0, 0.135, 0.27, 1.05, 0.01, 0.003), mat: 'strap', paint: (x, y) => [x, Math.min(0.135 - Math.abs(x), 0.4), 0], col: APRON, h: 0.0115, tris: 720, wear: 0.02, asym: true, skin: wear(b) },
    belt(b, robe, 0.8, 0.026, '#54301f', { n: robe.band(0.775, 0.827, 0.03, 0.008) }), stud(robe, b, 0, 0.8, 0.03, '#dba23d', { n: at(box(0.032, 0.028, 0.01, 0.008), robe.front(0, 0.8, 0.045)) }),
    { name: 'pocket', n: panel(robe, 0, 0.09, 0.56, 0.67, 0.01, 0.022), mat: 'strap', paint: (x, y) => [x, 0.055 - Math.abs(y - 0.615), 0], col: '#2f6168', h: 0.0105, tris: 170, wear: 0.016, asym: true, skin: wear(b) },
    ...[-0.055, -0.018, 0.02, 0.058].map((x, i): Part => ({ name: 'chisel', n: at(U(0.004, limb([0, -0.05, 0], [0, 0.03, 0], 0.012, 0.011, 6, 0.003), at(ell(0.011, 0.02, 0.011), [0, 0.045, 0])), robe.front(x, 0.68, 0.034), [0, 0, x * 2]), mat: i % 2 ? 'metal' : 'wood', col: ['#c98f3c', '#a6b0c4', '#b8483a', '#a6b0c4'][i], h: 0.0075, tris: 60, asym: true, loose: true, skin: wear(b) })),
    ...[['#5fd6e8', 1.5], ['#e86fc0', 1.9], ['#f2c84f', 2.3]].map(([c, a]): Part => ({ name: 'belt stone', n: at(gem(0.026, 0.045), robe.on(a as number, 0.735, 0.035)), mat: 'gem', col: c as string, shine: 0.3, h: 0.0085, tris: 50, asym: true, loose: true, bone: 'hips' })),
    sleeves(b, ROBE), shoes(b, '#3d2f4e', '#46315f'), hands(b, { glove: '#b98a5a', cuff: '#8b5430', roll: '#dba23d' }),
    held(b, -1, [{ name: 'hilt', n: limb([0, -0.15, 0], [0, 0.2, 0], R * 0.95, R * 0.7, 7, 0.006), mat: 'wood', col: '#8a5d3b', h: 0.011, tris: 110, wear: 0.012 }, { name: 'striker', n: U(0.008, at(box(0.075, 0.03, 0.03, 0.01), [0, 0.22, 0]), at(cone([0.06, 0.22, 0], [0.14, 0.215, 0], 0.024, 0.008), [0, 0, 0])), mat: 'metal', col: '#c98f3c', h: 0.009, tris: 170, wear: 0.012 }]),
    held(b, 1, [{ name: 'faceting', n: at(gem(0.082, 0.14), [0.005, 0.16, 0]), mat: 'gem', col: '#5fd6e8', shine: 0.4, h: 0.012, tris: 140 }, { name: 'holder', n: U(0.006, limb([0, -0.1, 0], [0, 0.06, 0], R, R * 0.9, 7, 0.006), at(cone([0, 0.05, 0], [0, 0.1, 0], 0.03, 0.055), [0, 0, 0])), mat: 'metal', col: '#dba23d', h: 0.01, tris: 160, wear: 0.012 }]),
    { name: 'tent flap', n: mirror(at(box(0.012, 0.2, 0.014, 0.008), robe.front(0.145, 0.45, 0.012), [-0.13, 0.5, 0])), mat: 'tunic', paint: flat, col: '#dba23d', h: 0.01, tris: 120, asym: true, loose: true, skin: (x) => ['hips', x > 0 ? 'thigh.L' : 'thigh.R', 0.45 + ss(0.2, 0, Math.abs(x)) * 0.4] },
  ],
});
