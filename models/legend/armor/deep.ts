// Mine and mantles: last lamp, rock with crystals, short circuit, fox constellation.
import { tunic } from '../../hero/body.model.ts';
import { cloak as cloakSkin } from '../../hero/skin.ts';
import { curve, fell, hexMix, rope, ss, type Part, type V3 } from '../../kit/index.ts';
import { bracer, cloak, dome, dress, knee, mantlet, METAL, onBack, onPad, panel, PACK, plain, seat, shoulder, studs } from '../../armor/kit.ts';
import { at, backLight, ball, box, cage, cap, cone, crystals, cut3, ear, ell, glass, grade, hood, light, M, NO, onHat, rim, star, teeth, tm, torus, tube, U, type Parts } from './kit.ts';
import { arms, feet, hands, legs } from './light.ts';

const { gold, brass, steel, dark, copper } = METAL;

/** Last Lamp: helmet with a headlight, a big lantern on a bent pole overhead. */
export function lastLamp(): Parts {
  const hide = '#7a4c2e', canvas = '#8a7a4c', H: V3 = [0.276, 0.27, 0.28], L: V3 = [0, 0.92, 0.17];
  return [
    dress(tunic(), { ...NO, tunic: canvas, belt: '#54301f', buckle: brass }), legs('#5b5140'), feet('#4f3a30', '#6b4a38', brass), hands('#a8743f', hide, '#54301f'), arms('#c9a368'), knee(brass), bracer(hide, { mat: 'leather' }),
    panel({ name: 'apron', mat: 'strap', col: hide, w: [0.115, 0.17], top: 1.0, low: 0.48, paint: (x, y) => [x, Math.min(y - 0.48, 0.155 - Math.abs(x)) + 0.004, 0] }), shoulder({ r: 0.158, plates: 2, col: brass, trim: '#54301f' }),
    mantlet({ own: true, col: '#5b4430', front: 0.6, long: 0.1, wide: 0.35, waves: 0.4, gap: 0.03 }),
    onHat(U(0.012, cap(H, 0.17, -0.05), rim(H, 0.17, -0.05, 0.016, 0.034), at(box(0.018, 0.02, 0.24, 0.01), [0, 0.292, -0.04])), { name: 'hardhat', mat: 'metal', col: '#d9a437', tris: 1500 }),
    onHat(U(0.006, tm(torus(0.058, 0.014, 0.035, 0.01), M.euler([0, 0.243, 0.255], [1.45, 0, 0])), at(box(0.026, 0.04, 0.03, 0.01), [0, 0.2, 0.22])), { name: 'headlight', mat: 'metal', col: dark, tris: 330 }), onHat(at(ell(0.054, 0.054, 0.035), [0, 0.243, 0.262]), { ...light({ name: 'headlight light', col: '#ffe08a', tris: 120 }), bone: 'head' }),
    // pole from the small of the back arcing over the head, a lantern on it
    onBack(tube(curve([[0, -0.2, 0.05], [0, 0.1, 0.1], [0, 0.5, 0.27], [0, 0.9, 0.35], [0, 1.16, 0.26], [0, 1.13, 0.17]], 14) as V3[], 0.0175), { name: 'pole', mat: 'wood', col: '#8a5a34', tris: 420, h: 0.0105, loose: true }),
    onBack(U(0, ...[[-0.06, 0.055], [0.12, 0.1], [0.5, 0.265]].map(([y, z]) => at(torus(0.022, 0.009), [0, y, z], [0.3, 0, 0]))), { name: 'clamps', mat: 'metal', col: brass, tris: 270, h: 0.0088, loose: true }),
    onBack(at(cage(0.11, 0.105), L), { name: 'big lantern', mat: 'metal', col: brass, tris: 800, h: 0.0092, loose: true }), backLight(at(glass(0.118, 0.122), L), { name: 'last light', col: '#ffd98a', tris: 170 }),
    onBack(tm(box(0.12, 0.12, 0.055, 0.025), M.euler([0, -0.09, 0.05])), { name: 'crate', mat: 'leather', col: hide, tris: 260, loose: true }), onBack(U(0, ...[-0.06, 0.06].map((x) => at(box(0.014, 0.127, 0.062, 0.006), [x, -0.09, 0.05]))), { name: 'crate belts', mat: 'strap', col: '#54301f', tris: 260, loose: true }),
    studs([[0.62, 0.99], [-0.62, 0.99]], 0.02, brass, 0.026),
  ];
}

