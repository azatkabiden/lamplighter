// Ignat, warden of the Abyss: tall and wiry, a caped coat to the heels, peaked cap, gray sideburns, a violet lantern and a ring of keys.
import { at, box, cone, ell, mirror, node, prism, smax, ss, torus, tube, U, V, type Part, type Sdf, type V3 } from '../kit/index.ts';
import { cloth, combed, face, gripOf, hang, hands, held, human, onHead, panel, person, shell, shoes, sleeves, stud, wear } from './human.ts';

const S: V3 = [0.195, 1.36, 0], b = human({ leg: 1.3, arm: 1.1, head: 0.98, shoulder: S, neck: [0, 1.47, 0.015], extra: [hang(1.1, S, 1)] });
const SKIN = '#e2b698', GREY = '#d6d3d8', COAT = '#343a66', CAPE = '#2b2f58', TRIM = '#dba23d', R = gripOf(b);
const coat = shell([[0.2, 0.26, 0.245], [0.6, 0.215, 0.2], [0.88, 0.165, 0.15], [1.02, 0.158, 0.135], [1.24, 0.185, 0.145], [1.38, 0.15, 0.115], [1.48, 0.085, 0.08]], { pleats: [5, 0.013, 0.9], open: 0.75 });
const cape = shell([[1.03, 0.325, 0.245], [1.18, 0.3, 0.225], [1.34, 0.215, 0.165], [1.46, 0.105, 0.1]], { pleats: [6, 0.011, 1.4], open: 1.3 });
const collar = shell([[1.4, 0.14, 0.13], [1.47, 0.11, 0.11], [1.57, 0.15, 0.15, -0.01]], { open: 1.7 }), flat = (x: number, y: number, z: number): V3 => [x + z, 0.5 + y, z];
function head(): Part[] {
  const hair = combed(node((x, y, z) => smax((Math.hypot(x / 0.23, (y - 0.02) / 0.25, (z + 0.03) / 0.228) - 1) * 0.228, 0.62 * z - 0.5 * y - 0.035, 0.012), [0, 0.02, -0.03], 0.27), 0.0035, 40), side = mirror(U(0.018, cone([0.216, 0.02, 0.06], [0.215, -0.11, 0.08], 0.024, 0.042), cone([0.215, -0.11, 0.08], [0.185, -0.23, 0.115], 0.042, 0.012))), tash = mirror(U(0.01, cone([0.008, -0.105, 0.225], [0.075, -0.112, 0.216], 0.016, 0.021), cone([0.075, -0.112, 0.216], [0.15, -0.085, 0.19], 0.02, 0.005)));
  const tilt: V3 = [-0.12, 0, 0.02], P: V3 = [0, 0.14, -0.01], on = (n: Sdf): Sdf => at(n, P, tilt);
  return [
    ...face(b, { skin: SKIN, iris: '#6a5bb0', brow: '#c4c0c8', browW: 1.5, browTilt: -0.007, nose: 1.25, jaw: 0.92, cheek: 0.95, smile: 0.6, old: true, droop: 0.012, ears: true }),
    onHead(b, { name: 'hair', n: hair, mat: 'hair', col: GREY, h: 0.0125, tris: 640, wear: 0.03 }), onHead(b, { name: 'sideburns', n: side, mat: 'hair', col: GREY, h: 0.011, tris: 420, wear: 0.02 }), onHead(b, { name: 'whiskers', n: tash, mat: 'hair', col: '#e8e4e6', h: 0.0085, tris: 280, wear: 0.02 }),
    onHead(b, { name: 'cap band', n: on(node((x, y, z) => smax(Math.abs(Math.hypot(x / 1.0, z / 0.99) - 0.236) - 0.014, Math.abs(y - 0.02) - 0.045, 0.01), [0, 0.02, 0], 0.27)), mat: 'tunic', paint: flat, col: '#6d4fa8', h: 0.0115, tris: 480, wear: 0.02 }),
    onHead(b, { name: 'peaked cap top', n: on(node((x, y, z) => { const Y = y - 0.115 - z * 0.12, r = Math.hypot(x, z); return smax((Math.hypot(r / 0.295, Y / 0.075) - 1) * 0.075, -Y - 0.055, 0.02) * 0.9; }, [0, 0.12, 0], 0.32)), mat: 'tunic', paint: flat, col: COAT, h: 0.0135, tris: 560, wear: 0.03 }),
    onHead(b, { name: 'visor', n: on(node((x, y, z) => { const r = Math.hypot(x / 1.0, (z - 0.05) / 1.12), Y = y + 0.02 - 0.22 * (0.24 - z) * 1.0 - x * x * 0.5 * -1; return smax(smax(Math.abs(Y) - 0.0095, r - 0.265, 0.01), 0.14 - z, 0.012) * 0.85; }, [0, 0, 0.24], 0.24, 1.2)), mat: 'leather', col: '#1f1c2c', h: 0.0105, tris: 330, wear: 0.014 }),
    onHead(b, { name: 'cord', n: on(node((x, y, z) => Math.hypot(Math.hypot(x, z) - 0.25, y + 0.018) - 0.0105, [0, -0.018, 0], 0.27)), mat: 'metal', col: TRIM, h: 0.0062, tris: 700, wear: 0.008 }), onHead(b, { name: 'cockade', n: on(at(U(0.005, ell(0.03, 0.03, 0.013), at(ell(0.012, 0.045, 0.012), [0, 0.01, 0])), [0, 0.045, 0.255])), mat: 'metal', col: TRIM, h: 0.0085, tris: 130, wear: 0.009 }),
  ];
}
function lantern(): Part[] {
  const hex = (r0: number, r1: number, x0: number, x1: number, k = 0.006): Sdf => at(prism(x1 - x0, r0, r1, 6, k), [x1, 0, 0], [0, 0, Math.PI / 2]), bars = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return at(box(0.1, 0.0095, 0.0095, 0.003), [0.265, Math.cos(a) * 0.082, Math.sin(a) * 0.082]); }), metal = (name: string, n: Sdf, tris: number, col = '#4a4650'): Part => ({ name, n, mat: 'metal', col, h: 0.0075, tris: Math.round(tris * 1.35), wear: 0.012 });
  return held(b, 1, [
    metal('lantern bail', U(0.004, tube([[0, -0.075, 0], [0, 0.075, 0]], R * 0.86), tube([[0, -0.075, 0], [0.06, -0.085, 0], [0.13, -0.05, 0]], 0.0105), tube([[0, 0.075, 0], [0.06, 0.085, 0], [0.13, 0.05, 0]], 0.0105)), 240), metal('lantern lid', U(0.006, hex(0.115, 0.03, 0.115, 0.17), hex(0.118, 0.118, 0.17, 0.182)), 150, TRIM), metal('lantern ribs', U(0, bars), 200), metal('lantern bottom', hex(0.105, 0.1, 0.35, 0.385, 0.012), 120, TRIM),
    { name: 'lantern fire', n: at(tube([[0.33, 0, 0], [0.27, 0, 0], [0.2, 0.004, 0]], [0.04, 0.05, 0.006], 0.012)), glow: 'magic', col: '#c07bff', h: 0.0115, tris: 90, noAO: true, cull: false, loose: true },
  ], 'hangL');
}
export default person(b, {
  size: [1.3, 2.2, 0.95], slack: 0.4, tris: 21000,
  parts: () => [
    head(), cloth(b, coat, COAT, { tris: 1700 }), { name: 'placket', n: panel(coat, 0.02, 0.018, 0.25, 1.1, 0.007, 0), mat: 'tunic', paint: flat, col: '#6d4fa8', h: 0.0085, tris: 420, asym: true, skin: wear(b) },
    ...[0.62, 0.74, 0.86, 0.98].flatMap((y) => [-0.055, 0.085].map((x) => stud(coat, b, x, y, 0.0185, TRIM))), { name: 'belt', n: coat.band(0.905, 0.945, 0.022, 0.004), mat: 'strap', paint: (x, y, z) => [x + z, 0.02 - Math.abs(y - 0.925), 0], col: '#54301f', h: 0.0105, tris: 300, wear: 0.012, asym: true, bone: 'hips' },
    { name: 'capelet', n: cape.body, mat: 'tunic', paint: (x, y, z) => [x, y - 1.03, z], col: CAPE, h: 0.0135, tris: 1100, wear: 0.03, soft: [0.012, 0.7], asym: true, skin: (x, y) => ['chest', x > 0 ? 'arm.L' : 'arm.R', 1 - 0.5 * ss(0.15, 0.32, Math.abs(x)) * ss(1.38, 1.2, y)] },
    { name: 'collar', n: collar.body, mat: 'tunic', paint: (x, y, z) => [x, 1.57 - y, z], col: '#6d4fa8', h: 0.011, tris: 520, wear: 0.02, bone: 'chest', asym: true }, { name: 'little chain', n: at(ell(0.028, 0.028, 0.016), cape.front(0, 1.4, 0.008)), mat: 'metal', col: TRIM, h: 0.009, tris: 70, wear: 0.009, bone: 'chest' },
    sleeves(b, COAT), shoes(b, '#26222f', '#2a2d50'), hands(b, { glove: '#d9d2c4', cuff: '#6d4fa8', roll: TRIM }), lantern(),
    { name: 'key ring', n: at(torus(0.05, 0.007), coat.on(-1.2, 0.86, 0.03), [0, -1.2, Math.PI / 2]), mat: 'metal', col: '#8b8794', h: 0.0075, tris: 170, asym: true, bone: 'hips' },
    ...[-0.22, 0, 0.24].map((a, i): Part => { const p = V.add(coat.on(-1.2 + a * 0.35, 0.82, 0.034), [0, 0, 0]); return { name: 'key', n: at(U(0.003, box(0.0065, 0.055, 0.0065, 0.002), at(box(0.017, 0.006, 0.006, 0.002), [0.013, -0.045, 0]), at(box(0.013, 0.006, 0.006, 0.002), [0.01, -0.025, 0]), at(torus(0.017, 0.006), [0, 0.066, 0], [Math.PI / 2, 0, 0])), V.add(p, [0, -0.09, 0]), [0, -1.2, a]), mat: 'metal', col: [TRIM, '#8b8794', '#b06a3a'][i], h: 0.0068, tris: 150, asym: true, loose: true, bone: 'hips' }; }),
  ],
});
