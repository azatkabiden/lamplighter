// Cloaks and quilted jackets: fire, Ignat's lanterns, wings, a paper envelope.
import { boots, gloves, sleeves, trousers, tunic } from '../../hero/body.model.ts';
import { hexMix, ss, TAU, type Part, type V3 } from '../../kit/index.ts';
import { bracer, cloak, dress, flat, jacket, kilt, mantlet, METAL, onBack, onPad, dome, plain, quilt, seat, studs, thickSleeve, wraps } from '../../armor/kit.ts';
import { at, backLight, box, brim, cage, cap, cone, ell, flame, glass, grade, hood, leaf, light, M, NO, onHat, rim, teeth, tm, torus, tube, U, type Parts } from './kit.ts';

const { gold, brass, steel } = METAL;
const { tunic: _, ...BARE } = NO;
export const hands = (glove: string, cuff: string, roll: string): Part[] => dress(gloves(), { gloves: glove, cuffs: cuff, 'cuff roll': roll, 'cuff strap': cuff });
export const feet = (boot: string, cuff: string, metal: string): Part[] => dress(boots(), { boots: boot, 'boot tops': cuff, straps: cuff, 'boot buckle': metal });
export const legs = (col: string): Part[] => dress(trousers(), { pants: col });
export const arms = (col: Part['col']): Part[] => dress(sleeves(), { sleeves: { col, ...plain } });

/** First Fire: a hood with a flame crest, the cloak burns from the hem. */
export function firstFire(): Parts {
  const burn = grade([0.2, '#ffd764'], [0.36, '#ff9a34'], [0.58, '#dd4a24'], [0.9, '#7c1f2c'], [1.15, '#5d1a2c']), tongues: V3[] = [[0.315, 0.13, 0.17], [0.335, 0.03, 0.24], [0.335, -0.08, 0.27], [0.325, -0.19, 0.24], [0.27, -0.3, 0.18]];
  return [
    dress(tunic(), { ...BARE, tunic: '#43232f', belt: '#2c1a20', buckle: gold }), legs('#33222e'), feet('#3a2428', '#b8402a', gold), hands('#4a2a2a', '#b8402a', gold), arms('#7c2a2c'), bracer(gold),
    cloak({ own: true, col: burn, open: 2.15, low: 0.2, wide: 0.52, deep: 0.38, waves: 5, nu: 64, hem: teeth(9, 0.17, 0.8) }),
    mantlet({ own: true, col: grade([0.82, '#ffb040'], [0.95, '#e2562a'], [1.12, '#8a2430']), front: 0.42, long: 0.12, wide: 0.38, jag: [11, 0.13], nu: 78, waves: 0.4, gap: 0.036 }),
    hood('#97262c', '#ffb040'),
    ...tongues.map(([y, z, h], i) => onHat(at(flame(h, 0.06 - i * 0.004, [0.012 * (i % 2 ? 1 : -1), 0, -0.05]), [0, y, z]), light({ name: 'fire crest', col: i % 2 ? '#ff7a26' : '#ffa63c', tris: 250, bone: 'head' }))),
    onPad(U(0.006, at(dome([0.13, 0.1, 0.13], -0.09), [0.03, 0.13, 0], [Math.PI, 0, 0]), at(torus(0.124, 0.014), [0.03, 0.14, 0])), { name: 'bowl', col: brass, tris: 330 }),
    ...[[0, 0, 0.24], [0.055, 0.045, 0.16], [-0.05, 0.03, 0.17], [0.01, -0.06, 0.17]].map(([x, z, h], i) => onPad(at(flame(h, 0.046, [0.02 * (i % 2 ? 1 : -1), 0, -0.02]), [0.03 + x, 0.12, z]), { ...light({ name: 'fire in the bowl', col: i ? '#ff7a26' : '#ffa63c', tris: 90 }), asym: false })),
    { name: 'ember', n: tm(ell(0.034, 0.045, 0.016), seat(0, 0.94, 0.02)), ...light({ col: '#ff9434' }), bone: 'chest' }, { name: 'setting', n: tm(torus(0.045, 0.009), M.mul(seat(0, 0.94, 0.02), M.euler([0, 0, 0], [Math.PI / 2, 0, 0]))), mat: 'metal', col: gold, h: 0.0075, tris: 170, wear: 0.01, asym: true, bone: 'chest', loose: true },
  ];
}