/** Bedrock: earth layers on the clothes, a stone cap and shoulders with amethysts, a split geode on the back. */
export function bedrock(): Parts {
  const rock = '#6b5648', gem = '#a066e8', H: V3 = [0.284, 0.285, 0.284];
  const strata = (x: number, y: number, z: number): V3 => { const bands = ['#5a3f34', '#a8703e', '#d8a860', '#7a4a38', '#c98a4c', '#4a3a3c', '#b87a48'], q = y * 17 + 0.35 * Math.sin(Math.atan2(x, z) * 3), i = Math.floor(q), t = ss(0.72, 1, q - i), pick = (k: number): string => bands[((k % 7) + 7) % 7]; return hexMix(pick(i), pick(i + 1), t) as V3; };
  return [
    dress(tunic(), { ...NO, tunic: { col: strata, tris: 2200 }, belt: '#3a2c2a', buckle: gem }), legs('#4c3c3a'), feet('#463630', rock, steel), hands('#7a5638', rock, '#a8703e'), arms(strata), knee(rock, { mat: 'stone' }), bracer(rock, { mat: 'stone' }),
    cloak({ own: true, col: strata, open: 2.15, low: 0.3, wide: 0.48, deep: 0.35, waves: 2, nu: 48, hem: teeth(5, 0.07, 1) }),
    onPad(at(fell(0.18, 0.13, 0.175, 15, 0.02, 9, 0.35), [0.02, 0.07, 0]), { name: 'boulder chunk', mat: 'stone', moss: 0, col: rock, tris: 460, h: 0.0145, wear: 0.024 }),
    onPad(crystals([[0.03, 0.14, 0, 0, 0, 0.25, 0.052], [0.09, 0.12, 0.05, 0.35, -0.5, 0.18, 0.04], [0.07, 0.12, -0.06, -0.4, -0.4, 0.19, 0.042], [-0.03, 0.14, -0.05, -0.35, 0.3, 0.12, 0.028]]), { name: 'shoulder crystals', mat: 'gem', shine: 0.3, col: gem, tris: 420, h: 0.011 }),
    onHat(U(0.012, cap(H, 0.17, -0.15), rim(H, 0.17, -0.15, 0.03, 0.018), cut3(at(fell(0.17, 0.09, 0.19, 15, 0.02, 12, 0.35), [0, 0.28, -0.05]), 0.2)), { name: 'stone cap', mat: 'stone', moss: 0, col: (_x, y, z) => hexMix(rock, '#b08050', ss(0.2, 0.8, Math.sin((y - z * 0.4) * 34))) as V3, tris: 1200, h: 0.0125 }),
    onHat(crystals([[0, 0.33, -0.04, -0.12, 0, 0.25, 0.056], [0.09, 0.31, -0.02, 0, -0.45, 0.19, 0.044], [-0.09, 0.31, -0.03, 0, 0.45, 0.2, 0.046], [0.03, 0.3, -0.16, -0.65, -0.1, 0.16, 0.036], [-0.04, 0.31, 0.07, 0.5, 0.15, 0.12, 0.03]]), { name: 'crystal coronet', mat: 'gem', shine: 0.35, col: gem, tris: 800, h: 0.0098 }),
    // geode: a stone bowl, glows inside
    onBack(at({ ...fell(0.185, 0.21, 0.1, 18, 0.02, 21, 0.3), f: (x, y, z) => Math.max(fell(0.185, 0.21, 0.1, 18, 0.02, 21, 0.3).f(x, y, z), -(Math.hypot(x / 0.13, y / 0.155, (z - 0.11) / 0.1) - 1) * 0.1) }, [0, -0.06, 0.1]), { name: 'geode', mat: 'stone', moss: 0, col: rock, tris: 900, h: 0.013, wear: 0.02, loose: true }),
    backLight(at(ell(0.112, 0.136, 0.026), [0, -0.06, 0.122]), { name: 'geode heart', col: '#8a4cff', tris: 130 }),
    onBack(crystals([[-0.07, -0.13, 0.13, 1.1, -0.3, 0.1, 0.028], [0.06, -0.14, 0.13, 1.2, 0.3, 0.09, 0.027], [0.08, 0.0, 0.13, 1.2, 0.1, 0.1, 0.028], [-0.07, 0.02, 0.13, 1.3, -0.2, 0.09, 0.027], [0, -0.05, 0.13, 1.4, 0, 0.12, 0.034]]), { name: 'crystal brush', mat: 'gem', shine: 0.3, col: '#c79aff', tris: 420, h: 0.011, loose: true }),
    { name: 'stone on the chest', n: tm(crystals([[0, -0.04, 0, 0, 0, 0.09, 0.026]]), seat(0, 0.94, 0.026)), mat: 'gem', shine: 0.35, col: gem, h: 0.0095, tris: 110, asym: true, bone: 'chest', loose: true },
  ];
}

