// Mint, the herbalist: small, in a wide hat with a sprig of mint, ginger braids, a cape, a herb basket on the elbow.
import { at, box, cone, disp, ell, M, mirror, node, smax, ss, torus, tube, U, V, type Part, type V3 } from '../kit/index.ts';
import { Bunch, ribbon } from '../common/lib.ts';
import { belt, boots, cloth, face, gripOf, hang, hands, held, human, locks, onHead, panel, person, plait, shell, sleeves, stud, wear } from './human.ts';

const S: V3 = [0.185, 0.99, 0], b = human({ leg: 0.9, arm: 0.88, head: 1.02, shoulder: S, neck: [0, 1.07, 0.01], extra: [['braid.L', 'head', [0.2, 1.24, 0.05]], ['braid.R', 'head', [-0.2, 1.24, 0.05]], hang(0.88, S, 1)] });
const SKIN = '#f3bd94', HAIR = '#c65a24', DRESS = '#4f8f56', HAT = '#7d9a4a', R = gripOf(b);
const dress = shell([[0.17, 0.335, 0.32], [0.38, 0.29, 0.275], [0.58, 0.205, 0.19], [0.69, 0.165, 0.145], [0.86, 0.19, 0.155], [1.0, 0.165, 0.13], [1.1, 0.085, 0.08]], { pleats: [8, 0.016, 0.64], open: 0.5 });
const shawl = shell([[0.77, 0.295, 0.235], [0.93, 0.275, 0.21], [1.03, 0.19, 0.155], [1.11, 0.105, 0.1]], { pleats: [7, 0.01, 1.0], open: 0.98 });
const flat = (x: number, y: number, z: number): V3 => [x + z, 0.5 + y, z];
/** Sprig of mint: pairs of rounded leaves. */
function sprig(q: Bunch, from: V3, dir: V3, n: number, size: number, a: V3 = [0.05, 0.2, 0.06], c: V3 = [0.3, 0.6, 0.2]): void {
  const side = V.norm(V.cross(dir, [0.3, 0.2, 1]));
  for (let i = 0; i < n; i++) { const p = V.add(from, V.mul(dir, i * size * 0.62)), k = size * (1 - (0.45 * i) / n), turn = V.norm(V.add(V.mul(side, Math.cos(i * 1.5)), V.mul(V.cross(side, dir), Math.sin(i * 1.5)))); for (const s of [1, -1]) { const e = V.add(V.mul(turn, s * k), V.mul(dir, k * 0.45)); q.add(ribbon([p, V.add(p, V.mul(e, 0.5)), V.add(p, V.add(e, [0, -k * 0.15, 0]))], k * 0.42, V.add(dir, [0, 0.4, 0.2]), { prof: (t) => Math.sin(Math.PI * Math.min(0.97, t * 0.8 + 0.2)), ao: 0.75 }), a, c); } }
}
function head(): Part[] {
  const turn = M.euler([0, 0.15, -0.03], [-0.42, 0, 0.07]), lay = (n: Part['n']): Part['n'] => n && at(n, turn.t, [-0.42, 0, 0.07]), wave = (x: number, z: number): number => 0.024 * Math.sin(Math.atan2(x, z) * 3 + 0.7) - 0.3 * Math.max(0, Math.hypot(x, z) - 0.24) ** 1.6;
  const brim = node((x, y, z) => { const r = Math.hypot(x, z); return smax(Math.abs(y - wave(x, z)) - 0.013, r - 0.45, 0.018) * 0.85; }, [0, 0, 0], 0.5, 1.2), crown = U(0.05, cone([0, 0.02, 0], [0.01, 0.17, 0], 0.232, 0.15), cone([0.01, 0.17, 0], [0.05, 0.32, -0.05], 0.15, 0.065), cone([0.05, 0.32, -0.05], [0.13, 0.36, -0.1], 0.06, 0.028)), q = new Bunch();
  const root = (x: number, y: number, z: number): V3 => M.pt(turn, [x, y, z]);
  sprig(q, root(0.19, 0.07, 0.13), V.norm([0.5, 0.8, 0.1]), 5, 0.1); sprig(q, root(0.21, 0.06, 0.08), V.norm([0.9, 0.5, -0.2]), 5, 0.095); sprig(q, root(0.16, 0.07, 0.17), V.norm([0.1, 0.9, 0.35]), 4, 0.09);
  const flowers = [[0.16, 0.09, 0.195], [0.215, 0.1, 0.11], [0.11, 0.075, 0.225]] as const;
  return [
    ...face(b, { skin: SKIN, iris: '#3f8f45', brow: HAIR, nose: 0.85, cheek: 1.12, smile: 0.72, freckles: '#c0693f' }),
    onHead(b, { name: 'hat brim', n: lay(brim), mat: 'tunic', paint: flat, col: (x, y, z) => V.mul([0.2, 0.32, 0.075], 0.85 + 0.25 * Math.sin(Math.hypot(x, z) * 90)), h: 0.0125, tris: 900, wear: 0.03, asym: true }),
    onHead(b, { name: 'cap crown', n: lay(disp(crown, (x, y) => 0.005 * Math.sin(y * 60 + x * 8), 0.007)), mat: 'tunic', paint: flat, col: HAT, h: 0.0125, tris: 620, wear: 0.03, asym: true }),
    onHead(b, { name: 'ribbon', n: lay(at(torus(0.226, 0.016, 0.028, 0.01), [0, 0.05, 0])), mat: 'tunic', paint: flat, col: '#d9a13a', h: 0.01, tris: 300, wear: 0.012, asym: true }),
    onHead(b, { name: 'mint', mesh: q.part().mesh, col: q.part().col, mat: 'hair', asym: true, loose: true, noAO: true }),
    ...flowers.map((p, i): Part => onHead(b, { name: 'chamomile', n: at(U(0.004, ell(0.013, 0.013, 0.013), Array.from({ length: 6 }, (_, k) => at(ell(0.017, 0.012, 0.006), [Math.cos(k * 1.047) * 0.022, Math.sin(k * 1.047) * 0.022, 0]))), root(p[0], p[1], p[2]), [-0.5, 0.5 - i * 0.2, 0]), mat: 'horn', col: '#f4ecd6', h: 0.0055, tris: 150, asym: true, loose: true })),
    onHead(b, { name: 'hair', n: at(ell(0.232, 0.245, 0.225), [0, 0.018, -0.038]), mat: 'hair', col: HAIR, h: 0.014, tris: 520, wear: 0.03 }),
    locks(b, [[[[0.01, 0.2, 0.17], [-0.06, 0.17, 0.225], [-0.13, 0.09, 0.215]], 0.042, 0.02], [[[0.02, 0.2, 0.17], [0.09, 0.165, 0.222], [0.155, 0.08, 0.2]], 0.042, 0.02], [[[-0.09, 0.19, 0.15], [-0.17, 0.12, 0.17], [-0.215, -0.03, 0.12]], 0.045, 0.024], [[[0.09, 0.19, 0.15], [0.18, 0.11, 0.165], [0.22, -0.03, 0.11]], 0.045, 0.024], [[[-0.02, 0.2, 0.17], [-0.03, 0.17, 0.228], [-0.055, 0.115, 0.232]], 0.026, 0.014]], HAIR),
    onHead(b, { name: 'braids', n: plait([[0.2, -0.09, 0.04], [0.235, -0.2, 0.09], [0.225, -0.32, 0.15], [0.2, -0.45, 0.17], [0.19, -0.56, 0.165]], 0.05, 10), mat: 'hair', col: HAIR, h: 0.0085, tris: 640, wear: 0.02, mirror: true, loose: true, skin: (_x, y) => ['head', 'braid.L', ss(1.14, 1.28, y)] }),
    onHead(b, { name: 'bow ties', n: U(0.006, at(ell(0.036, 0.021, 0.02), [0.222, -0.53, 0.175], [0, 0, 0.4]), at(ell(0.036, 0.021, 0.02), [0.162, -0.53, 0.175], [0, 0, -0.4]), at(ell(0.017, 0.02, 0.022), [0.192, -0.53, 0.18])), mat: 'tunic', paint: flat, col: '#d9a13a', h: 0.009, tris: 130, mirror: true, loose: true, bone: 'braid.L' }),
  ];
}
function basket(): Part[] {
  const wall = node((x, y, z) => { const r = Math.hypot(y / 1.25, z), w = 0.1 + (0.36 - x) * 0.28, a = Math.atan2(z, y / 1.25), weave = 0.004 * Math.sin(a * 12) * Math.sin(x * 80); return smax(Math.max(Math.abs(r - w) - 0.013 - weave, r - w - 0.2), Math.abs(x - 0.29) - 0.085, 0.01) * 0.8; }, [0.29, 0, 0], 0.22, 1.3), rim = node((x, y, z) => Math.hypot(Math.hypot(y / 1.25, z) - 0.15, x - 0.205) - 0.016, [0.205, 0, 0], 0.23), q = new Bunch();
  for (const [y, z, s] of [[-0.09, 0.03, 0.9], [-0.03, -0.05, 1.1], [0.05, 0.04, 1], [0.1, -0.02, 0.9], [0, 0.07, 0.85]]) sprig(q, [0.23, y, z], V.norm([-1, y * 3, z * 4]), 4, 0.085 * s);
  sprig(q, [0.23, 0.02, 0], [-1, 0.1, 0.1], 5, 0.08, [0.2, 0.06, 0.3], [0.6, 0.3, 0.75]);
  return held(b, 1, [
    { name: 'bail', n: tube([[0.21, -0.18, 0], [0.1, -0.16, 0], [0.015, -0.1, 0], [0, 0, 0], [0.015, 0.1, 0], [0.1, 0.16, 0], [0.21, 0.18, 0]], R * 0.86, 0.01), mat: 'wood', col: '#9c6c45', h: 0.011, tris: 300, wear: 0.014 },
    { name: 'basket', n: wall, mat: 'wood', col: '#b98a4e', h: 0.0105, tris: 900, wear: 0.014 }, { name: 'basket bottom', n: at(ell(0.03, 0.135, 0.11), [0.36, 0, 0]), mat: 'wood', col: '#7b5a34', h: 0.013, tris: 90 },
    { name: 'basket edge', n: rim, mat: 'wood', col: '#8a5d3b', h: 0.01, tris: 320, wear: 0.014 }, { ...q.part(), name: 'herbs', mat: 'hair', group: undefined, sway: undefined },
  ], 'hangL');
}
export default person(b, {
  size: [1.1, 1.75, 0.95], slack: 0.4, tris: 21500,
  parts: () => [
    head(), cloth(b, dress, DRESS, { tris: 1700 }), belt(b, dress, 0.69, 0.028, '#7a4526'), stud(dress, b, 0, 0.69, 0.028),
    { name: 'apron', n: panel(dress, 0, 0.12, 0.29, 0.665, 0.009, 0.004), mat: 'tunic', paint: (x, y, z) => [x, y - 0.29, z], col: '#eadcb8', h: 0.0115, tris: 420, wear: 0.02, asym: true, skin: wear(b) },
    { name: 'pocket', n: panel(dress, 0.02, 0.065, 0.43, 0.54, 0.009, 0.02), mat: 'tunic', paint: flat, col: '#d9a13a', h: 0.0105, tris: 150, wear: 0.014, asym: true, skin: wear(b) },
    { name: 'cape', n: shawl.body, mat: 'knit', paint: flat, col: '#c4dcae', h: 0.0125, tris: 1000, wear: 0.03, soft: [0.012, 0.7], asym: true, skin: (x, y) => ['chest', x > 0 ? 'arm.L' : 'arm.R', 1 - 0.5 * ss(0.14, 0.3, Math.abs(x)) * ss(1.04, 0.9, y)] },
    { name: 'clasp', n: at(ell(0.03, 0.03, 0.017), shawl.front(0, 1.02, 0.008)), mat: 'metal', col: '#dba23d', h: 0.009, tris: 70, wear: 0.009, bone: 'chest' },
    sleeves(b, '#38784a'), boots(b, '#74482b', '#94633a'), hands(b, { skin: SKIN }), basket(),
    { name: 'handbag', n: at(box(0.055, 0.06, 0.032, 0.022), dress.on(-1.25, 0.62, 0.035), [0.12, -1.25, 0]), mat: 'leather', col: '#8b5430', h: 0.0115, tris: 130, wear: 0.02, asym: true, bone: 'hips' },
    { name: 'flap', n: at(mirror(box(0.058, 0.03, 0.037, 0.016)), V.add(dress.on(-1.25, 0.65, 0.035), [0, 0, 0]), [0.12, -1.25, 0]), mat: 'leather', col: '#6b3f22', h: 0.011, tris: 90, wear: 0.02, asym: true, bone: 'hips' },
  ],
});
