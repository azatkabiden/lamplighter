// Поющие штольни: тьма, сланец слоями, просмолённая крепь, рельсы и кристаллы вместо деревьев и травы.
//
// ИМЕНА ВИДОВ. Пишите их в метках кусков карт; размеры в метрах, лицо модели к +Z, у длинных вещей длина вдоль X.
//
// Стены (block, w и d в скобках), сквозь них не ходят:
//   mines.headframe (5×5) копёр со шкивами, 7 м                 mines.crib (1,7×1,7) костёр крепи из шпал, 1,9 м
//   mines.pillar (2,2×2,2) целик в обручах                       mines.cavein (4,6×1,6) вечный завал
//   mines.song-gate (4×1) кристальная дверь короткого пути, её открывает мелодия 3-2
// Предметы (prop), механику пишет мир:
//   mines.crystal     друза, которую зажигают ударом (r 0,8)     весь мир  idle, lit
//   mines.singer.0, mines.singer.1, mines.singer.2, mines.singer.3  поющие кристаллы, ноты от высокого к низкому (r 0,6)  3-2  idle, lit (звучит), wrong (дрожит и гаснет)
//   mines.rescue      клеть Искры, заклинило (3×2,4)             3-1   idle, open (клеть осела)
//   mines.winch       лебёдка (2,2×1,4)                          3-1   idle, turn (барабан крутится)
//   mines.cavein      завал на рельсах (4,6×2)                   3-3   idle, open (пробит, проход посередине)
//   mines.cart        вагонетка (1,8×1,1), длина вдоль X         3-3   idle, hot (вот-вот поедет, дрожит), run (едет); mines.cart.ore, mines.cart.gem с грузом
//   mines.switch      рычаг стрелки (r 0,4)                      3-3   idle налево, on направо
//   mines.fork        стрелка (4×3), остряки идут за состоянием  3-3   idle прямо, on на ветку
//   mines.signal      сигнал вагонетки (r 0,3)                   3-3   idle или stop красный, go зелёный
//   mines.bell        колокол-лампа арены (r 0,8), бьют дважды   3-3   idle, half (качается, лампа тлеет), lit
//   mines.molehill    бугор, под которым идёт Бур (r 1,1)        3-3   idle, hot (трясётся)
// Платформа: cage (4×4) клеть подъёмника с фонарём и канатом.
// Рельсы кладут сами себя: прямоугольник земли rail вдоль длинной стороны, ширина 1,7. Повороты и концы ставьте украшениями.
// Украшения (decor):
//   путь: mines.rail-curve (четверть круга, r 1, из −X в +Z), mines.buffer (тупик, брус поперёк пути, отбойниками к −X), mines.cart-tipped, mines.shaft (сруб вокруг пропасти, внутри 4,1×4,1)
//   крепь: mines.portal (ворота над тропой, проход 3,6), mines.ladder, mines.barrel-lamp, mines.crates, mines.barrel
//   люди: mines.helmet, mines.picks, mines.canary, mines.candles, mines.powder, mines.desk (верстак инженера)
//   порода: mines.gems, mines.stalagmites, mines.palecaps, mines.seam (жила в полу, 3 м), mines.spire
import { edges, type Around, type Frame, type LampLook, type Pose3, type ScatterLook, type Thing, type ThingLook, type ViewContent } from '../../stage/types.ts';
import { noise } from '../../stage/plan.ts';
import { peep, shiver } from '../forest/index.ts';
import { ends } from '../forest/shared.ts';
import { book, sounds } from './fx.ts';