/** Short Circuit: goggles on the forehead, two sparking antennae, a coil on the back, lightning along the hem. */
export function shortCircuit(): Parts {
  const cape = '#23566a', spark = '#ffe45c', H: V3 = [0.272, 0.285, 0.272], coil = (r: number, h: number, n: number) => U(0.006, cone([0, 0, 0], [0, h, 0], r * 0.8, r * 0.8), ...Array.from({ length: n }, (_, i) => at(torus(r * 0.86, (h / n) * 0.36), [0, ((i + 0.5) / n) * h, 0])));
  const bolt = (s: number): V3[] => [[0.05 * s, 0.1, 0], [-0.03 * s, 0.02, 0], [0.025 * s, 0.01, 0], [-0.045 * s, -0.1, 0]];
  return [
    dress(tunic(), { ...NO, tunic: '#3a4a5c', belt: '#3a2a2a', buckle: spark }), legs('#2f3644'), feet('#4a3a34', cape, copper), hands('#6a4a34', '#c98a2c', copper), arms('#c98a2c'), bracer(copper),
    cloak({ own: true, col: grade([0.24, spark], [0.36, '#3f9aa8'], [0.6, cape], [1.1, '#183a4c']), open: 2.05, low: 0.2, wide: 0.52, deep: 0.38, waves: 3, nu: 72, hem: (u) => 0.16 * Math.abs(((u * 8) % 1) * 2 - 1) + 0.08 * Math.abs(((u * 4 + 0.25) % 1) * 2 - 1) }),
    mantlet({ own: true, col: '#c98a2c', front: 0.5, long: 0.07, wide: 0.36, jag: [8, 0.12], waves: 0.2, nu: 64, gap: 0.036 }),
    onHat(U(0.012, cap(H, 0.17, -0.18), rim(H, 0.17, -0.18, 0.02, 0.014)), { name: 'leather helmet', mat: 'leather', col: '#7a4a2c', tris: 1100 }),
    onHat(U(0.004, ...[1, -1].map((s) => tm(torus(0.066, 0.018, 0.026, 0.008), M.euler([s * 0.085, 0.222, 0.232], [1.15, 0, -s * 0.32]))), at(ell(0.022, 0.012, 0.016), [0, 0.228, 0.256])), { name: 'goggles', mat: 'metal', col: brass, tris: 460, h: 0.0095 }), onHat(U(0, ...[1, -1].map((s) => tm(ell(0.056, 0.018, 0.056), M.euler([s * 0.085, 0.226, 0.236], [1.15, 0, -s * 0.32])))), { name: 'lenses', mat: 'gem', shine: 0.25, col: '#5fe0e8', tris: 170 }),
    // antenna coils
    ...[1, -1].flatMap((s) => { const X = M.euler([s * 0.185, 0.235, -0.05], [-0.1, 0, -s * 0.42]); return [onHat(tm(U(0.004, coil(0.05, 0.13, 3), cone([0, 0.12, 0], [0, 0.23, 0], 0.017, 0.014)), X), { name: 'antenna', mat: 'metal', col: copper, tris: 420, h: 0.0095 }), onHat(tm(at(ball(0.047), [0, 0.265, 0]), X), { ...light({ name: 'antenna spark', col: '#6fdcff', tris: 100 }), bone: 'head' })]; }),
    // coil on the back with a torus on top and lightning
    onBack(at(coil(0.095, 0.25, 5), [0, -0.21, 0.12]), { name: 'coil', mat: 'metal', col: copper, tris: 760, h: 0.0098, loose: true }), onBack(U(0.006, at(torus(0.105, 0.034), [0, 0.075, 0.12]), at(cone([0, -0.02, 0], [0, 0.03, 0], 0.1, 0.1), [0, -0.225, 0.12])), { name: 'torus', mat: 'metal', col: steel, tris: 460, h: 0.0115, loose: true }),
    backLight(at(ell(0.07, 0.03, 0.07), [0, 0.085, 0.12]), { name: 'charge', col: '#6fdcff' }), backLight(tm(tube(bolt(1), [0.006, 0.016, 0.016, 0.004]), M.euler([0, -0.09, 0.212])), { name: 'lightning', col: spark, tris: 170 }),
    ...[1, -1].map((s): Part => ({ name: 'wire', mesh: rope(curve(([[s * 0.09, -0.2, 0.13], [s * 0.2, -0.16, 0.12], [s * 0.24, 0.02, 0.07], [s * 0.21, 0.13, 0.0]] as V3[]).map((p) => M.pt(PACK, p)), 14), 6, (_t, a) => [Math.cos(a) * 0.0125, Math.sin(a) * 0.0125]), mat: 'leather', col: s > 0 ? '#c23b34' : '#2a2430', bone: 'chest', asym: true, tuck: true, loose: true })),
    onPad(at(dome([0.15, 0.15, 0.15], 0.045), [0, 0, 0]), { name: 'faceplate', col: copper, tris: 260 }), onPad(at(coil(0.048, 0.08, 2), [0.02, 0.14, 0]), { name: 'shoulder coil', col: brass, tris: 260, h: 0.0095 }), onPad(at(ball(0.042), [0.02, 0.25, 0]), { ...light({ name: 'shoulder spark', col: '#6fdcff', tris: 80 }), asym: false }),
  ];
}

