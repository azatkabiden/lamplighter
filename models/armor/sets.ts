// Eight sets. Each is a function rare → parts: the common item is plain, the rare one has pattern, metal and extra shape.
import { boots, gloves, sleeves, trousers, tunic, cape } from '../hero/body.model.ts';
import { at, ball, box, cone, ell, fell, hexMix, M, rng, ss, sub, TAU, tm, torus, tube, U, V, type Part, type Sdf, type V3 } from '../kit/index.ts';
import { bell, belt, bracer, cloak, cord, dome, dress, edge, greave, jacket, kilt, knee, layer, mantlet, METAL, on, onBack, onPad, panel, flat, plain, quilt, ringMask, sash, seat, shoulder, studs, thickSleeve, wraps } from './kit.ts';

type Parts = (Part | Part[])[];
const { gold, brass, steel, dark, copper } = METAL;
const NO_TUNIC = { tunic: '', placket: '', button: '' } as const, NO_BAG = { bag: '', flap: '', clasp: '', purse: '', lace: '', strap: '' } as const;
const hands = (glove: string, cuff: string, roll: string): Part[] => dress(gloves(), { gloves: glove, cuffs: cuff, 'cuff roll': roll, 'cuff strap': cuff });
const feet = (boot: string, cuff: string, metal: string): Part[] => dress(boots(), { boots: boot, 'boot tops': cuff, straps: cuff, 'boot buckle': metal });
const legs = (col: string): Part[] => dress(trousers(), { pants: col });

/** Courier's Jacket: quilt ridges, a bedroll and a letter case on the back. No cloak, legs are free. */
export function messenger(rare: boolean): Parts {
  const body = rare ? '#e3d2ac' : '#c9ac78', under = rare ? '#2f4f8c' : '#7b5a3a', trim = rare ? '#2f4f8c' : '#8a5a34', g = quilt(0.062, 0.0075);
  return [
    jacket(g, 0.008, { col: body, tris: 1900 }), thickSleeve(0.008, (t) => 0.0062 * Math.cos((t * TAU) / 0.066) * ss(0.02, 0.09, t) * ss(0.5, 0.42, t), 0.008, { col: body, tris: 800, h: 0.0115 }),
    kilt({ low: 0.56, wide: 0.29, col: body, waves: [5, 0.012], tris: 700, ...(rare ? {} : plain) }),
    { name: 'hem', n: layer((x, y, z) => Math.max(Math.abs(x) - 0.03, Math.abs(y - 0.92) - 0.17, 0.02 - z), 0.012, 0.012), mat: 'tunic', ...plain, col: trim, h: 0.0098, tris: 170, wear: 0.014, asym: true, skin: (_x, y) => ['spine', 'chest', 1 - ss(0.84, 1, y)] },
    studs((rare ? [-0.42, 0.42] : [0]).flatMap((a) => [0.82, 0.89, 0.96].map((y) => [a, y] as const)), rare ? 0.017 : 0.0145, rare ? gold : '#5c3a22', 0.02),
    dress(tunic(), { ...NO_TUNIC, belt: '#6a4128', strap: '#54301f', purse: '', lace: '', bag: '#8a5a34', flap: rare ? '#2f4f8c' : '#a8713f' }),
    legs(rare ? '#34466e' : '#5b4a44'), dress(boots(), { boots: '#7b4a2c', 'boot tops': '', straps: '', 'boot buckle': gold }), wraps(rare ? '#e3d2ac' : '#b39768'), hands('#8d5832', trim, body),
    // bedroll across the back, a leather case under it
    onBack(tm(node2(0.24, 0.062, 0.006), M.euler([0, 0.05, 0.03], [0, 0, Math.PI / 2 + 0.1])), { name: 'bedroll', mat: 'cloth', ...flat, col: under, h: 0.0115, tris: 420 }),
    onBack(U(0, ...[-0.13, 0.13].map((x) => tm(torus(0.066, 0.011), M.euler([x, 0.05 + x * 0.1, 0.03], [0, 0, Math.PI / 2 + 0.1])))), { name: 'bedroll straps', col: '#54301f', tris: 260, h: 0.009 }),
    onBack(tm(cone([0, -0.2, 0], [0, 0.2, 0], 0.036, 0.036), M.euler([0, -0.085, 0.02], [0, 0, Math.PI / 2 - 0.5])), { name: 'case', col: '#8a5a34', tris: 200 }),
    onBack(U(0, ...[-0.2, 0, 0.2].map((y) => tm(torus(0.037, 0.0085), M.mul(M.euler([0, -0.085, 0.02], [0, 0, Math.PI / 2 - 0.5]), M.euler([0, y, 0]))))), { name: 'case rim', mat: 'metal', col: rare ? gold : brass, tris: 260, h: 0.0085 }),
    ...(rare ? [
      // winged epaulettes and wings on the boots: a courier
      onPad(at(dome([0.155, 0.15, 0.15], 0.05), [0, 0, 0]), { name: 'shoulder strap', mat: 'tunic', ...plain, col: '#2f4f8c', tris: 260 }),
      onPad(U(0.004, ...[0, 1, 2].map((i) => tm(ell(0.05 - i * 0.008, 0.012, 0.017), M.euler([0.02 + i * 0.012, 0.15 - i * 0.014, -0.012 - i * 0.026], [0.35, 0.5, -0.35 - i * 0.1])))), { name: 'shoulder strap wing', col: gold, tris: 260, h: 0.0075 }),
      { name: 'boot wing', n: U(0.004, ...[0, 1, 2].map((i) => tm(ell(0.013, 0.017, 0.062 - i * 0.012), M.euler([0.248, 0.2 - i * 0.036, -0.05 + i * 0.006], [0.55 - i * 0.16, -0.15, 0])))), mat: 'metal', col: gold, h: 0.0078, tris: 260, wear: 0.01, bone: 'shin.L', mirror: true } satisfies Part,
    ] : []),
  ];
}
/** Roll with flat ends along Y. */
const node2 = (half: number, r: number, k: number): ReturnType<typeof cone> => { const c = cone([0, -half, 0], [0, half, 0], r, r); return { ...c, f: (x, y, z) => { const q = Math.atan2(x, z), d = Math.hypot(x, z) - r - k * Math.sin(q + Math.hypot(x, z) * 60); return Math.max(d * 0.85, Math.abs(y) - half); } }; };

