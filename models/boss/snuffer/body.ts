// The Snuffer: the same Ignat, same height and shoulders, but darkness ate the coat, a snuffer cap on the head, a mask on the face, a snuffer in one hand, a dead lantern in the other.
import { at, ball, box, cone, ell, hex, mirror, node, prism, smax, ss, sub, torus, tube, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { cloth, gripOf, hang, hands, held, human, onHead, shell, shoes, sleeves, stud } from '../../people/human.ts';

const S: V3 = [0.195, 1.36, 0];
/** Bones and height exactly as Ignat's: in the finale he rises from the mask in the same pose. */
export const b = human({ leg: 1.3, arm: 1.1, head: 0.98, shoulder: S, neck: [0, 1.47, 0.015], extra: [hang(1.1, S, 1)] });
const COAT = '#3d3a86', CAPE = '#2f2a70', DARK = '#131024', IRON = '#454470', TRIM = '#8a8cc0', R = gripOf(b);
/** Bottom torn into tongues: a is the angle around the body. */
const torn = (a: number, n: number, deep: number): number => deep * (0.55 * Math.abs(Math.sin(a * n + 0.7)) + 0.45 * Math.abs(Math.sin(a * (n * 1.7) + 2.1)));
const ragged = (n: Sdf, y0: number, count: number, deep: number): Sdf => node((x, y, z) => smax(n.f(x, y, z), (y0 + torn(Math.atan2(x, z), count, deep) - y) * 0.7, 0.01), n.c, n.r, 1.3);
export const coat = shell([[0.1, 0.38, 0.37], [0.45, 0.285, 0.28], [0.88, 0.175, 0.16], [1.02, 0.165, 0.142], [1.24, 0.195, 0.152], [1.38, 0.155, 0.12], [1.48, 0.085, 0.08]], { pleats: [6, 0.018, 0.95], open: 0.75 });
const cape = shell([[0.84, 0.43, 0.33, -0.02], [1.06, 0.385, 0.29, -0.01], [1.24, 0.315, 0.235], [1.37, 0.225, 0.175], [1.48, 0.115, 0.11]], { pleats: [7, 0.017, 1.42], open: 1.36 });
const collar = shell([[1.4, 0.15, 0.14], [1.5, 0.15, 0.145], [1.66, 0.23, 0.215, -0.03]], { open: 1.8 });
const flat = (x: number, y: number, z: number): V3 => [x + z, 0.5 + y, z];

/** Mask: a pale oval with a narrow chin. Eyes are cut out and burn, soot trails run down from them. */
export const plate = node((x, y, z) => { const Y = y + 0.02, w = 0.205 - 0.07 * ss(-0.02, -0.25, Y), q = Math.hypot(x / w, Y / 0.268, (z - 0.005) / 0.235); return smax(Math.abs((q - 1) * 0.2) - 0.012, 0.055 - z, 0.012); }, [0, 0, 0.12], 0.34, 1.2);
const eyeAt = (g: Sdf): Sdf => at(g, [0.085, 0.022, 0.212], [0.06, 0.36, 0.28]);
function mask(): Part[] {
  const face = sub(0.008, plate, mirror(eyeAt(ell(0.066, 0.034, 0.06))), at(box(0.045, 0.0045, 0.05, 0.003), [0, -0.165, 0.2]));
  return [
    { name: 'mask', n: face, mat: 'horn', col: (x, y, z) => { const tear = ss(0.019, 0.008, Math.abs(Math.abs(x) - 0.088)) * ss(-0.19, -0.02, y) * ss(0.03, 0, y); return V.mix(V.mix(hex('#cfc6da'), hex('#8c80a8'), ss(0.06, -0.26, y) * 0.75 + ss(0.13, 0.06, z) * 0.4), hex('#2a2140'), tear * 0.85); }, h: 0.0105, tris: 1250, wear: 0.03 },
    { name: 'eyes', n: mirror(eyeAt(ell(0.06, 0.031, 0.02))), mat: 'plain', glow: 'eye', noAO: true, cull: false, h: 0.011, tris: 150, col: (_x, y) => V.mix(hex('#9ffff0'), hex('#0fb8b4'), ss(0.03, -0.01, y)) },
    { name: 'gloom under the mask', n: U(0.05, at(ell(0.19, 0.22, 0.18), [0, 0.02, -0.02]), cone([0, -0.12, -0.02], [0, -0.32, -0.03], 0.1, 0.1)), mat: 'plain', col: DARK, h: 0.02, tris: 420 },
  ];
}
/** Cap like a candle snuffer's: an iron dome with a flared edge, a knob with a ring on top. */
export function hat(): Part[] {
  const tilt: V3 = [-0.34, 0, -0.06], P: V3 = [0, 0.115, -0.045], on = (n: Sdf): Sdf => at(n, P, tilt), H = 0.47;
  const rad = (y: number): number => 0.268 * Math.sqrt(Math.max(0, 1 - (Math.max(0, y) / H) ** 2.3)) + 0.085 * ss(0.13, -0.03, y) ** 1.5;
  const dome = node((x, y, z) => smax(smax((Math.hypot(x, z) - rad(y)) * 0.6, y - H + 0.004, 0.02), -y - 0.03, 0.012), [0, 0.2, 0], 0.48), inside = ell(0.243, 0.36, 0.243);
  const band = (y: number, r: number, o = 0): Sdf => at(torus(rad(y) + o, r), [0, y, 0]);
  const list: Part[] = [
    { name: 'hood cap', n: on(sub(0.01, dome, inside)), mat: 'metal', col: (_x, y) => V.mix(hex('#26234c'), hex('#4c4a8c'), ss(0.05, 0.6, y)), h: 0.0135, tris: 1500, wear: 0.03 },
    { name: 'hood cap rim', n: on(U(0, band(-0.012, 0.018, 0.004), band(0.13, 0.0115), at(cone([0, H - 0.03, 0], [0, H + 0.07, 0], 0.05, 0.026), [0, 0, 0]))), mat: 'metal', col: TRIM, h: 0.0095, tris: 900, wear: 0.012 },
    { name: 'hood cap ring', n: on(at(torus(0.07, 0.0165), [0, H + 0.125, 0], [Math.PI / 2, 0, 0.25])), mat: 'metal', col: TRIM, h: 0.0095, tris: 240, wear: 0.012 },
  ];
  return list.map((p) => onHead(b, { loose: true, ...p }));
}
/** Snuffer: a pole, a hook and a black cap used to cover a flame. Y axis of the fist. */
export function rod(): Part[] {
  const hook = tube([[0, 1.02, 0], [0, 1.2, 0], [0.02, 1.34, 0], [0.1, 1.42, 0], [0.2, 1.4, 0], [0.245, 1.32, 0]], 0.02, 0.01), rad = (y: number): number => 0.155 - 0.3 * (y + 0.12) + 0.03 * ss(-0.05, -0.12, y);
  const bell = node((x, y, z) => smax((Math.hypot(x, z) - Math.max(0.025, rad(y))) * 0.8, Math.abs(y - 0.05) - 0.17, 0.012), [0, 0.05, 0], 0.26), C: V3 = [0.245, 1.12, 0];
  return [
    { name: 'pole', n: tube([[0, -0.86, 0], [0, -0.3, 0], [0.004, 0.4, 0], [0, 1.06, 0]], R * 0.62), mat: 'wood', col: '#3b2c3e', h: 0.0125, tris: 620, wear: 0.014 },
    { name: 'binding', n: U(0.004, [-0.12, -0.06, 0, 0.06, 0.12].map((y) => at(torus(R * 0.62, 0.0115), [0, y, 0]))), mat: 'leather', col: '#5a4470', h: 0.0095, tris: 420, wear: 0.012 },
    { name: 'hook', n: hook, mat: 'metal', col: IRON, h: 0.0105, tris: 420, wear: 0.014 },
    { name: 'couplings', n: U(0, [1.0, 1.09].map((y) => at(torus(R * 0.7, 0.014), [0, y, 0])), at(prism(0.1, 0.03, 0.012, 6, 0.006), [0, -0.9, 0], [Math.PI, 0, 0])), mat: 'metal', col: TRIM, h: 0.0095, tris: 380, wear: 0.012 },
    { name: 'snuffer', loose: true, n: at(bell, C), mat: 'metal', col: '#211d40', h: 0.0105, tris: 640, wear: 0.018 },
    { name: 'snuffer rim', n: at(torus(0.18, 0.0145), V.add(C, [0, -0.118, 0])), mat: 'metal', col: TRIM, h: 0.0085, tris: 420, wear: 0.012 },
  ];
}
/** The same lantern as Ignat's, only without fire: black panes. */
function lantern(): Part[] {
  const hex6 = (r0: number, r1: number, x0: number, x1: number, k = 0.006): Sdf => at(prism(x1 - x0, r0, r1, 6, k), [x1, 0, 0], [0, 0, Math.PI / 2]), bars = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return at(box(0.1, 0.0095, 0.0095, 0.003), [0.265, Math.cos(a) * 0.082, Math.sin(a) * 0.082]); }), metal = (name: string, n: Sdf, tris: number, col = IRON): Part => ({ name, n, mat: 'metal', col, h: 0.0075, tris: Math.round(tris * 1.35), wear: 0.012 });
  return held(b, 1, [
    metal('lantern bail', U(0.004, tube([[0, -0.075, 0], [0, 0.075, 0]], R * 0.86), tube([[0, -0.075, 0], [0.06, -0.085, 0], [0.13, -0.05, 0]], 0.0105), tube([[0, 0.075, 0], [0.06, 0.085, 0], [0.13, 0.05, 0]], 0.0105)), 240), metal('lantern lid', U(0.006, hex6(0.115, 0.03, 0.115, 0.17), hex6(0.118, 0.118, 0.17, 0.182)), 150, TRIM), metal('lantern ribs', U(0, bars), 200), metal('lantern bottom', hex6(0.105, 0.1, 0.35, 0.385, 0.012), 120, TRIM),
    { name: 'dark in the lantern', n: at(ball(0.062), [0.265, 0, 0]), mat: 'gem', shine: 0.3, col: '#2b1748', h: 0.014, tris: 110, noAO: true, cull: false, loose: true },
  ], 'hangL');
}
export const parts = (): (Part | Part[])[] => [
  ...mask().map((p) => onHead(b, p)), ...hat(),
  cloth(b, { ...coat, body: ragged(coat.body, 0.1, 5, 0.16) }, COAT, { tris: 2600, paint: flat, col: (_x, y) => V.mix(hex(DARK), hex(COAT), ss(0.08, 0.6, y)) }),
  ...[0.62, 0.76, 0.9].flatMap((y) => [-0.055, 0.085].map((x) => stud(coat, b, x, y, 0.0185, TRIM))),
  { name: 'belt', n: coat.band(0.905, 0.95, 0.022, 0.004), mat: 'strap', paint: (x, y, z) => [x + z, 0.02 - Math.abs(y - 0.925), 0], col: '#241a33', h: 0.0105, tris: 300, wear: 0.012, asym: true, bone: 'hips' },
  { name: 'capelet', n: ragged(cape.body, 0.84, 6, 0.15), mat: 'tunic', paint: flat, col: (_x, y) => V.mix(hex(DARK), hex(CAPE), ss(0.86, 1.2, y)), h: 0.014, tris: 2300, wear: 0.03, soft: [0.012, 0.7], asym: true, skin: (x, y) => ['chest', x > 0 ? 'arm.L' : 'arm.R', 1 - 0.45 * ss(0.17, 0.36, Math.abs(x)) * ss(1.38, 1.15, y)] },
  { name: 'collar', n: sub(0.02, collar.body, at(box(0.14, 0.3, 0.3, 0.04), [0, 1.72, 0.3])), mat: 'tunic', paint: flat, col: '#4a3f96', h: 0.0115, tris: 720, wear: 0.02, bone: 'chest', asym: true },
  { name: 'capelet chain', n: U(0.003, [-0.06, -0.03, 0, 0.03, 0.06].map((x) => at(torus(0.017, 0.0068), cape.front(x, 1.385 + Math.abs(x) * 0.25, 0.012) as V3, [Math.PI / 2, 0, x * 9]))), mat: 'metal', col: TRIM, h: 0.0068, tris: 380, bone: 'chest', asym: true },
  sleeves(b, COAT), shoes(b, '#1b1626', '#241d38'), hands(b, { glove: '#67639e', cuff: '#2f2a70', roll: TRIM }), held(b, -1, rod()), lantern(),
];
