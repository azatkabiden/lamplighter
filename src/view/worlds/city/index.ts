// Город погасших окон: домики рядком вместо скал, башенки за краем, мокрый булыжник, вывески, бельё, цветы, коты.
//
// ИМЕНА ВИДОВ. Пишите их в метках кусков карт; размеры в метрах, лицо модели к +Z, у длинных вещей длина вдоль X.
//
// Стены (block, w и d в скобках), сквозь них не ходят:
//   city.house.0 (5×4) дом со слуховыми окнами                   city.house.1 (5×4) фахверковый, щипцом к улице
//   city.house.2 (4×4) кирпичный в три этажа                     city.shop (5,4×4) пекарня с навесом
//   city.clocktower (4×4) часовая башня, 8 м                     city.fountain (4×4, круглый) фонтан
//   city.stairs (4,6×4,6) винтовая лестница                      city.pillar (1,8×1,8) афишная тумба
// Предметы (prop), механику пишет мир:
//   city.window       эркер с окном (1,9×0,5), ставить спиной к стене    весь мир  idle тёмное, lit горит
//   city.lamp         лампа зала (r 0,6)                         финал  idle, half (тлеет), lit
//   city.tram-light   свет трамвая: пульт-фонарь у остановки (r 0,5)     5-1   idle, lit
//   city.hand         стрелка часов, ось в точке, длина 7 м вдоль +X, поворот берёт у предмета  5-2  idle, hot (сейчас пойдёт, дрожит), run (метёт)
//   city.portal.forest, city.portal.swamp, city.portal.mines, city.portal.pass  рамы прежних миров (2,4×0,6)  5-3  idle, lit, done
//   Окно и лампу игра зовёт ещё коротко: window, lamp.
//   city.ignat        Игнат на верху винтовой лестницы, ставить в её точку   5-3  idle, met, leave
//   city.chimney (1,5×1,5)  кирпичная труба на крыше, это стена (block)      city.tower-gate (4×0,8) ворота башни, тоже block
// Платформы: tram (6×2,8) трамвай; фары и лампочки горят в состояниях lit, open, on, move, moving.
// Рельсы кладут сами себя: прямоугольник земли rail вдоль длинной стороны, ширина 1,7. Мост (bridge) каменный, 3,2.
// Украшения (decor):
//   земля: city.plaza (часы на площади, r 7,5), city.mosaic (r 3), city.rail-curve (четверть круга, r 4, из −X в +Z), city.hatch, city.cobble
//   улица: city.arch (ворота над тропой, проход 3,6), city.stop (остановка), city.laundry и city.laundry.1 (бельё на верёвке, 5 м), city.sign.boot, city.sign.key, city.sign.cup, city.bench, city.pump, city.crates, city.barrel
//   крыши: city.roof.0 (сливовая), city.roof.1 (рыжая), city.roof.2 (синяя) лист кровли 8×4 м под ногами, стыкуются в ряд
//   зелень: city.tub (вазон), city.flower-cart, city.tree, city.table (столик под зонтом)
//   живые: city.cat.sit, city.cat.sleep (на крыше: y задаёт кусок), city.pigeons
import { edges, type Around, type Frame, type LampLook, type Pose3, type ScatterLook, type Thing, type ThingLook, type ViewContent } from '../../stage/types.ts';
import { noise } from '../../stage/plan.ts';
import { resident } from '../../camp/people.ts';
import { peep, shiver } from '../forest/index.ts';
import { ends } from '../forest/shared.ts';
import { book, sounds } from './fx.ts';

const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const isle = (a: Around, step: number, seed: number, edge: number): number => ramp(edge, edge + 0.09, noise(a.x / step, a.z / step, seed));
const dry = (a: Around): boolean => a.water > 0.3 && !a.deck && !a.pit;
/** Башенки и деревья: только за краем карты, в толще стен стоят дома. */
const far = (a: Around): number => (a.water < 0.5 || a.road < 2 || a.deck || a.pit || a.outside < 1.6 ? 0 : a.outside < 20 ? 1 : 0.6);
/** Под стенами. */
const rim = (a: Around, wide = 1.5): number => (!dry(a) || a.road < 1.2 || a.outside > 0 ? 0 : 1 - ramp(0.1, wide, a.wall));
/** Тротуар: у стен, не на дороге и не посреди боя. */
const walk = (a: Around): number => (!dry(a) || a.road < 1.5 || a.wall < 0.7 || a.outside > 0 ? 0 : (1 - ramp(1.6, 3.2, a.wall)) * ramp(1.2, 2.6, a.busy));
const TALL = { until: [14, 28, 80], shadow: true } as const;