/** Keeper's Shell: cuirass, large pauldrons, tassets, greaves. Widest of all. */
export function keeper(rare: boolean): Parts {
  const plate = rare ? '#6f84b4' : steel, trim = rare ? gold : dark, cloth = rare ? '#7c2436' : '#6b4038';
  const chest = (x: number, y: number, z: number): number => { const a = Math.abs(Math.atan2(x, z)); return Math.max(0.79 - y - 0.03 * Math.cos(a * 2), y - (1.085 - 0.05 * Math.exp(-((a / 0.5) ** 2))), Math.hypot(Math.abs(x) - 0.26, y - 1.06) < 0.13 ? 0.13 - Math.hypot(Math.abs(x) - 0.26, y - 1.06) : -1); };
  const crest = (x: number): number => 0.012 * Math.max(0, 1 - Math.abs(x) / 0.05);
  const steelTasset = (a: number, w: number, low: number): Part[] => { const X = seat(a, 0.71, 0.016), n = tm(box(w, (0.72 - low) / 2, 0.014, 0.02), M.mul(X, M.euler([0, -(0.72 - low) / 2 + 0.03, 0.018], [0.12, 0, 0]))), side = Math.sin(a) > 0.2 ? 'thigh.L' : 'thigh.R'; return [{ name: 'tassets', n, X, mat: 'metal', col: plate, h: 0.0098, tris: 150, wear: 0.014, asym: true, skin: () => ['hips', side, 0.45] }]; };
  return [
    dress(tunic(), { ...NO_BAG, placket: '', button: '', tunic: { col: cloth, ...(rare ? {} : { paint: plain.paint }) }, belt: '#54301f', buckle: rare ? gold : steel }),
    { name: 'cuirass', n: { ...layer((x, y, z) => chest(x, y, z), 0.026, 0.004), f: (x, y, z) => layer((a, b, c) => chest(a, b, c), 0.026 + (z > 0 ? crest(x) : 0), 0.004).f(x, y, z) }, mat: 'metal', col: plate, h: 0.0105, tris: 1500, wear: 0.02, asym: true, skin: (_x, y) => ['spine', 'chest', 1 - ss(0.8, 0.92, y)], cull: 0.03 },
    { name: 'cuirass trim', n: edge(chest, 0.009, 0.036, 0.002), mat: 'metal', col: trim, h: 0.0092, tris: 900, wear: 0.01, asym: true, skin: (_x, y) => ['spine', 'chest', 1 - ss(0.8, 0.92, y)] },
    shoulder({ r: 0.186, plates: 3, col: plate, trim }),
    ...[0.42, -0.42, 1.25, -1.25, 2.3, -2.3].filter((a) => Math.abs(a - 1.25) > 0.1).flatMap((a) => steelTasset(a, Math.abs(a) < 1 ? 0.075 : 0.085, 0.53)),
    legs('#4c4652'), feet('#5a4238', '#6b5346', trim), greave(plate), knee(plate), hands('#6b4a38', rare ? '#7c2436' : '#4c4652', '#8a6a4c'), bracer(plate), dress(sleeves(), { sleeves: { col: cloth, paint: plain.paint } }),
    studs([[0.62, 0.84], [-0.62, 0.84], [0.62, 0.92], [-0.62, 0.92]], 0.013, trim, 0.03),
    ...(rare ? [
      // beacon on the chest and crests on the shoulders
      { name: 'beacon', n: tm(U(0.003, cone([0, -0.055, 0], [0, 0.03, 0], 0.026, 0.017), at(box(0.026, 0.006, 0.02, 0.004), [0, 0.034, 0]), at(cone([0, 0, 0], [0, 0.026, 0], 0.021, 0.003), [0, 0.062, 0]), ...[-1, 1].flatMap((s) => [0, 1].map((k) => tm(box(0.03, 0.0055, 0.008, 0.003), M.euler([s * 0.062, 0.05 + (k - 0.5) * 0.03, -0.004], [0, 0, s * (k - 0.5) * 0.7]))))), seat(0, 0.94, 0.034)), mat: 'metal', col: gold, h: 0.0072, tris: 420, wear: 0.01, asym: true, bone: 'chest' } satisfies Part,
      { name: 'beacon fire', n: tm(ball(0.0145), M.mul(seat(0, 0.94, 0.04), M.euler([0, 0.05, 0.008]))), glow: 'eye', col: '#ffd27a', h: 0.007, tris: 60, asym: true, bone: 'chest', loose: true } satisfies Part,
      onPad(tm(sub(0, { ...torus(0.196, 0.012, 0.04, 0.008) }, at(box(0.3, 0.3, 0.3), [0, 0, 0.36])), M.euler([-0.01, 0, 0], [Math.PI / 2, 0, 0.3])), { name: 'crest', col: gold, tris: 300 }),
    ] : []),
  ];
}