/** Ignat's Cloak: an old lamplighter's hat, a long patched cloak, two lanterns on a yoke: two charges. */
export function ignatCloak(): Parts {
  const wool = '#4b5a78', dark = '#323d56', H: V3 = [0.262, 0.27, 0.268], pole = (x: number, y: number, z: number): V3 => [x, y, z];
  return [
    dress(tunic(), { ...BARE, tunic: '#5d5148', belt: '#4a3324', buckle: brass, placket: '#7a6a5a' }), legs('#3e3a48'), feet('#4a3428', '#6b5242', brass), hands('#6e4a34', dark, '#8a6a4c'), arms(wool),
    cloak({ own: true, col: wool, open: 2.1, low: 0.2, wide: 0.52, deep: 0.38, waves: 3 }), mantlet({ own: true, col: dark, front: 0.32, long: 0.2, wide: 0.42, waves: 0.8, gap: 0.034 }),
    // raised collar behind the hat
    { name: 'collar', n: { ...torus(0.27, 0.02, 0.085, 0.012), f: (x, y, z) => Math.max(Math.abs(Math.hypot(x, (z + 0.02) * 1.08) - 0.255 - (y - 1.15) * 0.35) - 0.017, Math.abs(y - 1.18) - 0.09 - 0.02 * Math.cos(Math.atan2(x, -z)), z - 0.07) * 0.8, c: [0, 1.18, 0], r: 0.4 }, mat: 'tunic', ...plain, col: wool, h: 0.0115, tris: 520, wear: 0.02, asym: true, bone: 'chest', loose: true },
    onHat(U(0.012, cap(H, 0.17, 0.05), brim(0.37, 0.168, (a) => 0.02 + 0.03 * Math.cos(a * 2 + 0.3), 0.012), at({ ...cone([0, 0.1, 0], [0.015, 0.5, -0.03], 0.225, 0.195) }, [0, 0, -0.035])), { name: 'hat', mat: 'tunic', ...plain, col: '#39404f', tris: 1300, soft: [0.012, 0.5] }),
    onHat(at(torus(0.226, 0.018, 0.03, 0.006), [0.002, 0.212, -0.035]), { name: 'hat ribbon', mat: 'strap', col: '#8a4a34', tris: 300 }), onHat(at(box(0.036, 0.034, 0.012, 0.006), [0, 0.212, 0.21]), { name: 'hat buckle', mat: 'metal', col: brass, tris: 110, h: 0.008 }),
    onHat(at(ell(0.21, 0.035, 0.2), [0.02, 0.6, -0.066], [0.1, 0, -0.08]), { name: 'hat top', mat: 'tunic', ...plain, col: '#39404f', tris: 200, loose: true }),
    // yoke and two lanterns behind the shoulders
    onBack(tube([pole(-0.36, 0.2, 0.09), pole(-0.18, 0.235, 0.1), pole(0, 0.225, 0.1), pole(0.18, 0.235, 0.1), pole(0.36, 0.2, 0.09)], 0.018), { name: 'yoke', mat: 'wood', col: '#8a6238', tris: 260, loose: true }),
    ...[-0.34, 0.34].flatMap((x) => [onBack(at(cage(0.085, 0.078), [x, 0.03, 0.12]), { name: 'lantern', mat: 'metal', col: brass, tris: 460, h: 0.0085, loose: true }), backLight(at(glass(0.092, 0.092), [x, 0.03, 0.12]), { name: 'lantern light' })]),
    // patches
    ...[[-0.1, -0.24, 0.3, '#a8604a'], [0.12, -0.1, -0.2, '#7f945f']].map(([x, y, r, col]): Part => onBack(tm(box(0.055, 0.05, 0.011, 0.006), M.euler([x as number, y as number, 0.082 - (y as number) * 0.1], [0.12, 0, r as number])), { name: 'patch', mat: 'cloth', ...flat, col: col as string, tris: 90, loose: true, bone: (y as number) < -0.25 ? 'cloak2' : 'chest' })),
    studs([[0.34, 0.98], [-0.34, 0.98]], 0.018, brass, 0.02, { loose: true }),
  ];
}