/** Кварталы: дворы с клумбами, торговые ряды в кирпиче, старая улица в булыжнике. Меняются метров через двадцать. */
const quarter = (a: Around): number => noise(a.x / 17, a.z / 17, 95);
const yard = (a: Around): number => 1 - ramp(0.38, 0.46, quarter(a));
const rows = (a: Around): number => ramp(0.54, 0.62, quarter(a));
const old = (a: Around): number => Math.max(0, 1 - yard(a) - rows(a));
/** Площадка вне дороги, где можно лежать пятну мостовой. */
const open = (a: Around): number => (dry(a) && a.road > 1.3 && a.outside <= 0 ? 1 : 0);

const scatter: ScatterLook[] = [
  { model: ['city/turret-0', 'city/turret-1', 'city/turret-2'], per: 7, thick: (a) => far(a) * (1 - 0.8 * isle(a, 6, 91, 0.52)), size: [0.85, 1.15], tint: 0.1, apart: 3, height: 7.5, ...TALL },
  { model: ['city/tree-0', 'city/tree-1'], per: 6, thick: (a) => far(a) * (0.2 + 0.8 * isle(a, 6, 91, 0.5)), size: [0.85, 1.25], tint: 0.14, apart: 2.4, height: 5, ...TALL },
  // путь: светлые плиты; остальная земля у каждого квартала своя
  { model: ['city/setts-0', 'city/setts-1'], per: 95, thick: (a) => (a.deck || a.pit || a.water < 0.4 || a.road > 1.05 ? 0 : 1), size: [0.85, 1.2], apart: 0.98, until: [20, 60], height: 0.1, tint: 0.12 },
  { model: ['city/cobble-0', 'city/cobble-1'], per: 26, thick: (a) => open(a) * old(a) * isle(a, 5, 92, 0.36), size: [0.9, 1.1], apart: 1.5, until: [16, 60], height: 0.1, tint: 0.1 },
  { model: ['city/brickset-0', 'city/brickset-1'], per: 34, thick: (a) => open(a) * rows(a) * isle(a, 6, 96, 0.3), size: [0.95, 1.15], apart: 1.35, until: [16, 60], height: 0.1, tint: 0.12 },
  { model: ['city/weed-0', 'city/weed-1'], per: 150, grass: true, thick: (a) => (dry(a) && a.road > 1.05 && a.outside <= 0 ? Math.max(Math.max(edges(a) * 0.4, rim(a, 1.2)) * isle(a, 2.2, 93, 0.45), yard(a) * isle(a, 3.4, 97, 0.4) * ramp(0.4, 1.4, a.busy)) : 0), size: [0.8, 1.6], until: [14, 40], height: 0.35, tint: 0.2 },
  { model: ['city/bed-0', 'city/bed-1'], per: 6, thick: (a) => (dry(a) && a.road > 1.9 && a.wall > 0.9 && a.wall < 4 && a.outside <= 0 ? yard(a) * ramp(1.6, 2.8, a.busy) : 0), size: [0.9, 1.15], apart: 3.6, until: [18, 45], height: 0.6, shadow: true, tint: 0.1 },
  { model: ['city/leaves-0', 'city/leaves-1'], per: 24, thick: (a) => (dry(a) && a.outside < 1 ? (0.25 + 0.75 * rim(a, 2.6)) * isle(a, 3.4, 94, 0.46) : 0), size: [0.7, 1.3], apart: 1, until: [40], height: 0.1, tint: 0.2 },
  // на порогах погасших домов жгут свечи; после маяка они бледнеют рядом с окнами
  { model: ['city/candles-0', 'city/candles-1'], per: 9, thick: (a) => (dry(a) && a.road > 1.2 && a.outside <= 0 && a.wall > 0.35 && a.wall < 0.85 ? 1 : 0), size: [1, 1.25], apart: 5, until: [18, 45], height: 0.5, lamp: { every: 2, at: [0, 0.6, 0.4], color: '#ffb35a', power: 9, range: 5, warm: 0.4, flicker: 0.14 } },
  { model: 'city/lost-0', per: 0.7, thick: (a) => (open(a) && a.wall > 0.8 && a.busy > 2 ? 0.8 : 0), size: [0.95, 1.1], apart: 14, until: [40], height: 0.6, shadow: true },
  { model: 'city/lost-1', per: 3.4, thick: (a) => (open(a) && a.wall > 0.8 ? 0.3 + 0.7 * rows(a) : 0), size: [0.95, 1.3], apart: 4, until: [40], height: 0.1 },
  { model: ['city/crates', 'city/tub', 'city/crates'], per: 9, thick: (a) => walk(a) * rows(a), size: [0.95, 1.1], apart: 2.6, until: [45], height: 1.2, shadow: true, tint: 0.08 },
  { model: ['city/tub', 'city/bench'], per: 6, thick: (a) => walk(a) * (1 - rows(a)), size: [0.95, 1.1], apart: 3.4, until: [45], height: 1.2, shadow: true, tint: 0.08 },
  { model: 'city/hatch', per: 1.6, thick: (a) => (dry(a) && a.wall > 1.5 && a.outside <= 0 ? 1 : 0), apart: 8, until: [40], height: 0.1 },
];