/** Bellringer's Mail: long knitted steel, a surcoat and little bells. */
export function ringer(rare: boolean): Parts {
  const mail = rare ? '#71829c' : '#50565f', cloth = rare ? '#6d2f74' : '#6f4c5e', brassy = rare ? gold : brass;
  const knit = (k: number) => ({ mat: 'knit' as const, paint: (x: number, y: number, z: number): V3 => [Math.atan2(x, z) * 0.26 * k, y * k, 0] });
  const bells: V3[] = [-1.25, -0.75, 0.75, 1.75, 2.5, -1.9, -2.6].map((a) => [a, 0.7, 0.03]);
  return [
    jacket(null, 0, { name: 'chainmail', col: mail, ...knit(1.05), wear: 0.02 }), { ...thickSleeve(0.004, null, 0.004, { col: mail, mat: 'knit' }), paint: (x, y, z) => { const q = V.sub([x, y, z], [0.417, 0.86, 0.03]); return [Math.atan2(q[2], q[1] + q[0]) * 0.13 * 1.05, V.dot(q, V.norm([0.6, -0.65, 0.35])) * 1.05, 0]; } },
    kilt({ low: 0.44, wide: 0.31, col: mail, zig: 0.035, tris: 1200, ...knit(1.05) }),
    panel({ name: 'surcoat front', col: cloth, w: [0.105, 0.125], top: 1.06, low: 0.46, point: 0.05, band: rare }), panel({ name: 'surcoat back', col: cloth, a: Math.PI, w: [0.12, 0.17], top: 1.05, low: 0.5, point: 0.05, band: rare }),
    belt(0.7, 0.78, '#5a3a26', { off: 0.022 }), dress(tunic(), { ...NO_TUNIC, ...NO_BAG, belt: '', buckle: '' }),
    { name: 'buckle', n: tm(U(0.004, torus(0.034, 0.009), at(ball(0.014), [0, 0, 0])), M.mul(seat(0, 0.74, 0.055), M.euler([0, 0, 0], [Math.PI / 2, 0, 0]))), mat: 'metal', col: brassy, h: 0.0072, tris: 220, wear: 0.01, asym: true, bone: 'hips', loose: true },
    { name: 'handbells', n: U(0, ...bells.map(([a, y, k]) => at(bell(rare ? 0.029 : 0.025), on(a, y, k + 0.028)))), mat: 'metal', col: brassy, h: 0.0078, tris: 860, wear: 0.01, asym: true, skin: (x) => ['hips', x > 0 ? 'thigh.L' : 'thigh.R', 0.7] },
    legs('#4a4350'), feet('#5e4436', '#7a5a44', brassy), hands('#6e4a36', cloth, '#8a6a4c'), dress([], {}),
    // shoulder mantle: common has a leather pad with a jingle bell, rare has the bell itself
    ...(rare ? [
      onPad(at(dome([0.168, 0.18, 0.168], -0.005), [0.004, 0, 0]), { name: 'bell pauldron', col: gold, tris: 420 }),
      onPad(node3(0.174, -0.004, 0.015), { name: 'bell lip', col: gold, tris: 240 }), onPad(at(torus(0.026, 0.008), [0, 0.196, 0], [Math.PI / 2, 0, 0]), { name: 'eyelet', col: gold, tris: 130, h: 0.0072 }),
      onPad(node3(0.157, 0.07, 0.009), { name: 'bell band', col: '#6d2f74', mat: 'metal', tris: 200 }),
      studs([[0.0, 0.94]], 0.03, gold, 0.03), bracer(gold),
    ] : [shoulder({ r: 0.155, plates: 2, col: '#6b4630', mat: 'leather' }), onPad(at(bell(0.03), [0.1, 0.12, 0.06]), { name: 'jingle', col: brass, tris: 150, h: 0.0072 })]),
    { name: 'collar', n: layer(ringMask(1.02, 1.09), 0.02, 0.012), mat: 'knit', paint: (x, y, z) => [Math.atan2(x, z) * 0.4, y * 1.5, 0], col: mail, h: 0.0105, tris: 340, asym: true, skin: () => ['chest', 'chest', 1] },
  ];
}
const node3 = (R: number, y0: number, r: number): ReturnType<typeof torus> => at(torus(R, r), [0.004, y0, 0]);