/** Draft: a winged cap, cloak tails like two streams of air, a whirl on the back. */
export function draft(): Parts {
  const g = quilt(0.062, 0.0075), sky = grade([0.24, '#f4fbfb'], [0.55, '#a9dcdf'], [1.1, '#4d9bb0']), H: V3 = [0.268, 0.285, 0.272];
  const wing = (s: number): Part[] => [[0, 2], [1, 3]].map((row) => onHat(U(0, ...row.map((i) => tm(leaf(0.36 - i * 0.06, 0.05, 0.0165, -0.03), M.euler([s * (0.258 + i * 0.004), 0.07 - i * 0.02, 0.03 - i * 0.022], [-0.2 - i * 0.2, 0, -s * (0.02 + i * 0.015)])))), { name: 'hood wing', mat: 'plain', col: (_x, y) => hexMix('#cfe9ec', '#ffffff', ss(1.45, 1.6, y)) as V3, tris: 430, h: 0.0098 }));
  const curl = (turns: number, r: number): V3[] => Array.from({ length: 22 }, (_, i) => { const t = i / 21, a = t * TAU * turns; return [Math.cos(a) * r * (0.12 + 0.88 * t), Math.sin(a) * r * (0.12 + 0.88 * t), 0]; });
  return [
    jacket(g, 0.008, { col: '#dfeef0', tris: 1700 }), thickSleeve(0.012, null, 0.004, { col: '#dfeef0', tris: 620 }), kilt({ low: 0.57, wide: 0.28, col: '#dfeef0', waves: [5, 0.012], tris: 600 }),
    dress(tunic(), { ...BARE, tunic: '', placket: '', belt: { col: '#3b7f96', tris: 560, h: 0.0078 }, buckle: steel }), legs('#456a80'), dress(boots(), { boots: '#e6eef0', 'boot tops': '', straps: '', 'boot buckle': steel }), wraps('#7fc2cc'), hands('#6f93a4', '#dfeef0', '#7fc2cc'),
    cloak({ own: true, col: sky, open: 2.25, low: 0.22, wide: 0.5, deep: 0.36, waves: 5, nu: 48, hem: (u) => 0.5 * Math.exp(-(((u - 0.5) / 0.17) ** 2)) + 0.05 * Math.abs(((u * 8) % 1) * 2 - 1) }),
    mantlet({ own: true, col: '#7cc3cd', front: 0.55, long: 0.05, wide: 0.33, jag: [7, 0.1], waves: 0.4, nu: 48, gap: 0.04 }),
    onHat(U(0.014, cap(H, 0.165, -0.12), rim(H, 0.165, -0.12, 0.022, 0.014)), { name: 'beanie', mat: 'leather', col: '#3f8299', tris: 1200 }), ...wing(1), ...wing(-1),
    onHat(U(0, at(ell(0.02, 0.05, 0.05), [0.272, 0.05, -0.02]), at(ell(0.02, 0.05, 0.05), [-0.272, 0.05, -0.02])), { name: 'hood badge', mat: 'metal', col: steel, tris: 220 }),
    onBack(tm(tube(curl(2.1, 0.125), 0.0115), M.euler([0, 0.02, 0.085])), { ...light({ col: '#7fe6f4', name: 'vortex' }), tris: 420, h: 0.0095 }),
    onPad(U(0.004, ...[0, 1, 2].map((i) => tm(leaf(0.24 - i * 0.035, 0.05, 0.019), M.euler([0.03 + i * 0.03, 0.13 - i * 0.014, -0.02], [-1.0 - i * 0.12, 0, -0.5 - i * 0.18])))), { name: 'shoulder plumage', mat: 'plain', col: '#ffffff', tris: 560, h: 0.009, loose: true }),
  ];
}