const still = (model: string | readonly string[], tall?: number): ThingLook => ({ model, still: true, tall });
const warm = (at: readonly [number, number, number], power = 13, range = 7.5): LampLook => ({ at, color: '#ffa552', power, range, flicker: 0.05 });
/** Свет дома: пока город погас, у двери еле теплится один фонарик. */
const home = (at: readonly [number, number, number], power = 14, range = 8): LampLook => ({ ...warm(at, power, range), cold: 0.3 });
/** Окно или лампа вспыхнули: рывок света и лёгкий подскок. */
const blink = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since; if (t.state === 'idle') return; out.scale = 1 + 0.05 * Math.exp(-6 * s) * Math.cos(s * 26); out.flash = 0.7 * Math.exp(-5 * s); };
const swing = (out: Pose3, t: Thing, f: Frame): void => { const w = 0.05 + 0.1 * Math.min(1.5, f.wind); out.pitch = w * Math.sin(f.clock * 1.9 + t.id) + w * 0.4 * Math.sin(f.clock * 3.1 + t.id * 2); };
/** Стрелка перед ходом дрожит, как взведённая. */
const tense = (out: Pose3, t: Thing, f: Frame): void => { if (t.state !== 'hot') return; out.yaw = 0.012 * Math.sin(f.clock * 38); out.y = 0.02 * Math.abs(Math.sin(f.clock * 29)); };
/** Кот поводит хвостом, иногда дёргает кончиком. */
const flick = (out: Pose3, t: Thing, f: Frame): void => { const c = f.clock * 0.8 + t.id * 1.9, k = Math.max(0, Math.sin(c * 0.7) - 0.75) * 4; out.yaw = 0.35 * Math.sin(c) + 0.25 * k * Math.sin(f.clock * 11); out.roll = 0.12 * Math.sin(c * 1.3); };
const doze = (out: Pose3, t: Thing, f: Frame): void => { out.scale = 1 + 0.018 * Math.sin(f.clock * 1.5 + t.id); };
/** Голубь клюёт и перескакивает. */
const peck = (n: number) => (out: Pose3, t: Thing, f: Frame): void => { const c = f.clock * 0.7 + t.id * 1.3 + n * 0.37, k = c - Math.floor(c), q = Math.floor(c) + n; out.pitch = k > 0.3 ? 0.65 * Math.max(0, Math.sin((k - 0.3) * 26)) : 0; out.yaw = 1.8 * Math.sin(q * 2.3); out.y = k < 0.14 ? 0.07 * Math.sin((k / 0.14) * Math.PI) : 0; };
const LIT = ['lit', 'open', 'on', 'move', 'moving'] as const;
const sign = (n: number): ThingLook => ({ model: 'city/signpost', parts: [{ model: `city/sign-${n}`, at: [0.55, 2.34, 0], move: swing }] });
const cat = (n: number, at: readonly [number, number, number]): ThingLook => ({ model: `city/cat-${n}`, move: n ? doze : undefined, parts: [{ model: `city/tail-${n}`, at, move: flick }] });
const portal = (n: number, color: string): ThingLook => { const l: LampLook = { at: [0, 1.4, 0.9], color, power: 9, range: 6 }; return { model: `city/portal-${n}`, move: blink, lamp: { idle: l, lit: { ...l, power: 20, range: 8 }, done: { ...l, power: 4, range: 4 } } }; };
/** Свет у остановки зажгли: трамвай светится, даже пока стоит. */
const shine = (on: boolean) => (out: Pose3, t: Thing): void => { if ((t.state !== 'idle' || !!t.data.lit) !== on) out.scale = 0.001; };
const TRAM: ThingLook = { model: 'city/tram', parts: [{ model: 'city/tram-dark', move: shine(false) }, { model: 'city/tram-lit', move: shine(true) }], lamp: { idle: warm([0, 1.6, 0], 4, 5), ...Object.fromEntries(LIT.map((s) => [s, warm([0, 1.7, 0], 24, 10)])) } };
const WINDOW: ThingLook = { parts: [{ model: 'city/bay', states: ['idle'] }, { model: 'city/bay-lit', states: ['lit', 'open'], move: blink }], lamp: { lit: warm([0, 1.3, 1.3], 26, 8.5), open: warm([0, 1.3, 1.3], 26, 8.5) } };
const LAMP: ThingLook = { parts: [{ model: 'city/lamp', states: ['idle'] }, { model: 'city/lamp-half', states: ['half'] }, { model: 'city/lamp-lit', states: ['lit', 'open'], move: blink }], lamp: { half: { ...warm([0, 2.1, 0.5], 6, 5), flicker: 0.35 }, lit: warm([0, 2.2, 0.5], 32, 12), open: warm([0, 2.2, 0.5], 32, 12) } };

