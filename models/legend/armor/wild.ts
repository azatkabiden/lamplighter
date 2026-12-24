// Куртки и робы: волчья шкура, рога доброй охоты, мятные листья, чайник за спиной.
import { boots, tunic } from '../../hero/body.model.ts';
import { hexMix, rng, ss, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { bracer, cloak, dome, dress, mantlet, METAL, onBack, onPad, panel, plain, sash, seat, thickSleeve, wraps } from '../../armor/kit.ts';
import { at, backLight, ball, cap, cone, ear, ell, grade, hood, leaf, light, M, NO, onHat, rim, teeth, tm, torus, tube, U, V, type Parts } from './kit.ts';
import { arms, feet, hands, legs } from './light.ts';

const { gold, brass, steel, copper } = METAL;

/** Волчья тень: волчья голова поверх капюшона, глаза светятся, шкура до земли. */
export function wolfShadow(): Parts {
  const fur = '#5c6478', dark = '#363c50', pale = '#a9b0bf', H: V3 = [0.3, 0.31, 0.3];
  const pelt = grade([0.2, '#2c3144'], [0.5, '#4a5166'], [0.85, '#6a7286'], [1.15, '#8a92a4']);
  const tuft = (x: number, y: number, z: number, s: number, rx: number, rz: number): Sdf => tm(ell(0.05 * s, 0.085 * s, 0.035 * s), M.euler([x, y, z], [rx, 0, rz]));
  return [
    dress(tunic(), { ...NO, туника: '#3b4a52', планка: '#2a2430', пояс: '#33262a', пряжка: steel }), legs('#3a3844'), feet('#40363a', dark, steel), hands('#4f4348', dark, '#6b6f80'), arms('#4a5660'), bracer('#4a3a36', { mat: 'leather' }),
    cloak({ own: true, col: pelt, open: 2.0, low: 0.2, wide: 0.52, deep: 0.38, waves: 6, nu: 72, hem: teeth(13, 0.1, 0.7) }), mantlet({ own: true, col: grade([0.8, '#4a5166'], [1.1, '#8a92a4']), front: 0.4, long: 0.17, wide: 0.42, jag: [13, 0.09], waves: 0.6, nu: 78, gap: 0.036 }),
    onHat(U(0.03, cap(H, 0.15, -0.2), ...[1, -1].flatMap((s) => [tuft(s * 0.275, -0.09, 0.0, 1.1, 0.2, s * 0.15), tuft(s * 0.262, -0.17, -0.08, 1, 0, s * 0.1)]), tuft(0, -0.2, -0.27, 1.2, 0.3, 0), tuft(0.12, -0.18, -0.24, 1.1, 0.3, 0.2), tuft(-0.12, -0.18, -0.24, 1.1, 0.3, -0.2)), { name: 'волчья шкура', mat: 'fur', col: (_x, y, z) => hexMix(fur, dark, ss(1.62, 1.75, y) * ss(0.16, -0.05, z)) as V3, tris: 1500, h: 0.0135, cull: 0.02 }),
    onHat(U(0.03, at(ell(0.105, 0.07, 0.12), [0, 0.262, 0.2]), at(ell(0.062, 0.046, 0.12), [0, 0.236, 0.31]), at(ell(0.1, 0.04, 0.06), [0, 0.315, 0.16])), { name: 'волчья морда', mat: 'fur', col: (_x, y) => hexMix(pale, fur, ss(1.665, 1.71, y)) as V3, tris: 620, h: 0.012 }),
    onHat(at(ell(0.028, 0.021, 0.02), [0, 0.262, 0.42]), { name: 'волчий нос', mat: 'plain', col: '#15131c', tris: 90, h: 0.009 }),
    onHat(U(0, ...[1, -1].map((s) => cone([s * 0.034, 0.21, 0.385], [s * 0.034, 0.172, 0.388], 0.011, 0.002)), ...[1, -1].map((s) => cone([s * 0.056, 0.206, 0.31], [s * 0.058, 0.176, 0.31], 0.01, 0.002))), { name: 'клыки', mat: 'horn', col: '#efe6cc', tris: 200, h: 0.0068 }),
    ...[1, -1].map((s) => onHat(tm(ell(0.027, 0.014, 0.02), M.euler([s * 0.062, 0.302, 0.268], [-0.4, s * 0.4, s * 0.45])), { ...light({ name: 'волчий глаз', col: '#6fd8ff', tris: 80, h: 0.008 }), bone: 'head' })),
    onHat(U(0, ear(1, [0.16, 0.3, -0.03], 0.19, 0.085, 0.3), ear(-1, [0.16, 0.3, -0.03], 0.19, 0.085, 0.3)), { name: 'уши', mat: 'fur', col: (_x, y) => hexMix(fur, dark, ss(1.82, 1.92, y)) as V3, tris: 860, h: 0.0105 }),
    // лапы шкуры завязаны на груди, колчан тёмный
    onPad(U(0.01, tuft(0.08, 0.13, 0.05, 1.1, 0.9, -0.5), tuft(0.1, 0.12, -0.05, 1.1, -0.9, -0.5), tuft(0.13, 0.09, 0, 1.2, 0, -1)), { name: 'мех плеча', mat: 'fur', col: fur, tris: 420, h: 0.0125, loose: true }),
    { name: 'коготь', n: U(0, ...[-0.3, -0.1, 0.1, 0.3].map((a) => tm(cone([0, 0.018, 0], [0, -0.036, 0.004], 0.013, 0.002), seat(a, 0.95 + a * a * 0.35, 0.02)))), mat: 'horn', col: '#efe6cc', h: 0.0075, tris: 220, wear: 0.008, asym: true, bone: 'chest', loose: true },
  ];
}

/** Добрая охота: зелёный капюшон с оленьими рогами, на отростках огоньки, в колчане две золотые стрелы. */
export function goodHunt(): Parts {
  const Q = M.euler([-0.01, 0.0, 0.075], [0, 0, 0.7]), bone = '#d9c39a';
  const antler = (s: number): Sdf => U(0.008, tube([[s * 0.13, 0.27, -0.03], [s * 0.18, 0.38, -0.08], [s * 0.245, 0.47, -0.11], [s * 0.27, 0.58, -0.09], [s * 0.23, 0.69, -0.05]], [0.028, 0.025, 0.021, 0.017, 0.006]), tube([[s * 0.18, 0.38, -0.08], [s * 0.17, 0.46, 0.02], [s * 0.13, 0.53, 0.07]], [0.02, 0.015, 0.005]), tube([[s * 0.245, 0.47, -0.11], [s * 0.3, 0.53, -0.2], [s * 0.31, 0.62, -0.23]], [0.019, 0.014, 0.005]), tube([[s * 0.27, 0.58, -0.09], [s * 0.315, 0.67, -0.12]], [0.015, 0.005]));
  const tips: V3[] = [[0.13, 0.545, 0.075], [0.31, 0.635, -0.235], [0.23, 0.705, -0.05]], arrows: readonly (readonly [number, number, number])[] = [[-0.03, 0, 0.09], [0.03, 0.012, 0.05]];
  return [
    dress(tunic(), { ...NO, туника: '#7a5a34', планка: '#4a3424', пояс: '#5e3c26', пряжка: gold }), legs('#5f4a34'), feet('#6b452c', '#4d7a3a', gold), hands('#8a5a34', '#4d7a3a', bone), arms('#547a3c'), bracer('#7d4f30', { mat: 'leather' }),
    cloak({ own: true, col: grade([0.3, '#c9a23c'], [0.55, '#6f963c'], [1.0, '#35622f']), open: 2.1, low: 0.32, wide: 0.48, deep: 0.35, waves: 4, nu: 66, hem: teeth(8, 0.13, 0.7) }), mantlet({ own: true, col: grade([0.85, '#8fae48'], [1.1, '#42743a']), front: 0.42, long: 0.12, wide: 0.38, jag: [10, 0.1], waves: 0.3, nu: 70, gap: 0.036 }),
    hood('#3f7238', '#d9a83c'), onHat(U(0, antler(1), antler(-1)), { name: 'рога', mat: 'horn', col: (_x, y) => hexMix('#8a6a44', bone, ss(1.75, 1.95, y)) as V3, tris: 1200, h: 0.0098, wear: 0.012 }),
    onHat(U(0, ...tips.flatMap(([x, y, z]) => [1, -1].map((s) => at(ball(0.021), [s * x, y, z])))), { ...light({ name: 'огоньки на рогах', col: '#ffc85a', tris: 300, h: 0.0085 }), bone: 'head' }),
    onHat(U(0.004, ...[-0.5, -0.17, 0.17, 0.5].map((a) => tm(leaf(0.12, 0.042, 0.014), M.euler([Math.sin(a) * 0.27, 0.27 - Math.abs(a) * 0.12, Math.cos(a) * 0.27 - 0.075], [-0.7, a, a * 1.4])))), { name: 'листья на капюшоне', mat: 'plain', col: '#a8c24a', tris: 380, h: 0.0095 }),
    sash([-0.73, 1, 0], 0.88, 0.024, '#54301f', { off: 0.004 }),
    onBack(tm(cone([0, -0.19, 0], [0, 0.15, 0], 0.056, 0.07), Q), { name: 'колчан', col: '#8a5530', tris: 340, loose: true }), onBack(tm(U(0, at(torus(0.07, 0.012), [0, 0.14, 0]), at(torus(0.062, 0.011), [0, -0.09, 0])), Q), { name: 'обод колчана', mat: 'metal', col: gold, tris: 300, h: 0.0095, loose: true }),
    onBack(tm(U(0, ...arrows.map(([x, z, y]) => tube([[x, 0.05, z], [x * 1.3, 0.21 + y, z]], 0.0115))), Q), { name: 'стрелы', mat: 'wood', col: '#b98a55', tris: 170, h: 0.0085, loose: true }), backLight(tm(U(0, ...arrows.map(([x, z, y], i) => tm(ell(0.03, 0.058, 0.014), M.euler([x * 1.3, 0.22 + y, z], [0, i, 0])))), Q), { name: 'золотое оперение', col: '#ffb63c', tris: 240, h: 0.0085 }),
    { name: 'бахрома', n: U(0, ...[...Array(18)].map((_, i) => { const a = (i / 18) * Math.PI * 2; return tm(ell(0.02, 0.045, 0.0105), M.euler([Math.sin(a) * 0.312, 0.473, (Math.cos(a) * 0.312) / 1.17], [0, a, 0])); })), mat: 'leather', col: '#a37844', h: 0.0092, tris: 560, wear: 0.012, asym: true, tuck: true, loose: true, skin: (x) => ['hips', x > 0 ? 'thigh.L' : 'thigh.R', 1 - 0.72 * ss(0, 0.13, Math.abs(x))] },
  ];
}

/** Мятный ветер: венок из мяты, три яруса листьев, белые цветы, за спиной завиток ветра. */
export function mintWind(): Parts {
  const mint = '#5fc79a', deep = '#23806a', cream = '#eef5e4', R = rng(4);
  const wreath = [...Array(20)].map((_, i) => { const a = (i / 20) * Math.PI * 2, s = Math.cos(a) * 0.04, up = i % 2; return tm(leaf(0.19, 0.066, 0.02, 0.02), M.mul(M.euler([Math.sin(a) * 0.222, 0.145 + s, Math.cos(a) * 0.235 - 0.03], [0, a, 0]), M.euler([0, 0, 0.01], [up ? 0.05 : 0.6, 0, (up ? 0.9 : 1.5) + R.r(-0.15, 0.15)]))); });
  const flowers: V3[] = [0.5, 1.5, 2.5, 3.5, 4.6, 5.6].map((a) => [Math.sin(a) * 0.262, 0.175 + Math.cos(a) * 0.04, Math.cos(a) * 0.272 - 0.03]);
  const gust = (y: number, r: number, k: number): V3[] => Array.from({ length: 16 }, (_, i) => { const t = i / 15, a = t * 4.4; return i < 6 ? [-0.24 * k + t * 0.6 * k, y + 0.02 * Math.sin(t * 9), 0] : [(-0.24 + 0.2) * k + Math.sin(a - 1.76) * r * k * (1.3 - t * 0.7) + 0.02, y + r * 0.9 - Math.cos(a - 1.76) * r * (1.3 - t * 0.7), 0]; });
  return [
    dress(tunic(), { ...NO, туника: '#d8ead2', пояс: '#8a6a44', пряжка: copper }), legs('#5a7468'), feet('#7a5a3a', mint, copper), hands('#94683e', deep, cream), thickSleeve(0.014, null, 0.01, { col: cream, tris: 560 }),
    panel({ name: 'фартук', col: mint, w: [0.11, 0.15], top: 1.04, low: 0.475, band: true }),
    cloak({ own: true, col: grade([0.25, '#b6f0cc'], [0.5, '#56bf95'], [0.8, '#23806a']), open: 2.05, low: 0.2, wide: 0.52, deep: 0.38, waves: 2, nu: 72, hem: teeth(6, 0.17, 0.75) }),
    mantlet({ name: 'средние листья', own: true, col: grade([0.72, '#a6ecc4'], [0.95, '#3fa580']), front: 0.38, long: 0.2, wide: 0.43, jag: [9, 0.12], waves: 0.3, nu: 72, gap: 0.032 }), mantlet({ name: 'верхние листья', own: true, col: grade([0.88, '#d2f7da'], [1.1, '#5fc79a']), front: 0.46, long: 0.09, wide: 0.34, jag: [7, 0.1], waves: 0.3, nu: 64, gap: 0.058 }),
    ...[0, 1, 2, 3].map((k) => onHat(U(0, ...wreath.filter((_, i) => i % 4 === k)), { name: 'венок', mat: 'plain', col: (x, y, z) => hexMix(deep, '#8fe6b4', ss(0.24, 0.36, Math.hypot(x, z + 0.03)) * 0.8 + 0.2 * ss(1.6, 1.75, y)) as V3, tris: 580, h: 0.0095 })),
    ...[0, 1].map((k) => onHat(U(0.003, ...flowers.filter((_, i) => i % 2 === k).flatMap((p) => [0, 1, 2, 3, 4].map((i) => { const a = Math.atan2(p[0], p[2] + 0.03), X = M.euler(p, [-0.2, a, 0]); return tm(ell(0.019, 0.019, 0.013), M.mul(X, M.euler([Math.cos(i * 1.257) * 0.022, Math.sin(i * 1.257) * 0.022, 0.012], [0, 0, 0]))); }))), { name: 'цветы', mat: 'plain', col: '#fffdf4', tris: 520, h: 0.0085 })),
    onHat(U(0, ...flowers.map((p) => at(ball(0.0115), V.add(p, V.mul(V.norm([p[0], 0.1, p[2]]), 0.02))))), { ...light({ name: 'сердцевина', col: '#ffe27a', tris: 160, h: 0.0078 }), bone: 'head' }),
    onBack(tm(U(0, tube(gust(0.0, 0.06, 1), 0.0115), tube(gust(-0.13, 0.045, 0.8), 0.0105)), M.euler([0, -0.02, 0.118])), { ...light({ name: 'ветер', col: '#8cf5c8', tris: 640, h: 0.0088 }) }),
    onPad(U(0.004, ...[0, 1, 2].map((i) => tm(leaf(0.19, 0.07, 0.018, 0.03), M.euler([0.04, 0.13, (i - 1) * 0.05], [(i - 1) * 0.8, 0, -1.1])))), { name: 'листья плеча', mat: 'plain', col: mint, tris: 380, h: 0.0105, loose: true }),
  ];
}

/** Чай на двоих: вязаная грелка вместо шапки, плед, медный чайник за спиной и две чашки. */
export function teaForTwo(): Parts {
  const cream = '#f0e2c4', red = '#b8443c', cup = '#f3ead8', H: V3 = [0.278, 0.3, 0.278];
  const plaid = (x: number, y: number, z: number): V3 => { const a = Math.sin(Math.atan2(x, z) * 9), b = Math.sin(y * 48); return hexMix(a > 0.1 ? '#83262f' : red, cream, b > 0.72 ? 0.8 : 0) as V3; };
  const pot = at(U(0.02, ell(0.175, 0.15, 0.125)), [0, -0.02, 0.135]), spout = tube([[-0.13, -0.05, 0.13], [-0.2, -0.01, 0.13], [-0.225, 0.06, 0.13], [-0.265, 0.095, 0.13]], [0.036, 0.028, 0.021, 0.017]), handle = tube([[0.13, 0.05, 0.13], [0.215, 0.07, 0.13], [0.235, -0.02, 0.13], [0.14, -0.08, 0.13]], 0.016);
  return [
    dress(tunic(), { ...NO, туника: '#8a9a62', пояс: '#8a6a44', пряжка: copper }), legs('#6b5648'), dress(boots(), { сапоги: '#7a5a3a', отвороты: '', ремешки: '', 'пряжка сапога': copper }), wraps(cream), hands('#94683e', red, cream), thickSleeve(0.014, null, 0.01, { col: cream, tris: 560 }),
    cloak({ own: true, col: plaid, open: 2.1, low: 0.36, wide: 0.46, deep: 0.33, waves: 3, nu: 84, band: true }), mantlet({ own: true, col: plaid, front: 0.36, long: 0.2, wide: 0.42, waves: 0.8, nu: 92, gap: 0.034, band: true }),
    panel({ name: 'фартук', col: cream, w: [0.11, 0.15], top: 1.02, low: 0.475, band: true }),
    onHat(U(0.012, cap(H, 0.15, -0.14, 0.04), rim(H, 0.15, -0.14, 0.04, 0.026, 0.04)), { name: 'грелка', mat: 'knit', col: (x, y, z) => hexMix(red, cream, ss(-0.2, 0.2, Math.sin((y - z * 0.35) * 40))) as V3, tris: 1500 }),
    onHat(U(0.01, ...[...Array(11)].map((_, i) => at(ball(0.055), V.add([0, 0.39, -0.05], V.mul(V.norm([Math.cos(i * 2.4) * (1 - i / 14), i / 6 - 0.8, Math.sin(i * 2.4) * (1 - i / 14)]), 0.055))))), { name: 'помпон', mat: 'fur', col: cream, tris: 420, h: 0.0115 }),
    // чайник: медное брюшко, крышка, носик, ручка, окошко с жаром
    onBack(U(0.012, pot, spout), { name: 'чайник', mat: 'metal', col: copper, tris: 820, h: 0.0115, loose: true }), onBack(U(0.006, handle, at(torus(0.075, 0.013), [0, 0.105, 0.13]), at(ell(0.07, 0.028, 0.06), [0, 0.112, 0.13]), at(ball(0.024), [0, 0.15, 0.13])), { name: 'крышка и ручка', mat: 'metal', col: brass, tris: 560, h: 0.0098, loose: true }),
    backLight(at(ell(0.052, 0.045, 0.02), [0, -0.035, 0.252]), { name: 'жар чайника', col: '#ff8a34' }), onBack(at(torus(0.053, 0.01), [0, -0.035, 0.252], [Math.PI / 2, 0, 0]), { name: 'рамка жара', mat: 'metal', col: brass, tris: 200, h: 0.0085, loose: true }),
    // две чашки на крючках
    ...[-0.085, 0.085].flatMap((x) => [onBack(at(U(0.005, cone([0, -0.035, 0], [0, 0.03, 0], 0.03, 0.045), at(torus(0.022, 0.0075), [Math.sign(x) * 0.052, -0.002, 0], [Math.PI / 2, 0, 0])), [x, -0.235, 0.135]), { name: 'чашка', mat: 'plain', col: (_x, y) => hexMix(cup, red, ss(0.005, -0.005, Math.abs(y - 0.71) - 0.006)) as V3, tris: 230, h: 0.0095, loose: true })]),
    onPad(at(dome([0.14, 0.14, 0.14], 0.05), [0, 0, 0]), { name: 'стёганое плечо', mat: 'tunic', ...plain, col: '#8a9a62', tris: 220 }),
  ];
}