/** Hunter's Coat: a pelt on the shoulders, a quiver on the back, fringe. */
export function hunter(rare: boolean): Parts {
  const hide = rare ? '#4f6a3a' : '#6d7440', fur = rare ? '#b9b4b0' : '#8a6242', R = rng(5);
  const tuft = (a: number, y: number, k: number, s: number): ReturnType<typeof ell> => tm(ell(0.046 * s, 0.07 * s, 0.036 * s), M.mul(seat(a, y, k), M.euler([0, 0, 0], [0.45, 0, R.r(-0.25, 0.25)])));
  const collar = [...Array(15)].flatMap((_, i) => { const a = 0.5 + (i / 14) * (TAU - 1); return [tuft(a, 1.055, 0.03, 1), tuft(a + 0.15, 0.985, 0.03, 1.1)]; });
  const arrows = [[-0.034, -0.016], [-0.012, 0.028], [0.008, -0.026], [0.034, 0.014]].map(([x, z], i) => [x, z, 0.05 + 0.02 * (i % 3)] as const), Q = M.euler([-0.02, 0.02, 0.045], [0, 0, 0.8]);
  return [
    dress(tunic(), { ...NO_BAG, tunic: { col: hide, ...(rare ? {} : { paint: plain.paint }) }, placket: '#4a3424', button: { col: rare ? steel : '#c9b48a', asym: true }, belt: '#5e3c26', buckle: rare ? steel : brass }),
    { name: 'fur', n: U(0.012, ...collar), mat: 'fur', col: fur, h: 0.0125, tris: 1500, wear: 0.03, asym: true, skin: (x, y) => ['chest', x > 0 ? 'arm.L' : 'arm.R', 1 - 0.45 * ss(0.12, 0.24, Math.abs(x)) * ss(0.9, 1.05, y)], cull: 0.02 },
    onPad(U(0.014, ...[0, 1, 2, 3, 4].flatMap((i) => [0, 1].map((j) => { const a = -1.2 + i * 0.6, t = 0.5 + j * 0.55; return tm(ell(0.05, 0.074, 0.036), M.frame([Math.sin(t) * 0.142 * Math.cos(a), Math.cos(t) * 0.142, Math.sin(t) * 0.15 * Math.sin(a)], [Math.cos(t) * Math.cos(a), -Math.sin(t) - 0.3, Math.cos(t) * Math.sin(a)], [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)])); }))), { name: 'shoulder fur', mat: 'fur', col: fur, tris: 620, h: 0.0125, cull: 0.02 }),
    sash([-0.73, 1, 0], 0.88, 0.024, '#54301f', { off: 0.004 }), dress(sleeves(), { sleeves: { col: hexMix(hide, '#3a2c20', 0.25) as V3, paint: plain.paint } as Part }),
    legs('#6a4c36'), feet('#5e3f2a', fur, brass), hands('#7b5234', '#5e3c26', '#a07a50'),
    // fringe along the hem
    { name: 'fringe', n: U(0, ...[...Array(26)].map((_, i) => { const a = (i / 26) * TAU, r = 0.312, y = 0.475; return tm(ell(0.017, 0.045, 0.008), M.euler([Math.sin(a) * r, y - 0.012 * (i % 2), (Math.cos(a) * r) / 1.17], [0, a, 0])); })), mat: 'leather', col: '#7d5a38', h: 0.0075, tris: 900, wear: 0.012, asym: true, tuck: true, loose: true, skin: (x) => ['hips', x > 0 ? 'thigh.L' : 'thigh.R', 1 - 0.72 * ss(0, 0.13, Math.abs(x))] },
    onBack(tm(cone([0, -0.2, 0], [0, 0.16, 0], 0.052, 0.066), Q), { name: 'quiver', col: '#7d4f30', tris: 380 }),
    onBack(tm(U(0, at(torus(0.066, 0.01), [0, 0.15, 0]), at(torus(0.058, 0.009), [0, -0.1, 0])), Q), { name: 'quiver rim', mat: rare ? 'metal' : 'leather', col: rare ? steel : '#54301f', tris: 260, h: 0.009 }),
    onBack(tm(U(0, ...arrows.map(([x, z, y]) => tube([[x, 0.05, z], [x * 1.3, 0.2 + y, z * 1.3]], 0.0105))), Q), { name: 'arrows', mat: 'wood', col: '#b98a55', tris: 380, h: 0.0072 }),
    onBack(tm(U(0, ...arrows.map(([x, z, y], i) => tm(ell(0.024, 0.042, 0.012), M.euler([x * 1.3, 0.2 + y, z * 1.3], [0, i, 0])))), Q), { name: 'fletching', mat: 'plain', col: rare ? '#e8e2d2' : '#c4503a', tris: 420, h: 0.0066, loose: true }),
    ...(rare ? [
      { name: 'fangs', n: U(0, ...[-0.36, -0.18, 0, 0.18, 0.36].map((a) => tm(cone([0, 0.016, 0], [0, -0.032, 0.004], 0.0115, 0.002), seat(a, 0.955 + a * a * 0.35, 0.02)))), mat: 'horn', col: '#efe6cc', h: 0.0062, tris: 300, wear: 0.008, asym: true, bone: 'chest', loose: true } satisfies Part,
      cord([-0.62, -0.36, -0.18, 0, 0.18, 0.36, 0.62].map((a) => on(a, 0.972 + a * a * 0.35, 0.016)), 0.006, '#54301f', { name: 'fang cord', bone: 'chest', skin: undefined }),
      bracer(steel), { name: 'wolf badge', n: tm(U(0.004, ell(0.03, 0.034, 0.012), at(cone([0, 0, 0], [0.006, 0.028, 0], 0.012, 0.002), [0.016, 0.022, 0]), at(cone([0, 0, 0], [-0.006, 0.028, 0], 0.012, 0.002), [-0.016, 0.022, 0]), at(ell(0.012, 0.016, 0.014), [0, -0.02, 0.01])), seat(-0.62, 0.98, 0.034)), mat: 'metal', col: steel, h: 0.0068, tris: 260, wear: 0.01, asym: true, bone: 'chest' } satisfies Part, knee('#6b4630', { mat: 'leather' }),
    ] : []),
  ];
}