/** Fox Stars: a red hood with ears, a fluffy tail, a constellation glowing on the night cloak. */
export function foxStars(): Parts {
  const fox = '#e27a34', night = '#2a2f6b', cream = '#fbeedb';
  const S: V3[] = [[-0.15, 0.13, 0], [-0.03, 0.06, 0], [0.09, 0.12, 0], [0.16, 0.0, 0], [0.04, -0.07, 0], [-0.1, -0.1, 0]].map(([x, y]) => [x, y, 0.098 - y * 0.1 - 0.35 * x * x]);
  const T: V3[] = [[0.02, 0.6, -0.33], [0.05, 0.47, -0.45], [0.11, 0.4, -0.54], [0.2, 0.42, -0.6], [0.27, 0.52, -0.62], [0.28, 0.63, -0.6]];
  const tail = tube(curve(T, 12) as V3[], [0.045, 0.062, 0.078, 0.09, 0.098, 0.102, 0.1, 0.095, 0.086, 0.072, 0.055, 0.036, 0.016].slice(0, 13), 0.03);
  return [
    dress(tunic(), { ...NO, tunic: night, belt: '#6a3a24', buckle: gold }), legs('#2b2850'), feet('#5a3426', fox, gold), hands('#4a2f3a', fox, cream), arms('#3f4590'),
    panel({ name: 'inset', col: fox, w: [0.07, 0.1], top: 1.05, low: 0.48, point: 0.06, band: true }),
    cloak({ own: true, col: grade([0.2, '#5a4ab0'], [0.55, '#333a86'], [1.1, '#1d2050']), open: 2.05, low: 0.2, wide: 0.52, deep: 0.38, waves: 4, nu: 60, hem: teeth(7, 0.09, 1), band: true }), mantlet({ own: true, col: grade([0.88, cream], [0.96, fox], [1.1, '#c8602a']), front: 0.44, long: 0.09, wide: 0.36, jag: [12, 0.08], waves: 0.4, nu: 72, gap: 0.036 }),
    hood(fox, cream), onHat(U(0, ear(1, [0.17, 0.27, -0.03], 0.24, 0.1, 0.34), ear(-1, [0.17, 0.27, -0.03], 0.24, 0.1, 0.34)), { name: 'ears', mat: 'fur', col: (_x, y) => hexMix(fox, '#3a2030', ss(1.82, 1.92, y)) as V3, tris: 900, h: 0.0105 }),
    onHat(U(0, ...[1, -1].map((s) => tm(ell(0.05, 0.09, 0.016), M.euler([s * 0.205, 0.365, 0.028], [-0.12, 0, -s * 0.34])))), { name: 'fur in the ears', mat: 'fur', col: cream, tris: 200, h: 0.0098 }),
    { name: 'tail', n: tail, mat: 'fur', col: (_x, y, z) => hexMix(fox, cream, ss(0.5, 0.58, y) * ss(-0.52, -0.56, z)) as V3, h: 0.0135, tris: 900, wear: 0.03, asym: true, loose: true, skin: cloakSkin },
    { ...light({ name: 'tail star', col: '#ffd060', tris: 120 }), n: tm(star(0.05, 0.012), M.euler([0.285, 0.69, -0.6], [0, Math.PI, 0])), skin: cloakSkin },
    ...S.map((p, i) => backLight(at(star(i % 2 ? 0.034 : 0.026, 0.009), p), { name: 'star', col: '#ffd060', tris: 80, h: 0.0085 })), backLight(tube(S, 0.0085), { name: 'constellation', col: '#7f96ff', tris: 230, h: 0.0075 }),
    { name: 'star on the chest', n: tm(star(0.04, 0.011), seat(0, 0.95, 0.03)), ...light({ col: '#ffd060', tris: 100 }), bone: 'chest' }, onPad(at(dome([0.15, 0.15, 0.15], 0.05), [0, 0, 0]), { name: 'shoulder plate', mat: 'tunic', ...plain, col: fox, tris: 240 }), onPad(tm(star(0.052, 0.014), M.euler([0.04, 0.155, 0], [-Math.PI / 2, 0, -0.2])), { name: 'shoulder star', col: gold, tris: 130 }),
  ];
}