/** Letter Without an Address: a paper hat, a sealed envelope on the back, an airmail-striped edge. */
export function blankLetter(): Parts {
  const paper = '#f3ead2', red = '#c23b34', blue = '#33589a', post = (x: number, y: number, z: number): V3 => { const q = ((Math.atan2(x, z) * 3.2 + y * 4) % 1 + 1) % 1; return y < 0.52 ? hexMix(q < 0.25 ? red : q > 0.5 && q < 0.75 ? blue : paper, paper, 0) as V3 : hexMix(paper, '#d8cba8', ss(0.7, 1.1, y) * 0.5) as V3; };
  const hat = (x: number, y: number, z: number): number => { const t = (y - 0.08) / 0.44, half = 0.2 * Math.max(0, 1 - t) ** 0.8 + 0.014; return Math.max((y - 0.53 + Math.abs(x) * 1.4) * 0.6, (Math.abs(z + 0.03) - half - 0.04) * 0.7, 0.16 - y, Math.hypot(x * 1.02, z + 0.01) - 0.262 - ss(0.2, 0.26, y) * 0.2); };
  const band = (x: number, y: number, z: number): number => { const Y = y - 0.03; return Math.max(Math.abs(Math.hypot(x * 1.02, (z + 0.01) * (z < 0 ? 1.1 : 1)) - 0.262 - (Y - 0.1) * 0.05) - 0.017, Math.abs(Y - 0.165) - 0.052) * 0.85; };
  return [
    jacket(quilt(0.062, 0.0075), 0.008, { col: '#4a5f94', tris: 1700 }), thickSleeve(0.012, null, 0.004, { col: '#4a5f94', tris: 620 }), kilt({ low: 0.56, wide: 0.29, col: '#4a5f94', waves: [5, 0.012], tris: 600 }),
    dress(tunic(), { ...NO, belt: { col: '#7a4630', tris: 560, h: 0.0078 }, buckle: gold }), legs('#3a4260'), feet('#7b4a2c', paper, gold), hands('#8d5832', red, paper),
    cloak({ own: true, col: post, open: 2.2, low: 0.4, wide: 0.44, deep: 0.33, waves: 3, nu: 40 }), mantlet({ own: true, col: blue, front: 0.5, long: 0.02, wide: 0.32, waves: 0.3, gap: 0.03 }),
    onHat({ f: hat, c: [0, 0.3, -0.03], r: 0.48 }, { name: 'paper hood', mat: 'plain', col: paper, tris: 620, h: 0.012 }),
    onHat({ f: band, c: [0, 0.16, -0.03], r: 0.42 }, { name: 'hood turnback', mat: 'plain', col: (x, _y, z) => { const q = ((Math.atan2(x, z) * 1.6) % 1 + 1) % 1; return hexMix(q < 0.26 ? red : q > 0.5 && q < 0.76 ? blue : paper, paper, 0) as V3; }, tris: 1300, h: 0.0105 }),
    // envelope: body, flap, wax seal
    onBack(tm(box(0.205, 0.145, 0.028, 0.012), M.euler([0, 0, 0.075])), { name: 'envelope', mat: 'plain', col: paper, tris: 260, loose: true }),
    onBack({ f: (x, y, z) => Math.max(-0.02 - y + Math.abs(x) * 0.78, y - 0.142, Math.abs(z - 0.108) - 0.0075) * 0.75, c: [0, 0.06, 0.108], r: 0.26 }, { name: 'envelope flap', mat: 'plain', col: '#fff8e4', tris: 150, loose: true, h: 0.009 }),
    ...[1, -1].flatMap((s) => [tube([[s * 0.198, -0.138, 0.102], [s * 0.03, -0.01, 0.104]], 0.0095), tube([[s * 0.2, 0.14, 0.116], [0, -0.02, 0.116]], 0.0095)].map((n) => onBack(n, { name: 'fold', mat: 'plain', col: '#b9a578', tris: 110, h: 0.0088, loose: true }))),
    onBack(at(U(0.01, ell(0.044, 0.044, 0.016), ...[0, 1, 2, 3, 4].map((i) => at(ell(0.018, 0.018, 0.012), [Math.cos(i * 1.257) * 0.036, Math.sin(i * 1.257) * 0.036, 0]))), [0, -0.01, 0.122]), { name: 'sealing wax', mat: 'plain', col: red, tris: 240, h: 0.0085, loose: true }),
    backLight(at(torus(0.022, 0.005), [0, -0.01, 0.139], [Math.PI / 2, 0, 0]), { name: 'seal', col: '#ffcf7a', tris: 120, h: 0.007 }),
    // letters tucked in the belt and a stamp corner on the shoulder
    ...[[1.9, 0.12, paper], [2.15, -0.2, '#e6d6ac']].map(([a, r, col]): Part => ({ name: 'letter', n: tm(box(0.06, 0.045, 0.011, 0.006), seat(a as number, 0.7, 0.03, r as number)), mat: 'plain', col: col as string, h: 0.008, tris: 70, asym: true, bone: 'hips', loose: true })),
    onPad(at(dome([0.15, 0.15, 0.15], 0.05), [0, 0, 0]), { name: 'shoulder strap', mat: 'tunic', ...plain, col: red, tris: 260 }), onPad(at(torus(0.142, 0.01), [0, 0.05, 0]), { name: 'shoulder strap piping', col: gold, tris: 180 }),
  ];
}