/** Lamplighter's Cloak, rare: a second cape tier, lantern clasps on a chain, copper on the shoulders. The common one is the hero's own clothes. */
export function lamplighter(rare: boolean): Parts {
  if (!rare) return [tunic(), trousers(), boots(), sleeves(), gloves(), cape()];
  const lamp = (s: number): V3 => on(s * 0.62, 1.015, 0.052);
  return [
    dress(tunic(), { tunic: '#22406e', placket: '#3b62a0', strap: '', purse: '', lace: '' }), legs('#3a3450'), feet('#6e3f2a', '#a8452f', gold), hands('#8d5832', '#8a2c2a', gold), dress(sleeves(), { sleeves: '#3b62a0' }),
    dress(cape(), { cape: { col: '#a5282c', loose: true, tuck: true }, cloak: '' }), cloak({ col: '#a5282c', band: true, low: 0.21, wide: 0.5, deep: 0.37, open: 2.25 }),
    mantlet({ name: 'upper tier', col: '#d2953a', front: 0.55, long: 0.12, wide: 0.33, gap: 0.052, band: true, nu: 44, waves: 0.6 }),
    // lantern lid on each shoulder
    onPad(at(dome([0.12, 0.085, 0.12], 0.02, 0.022), [0.03, 0.135, 0]), { name: 'lantern lid', loose: true, col: copper, tris: 260 }), onPad(at(torus(0.12, 0.012), [0.03, 0.154, 0]), { name: 'lid rim', loose: true, col: gold, tris: 200 }), onPad(U(0.004, at(ball(0.022), [0.03, 0.228, 0]), at(cone([0, 0, 0], [0, 0.035, 0], 0.014, 0.004), [0.03, 0.242, 0])), { name: 'lid knob', loose: true, col: gold, tris: 130, h: 0.0078 }),
    ...[1, -1].map((s): Part => ({ name: 'lantern clasp', n: at(U(0.003, cone([0, -0.026, 0], [0, -0.018, 0], 0.027, 0.027), cone([0, 0.018, 0], [0, 0.034, 0], 0.029, 0.008), ...[0, 1, 2, 3].map((i) => tube([[Math.sin(i * 1.57 + 0.8) * 0.023, -0.02, Math.cos(i * 1.57 + 0.8) * 0.023], [Math.sin(i * 1.57 + 0.8) * 0.023, 0.02, Math.cos(i * 1.57 + 0.8) * 0.023]], 0.0042))), lamp(s)), mat: 'metal', col: gold, h: 0.0068, tris: 230, wear: 0.008, asym: true, bone: 'chest', loose: true })),
    ...[1, -1].map((s): Part => ({ name: 'clasp light', n: at(ell(0.017, 0.02, 0.017), lamp(s)), glow: 'eye', col: '#ffd27a', h: 0.008, tris: 40, asym: true, bone: 'chest', loose: true })),
    bracer(gold),
  ];
}

