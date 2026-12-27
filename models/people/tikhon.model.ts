// Tikhon, the old guide: a lopsided earflap hat, a white beard to the waist, a fur-lined sheepskin coat, a backpack above the head, a staff with flags.
import { at, box, cone, disp, ell, hex, limb, mirror, node, noise3, offset, sheet, smax, ss, sub, torus, tube, U, V, type Part, type Sdf, type V3 } from '../kit/index.ts';
import { belt, boots, cloth, combed, face, gripOf, hands, held, human, onHead, panel, person, shell, sleeves, wear } from './human.ts';

const b = human({ leg: 0.96, arm: 1.04, head: 1.04, stance: 0.02, shoulder: [0.24, 1.03, 0.0], neck: [0, 1.13, 0.05], extra: [['beard', 'head', [0, 1.2, 0.22]], ['ear.L', 'head', [0.24, 1.56, 0.04]], ['ear.R', 'head', [-0.24, 1.56, 0.04]]] });
const SKIN = '#dd9f7c', FUR = '#f0e4cc', COAT = '#3f6b78', R = gripOf(b);
const coat = shell([[0.24, 0.335, 0.31], [0.5, 0.31, 0.295, 0.01], [0.7, 0.29, 0.265, 0.015], [0.92, 0.28, 0.225, 0.005], [1.05, 0.215, 0.165], [1.15, 0.12, 0.11, 0.01]], { pleats: [5, 0.01, 0.65], open: 0.55, k: 0.04 });
/** Fur: tufts. */
const shaggy = (n: Sdf, amp = 0.009, f = 30): Sdf => disp(n, (x, y, z) => amp * (noise3(x * f, y * f * 0.7, z * f) + 0.5 * Math.sin((x + z) * f * 1.7 + y * 25)), amp * 1.6);
const fur = (n: Sdf, o: Part): Part => ({ name: 'fur', n: shaggy(n), mat: 'hair', col: FUR, h: 0.0145, tris: 500, wear: 0.03, asym: true, ...o });
function head(): Part[] {
  const cap = node((x, y, z) => smax((Math.hypot(x / 0.255, (y - 0.05) / 0.27, (z + 0.02) / 0.25) - 1) * 0.25, 0.09 - y + (z > 0 ? 0 : z * 0.55), 0.02), [0, 0.1, -0.02], 0.3), front = node((x, y, z) => smax(Math.abs((Math.hypot(x / 0.258, (z + 0.02) / 0.255) - 1) * 0.255 - 0.012) - 0.024, smax(Math.abs(y - 0.185) - 0.07, 0.02 - z, 0.02), 0.025), [0, 0.185, 0.1], 0.32);
  const ear = U(0.03, at(ell(0.034, 0.085, 0.08), [0.275, 0.1, 0.01], [0, 0, -0.5]), at(ell(0.03, 0.1, 0.075), [0.37, 0.035, 0.015], [0, 0, 1.0]));
  const beard = combed(sub(0.02, U(0.07, at(ell(0.225, 0.14, 0.16), [0, -0.165, 0.055]), at(ell(0.17, 0.2, 0.105), [0, -0.33, 0.14]), at(ell(0.1, 0.17, 0.07), [0.01, -0.52, 0.17])), at(ell(0.19, 0.125, 0.3), [0, 0.02, 0.2]), at(ell(0.05, 0.022, 0.12), [0, -0.143, 0.24])), 0.009, 42), tash = mirror(U(0.014, cone([0.01, -0.1, 0.23], [0.09, -0.12, 0.22], 0.024, 0.03), cone([0.09, -0.12, 0.22], [0.17, -0.2, 0.2], 0.03, 0.008)));
  return [
    ...face(b, { skin: SKIN, iris: '#4f7fa8', brow: '#f4ecd8', browW: 2.1, browTilt: -0.006, nose: 1.75, cheek: 1.18, smile: 0.7, old: true, squint: 0.016, lash: '#5a3a2c' }),
    onHead(b, { name: 'beard', n: beard, mat: 'hair', col: (_x, y) => V.mix([0.82, 0.76, 0.64], [0.62, 0.54, 0.44], ss(1.2, 0.8, y)), h: 0.0125, tris: 1500, wear: 0.03, asym: true, loose: true, skin: (_x, y) => ['head', 'beard', ss(0.98, 1.2, y)] }),
    onHead(b, { name: 'whiskers', n: tash, mat: 'hair', col: '#f8f0dd', h: 0.0095, tris: 300, wear: 0.02 }),
    onHead(b, { name: 'beanie', n: cap, mat: 'leather', col: '#8a4a2c', h: 0.014, tris: 480, wear: 0.03 }), onHead(b, fur(front, { name: 'visor', tris: 620, h: 0.0125 })),
    onHead(b, fur(ear, { name: 'hat ears', tris: 520, h: 0.0125, mirror: true, bone: 'ear.L' })), onHead(b, fur(at(ell(0.2, 0.12, 0.09), [0, -0.05, -0.2]), { name: 'nape', tris: 260 })),
    onHead(b, { name: 'lapel pin', n: at(U(0.004, ell(0.034, 0.034, 0.012), at(ell(0.018, 0.018, 0.02), [0, 0, 0.004])), [0, 0.2, 0.285], [-0.1, 0, 0]), mat: 'metal', col: '#dba23d', h: 0.008, tris: 100, wear: 0.009, loose: true }),
  ];
}
function pack(): Part[] {
  const roll = (y: number, r: number, w: number, col: string, z: number): Part => ({ name: 'bedroll', n: at(node((x, Y, Z) => { const q = Math.hypot(Y, Z); return smax(q - r + 0.004 * Math.sin(q * 170), Math.abs(x) - w, 0.02); }, [0, 0, 0], Math.hypot(r, w)), [0, y, z]), mat: 'tunic', paint: (x, Y, Z) => [x, 0.5 + Y, Z], col, h: 0.0145, tris: 340, wear: 0.03, bone: 'chest' });
  const strap = (x: number, y: number, z: number, r: number): Part => ({ name: 'strap', n: at(node((X, Y, Z) => smax(Math.abs(Math.hypot(Y, Z) - r) - 0.012, Math.abs(X) - 0.02, 0.006), [0, 0, 0], r + 0.03), [x, y, z]), mat: 'leather', col: '#54301f', h: 0.011, tris: 170, wear: 0.012, bone: 'chest', asym: true });
  return [
    { name: 'backpack', n: at(offset(box(0.17, 0.2, 0.09, 0.06), 0.015), [0, 0.87, -0.32], [0.06, 0, 0]), mat: 'leather', col: '#6f7a45', h: 0.0155, tris: 420, wear: 0.03, bone: 'chest' },
    { name: 'flap', n: at(offset(box(0.175, 0.07, 0.1, 0.05), 0.014), [0, 1.03, -0.33], [0.06, 0, 0]), mat: 'leather', col: '#59643a', h: 0.0145, tris: 260, wear: 0.03, bone: 'chest' },
    ...[-1, 1].map((s): Part => ({ name: 'backpack pocket', n: at(box(0.045, 0.085, 0.06, 0.03), [s * 0.205, 0.8, -0.32]), mat: 'leather', col: '#7f8a50', h: 0.013, tris: 150, wear: 0.025, bone: 'chest' })),
    roll(1.19, 0.085, 0.27, '#b8483a', -0.33), ...[-0.16, 0.16].map((x) => strap(x, 1.19, -0.33, 0.092)), roll(0.62, 0.07, 0.22, '#4f7fa8', -0.32), ...[-0.13, 0.13].map((x) => strap(x, 0.62, -0.32, 0.077)),
    { name: 'braces', n: mirror(node((x, y, z) => smax(Math.abs(coat.f(x, y, z) - 0.012) - 0.012, Math.abs(x - 0.15) - 0.028, 0.008) + Math.max(0, 0.72 - y), [0.15, 0.95, 0], 0.4)), mat: 'strap', paint: (x) => [x, 0.028 - Math.abs(x - 0.15), 0], col: '#54301f', h: 0.0115, tris: 560, wear: 0.014, bone: 'chest', asym: true },
    { name: 'kettle', n: at(sub(0.01, U(0.01, cone([0, -0.04, 0], [0, 0.05, 0], 0.07, 0.078), at(torus(0.08, 0.011), [0, 0.06, 0])), at(cone([0, 0, 0], [0, 0.12, 0], 0.06, 0.068))), [-0.31, 0.68, -0.27], [0.1, 0, 0.12]), mat: 'metal', col: '#5a5663', h: 0.008, tris: 560, wear: 0.02, bone: 'chest', asym: true },
  ];
}
function staff(): Part[] {
  const flag = (y: number, col: string, k: number): Part => { const c = hex(col), m = sheet((u, v) => { const t = u, w = 0.004 + 0.08 * (1 - t); const r = 0.03 + t * 0.27, a = 0.9 + k * 0.5, q = 0.03 * Math.sin(t * 5 + k) * t; return [r * Math.cos(a) - q * Math.sin(a), y + (v * 2 - 1) * w, -r * Math.sin(a) - q * Math.cos(a)]; }, 8, 3, { hem: 0.004 }); return { name: 'pennon', mesh: m, mat: 'leather', col: V.mul(c, 1.5), asym: true }; };
  return held(b, -1, [
    { name: 'staff', n: tube([[0.01, -0.82, 0], [-0.006, -0.4, 0.004], [0, 0, 0], [0.008, 0.5, 0], [-0.01, 0.95, 0.01]], [R * 0.8, R * 0.95, R, R * 0.95, R * 0.85], 0.008), mat: 'wood', col: '#8a5d3b', h: 0.0125, tris: 420, wear: 0.014 },
    { name: 'pommel', n: U(0.012, at(torus(0.085, 0.02), [-0.01, 1.05, 0.01], [Math.PI / 2, 0, 0]), at(ell(0.03, 0.04, 0.03), [-0.01, 0.96, 0.01])), mat: 'wood', col: '#6b4228', h: 0.011, tris: 260, wear: 0.014 }, { name: 'handbell', n: at(cone([0, -0.02, 0], [0, 0.03, 0], 0.034, 0.018), [-0.01, 1.03, 0.01]), mat: 'metal', col: '#dba23d', h: 0.009, tris: 90, wear: 0.01 },
    { name: 'staff horseshoe', n: limb([0.01, -0.86, 0], [0.01, -0.74, 0], R * 0.7, R * 1.05, 7, 0.006), mat: 'metal', col: '#5a5663', h: 0.011, tris: 80, wear: 0.012 },
    flag(0.82, '#d8483a', 0), flag(0.65, '#e8b23c', 1.6), flag(0.48, '#4f9fb8', 3),
  ]);
}
export default person(b, {
  size: [1.3, 1.95, 1.45], slack: 0.4, tris: 24900,
  parts: () => [
    head(), cloth(b, coat, COAT, { mat: 'leather', paint: undefined, tris: 1500 }), fur(coat.band(0.235, 0.33, 0.04, -0.006), { name: 'hem fur', h: 0.0125, tris: 1150, skin: wear(b) }), fur(panel(coat, 0, 0.04, 0.3, 1.05, 0.016, -0.004), { name: 'placket', tris: 420, h: 0.0135, skin: wear(b) }),
    fur(at(torus(0.165, 0.06, 0.055), [0, 1.12, 0.02], [0.18, 0, 0]), { name: 'ruff', h: 0.013, tris: 760, bone: 'chest' }), belt(b, coat, 0.68, 0.034, '#54301f', { n: coat.band(0.646, 0.714, 0.03, 0.006), tris: 360 }), { name: 'buckle', n: at(sub(0.004, box(0.045, 0.042, 0.012, 0.01), box(0.024, 0.022, 0.04, 0.005)), coat.front(0, 0.68, 0.042)), mat: 'metal', col: '#dba23d', h: 0.009, tris: 160, wear: 0.01, bone: 'hips' },
    sleeves(b, COAT, { mat: 'leather' }), boots(b, '#5a4636', '#e6d8bc'), hands(b, { glove: '#c98a3a', cuff: '#e6d8bc', roll: '#8b5430' }), pack(), staff(),
    { name: 'map', n: at(limb([-0.1, 0, 0], [0.1, 0.02, 0], 0.03, 0.03, 8, 0.004), V.add(coat.on(1.15, 0.66, 0.05), [0, 0.02, 0]), [0, 0.4, 1.1]), mat: 'horn', col: '#e8d9ae', h: 0.0105, tris: 110, asym: true, bone: 'hips' },
    { name: 'felt boots upper', n: at(ell(0.23, 0.12, 0.2), [0, 0.56, 0]), mat: 'tunic', paint: (x, y, z) => [x, 0.5 + y, z], col: '#5b4a3c', h: 0.02, tris: 120, bone: 'hips' },
  ],
});
