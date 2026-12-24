// Панцири и кольчуги: каменный страж, дверь маяка, вечерний колокол, три удара.
import { tunic } from '../../hero/body.model.ts';
import { fell, hexMix, rng, smax, ss, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { bell, belt, bracer, cloak, dome, dress, edge, greave, jacket, kilt, knee, layer, mantlet, METAL, on, onBack, onPad, panel, ringMask, seat, shoulder, studs, thickSleeve } from '../../armor/kit.ts';
import { at, backLight, ball, box, cap, cone, cut3, ell, glass, grade, light, M, NO, onHat, rim, slab, star, teeth, tm, torus, tube, U, type Parts } from './kit.ts';
import { arms, feet, hands, legs } from './light.ts';

const { gold, brass, steel } = METAL, bySpine = (_x: number, y: number): readonly [string, string, number] => ['spine', 'chest', 1 - ss(0.8, 0.92, y)];
/** Кираса по груди: низ и верх скруглены, у рук вырез. */
const chest = (x: number, y: number, z: number): number => { const a = Math.abs(Math.atan2(x, z)); return Math.max(0.79 - y - 0.03 * Math.cos(a * 2), y - (1.085 - 0.05 * Math.exp(-((a / 0.5) ** 2))), Math.hypot(Math.abs(x) - 0.26, y - 1.06) < 0.13 ? 0.13 - Math.hypot(Math.abs(x) - 0.26, y - 1.06) : -1); };
const cuirass = (col: string, trim: string, o: Part = {}): Part[] => [
  { name: 'кираса', n: layer(chest, 0.028, 0.004), mat: 'metal', col, h: 0.0105, tris: 1300, wear: 0.02, asym: true, skin: bySpine, cull: 0.03, ...o },
  { name: 'кайма кирасы', n: edge(chest, 0.009, 0.038, 0.002), mat: 'metal', col: trim, h: 0.0092, tris: 900, wear: 0.01, asym: true, skin: bySpine },
];
/** Набедренник: пластина на угле a. */
const tasset = (a: number, w: number, low: number, col: string, mat: Part['mat'] = 'metal'): Part => { const X = seat(a, 0.71, 0.016), side = Math.sin(a) > 0.2 ? 'thigh.L' : 'thigh.R'; return { name: 'набедренники', n: tm(box(w, (0.72 - low) / 2, 0.016, 0.02), M.mul(X, M.euler([0, -(0.72 - low) / 2 + 0.03, 0.018], [0.12, 0, 0]))), X, mat, col, h: 0.0105, tris: 150, wear: 0.016, asym: true, skin: () => ['hips', side, 0.45] }; };

/** Каменное слово: валуны на плечах, каменный шлем во мху, на спине стела с горящим словом. */
export function stoneWord(): Parts {
  const rock = '#8d8f8a', pale = '#a6a69c', R = rng(7), H: V3 = [0.29, 0.295, 0.285];
  const stone = (n: Part['n'], o: Part): Part => ({ n, mat: 'stone', moss: 0.35, h: 0.0125, wear: 0.022, ...o });
  const rune = (P: V3[][]): Part[] => P.map((p) => ({ ...backLight(tube(p, 0.0135), { col: '#5cf0b4', name: 'слово', tris: 110 }) }));
  return [
    dress(tunic(), { ...NO, туника: '#5b5e58', пояс: '#4a3c30', пряжка: '#5cf0b4' }), legs('#4b4a48'), feet('#54483e', '#7b7c74', steel), hands('#6b5a48', '#6e7068', '#8a8c82'), arms('#666a60'),
    ...cuirass(rock, pale, { mat: 'stone', moss: 0.3 }).map((p) => ({ ...p, mat: 'stone' as const })), ...[0.42, -0.42, 1.35, 2.3, -2.3].map((a) => tasset(a, 0.08, 0.53, rock, 'stone')), greave(rock, { mat: 'stone' }), knee(rock, { mat: 'stone' }), bracer(rock, { mat: 'stone' }),
    onPad(U(0.02, at(fell(0.185, 0.15, 0.18, 16, 0.02, 3, 0.35), [0.02, 0.075, 0]), at(fell(0.1, 0.085, 0.11, 13, 0.016, 8, 0.35), [0.09, 0.19, -0.03])), { name: 'валун', mat: 'stone', moss: 0.5, col: rock, tris: 620, h: 0.0145, wear: 0.024 }),
    onPad(U(0.012, ...[...Array(7)].map((_, i) => at(ell(0.055, 0.022, 0.05), [R.r(-0.05, 0.12), 0.185 + R.r(0, 0.02) - i * 0.008, R.r(-0.1, 0.1)]))), { name: 'мох на плече', mat: 'moss', col: '#7a9a4a', tris: 260, h: 0.012, loose: true }),
    onHat(U(0.012, cap(H, 0.17, -0.16), rim(H, 0.17, -0.16, 0.03, 0.02), cut3(at(fell(0.13, 0.1, 0.17, 14, 0.02, 4, 0.3), [0, 0.3, -0.06]), 0.2)), { name: 'каменный шлем', mat: 'stone', moss: 0.45, col: pale, tris: 1300, h: 0.0125 }),
    ...[1, -1].map((s) => onHat(tm(fell(0.05, 0.15, 0.055, 12, 0.014, 5 + s, 0.25), M.euler([s * 0.205, 0.33, -0.07], [-0.1, 0, -s * 0.3])), { name: 'каменный рог', mat: 'stone', moss: 0.2, col: rock, tris: 220, h: 0.012 })),
    onHat(U(0.012, at(ell(0.1, 0.03, 0.1), [0.02, 0.375, -0.09]), at(ell(0.07, 0.03, 0.05), [-0.1, 0.33, 0.02]), at(ell(0.05, 0.04, 0.06), [0.14, 0.33, -0.12])), { name: 'мох на шлеме', mat: 'moss', col: '#7a9a4a', tris: 420, h: 0.0105 }),
    onBack(tm(cut3(slab(0.205, 0.33, 0.045, 0.02), -9), M.euler([0, -0.09, 0.085], [-0.06, 0, 0.03])), { name: 'стела', mat: 'stone', moss: 0.3, col: pale, tris: 620, h: 0.0135, wear: 0.024, loose: true }),
    ...rune([[[0, 0.13, 0.142], [0, -0.3, 0.115]], [[0, 0.11, 0.142], [0.09, 0.02, 0.136], [0, -0.06, 0.131]], [[0, -0.12, 0.127], [-0.09, -0.2, 0.121]], [[-0.08, 0.06, 0.139], [-0.08, -0.05, 0.132]]]),
    { name: 'слово на груди', n: tm(U(0, tube([[0, -0.05, 0], [0, 0.05, 0]], 0.009), tube([[0, 0.045, 0], [0.035, 0.01, 0], [0, -0.02, 0]], 0.009)), seat(0, 0.94, 0.036)), ...light({ col: '#5cf0b4', tris: 110 }), bone: 'chest' },
  ];
}

/** Дверь маяка: шлем-маяк с горящим окном, за спиной дубовая дверь на петлях, полосы на рукавах. */
export function beaconDoor(): Parts {
  const navy = '#3e5688', white = '#e9e2d2', red = '#b8433a', H: V3 = [0.276, 0.285, 0.276], oak = '#9a6236', iron = '#59617a';
  const stripes = (x: number, y: number, z: number): V3 => hexMix(white, red, ss(-0.15, 0.15, Math.sin((Math.abs(x) * 0.8 - y * 0.75 + z * 0.1) * 42))) as V3;
  const pane = [0, 1, 2, 3, 4, 5].map((i) => { const a = i * 1.0472 + 0.52; return tube([[Math.sin(a) * 0.128, 0.31, Math.cos(a) * 0.128 - 0.035], [Math.sin(a) * 0.128, 0.46, Math.cos(a) * 0.128 - 0.035]], 0.014); });
  return [
    dress(tunic(), { ...NO, туника: '#33456e', пояс: '#54301f', пряжка: gold }), legs('#3c4258'), feet('#4e3a34', '#5e4a42', gold), hands('#6b4a38', navy, white), arms(stripes),
    ...cuirass(navy, gold), shoulder({ r: 0.178, plates: 2, col: white, trim: red }), ...[0.42, -0.42, 1.35, 2.3, -2.3].map((a) => tasset(a, 0.08, 0.53, navy)), greave(navy), knee(gold), bracer(navy),
    onHat(U(0.01, cap(H, 0.165, -0.16), rim(H, 0.165, -0.16, 0.026, 0.016)), { name: 'шлем', mat: 'metal', col: (_x, y, z) => hexMix(red, white, ss(-0.1, 0.1, Math.sin((y - z * 0.5) * 38))) as V3, tris: 1100 }),
    onHat(U(0.004, at(torus(0.165, 0.02, 0.016, 0.006), [0, 0.3, -0.035]), at(torus(0.14, 0.014), [0, 0.462, -0.035])), { name: 'фонарная', mat: 'metal', col: iron, tris: 560, h: 0.0098 }), onHat(U(0, ...pane), { name: 'стойки', mat: 'metal', col: iron, tris: 360, h: 0.0098 }),
    onHat(at(cone([0, 0.32, 0], [0, 0.45, 0], 0.105, 0.105), [0, 0, -0.035]), { ...light({ name: 'огонь маяка', col: '#ffd98a' }), bone: 'head', tris: 220 }),
    onHat(U(0.006, cut3(at(ell(0.165, 0.12, 0.165), [0, 0.462, -0.035]), 0.462), at(cone([0, 0.57, 0], [0, 0.66, 0], 0.02, 0.006), [0, 0, -0.035]), at(ball(0.026), [0, 0.6, -0.035])), { name: 'купол маяка', mat: 'metal', col: red, tris: 420 }),
    // дверь: доски, петли, решётка окна, скважина
    onBack({ ...at(slab(0.215, 0.335, 0.032), [0, -0.075, 0.09]), f: (x, y, z) => smax(at(slab(0.215, 0.335, 0.032), [0, -0.075, 0.09]).f(x, y, z), 0.0045 - Math.abs(((x + 0.215) % 0.086 + 0.086) % 0.086 - 0.043) + (z > 0.115 ? 0 : -1), 0.004) }, { name: 'дверь', mat: 'wood', col: oak, loose: true, tris: 760, h: 0.0115, wear: 0.02 }),
    onBack(tm({ ...slab(0.225, 0.345, 0.024), f: (x, y, z) => smax(slab(0.228, 0.348, 0.03).f(x, y, z), -slab(0.196, 0.316, 0.2).f(x, y, z), 0.006) }, M.euler([0, -0.075, 0.1])), { name: 'оковка', mat: 'metal', col: iron, loose: true, tris: 560, h: 0.0105 }),
    onBack(U(0.004, ...[0.02, -0.27].flatMap((y) => [at(box(0.15, 0.019, 0.01, 0.006), [0.06, y, 0.128]), at(ball(0.026), [-0.09, y, 0.128])])), { name: 'петли', mat: 'metal', col: iron, tris: 330, h: 0.009, loose: true }),
    onBack(at(torus(0.071, 0.014), [0, 0.13, 0.126], [Math.PI / 2, 0, 0]), { name: 'рама окошка', mat: 'metal', col: gold, tris: 230, h: 0.009, loose: true }), backLight(at(ell(0.064, 0.064, 0.012), [0, 0.13, 0.122]), { name: 'свет окошка', tris: 110 }),
    onBack(U(0, tube([[-0.06, 0.13, 0.136], [0.06, 0.13, 0.136]], 0.0075), tube([[0, 0.07, 0.136], [0, 0.19, 0.136]], 0.0075)), { name: 'переплёт', mat: 'metal', col: iron, tris: 130, h: 0.008, loose: true }),
    onBack(at(U(0.004, ell(0.04, 0.05, 0.012), at(torus(0.028, 0.0095), [0, -0.05, 0.012], [Math.PI / 2, 0, 0])), [-0.13, -0.12, 0.126]), { name: 'замок', mat: 'metal', col: gold, tris: 230, h: 0.0085, loose: true }), backLight(at(U(0, ball(0.011), cone([0, 0, 0], [0, -0.028, 0], 0.005, 0.009)), [-0.13, -0.112, 0.138]), { name: 'скважина', tris: 60, h: 0.007 }),
    { name: 'окно на груди', n: tm(glass(0.05, 0.05), seat(0, 0.93, 0.03)), ...light({ tris: 70 }), bone: 'chest' }, { name: 'рама на груди', n: tm(torus(0.046, 0.011), M.mul(seat(0, 0.93, 0.036), M.euler([0, 0, 0], [Math.PI / 2, 0, 0]))), mat: 'metal', col: gold, h: 0.0085, tris: 180, asym: true, bone: 'chest', loose: true },
  ];
}
const knit = (k: number): Part => ({ mat: 'knit', paint: (x, y, z) => [Math.atan2(x, z) * 0.26 * k, y * k, 0] });

/** Вечерний звон: сам себе колокол. Шлем-колокол, плащ цвета заката, бубенцы по подолу. */
export function eveningBell(): Parts {
  const mail = '#8a7a9c', bells: V3[] = [-1.25, -0.75, 0.75, 1.75, -1.9].map((a) => [a, 0.7, 0.03]);
  const bellHat = (x: number, y: number, z: number): number => { const t = (0.5 - y) / 0.42, q = Math.hypot(x * 1.12, z + 0.035), r = 0.14 + 0.125 * ss(0, 0.45, t) + 0.085 * Math.max(0, (t - 0.55) / 0.45) ** 2; return smax(smax((q - r) * 0.85, y - 0.5, 0.05), -(y - 0.115 - 0.12 * (z + 0.035)) * 0.95, 0.014); };
  return [
    jacket(null, 0, { name: 'кольчуга', col: mail, ...knit(1.05), wear: 0.02, tris: 1200 }), thickSleeve(0.004, null, 0.004, { col: mail, mat: 'knit' }), kilt({ low: 0.44, wide: 0.325, col: mail, zig: 0.03, tris: 1000, ...knit(1.05) }),
    panel({ name: 'сюрко', col: '#5b2f78', w: [0.11, 0.14], top: 1.06, low: 0.46, point: 0.05, band: true }), belt(0.7, 0.78, '#5a3a26', { off: 0.022 }), dress(tunic(), { ...NO, туника: '', пояс: '', пряжка: '' }),
    cloak({ own: true, col: grade([0.2, '#ff9a4c'], [0.42, '#e0587a'], [0.75, '#7a3f98'], [1.1, '#3b2c70']), open: 2.15, low: 0.2, wide: 0.53, deep: 0.38, waves: 5, nu: 48 }), mantlet({ own: true, col: '#43307c', front: 0.5, long: 0.08, wide: 0.36, jag: [9, 0.06], waves: 0.4, nu: 60, gap: 0.036 }),
    { name: 'пряжка', n: tm(U(0.004, torus(0.036, 0.01), at(ball(0.015), [0, 0, 0])), M.mul(seat(0, 0.74, 0.055), M.euler([0, 0, 0], [Math.PI / 2, 0, 0]))), mat: 'metal', col: gold, h: 0.0078, tris: 200, wear: 0.01, asym: true, bone: 'hips', loose: true },
    { name: 'бубенцы', n: U(0, ...bells.map(([a, y, k]) => at(bell(0.032), on(a, y, k + 0.026)))), mat: 'metal', col: gold, h: 0.0078, tris: 900, wear: 0.01, asym: true, loose: true, skin: (x) => ['hips', x > 0 ? 'thigh.L' : 'thigh.R', 0.7] },
    onHat({ f: bellHat, c: [0, 0.28, -0.035], r: 0.48 }, { name: 'шлем-колокол', mat: 'metal', col: gold, tris: 1300 }),
    onHat(U(0, ...[[0.271, 0.018, 0.262], [0.243, 0.015, 0.335]].map(([R, r, y]): Sdf => ({ f: (x, Y, z) => Math.hypot(Math.hypot(x * 1.12, z + 0.035) - R, Y - y) - r, c: [0, y, -0.035], r: R + r }))), { name: 'пояски колокола', mat: 'metal', col: '#8a5a28', tris: 560, h: 0.0098 }),
    onHat(at(torus(0.052, 0.018), [0, 0.535, -0.035], [Math.PI / 2, 0, 0]), { name: 'ухо колокола', mat: 'metal', col: '#8a5a28', tris: 230 }),
    // звёзды загорелись по пояску
    ...[0, 1, 2, 3, 4, 5].map((i) => { const a = i * 1.0472 + 0.52; return onHat(tm(star(0.034, 0.008), M.euler([(Math.sin(a) * 0.281) / 1.12, 0.3, Math.cos(a) * 0.281 - 0.035], [-0.16, a, 0])), { ...light({ name: 'вечерняя звезда', col: '#ffe2a0', tris: 80, h: 0.0078 }), bone: 'head' }); }),
    onPad(at(dome([0.158, 0.165, 0.158], -0.005), [0.004, 0, 0]), { name: 'наплечник-колокол', col: gold, tris: 380 }), onPad(at(torus(0.166, 0.015), [0.004, -0.004, 0]), { name: 'губа колокола', col: '#8a5a28', tris: 230 }),
    legs('#4a4058'), feet('#5e4436', '#5b2f78', gold), hands('#6e4a36', '#5b2f78', '#8a6a4c'),
    { name: 'ворот', n: layer(ringMask(1.02, 1.09), 0.02, 0.012), mat: 'knit', paint: (x, y, z) => [Math.atan2(x, z) * 0.4, y * 1.5, 0], col: mail, h: 0.0115, tris: 260, asym: true, skin: () => ['chest', 'chest', 1] },
  ];
}

/** Третий удар: чёрная сталь, три гребня, три хвоста плаща и три гонга за спиной, третий раскалён. */
export function thirdBlow(): Parts {
  const mail = '#3f434e', black = '#4b5064', red = '#b02a34', H: V3 = [0.278, 0.288, 0.278];
  const crest = (a: number, k: number): Part => onHat(tm({ f: (x, y, z) => Math.max(Math.abs(x) - 0.014 * (1.2 - y), Math.abs(Math.hypot(y, z) - 0.27) - 0.075 * k * ss(-0.32, 0.05, y) - 0.012, -y + 0.02) * 0.8, c: [0, 0.2, 0], r: 0.36 }, M.euler([0, 0.04, -0.035], [-0.18, 0, a])), { name: 'гребень', mat: 'metal', col: a ? black : red, tris: 520, h: 0.0095 });
  const gong = (x: number, y: number, hot: boolean): Part[] => [
    onBack(at(U(0.004, ell(0.092, 0.092, 0.016), at(torus(0.09, 0.013), [0, 0, 0], [Math.PI / 2, 0, 0])), [x, y, 0.105]), { name: 'гонг', mat: 'metal', col: hot ? '#7a2a2a' : brass, tris: 330, h: 0.01, loose: true }),
    hot ? backLight(at(ell(0.072, 0.072, 0.019), [x, y, 0.11]), { name: 'жар гонга', col: '#ff5a24', tris: 200 }) : onBack(at(ell(0.03, 0.03, 0.02), [x, y, 0.116]), { name: 'шишка гонга', mat: 'metal', col: '#8a5a28', tris: 90, loose: true }),
  ];
  return [
    jacket(null, 0, { name: 'кольчуга', col: mail, ...knit(1.05), wear: 0.02, tris: 1200 }), thickSleeve(0.004, null, 0.004, { col: mail, mat: 'knit' }), kilt({ low: 0.45, wide: 0.31, col: mail, zig: 0.05, tris: 1000, ...knit(1.05) }),
    panel({ name: 'сюрко', col: red, w: [0.09, 0.12], top: 1.06, low: 0.46, point: 0.07, band: true }), belt(0.7, 0.78, '#33262a', { off: 0.022, tris: 460 }), dress(tunic(), { ...NO, туника: '', пояс: '', пряжка: '' }),
    cloak({ own: true, col: grade([0.25, '#d8483c'], [0.7, '#8c2230'], [1.1, '#5a1a2a']), open: 2.2, low: 0.22, wide: 0.5, deep: 0.36, waves: 3, nu: 60, hem: teeth(3, 0.34, 1.3) }),
    onHat(U(0.012, cap(H, 0.165, -0.17), rim(H, 0.165, -0.17, 0.024, 0.016), at(box(0.016, 0.075, 0.016, 0.008), [0, 0.1, 0.262])), { name: 'шлем', mat: 'metal', col: black, tris: 1200 }), crest(0, 1.25), crest(0.62, 0.9), crest(-0.62, 0.9),
    ...gong(0, 0.06, false), ...gong(0.115, -0.125, false), ...gong(-0.115, -0.125, true),
    shoulder({ r: 0.165, plates: 2, col: black, trim: red }), onPad(U(0.004, ...[-0.075, 0, 0.075].map((z) => cone([0.02, 0.12, z], [0.05, 0.29 - Math.abs(z) * 0.5, z * 1.3], 0.036, 0.006))), { name: 'три шипа', col: steel, tris: 260 }),
    legs('#332e3a'), feet('#3a3036', red, steel), hands('#4a3a3a', red, '#5a4a4a'), greave(black), knee(black), bracer(black), studs([[0, 0.95], [0.32, 0.9], [-0.32, 0.9]], 0.026, brass, 0.024),
  ];
}