const BAG = M.euler([0.25, 0.6, 0.14], [0.02, 0.95, 0.07]), inBag = (n: Sdf, o: Part): Part => ({ ...o, n: tm(n, BAG), X: BAG, wear: 0.02, asym: true, bone: 'bag' });
/** Herbalist's Robe: long skirts, a capelet of leaves, a herb bag, vials on the belt. */
export function herbalist(rare: boolean): Parts {
  const robe = rare ? '#5f9468' : '#93a56c', leafy = rare ? '#2f7a4c' : '#5d8040', cream = rare ? '#efe2c0' : '#d9c9a0', R = rng(3);
  const vials: readonly (readonly [number, string])[] = [[-0.72, '#7be08a'], [-1.05, '#ffb35c'], [-1.38, '#8fd0ff']];
  const herbs = [...Array(16)].map((_, i): V3 => [Math.cos(i * 2.4) * 0.1 * Math.sqrt(i / 16), 0.09 + R.r(0, 0.035), -0.01 + Math.sin(i * 2.4) * 0.05 * Math.sqrt(i / 16)]);
  return [
    dress(tunic(), { strap: '', purse: '', lace: '', bag: '#b08850', flap: leafy, tunic: { col: robe, ...(rare ? {} : { paint: plain.paint }) }, placket: '', button: '', belt: '#8a6a44', buckle: rare ? copper : brass }),
    cloak({ name: 'robe skirts', coat: true, col: robe, open: 1.6, low: 0.29, wide: 0.43, deep: 0.38, top: 0.75, band: rare, waves: 3.5 }),
    panel({ name: 'apron', col: cream, w: [0.12, 0.16], top: 1.04, low: 0.475, band: rare }),
    mantlet({ name: 'lower leaves', col: leafy, front: 0.34, long: 0.23, wide: 0.44, jag: [9, 0.09], gap: 0.03, waves: 0.3, nu: 72, own: true }), mantlet({ name: 'upper leaves', col: hexMix(leafy, '#c8d868', 0.35) as V3, front: 0.42, long: 0.11, wide: 0.35, jag: [8, 0.075], gap: 0.05, waves: 0.3, nu: 64, own: true }),
    thickSleeve(0.014, null, 0.01, { col: cream }), legs('#6b5a48'), feet('#7a5a3a', leafy, brass), hands('#94683e', robe, cream),
    { name: 'vials', n: U(0, ...vials.map(([a]) => at(U(0.006, ball(0.028), cone([0, 0.02, 0], [0, 0.05, 0], 0.012, 0.012)), on(a, 0.69, 0.036)))), mat: 'gem', col: (x, y, z) => { let best = 9, c = '#ffffff'; for (const [a, k] of vials) { const p = on(a, 0.69, 0.036), d = Math.hypot(x - p[0], y - p[1], z - p[2]); if (d < best) { best = d; c = k; } } return hexMix(c, c, 0) as V3; }, shine: 0.25, h: 0.0085, tris: 330, asym: true, skin: () => ['hips', 'thigh.R', 0.75] },
    { name: 'corks', n: U(0, ...vials.map(([a]) => at(cone([0, 0.048, 0], [0, 0.066, 0], 0.013, 0.015), on(a, 0.69, 0.036)))), mat: rare ? 'metal' : 'wood', col: rare ? copper : '#a87c4c', h: 0.0068, tris: 150, asym: true, skin: () => ['hips', 'thigh.R', 0.75] },
    // bunch of herbs sticking out of the bag
    inBag(U(0.01, ...herbs.map((p, i) => at(fell(0.036, 0.034, 0.032, 10, 0.01, i + 1), p))), { name: 'herbs', mat: 'moss', col: '#6f9a45', tris: 420, h: 0.0125 }),
    inBag(U(0, ...herbs.slice(0, rare ? 9 : 5).map((p, i) => at(ell(0.022, 0.018, 0.022), V.add(V.mul(p, 1.05), [0, 0.03, i % 2 ? 0.022 : -0.01])))), { name: 'flowers', mat: 'plain', col: (x) => hexMix('#f2c84c', rare ? '#d678c8' : '#f6f0dc', x > 0.25 ? 1 : 0) as V3, tris: 320, h: 0.008, loose: true }),
    ...(rare ? [onPad(U(0.003, ...[0, 1, 2, 3, 4].map((i) => tm(ell(0.02, 0.012, 0.042), M.euler([0.03 + Math.sin(i * 1.257) * 0.034, 0.172, Math.cos(i * 1.257) * 0.034], [0, i * 1.257, 0])))), { name: 'flower on the shoulder', mat: 'plain', col: '#f0a8d8', tris: 300, h: 0.0085, loose: true }), onPad(at(ball(0.02), [0.03, 0.182, 0]), { name: 'core', col: gold, tris: 60, h: 0.0085, loose: true })] : []),
  ];
}