export const look: ViewContent = {
  places: {
    city: {
      ground: { bumps: 0.02, road: 2 },
      walls: {
        high: [{ model: 'city/wall-0', long: 2.4, deep: 2, high: 2.5 }, { model: 'city/wall-1', long: 2.4, deep: 2, high: 2.7 }, { model: 'city/wall-2', long: 2.4, deep: 2, high: 2.6 }, { model: 'city/wall-3', long: 2.4, deep: 2, high: 2.2 }],
        low: [{ model: 'city/low-0', long: 2.24, deep: 0.5, high: 1 }, { model: 'city/low-1', long: 2.3, deep: 0.6, high: 0.9 }],
        post: [{ model: 'city/pillar', long: 1.8, deep: 1.8, high: 2.6 }],
      },
      bridge: { model: 'city/bridge', long: 2, deep: 3.2, high: 0.1 },
      rail: { model: 'city/rail', long: 2, deep: 1.7, high: 0.08 },
      scatter,
    },
  },
  props: {
    'beacon@city': ends('city').beacon,
    'stash@city': { model: 'city/stash' },
    'city.window': WINDOW, 'window@city': WINDOW,
    'city.lamp': LAMP, 'lamp@city': LAMP,
    'city.tram-light': { scale: 0.62, parts: [{ model: 'city/lamp', states: ['idle'] }, { model: 'city/lamp-lit', states: ['lit', 'open'], move: blink }], lamp: { lit: warm([0, 1.4, 0.4], 18, 8), open: warm([0, 1.4, 0.4], 18, 8) } },
    // Стоит на столпе лестницы: виден со всех этажей.
    'city.ignat': { ...resident('ignat', { home: { at: [0, 0], turn: 0.4, y: 4.05 }, pace: 1, scale: 1.15, greet: 11, tasks: [{ act: 'work', time: 14 }, { act: 'idle', time: 6.4 }] }), lamp: { at: [0.3, 5.2, 0.5], color: '#ffa552', power: 20, range: 9, flicker: 0.1 } },
    'city.hand': { model: 'city/hand', move: tense, lamp: warm([4.4, 0.9, 0], 12, 6.5) },
    'city.portal.forest': portal(0, '#5fe0a0'), 'city.portal.swamp': portal(1, '#8fe0c0'), 'city.portal.mines': portal(2, '#9a7cff'), 'city.portal.pass': portal(3, '#a8d4ff'),
  },
  // raft: так трамвай зовут пробные куски
  platforms: { 'tram@city': TRAM, 'raft@city': TRAM, 'city.tram': TRAM },
  walls: {
    'gate@city': { model: 'city/gate', fit: 'width', size: 2 }, 'city.tower-gate': { model: 'city/gate', fit: 'width', size: 2 }, 'secret.crack@city': { model: 'city/crack', fit: 'width', size: 4 }, 'secret.lever@city': { model: 'city/shutter', fit: 'width', size: 4 }, 'secret.lamp@city': { model: 'city/blind', fit: 'width', size: 4 },
    'city.chimney': still('city/stack', 2.8),
    'city.house.0': { ...still('city/house-0', 5.2), lamp: home([0.7, 1.7, 2.7], 14, 8) }, 'city.house.1': { ...still('city/house-1', 5.6), lamp: home([0.7, 1.7, 2.7], 14, 8) }, 'city.house.2': { ...still('city/house-2', 6.4), lamp: home([-0.2, 1.7, 2.7], 14, 8) }, 'city.shop': { ...still('city/shop', 4.8), lamp: warm([-0.8, 1.3, 3], 20, 9) },
    'city.clocktower': { ...still('city/clocktower', 7.8), lamp: home([0, 3.2, 3.4], 24, 11) }, 'city.fountain': { ...still('city/fountain', 2.9), lamp: { at: [0, 1.9, 0.8], color: '#6fc8e8', power: 9, range: 6 } }, 'city.stairs': { ...still('city/stairs', 4.1), lamp: warm([0, 3.4, 1.4], 14, 8) }, 'city.pillar': still('city/pillar', 2.7),
  },
  zones: { 'bush@city': { model: 'city/thicket', fit: 'radius', size: 1, south: true, move: shiver, parts: [{ model: 'forest/eyes', at: [-0.05, 0.6, 0.86], move: peep }] } },
  decor: {
    'start@city': ends('city').start,
    'city.roof.0': still('city/roof-0'), 'city.roof.1': still('city/roof-1'), 'city.roof.2': still('city/roof-2'),
    'city.plaza': still('city/plaza'), 'city.mosaic': still('city/mosaic'), 'city.rail-curve': still('city/rail-curve'), 'city.hatch': still('city/hatch'), 'city.cobble': still(['city/cobble-0', 'city/cobble-1']),
    'city.arch': { ...still('city/arch', 4.4), lamp: warm([0, 2.4, 0.5], 14, 8) }, 'city.stop': { ...still('city/stop', 2.6), lamp: warm([-0.3, 1.7, 0.5], 12, 7) }, 'city.laundry': { model: 'city/lines', parts: [{ model: 'city/linen-0', at: [0, 2.4, 0], move: swing }], tall: 2.5 },
    'city.laundry.1': { model: 'city/lines', parts: [{ model: 'city/linen-1', at: [0, 2.4, 0], move: swing }], tall: 2.5 },
    'city.sign.boot': sign(0), 'city.sign.key': sign(1), 'city.sign.cup': sign(2), 'city.bench': still('city/bench'), 'city.pump': still('city/pump'), 'city.crates': still('city/crates'), 'city.barrel': still('forest/barrel'),
    'city.tub': still('city/tub'), 'city.flower-cart': still('city/flower-cart'), 'city.tree': still(['city/tree-0', 'city/tree-1'], 3.8), 'city.table': still('city/table', 2.4),
    'city.cat.sit': cat(0, [0.05, 0.02, -0.16]), 'city.cat.sleep': cat(1, [-0.26, 0.02, -0.02]), 'city.pigeons': { parts: [[0, 0], [0.45, 0.25], [-0.35, 0.4], [0.1, -0.45]].map(([x, z], n) => ({ model: 'city/pigeon', at: [x, 0, z] as const, move: peck(n) })) },
  },
  fx: [book], sounds,
};