const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const isle = (a: Around, step: number, seed: number, edge: number): number => ramp(edge, edge + 0.09, noise(a.x / step, a.z / step, seed));
const dry = (a: Around): boolean => a.water > 0.3 && !a.deck && !a.pit;
/** Каменные столбы до кровли: в толще стен и за краем. */
const deep = (a: Around): number => (a.water < 0.5 || a.road < 2 || a.deck || a.pit ? 0 : a.outside > 0.3 ? (a.outside < 20 ? 1 : 0.5) : a.wall < -0.3 ? 0.9 : 0);
/** Под стенами и за краем. */
const rim = (a: Around, wide = 1.5): number => (!dry(a) || a.road < 1.2 ? 0 : a.outside > 0 ? 0.8 : 1 - ramp(0.1, wide, a.wall));
/** Друза живёт там, где шум высок: пятном метра в два, дальше пусто. */
const family = (a: Around, seed: number, edge: number): number => rim(a, 1.6) * (a.outside > 0 ? 0.5 : 1) * isle(a, 4.2, seed, edge);
const calm = (a: Around): number => (a.road < 1.15 || !dry(a) ? 0 : ramp(0.8, 2.6, a.busy));
/** Где работали: полоса от стены до двух с половиной метров, не на дороге и не посреди боя. */
const work = (a: Around): number => (!dry(a) || a.road < 1.5 || a.wall < 0.7 || a.outside > 0 ? 0 : (1 - ramp(1.8, 3.6, a.wall)) * ramp(1.2, 2.6, a.busy));
const lip = (a: Around): number => (a.pit || a.deck || a.road < 1 || a.water > 0.9 || a.water < -0.3 ? 0 : 1);
const SPIRE = { until: [13, 26, 75], height: 5.4, shadow: true, sink: 0.1 } as const;
const gleam = (every: number, color: string, y: number): NonNullable<ScatterLook['lamp']> => ({ every, at: [0, y, 0.45], color, power: 9, range: 5.5, warm: 0.7 });

/** Кромка обрыва: рваная полоса у самой пропасти, не на настиле. wide: где край осыпался широко, где его почти нет. */
const brink = (a: Around, from: number, to: number): number => (a.pit && !a.deck && a.wall > 0.2 && a.water > from && a.water < to ? 1 : 0);
const wide = (a: Around): number => noise(a.x / 2.6, a.z / 2.6, 77);
const EDGE = { until: [22, 60], shadow: true, tint: 0.16 } as const;
/** Край пропасти: большие плиты редко, между ними горсти, проплешины с крошкой. Та же кромка у Бездны. */
export const ledge: ScatterLook[] = [
  { model: 'mines/brink-2', per: 60, thick: (a) => brink(a, 0.25, 0.75) * (wide(a) > 0.5 ? 1 : 0.12), size: [0.7, 1.25], apart: 2.3, height: 0.6, ...EDGE },
  { model: ['mines/brink-0', 'mines/brink-1'], per: 420, thick: (a) => brink(a, 0.14, 0.24 + 0.7 * wide(a)) * (wide(a) > 0.4 ? 1 : 0.22), size: [0.45, 1.2], apart: 0.72, height: 0.4, ...EDGE },
  { model: 'mines/brink-3', per: 170, thick: (a) => brink(a, 0.1, 1.5) * (1 - 0.7 * ramp(0.4, 1.5, a.water)), size: [0.7, 1.5], apart: 0.5, height: 0.2, ...EDGE, until: [16, 40], shadow: false },
];
/** Дно обрыва. */
const chasm = (a: Around): number => (a.pit && !a.deck && a.water < -1.5 ? 1 : 0);