/** Miner's Overalls: canvas, leather apron, a lamp on the shoulder, rope and pickaxe on the back. */
export function miner(rare: boolean): Parts {
  const canvas = rare ? '#41618a' : '#5f6f80', shirt = rare ? '#d8b98a' : '#b99a74', hide = '#7a4c2e', trim = rare ? brass : '#8b95a8';
  const L = M.euler([0.02, 0.17, 0.035], [0, 0, 0.62]), pickX = M.euler([0, 0.01, 0.075], [0, 0, 0.75]);
  return [
    dress(tunic(), { ...NO_BAG, tunic: { col: canvas, ...(rare ? {} : { paint: plain.paint }) }, placket: '', button: '', belt: '#54301f', buckle: trim, purse: hide, lace: '#54301f' }),
    dress(sleeves(), { sleeves: { col: shirt, paint: plain.paint } }), legs(canvas), feet('#4f3a30', '#6b4a38', trim), hands('#a8743f', hide, '#54301f'), knee(rare ? brass : hide, { mat: rare ? 'metal' : 'leather' }),
    panel({ name: 'apron', mat: 'strap', col: hide, w: [0.115, 0.17], top: 1.0, low: 0.48, paint: (x, y) => [x, Math.min(y - 0.48, 0.155 - Math.abs(x)) + 0.004, 0] }),
    ...[0.17, -0.17].map((x): Part => ({ name: 'braces', n: layer((X, y, z) => Math.max(Math.abs(X - x * (z > 0 ? 0.75 : 0.9)) - 0.024, 0.8 - y), 0.02, 0.006), mat: 'strap', paint: (X, y) => [y, 0.024 - Math.abs(X - x * 0.8), 0], col: '#54301f', h: 0.0105, tris: 210, wear: 0.012, asym: true, bone: 'chest' })),
    studs([[0.62, 0.99], [-0.62, 0.99]], 0.02, trim, 0.026),
    shoulder({ r: 0.158, plates: rare ? 2 : 1, col: rare ? brass : hide, mat: rare ? 'metal' : 'leather', ...(rare ? { trim: '#54301f' } : {}) }),
    // miner's lamp: left shoulder for common, both for rare
    ...lampOn(L, rare),
    // pickaxe: handle slanted, beak at the belt
    onBack(tm(cone([0, -0.3, 0], [0, 0.25, 0], 0.017, 0.014), pickX), { name: 'pickaxe haft', mat: 'wood', col: '#9a6a3c', tris: 200, h: 0.0092, loose: true }),
    onBack(tm(U(0.006, box(0.032, 0.026, 0.024, 0.008), tube([[-0.15, -0.055, 0], [-0.08, -0.012, 0], [0, 0, 0], [0.08, -0.012, 0], [0.15, -0.055, 0]], [0.005, 0.016, 0.02, 0.016, 0.005])), M.mul(pickX, M.euler([0, -0.25, 0], [0, 0, Math.PI]))), { name: 'pickaxe beak', mat: 'metal', col: rare ? '#aab6d0' : steel, tris: 360, h: 0.009, loose: true }),
    // coil of rope
    ...[0, 1, 2].map((i) => cord([...Array(13)].map((_, k) => { const a = (k / 12) * TAU; return M.pt(M.euler([0.0, 0.93, -0.225 - i * 0.014], [0.12, Math.PI, 0]), [Math.cos(a) * (0.118 - (i % 2) * 0.012), Math.sin(a) * (0.118 - (i % 2) * 0.012), 0]); }), 0.0125, i % 2 ? '#c9a566' : '#b8925a', { name: 'rope', n: 26, bone: 'chest', skin: undefined, loose: true })),
    ...(rare ? [onBack(U(0, cone([0, -0.045, -0.03], [0, 0.03, -0.03], 0.034, 0.042), cone([0, 0.03, -0.03], [0, 0.085, -0.03], 0.042, 0.006)), { name: 'crystal', mat: 'gem', col: '#3f9ad8', shine: 0.1, tris: 330, h: 0.009 }), bracer(brass)] : []),
  ];
}
const lampOn = (L: ReturnType<typeof M.euler>, both: boolean): Part[] => {
  const o: Part = both ? {} : { mirror: false, asym: true }, put = (n: Sdf): Sdf => tm(n, L);
  return [
    onPad(put(U(0.004, cone([0, -0.02, 0], [0, 0.012, 0], 0.052, 0.046), cone([0, 0.09, 0], [0, 0.116, 0], 0.05, 0.02), ...[0, 1, 2, 3].map((i) => tube([[Math.sin(i * 1.571 + 0.785) * 0.042, 0, Math.cos(i * 1.571 + 0.785) * 0.042], [Math.sin(i * 1.571 + 0.785) * 0.042, 0.1, Math.cos(i * 1.571 + 0.785) * 0.042]], 0.006)))), { name: 'lamp', col: brass, tris: 420, h: 0.0085, ...o }),
    onPad(put(at(ell(0.034, 0.044, 0.034), [0, 0.05, 0])), { name: 'lamp light', mat: undefined, glow: 'eye', col: '#ffd27a', tris: 90, h: 0.0095, loose: true, ...o }),
  ];
};

/** Mantle of Sparks: sharp shoulders, starry edge, copper coils with sparks. */
export function sparks(rare: boolean): Parts {
  const night = rare ? '#3b2f8c' : '#4a4c86', lining = rare ? '#8a4fc0' : '#6a6aa0', coil = rare ? gold : copper;
  const wing = tm(U(0.03, ell(0.15, 0.1, 0.135), cone([0.06, 0.03, 0], [0.225, 0.135, -0.01], 0.075, 0.006)), M.euler([0, 0.05, 0]));
  return [
    dress(tunic(), { ...NO_BAG, tunic: { col: night, ...(rare ? {} : { paint: plain.paint }) }, placket: '', button: '', belt: '#3a2a4a', buckle: coil }),
    cloak({ name: 'mantle', own: true, col: night, open: 1.95, low: 0.3, wide: 0.47, deep: 0.33, waves: 3.5, nu: 60, hem: (u) => 0.11 * Math.abs(((u * 7) % 1) * 2 - 1), band: rare }),
    panel({ name: 'inset', col: lining, w: [0.07, 0.1], top: 1.05, low: 0.48, point: 0.06, band: rare }),
    mantlet({ name: 'capelet', col: lining, front: 0.5, long: 0.12, wide: 0.36, jag: [9, 0.1], waves: 0.3, nu: 72, gap: 0.034, own: true }),
    onPad(wing, { name: 'sharp shoulders', mat: 'tunic', ...plain, col: night, tris: 420, h: 0.0115, soft: [0.01, 0.6] }),
    onPad({ c: [0.03, 0.165, 0], r: 0.08, f: (x, y, z) => Math.max(Math.hypot(x - 0.03, z) - 0.04 + (y - 0.15) * 0.28 - 0.0055 * Math.cos(((y - 0.15) / 0.03) * TAU), Math.abs(y - 0.165) - 0.056) * 0.75 }, { name: 'coil', col: coil, tris: 420, h: 0.0078 }),
    onPad(at(ball(rare ? 0.048 : 0.038), [0.03, 0.25, 0]), { name: 'spark', mat: undefined, glow: 'eye', col: rare ? '#8f5cff' : '#5c8cff', tris: 110, h: 0.0095, loose: true }),
    dress(sleeves(), { sleeves: { col: rare ? '#5a4ab8' : '#5d62a0', paint: plain.paint } }), legs('#332c48'), feet('#43345a', lining, coil), hands('#6a4a68', night, coil),
    { name: 'star', n: tm(star(0.036, 0.016, 0.01), seat(0, 0.97, 0.028)), mat: 'metal', col: coil, h: 0.0072, tris: 160, wear: 0.01, asym: true, bone: 'chest', loose: true },
    ...(rare ? [
      onPad(tm(U(0.004, tube([[0.1, 0.075, 0.115], [0.16, 0.11, 0.09], [0.232, 0.19, -0.01], [0.16, 0.11, -0.1], [0.1, 0.075, -0.12]], 0.0095)), M.id()), { name: 'shoulder piping', col: gold, tris: 260, h: 0.0085 }),
      studs([[0.5, 0.86], [-0.5, 0.86], [0.42, 0.8], [-0.42, 0.8]], 0.014, gold, 0.004), bracer(gold),
      { name: 'stones', n: U(0, ...[-0.3, 0.3].map((a) => tm(ell(0.017, 0.022, 0.012), seat(a, 0.99, 0.026)))), mat: 'gem', col: '#b98cff', shine: 0.4, h: 0.0075, tris: 110, asym: true, bone: 'chest', loose: true } satisfies Part,
    ] : []),
  ];
}
/** Five-pointed star facing Z. */
const star = (R: number, r: number, t: number): ReturnType<typeof ball> => ({ c: [0, 0, 0], r: R + 0.01, f: (x, y, z) => { const k = TAU / 5, a = Math.abs((((Math.atan2(x, y) % k) + k * 1.5) % k) - k / 2), q = Math.hypot(x, y), px = q * Math.sin(a), py = q * Math.cos(a), ex = r * Math.sin(k / 2), ey = r * Math.cos(k / 2) - R, l = Math.hypot(ex, ey), d = (px * -ey + (py - R) * ex) / l; return Math.max(d, Math.abs(z) - t * (1 - 0.6 * (q / R))) * 0.8; } });