const scatter: ScatterLook[] = [
  // путь вымощен светлыми плитами, по полу пятнами лежат тёмные
  { model: ['mines/flags-0', 'mines/flags-1'], per: 75, thick: (a) => (a.deck || a.pit || a.water < 0.4 || a.road > 0.8 ? 0 : 1), size: [0.75, 1.1], apart: 1.05, until: [20, 60], height: 0.2, tint: 0.14 },
  { model: 'mines/flags-2', per: 14, thick: (a) => (dry(a) && a.road > 2 && a.wall > 0.8 && a.outside <= 0 ? isle(a, 4.6, 71, 0.45) : 0), size: [0.8, 1.35], apart: 2.3, until: [20, 60], height: 0.2, tint: 0.2 },
  ...ledge,
  // со дна светят большие друзы: видно, что внизу пусто и глубоко
  { model: 'mines/crystal-lit', per: 5, thick: chasm, size: [0.9, 1.7], apart: 3.2, until: [60], height: 2, lamp: { every: 5, at: [0, 2, 0.6], color: '#7a6cff', power: 26, range: 9, warm: 0.8 } },
  { model: ['mines/spire-0', 'mines/spire-1'], per: 7, thick: (a) => deep(a) * (a.patch < 0.75 ? 1 : 0.4), size: [0.8, 1.2], tint: 0.12, apart: 2.4, ...SPIRE },
  { model: 'mines/spire-2', per: 4, thick: (a) => deep(a) * ramp(0.3, 0.7, a.patch), size: [0.75, 1.1], tint: 0.12, apart: 2, ...SPIRE },
  { model: ['mines/block-0', 'mines/block-1'], per: 14, thick: (a) => Math.max(rim(a) * (0.3 + a.patch), 0.4 * lip(a) * isle(a, 3, 61, 0.55)), size: [0.4, 0.95], apart: 1, until: [14, 24, 60], height: 0.9, shadow: true, sink: 0.12, tint: 0.14 },
  { model: ['mines/stalagmite-0', 'mines/stalagmite-1'], per: 20, thick: (a) => Math.max(rim(a, 1.3), lip(a) * 0.5) * isle(a, 2.4, 62, 0.45), size: [0.65, 1.15], apart: 0.9, until: [14, 24, 60], height: 1.4, shadow: true, tint: 0.12 },
  // друзы: тесными семьями у стен, на семью один цвет и лампа; по полу не рассыпаны, иначе похожи на добычу
  { model: 'mines/crystal-0', per: 42, thick: (a) => family(a, 63, 0.64), size: [0.6, 1.75], apart: 0.62, until: [15, 25, 60], height: 1.2, shadow: true, lean: 0.3, lamp: gleam(9, '#9a7cff', 0.9) },
  { model: 'mines/crystal-1', per: 42, thick: (a) => Math.max(family(a, 64, 0.68), 0.6 * lip(a) * isle(a, 3.4, 64, 0.68)), size: [0.6, 1.7], apart: 0.6, until: [15, 25, 60], height: 1, shadow: true, lean: 0.3, lamp: gleam(9, '#4fc4ff', 0.8) },
  { model: 'mines/crystal-2', per: 36, thick: (a) => family(a, 65, 0.72), size: [0.7, 1.8], apart: 0.55, until: [15, 25, 60], height: 0.8, lean: 0.3, lamp: gleam(9, '#ff7ac8', 0.6) },
  { model: ['mines/lichen-0', 'mines/lichen-1'], per: 150, grass: true, thick: (a) => (dry(a) && a.road > 1 ? edges(a) * 0.5 : 0) * isle(a, 2.6, 66, 0.4) + 0.7 * lip(a) * isle(a, 2, 67, 0.5), size: [0.8, 1.5], until: [13, 22, 45], height: 0.3, tint: 0.2 },
  { model: ['mines/palecap-0', 'mines/palecap-1'], per: 34, thick: (a) => Math.max(rim(a, 2), calm(a) * 0.4, lip(a)) * isle(a, 2.2, 68, 0.6), size: [0.9, 1.7], apart: 0.45, until: [14, 45], height: 0.6 },
  { model: ['mines/chips-0', 'mines/chips-1'], per: 95, thick: (a) => (dry(a) ? Math.max(rim(a, 2.4), 0.45 * ramp(0.7, 0.95, a.road) * (1 - ramp(1.1, 1.8, a.road)), calm(a) * 0.3 * a.patch) : 0), size: [0.8, 1.6], until: [15, 34], height: 0.15, tint: 0.14 },
  // следы работы: у стен и за дорогой, где дерутся чисто
  { model: ['mines/litter-0', 'mines/litter-1', 'mines/litter-2'], per: 13, thick: (a) => work(a) * (0.35 + 0.65 * isle(a, 3.2, 69, 0.45)), size: [0.8, 1.2], apart: 1.9, until: [45], height: 0.5, shadow: true, tint: 0.14 },
  { model: ['mines/helmet', 'mines/picks'], per: 3.2, thick: work, size: [0.95, 1.2], apart: 3, until: [40], height: 1 },
  { model: 'mines/seam', per: 3.6, thick: (a) => (dry(a) && a.road > 1.6 && a.wall > 1.1 && a.outside <= 0 ? ramp(1.5, 3, a.busy) * isle(a, 5, 70, 0.5) : 0), size: [0.9, 1.5], apart: 4.5, until: [45], height: 0.3, lamp: { every: 6, at: [0, 0.45, 0], color: '#7a5cff', power: 5, range: 4, warm: 0.5 } },
];

const still = (model: string | readonly string[], tall?: number): ThingLook => ({ model, still: true, tall });
const warm = (at: readonly [number, number, number], power = 13, range = 7.5): LampLook => ({ at, color: '#ffa552', power, range, flicker: 0.08 });
const gem = (color: string, y: number, power: number, range = 7): LampLook => ({ at: [0, y, 0.7], color, power, range, prism: true });
const since = (t: Thing, f: Frame, time: number): number => Math.min(1, Math.max(0, (f.time - t.since) / time));
/** Зажжённый кристалл вздрагивает и чуть дышит. */
const ring = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since; if (t.state === 'idle') return; const e = Math.exp(-3.2 * s); out.scale = 1 + 0.07 * e * Math.cos(s * 30) + 0.012 * Math.sin(f.clock * 3 + t.id); out.flash = 0.8 * Math.exp(-6 * s); if (t.state === 'wrong') out.roll = 0.09 * e * Math.sin(s * 42); };
const shake = (out: Pose3, t: Thing, f: Frame): void => { if (t.state !== 'hot' && t.state !== 'run') return; out.roll = 0.025 * Math.sin(f.clock * 41); out.pitch = 0.02 * Math.sin(f.clock * 53); out.y = 0.012 * Math.abs(Math.sin(f.clock * 37)); };
const heave = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since, k = t.state === 'hot' ? 1 : 0; out.scale = 1 - 0.7 * Math.exp(-7 * s) * (t.state === 'idle' ? 1 : 0) + 0.05 * k * Math.sin(f.clock * 33); out.y = 0.05 * k * Math.abs(Math.sin(f.clock * 27)); };
const swing = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since; out.roll = 0.02 * Math.sin(f.clock * 1.3 + t.id) + (t.state !== 'idle' && s < 5 ? 0.6 * Math.exp(-0.8 * s) * Math.sin(s * 5.6) : 0); };
const arm = (out: Pose3, t: Thing, f: Frame): void => { const k = since(t, f, 0.25); out.roll = 0.55 * (t.state === 'idle' ? (t.since > 0 ? 2 * k - 1 : 1) : 1 - 2 * k); };
const points = (out: Pose3, t: Thing, f: Frame): void => { const k = since(t, f, 0.25); out.yaw = 0.13 * (t.state === 'idle' ? (t.since > 0 ? 1 - k : 0) : k); };
const reel = (out: Pose3, t: Thing, f: Frame): void => { out.pitch = t.state === 'turn' ? (f.time - t.since) * 3.2 : 0.4; };
/** Канарейка скачет по жёрдочке и вертит головой. */
const hop = (out: Pose3, t: Thing, f: Frame): void => { const c = f.clock * 0.9 + t.id * 1.7, k = c - Math.floor(c), n = Math.floor(c); out.y = k < 0.18 ? 0.05 * Math.sin((k / 0.18) * Math.PI) : 0; out.yaw = 1.3 * Math.sin(n * 2.7); out.pitch = 0.12 * Math.max(0, Math.sin(f.clock * 7 + t.id)) * (n % 3 ? 0 : 1); };
/** Клеть Искры оседает на пол. */
const settle = (out: Pose3, t: Thing, f: Frame): void => { if (t.state !== 'open') { const q = t.data.k ?? 0; out.roll = 0.01 * Math.sin(f.clock * 1.9) + 0.03 * q * Math.sin(f.clock * 27); out.y = 0.1 * q; return; } const k = since(t, f, 0.7); out.y = -0.1 * k * k; out.roll = 0.05 * Math.sin(k * Math.PI * 3) * (1 - k); };
const NOTES = ['#9a6cff', '#4fc4ff', '#ff72c4', '#ffb648'] as const;
const singer = (k: number): ThingLook => { const a = `mines/singer-${k}`, l = gem(NOTES[k], 1.3, 15, 7); return { parts: [{ model: a, states: ['idle', 'wrong'], move: ring }, { model: `${a}-lit`, states: ['lit', 'open'], move: ring }], lamp: { idle: { ...l, power: 2.5, range: 3.5, prism: false }, lit: l, open: l } }; };
/** Фонарь на носу: в темноте едущую вагонетку видно издалека. */
const beam = (power: number): NonNullable<ThingLook['lamp']> => ({ at: [1, 0.9, 0], color: '#ffb060', power, range: 8, flicker: 0.1 });
const cart = (k: number): ThingLook => ({ model: `mines/cart-${k}`, move: shake, pale: { hot: 0.78, run: 0.78 }, lamp: { ...(k === 2 ? { idle: gem('#9a7cff', 1.4, 6, 5) } : {}), hot: beam(9), run: beam(18) } as NonNullable<ThingLook['lamp']> });

export const look: ViewContent = {
  places: {
    mines: {
      ground: { bumps: 0.05, road: 2 },
      walls: {
        high: [{ model: 'mines/wall-0', long: 2.1, deep: 1.8, high: 1.9 }, { model: 'mines/wall-1', long: 2.1, deep: 1.8, high: 2.4 }, { model: 'mines/wall-2', long: 2.3, deep: 1.9, high: 2, weight: 0.3 }, { model: 'mines/wall-3', long: 2.2, deep: 1.8, high: 2, weight: 0.9 }, { model: 'mines/wall-4', long: 2.2, deep: 1.8, high: 2.1, weight: 0.3 }, { model: 'mines/wall-5', long: 2.2, deep: 1.8, high: 2.1, weight: 0.22 }],
        low: [{ model: 'mines/low-0', long: 2.2, deep: 0.8, high: 0.7 }, { model: 'mines/low-1', long: 2.2, deep: 0.9, high: 0.8 }],
        post: [{ model: 'mines/pillar-0', long: 2.2, deep: 2.2, high: 2.4 }, { model: 'mines/pillar-1', long: 2.2, deep: 2.2, high: 2 }],
      },
      bridge: { model: 'mines/deck', long: 2, deep: 3.2, high: 0.1 },
      rail: { model: 'mines/rail-0', long: 2, deep: 1.7, high: 0.17 },
      scatter,
    },
  },
  props: {
    'beacon@mines': ends('mines').beacon,
    'stash@mines': { model: 'mines/stash' },
    'mines.crystal': { parts: [{ model: 'mines/crystal-big', states: ['idle'] }, { model: 'mines/crystal-lit', states: ['lit', 'open'], move: ring }], lamp: { idle: { at: [0, 1, 0.7], color: '#8a6cff', power: 3, range: 4 }, lit: gem('#a48cff', 1.4, 24, 10), open: gem('#a48cff', 1.4, 24, 10) } },
    'mines.singer.0': singer(0), 'mines.singer.1': singer(1), 'mines.singer.2': singer(2), 'mines.singer.3': singer(3),
    'mines.rescue': { model: 'mines/rescue', move: settle, lamp: warm([0, 1.7, 0.9], 9, 6) },
    'mines.winch': { model: 'mines/winch', parts: [{ model: 'mines/drum', at: [0, 0.95, 0], move: reel }] },
    'mines.cavein': { parts: [{ model: 'mines/cavein', states: ['idle'] }, { model: 'mines/cavein-open', states: ['open'] }] },
    'mines.cart': cart(0), 'mines.cart.ore': cart(1), 'mines.cart.gem': cart(2),
    'mines.switch': { model: 'mines/switch', parts: [{ model: 'mines/switch-arm', at: [0, 0.45, 0], move: arm }] },
    'mines.fork': { model: 'mines/rail-fork', parts: [{ model: 'mines/rail-tongue', at: [-0.35, 0.012, 0], move: points }] },
    'mines.signal': { model: 'mines/signal', parts: [{ model: 'mines/signal-stop', states: ['idle', 'stop'] }, { model: 'mines/signal-go', states: ['go'] }], lamp: { idle: { at: [-0.1, 1.9, 0.4], color: '#ff5a3a', power: 4, range: 4 }, stop: { at: [-0.1, 1.9, 0.4], color: '#ff5a3a', power: 8, range: 5 }, go: { at: [0.1, 1.9, 0.4], color: '#5ae07a', power: 8, range: 5 } } },
    'mines.bell': { model: 'mines/bell-post', parts: [{ model: 'mines/bell', at: [0, 2.5, 0.55], states: ['idle', 'half'], move: swing }, { model: 'mines/bell-lit', at: [0, 2.5, 0.55], states: ['lit'], move: swing }], lamp: { half: { ...warm([0, 1.3, 0.7], 5, 4), flicker: 0.35 }, lit: warm([0, 1.3, 0.8], 26, 11) } },
    'mines.molehill': { model: 'mines/molehill', move: heave },
  },
  // raft: так клеть зовут пробные куски
  platforms: { ...Object.fromEntries(['cage@mines', 'raft@mines', 'mines.cage'].map((k) => [k, { model: 'mines/cage', parts: [{ model: 'mines/cable', at: [0, 3.45, 0] }], lamp: warm([-1.6, 2.1, -1.5], 15, 8.5) } satisfies ThingLook])) },
  walls: {
    'gate@mines': { model: 'mines/gate', fit: 'width', size: 2 }, 'secret.crack@mines': { model: 'mines/crack', fit: 'width', size: 4 }, 'secret.lever@mines': { model: 'mines/shutter', fit: 'width', size: 4 }, 'secret.lamp@mines': { model: 'mines/crystal-door', fit: 'width', size: 4 }, 'mines.song-gate': { model: 'mines/crystal-door', fit: 'width', size: 4 },
    'mines.headframe': { ...still('mines/headframe', 6.8), lamp: warm([-1.6, 2.1, 2.3], 14, 8) }, 'mines.crib': still('mines/crib', 1.8), 'mines.pillar': still(['mines/pillar-0', 'mines/pillar-1'], 2.3), 'mines.cavein': still('mines/cavein', 1.9),
  },
  zones: { 'bush@mines': { model: 'mines/thicket', fit: 'radius', size: 1, south: true, move: shiver, parts: [{ model: 'forest/eyes', at: [-0.05, 0.6, 0.86], move: peep }] } },
  decor: {
    'start@mines': ends('mines').start,
    'mines.winch': { model: 'mines/winch', parts: [{ model: 'mines/drum', at: [0, 0.95, 0], move: reel }] },
    'mines.rail-curve': still('mines/rail-curve'), 'mines.buffer': still('mines/buffer'), 'mines.cart-tipped': still('mines/cart-tipped'), 'mines.shaft': still('mines/shaft'),
    'mines.portal': { ...still('mines/portal', 2.6), lamp: warm([0.6, 2.1, 0.35]) }, 'mines.ladder': still('mines/ladder', 2.4), 'mines.barrel-lamp': { ...still('mines/barrel-lamp'), lamp: warm([0, 1.3, 0.45]) }, 'mines.crates': still('forest/crates'), 'mines.barrel': still('forest/barrel'),
    'mines.helmet': { ...still('mines/helmet'), lamp: warm([0, 0.3, 0.5], 4, 3.5) }, 'mines.picks': still('mines/picks'), 'mines.canary': { model: 'mines/canary', parts: [{ model: 'mines/bird', at: [0, 1.215, 0.22], move: hop }] }, 'mines.candles': { ...still('mines/candles'), lamp: warm([0, 0.7, 0.2], 6, 4.5) }, 'mines.powder': still('mines/powder'), 'mines.desk': { ...still('mines/desk'), lamp: warm([0.7, 1.3, 0.2], 11, 6.5) },
    'mines.gems': { model: ['mines/crystal-0', 'mines/crystal-1', 'mines/crystal-2'], lamp: gem('#8f86ff', 0.9, 7, 5) }, 'mines.stalagmites': still(['mines/stalagmite-0', 'mines/stalagmite-1']), 'mines.palecaps': still(['mines/palecap-0', 'mines/palecap-1']), 'mines.seam': { model: 'mines/seam', lamp: { at: [0, 0.5, 0], color: '#7a5cff', power: 7, range: 4.5 } }, 'mines.spire': still(['mines/spire-0', 'mines/spire-1'], 5),
  },
  fx: [book], sounds,
};
