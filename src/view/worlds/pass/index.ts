// Перевал: гранит под снегом, ели, крашеное дерево, канатная дорога, флажки. Снег голубой в тени, цвет держат огни и флаги.
//
// ИМЕНА ВИДОВ. Пишите их в метках кусков карт; размеры в метрах, лицо модели к +Z, у длинных вещей длина вдоль X.
//
// Стены (block, w и d в скобках), сквозь них не ходят:
//   pass.station (7×5) станция канатки, площадка к +Z            pass.hut (4,4×3,6) хижина с тёплым окном
//   pass.observatory (8×8) башня с куполом                       pass.pylon (1,8×1,8) опора канатки, 7 м
//   pass.refuge (4,4×2) укрытие от лавины, открыто к +Z          pass.slide (4×1,6) вечный снежный завал
// Предметы (prop), механику пишет мир:
//   pass.brazier      жаровня, снимает холод (r 0,7)             весь мир  idle, lit
//   pass.vane         вымпел на мачте (r 0,3): летит по ветру    весь мир  idle, hot (порыв вот-вот, рвётся)
//   pass.rescue       кабинка Тихона в сугробе (3×2,2)           4-1   idle (дверь во льду), open
//   pass.avalanche    вал лавины (6×3), катится к +Z             4-2   idle, hot (вот-вот сойдёт), run (катится)
//   pass.slide        завал после лавины (4×1,6)                 4-2   idle
//   pass.mirror       зеркало (r 0,8), поворот берёт у предмета  4-3   idle, lit (поймало луч)
//   pass.ice-door     ледяная дверь (4×0,8)                      4-3   idle, half (подтаяла), open
//   pass.telescope    большой телескоп (r 1)                     4-3   idle
//   Жаровню игра зовёт ещё коротко: brazier.
// Платформы: gondola (4×4) вагончик, в нём же бой 4-1; борта с трёх сторон, вход с +Z.
// Мост (земля bridge) здесь ледяной настил с флажками, шириной 3,2.
// Украшения (decor):
//   канатка: pass.cable (канат 8 м вдоль X, висит на 6,4), pass.cable-short (тот же канат короче, 7 м), pass.cabin (кабинка на канате, качается), pass.pylon-small (опора без стены)
//   флаги: pass.flagline (верёвка 5 м), pass.pennant (вымпел на мачте), pass.cairn (каменный тур с флажками)
//   люди: pass.skis, pass.sled, pass.thermos, pass.tea (чайная палатка), pass.ice-lamp (фонарь из снежков), pass.snowman, pass.tracks (следы, 2 м)
//   обсерватория: pass.spheres (армиллярная сфера), pass.dish (зеркало без механики)
//   природа: pass.ice, pass.rowan (рябина), pass.drift, pass.peak, pass.pine
import type { Around, Frame, LampLook, Pose3, ScatterLook, Thing, ThingLook, ViewContent } from '../../stage/types.ts';
import { noise } from '../../stage/plan.ts';
import { peep, shiver } from '../forest/index.ts';
import { ends } from '../forest/shared.ts';
import { book, sounds } from './fx.ts';

const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const isle = (a: Around, step: number, seed: number, edge: number): number => ramp(edge, edge + 0.09, noise(a.x / step, a.z / step, seed));
const dry = (a: Around): boolean => a.water > 0.3 && !a.deck && !a.pit;
/** Скалы и ели: в толще стен и за краем. */
const deep = (a: Around): number => (a.water < 0.5 || a.road < 2 || a.deck || a.pit ? 0 : a.outside > 0.3 ? (a.outside < 18 ? 1 : 0.5) : a.wall < -0.3 ? 0.9 : 0);
/** Под стенами и за краем. */
const rim = (a: Around, wide = 1.5): number => (!dry(a) || a.road < 1.2 ? 0 : a.outside > 0 ? 0.8 : 1 - ramp(0.1, wide, a.wall));
const calm = (a: Around): number => (a.road < 1.15 || !dry(a) ? 0 : ramp(0.8, 2.6, a.busy));
/** Где отдыхали: у стен, не на дороге и не посреди боя. */
const camp = (a: Around): number => (!dry(a) || a.road < 1.5 || a.wall < 0.7 || a.outside > 0 ? 0 : (1 - ramp(1.8, 3.6, a.wall)) * ramp(1.2, 2.6, a.busy));
const TREE = { until: [13, 26, 75], shadow: true, sink: 0.1 } as const;

/** Участки: пустошь с вереском, глубокий снег, привалы лыжников. Меняются метров через пятнадцать. */
const land = (a: Around): number => noise(a.x / 15, a.z / 15, 87);
const heath = (a: Around): number => ramp(0.5, 0.6, land(a));
const deepSnow = (a: Around): number => 1 - ramp(0.34, 0.46, land(a));
/** Обочина: по ней идут вехи и лежит натоптанный камень. */
const side = (a: Around): number => (dry(a) && a.outside <= 0 && a.road > 1.25 && a.road < 1.9 && a.wall > 0.6 && a.busy > 1.6 ? 1 : 0);
/** Простор, где дерутся: чем дальше от стен, тем реже поросль. */
const fight = (a: Around): number => (a.outside > 0 ? 1 : 1 - 0.85 * ramp(2.2, 4.5, a.wall));
const LOW = { shadow: true, tint: 0.14 } as const;

const scatter: ScatterLook[] = [
  { model: ['pass/peak-0', 'pass/peak-1'], per: 3.4, thick: (a) => deep(a) * (1 - 0.7 * isle(a, 7, 81, 0.45)), size: [0.8, 1.25], tint: 0.08, apart: 3, height: 7.5, ...TREE },
  { model: ['pass/pine-0', 'pass/pine-1', 'pass/pine-2'], per: 9, thick: (a) => deep(a) * (0.25 + 0.75 * isle(a, 7, 81, 0.42)), size: [0.75, 1.15], tint: 0.12, apart: 1.7, height: 6, lean: 0.05, ...TREE },
  // за стеной тёплые окна: видно, что здесь живут
  { model: ['pass/chalet-0', 'pass/chalet-1'], per: 0.8, thick: (a) => (a.outside > 3 && a.outside < 13 && a.water > 1 && !a.pit ? 1 : 0), size: [0.95, 1.2], apart: 9, until: [16, 30, 80], height: 4, shadow: true, sink: 0.05, lamp: { every: 1, at: [0, 1.4, 2.1], color: '#ffa552', power: 22, range: 9 } },
  { model: ['pass/boulder-0', 'pass/boulder-1'], per: 13, thick: (a) => rim(a) * (0.25 + a.patch), size: [0.5, 1.05], apart: 1.1, until: [14, 24, 60], height: 1.1, shadow: true, sink: 0.1, tint: 0.1 },
  { model: ['pass/drift-0', 'pass/drift-1'], per: 15, thick: (a) => Math.max(rim(a, 2.2) * (1 - 0.6 * heath(a)), 0.7 * calm(a) * deepSnow(a) * isle(a, 4, 82, 0.45)), size: [0.7, 1.5], apart: 1.6, until: [14, 26, 60], height: 0.6, sink: 0.05 },
  { model: ['pass/ice-0', 'pass/ice-1'], per: 26, thick: (a) => rim(a, 1.6) * (a.outside > 0 ? 0.4 : 1) * isle(a, 4, 83, 0.62) * (1 - heath(a)), size: [0.7, 1.5], apart: 0.8, until: [15, 26, 60], height: 1.3, shadow: true, lean: 0.2, lamp: { every: 10, at: [0, 0.8, 0.45], color: '#6fd0ff', power: 5, range: 4.5, warm: 0.8 } },
  // тропа: тёплые плиты, вдоль неё вехи с фонарями
  { model: ['pass/pave-0', 'pass/pave-1'], per: 34, thick: (a) => (a.deck || a.pit || a.water < 0.4 || a.road > 0.85 ? 0 : 0.35 + 0.65 * isle(a, 3.5, 88, 0.36)), size: [0.75, 1.15], apart: 1.2, until: [20, 60], height: 0.2, tint: 0.14 },
  { model: ['pass/post-0', 'pass/post-1'], per: 9, thick: side, size: [0.92, 1.05], apart: 8.5, until: [18, 50], height: 2.3, shadow: true, lean: 0.05, lamp: { every: 2, at: [0.36, 1.6, 0.2], color: '#ffa552', power: 9, range: 6, flicker: 0.08 } },
  // пустошь: вереск, можжевельник, плитняк с лишайником
  { model: ['pass/scree-0', 'pass/scree-1'], per: 11, thick: (a) => (dry(a) && a.road > 1.2 && a.outside < 4 ? heath(a) * isle(a, 4.2, 89, 0.42) : 0), size: [0.75, 1.3], apart: 1.7, until: [20, 55], height: 0.3, ...LOW },
  { model: 'pass/heather-0', per: 46, thick: (a) => (dry(a) && a.road > 1.1 && a.outside < 3 ? heath(a) * fight(a) * isle(a, 3.2, 90, 0.44) * (0.35 + 0.65 * Math.max(rim(a, 3), calm(a))) : 0), size: [0.75, 1.4], apart: 0.8, until: [14, 26, 60], height: 0.45, ...LOW, shadow: false },
  { model: 'pass/heather-1', per: 30, thick: (a) => (dry(a) && a.road > 1.05 && a.outside < 3 ? Math.max(heath(a) * fight(a) * isle(a, 2.8, 91, 0.5), 0.8 * rim(a, 2) * isle(a, 3.1, 92, 0.55)) : 0), size: [0.7, 1.3], apart: 0.8, until: [14, 26, 60], height: 0.45, ...LOW, shadow: false },
  { model: 'pass/juniper', per: 16, thick: (a) => Math.max(rim(a, 2.4) * (0.3 + 0.7 * heath(a)), 0.25 * heath(a) * calm(a)) * isle(a, 3.6, 93, 0.42), size: [0.7, 1.3], apart: 1.2, until: [14, 26, 60], height: 0.8, ...LOW },
  { model: ['pass/straw-0', 'pass/straw-1'], per: 130, grass: true, thick: (a) => (dry(a) && a.road > 1.05 ? Math.max(rim(a, 2.6), calm(a) * 0.6) : 0) * isle(a, 2.3, 84, 0.56), size: [0.8, 1.4], until: [13, 22, 45], height: 0.6, tint: 0.15 },
  { model: 'pass/rowan', per: 9, thick: (a) => rim(a, 2) * isle(a, 5, 85, 0.42), size: [0.85, 1.3], apart: 1.8, until: [15, 26, 60], height: 1.4, shadow: true },
  { model: 'pass/tracks', per: 9, thick: (a) => (dry(a) && a.wall > 0.8 && a.outside <= 0 && a.road > 1 ? (0.3 + 0.7 * isle(a, 5, 86, 0.5)) * (1 - 0.7 * heath(a)) : 0), size: [0.9, 1.15], apart: 2.4, until: [40], height: 0.1 },
  { model: ['pass/skis', 'pass/thermos', 'pass/sled'], per: 3.4, thick: camp, size: [0.95, 1.15], apart: 4, until: [40], height: 1.8, shadow: true },
  { model: 'pass/ice-lamp', per: 5, thick: camp, size: [0.9, 1.2], apart: 5, until: [45], height: 0.8, lamp: { every: 4, at: [0, 0.7, 0.4], color: '#ffa552', power: 9, range: 6, flicker: 0.08 } },
];

const still = (model: string | readonly string[], tall?: number): ThingLook => ({ model, still: true, tall });
const warm = (at: readonly [number, number, number], power = 13, range = 7.5): LampLook => ({ at, color: '#ffa552', power, range, flicker: 0.08 });
const cool = (at: readonly [number, number, number], power: number, range = 6): LampLook => ({ at, color: '#7fd4ff', power, range });
const since = (t: Thing, f: Frame, time: number): number => Math.min(1, Math.max(0, (f.time - t.since) / time));
/** Вымпел: чем сильнее ветер, тем выше летит и мельче дрожит. Перед порывом (hot) рвётся. */
const fly = (out: Pose3, t: Thing, f: Frame): void => { const g = t.state === 'hot' ? 1.6 : 0.35 + 0.65 * Math.min(1.5, f.wind), c = f.clock * (2 + 4.5 * g) + t.id * 1.3; out.roll = -0.75 * Math.exp(-1.7 * g) + 0.07 * g * Math.sin(c * 1.4); out.yaw = 0.22 * Math.sin(c) * Math.min(1, g); };
const swing = (out: Pose3, t: Thing, f: Frame): void => { out.roll = (0.025 + 0.03 * Math.min(1.5, f.wind)) * Math.sin(f.clock * 1.25 + t.id); out.pitch = 0.02 * Math.sin(f.clock * 0.9 + t.id * 2); };
/** Лавина дрожит и переваливается. */
const roll = (out: Pose3, t: Thing, f: Frame): void => { if (t.state !== 'hot' && t.state !== 'run') return; out.y = 0.09 * Math.abs(Math.sin(f.clock * 13)); out.pitch = 0.05 * Math.sin(f.clock * 17); out.roll = 0.02 * Math.sin(f.clock * 23); };
/** Жаровня занялась: пламя выросло рывком и дышит. */
const flare = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since; out.scale = Math.min(1, s * 5) * (1 + 0.5 * Math.exp(-4 * s) + 0.05 * Math.sin(f.clock * 9 + t.id)); out.yaw = 0.2 * Math.sin(f.clock * 3 + t.id); };
/** Лёд осел и растаял. */
const melt = (out: Pose3, t: Thing, f: Frame): void => { const k = since(t, f, 0.9); out.y = -1.2 * k * k; out.scale = 1 - 0.35 * k; if (k >= 1) out.scale = 0.001; };
const settle = (out: Pose3, t: Thing, f: Frame): void => { const k = since(t, f, 0.5); if (t.state === 'half') out.y = 0.5 * (1 - k); };
const vane = (k: number): ThingLook => ({ model: 'pass/mast', parts: [{ model: `pass/pennant-${k}`, at: [0, 3.05, 0], move: fly }] });

const BRAZIER: ThingLook = { parts: [{ model: 'pass/brazier', states: ['idle'] }, { model: 'pass/brazier-lit', states: ['lit', 'open'] }, { model: 'common/fire', at: [0, 0.86, 0], states: ['lit', 'open'], move: flare }], lamp: { lit: { ...warm([0, 1.7, 0.3], 30, 11), flicker: 0.16 }, open: { ...warm([0, 1.7, 0.3], 30, 11), flicker: 0.16 } } };

export const look: ViewContent = {
  places: {
    pass: {
      ground: { bumps: 0.07, road: 2, ragged: 0.4 },
      walls: {
        high: [{ model: 'pass/wall-0', long: 2.2, deep: 1.8, high: 1.7 }, { model: 'pass/wall-1', long: 2.2, deep: 1.8, high: 2.3 }, { model: 'pass/wall-2', long: 2.2, deep: 1.8, high: 1.5, weight: 0.8 }],
        low: [{ model: 'pass/low-0', long: 2.1, deep: 0.7, high: 0.8 }, { model: 'pass/low-1', long: 2.1, deep: 0.8, high: 0.7 }],
        post: [{ model: 'pass/cairn-0', long: 2, deep: 2, high: 2.2 }, { model: 'pass/cairn-1', long: 2, deep: 2, high: 2 }],
      },
      bridge: { model: 'pass/bridge', long: 2, deep: 3.2, high: 0.1 },
      rail: { model: 'mines/rail-0', long: 2, deep: 1.7, high: 0.17 },
      scatter,
    },
    // арена Совы это крыша: под кровлей земля ровная и голая
    'pass@4-3': { ground: { bumps: 0.012 }, bare: 14 },
  },
  props: {
    'beacon@pass': ends('pass').beacon,
    'stash@pass': { model: 'pass/stash' },
    'brazier@pass': BRAZIER,
    'pass.brazier': BRAZIER,
    'pass.vane': vane(0),
    'pass.rescue': { model: 'pass/rescue', parts: [{ model: 'pass/rescue-ice', states: ['idle'] }, { model: 'pass/rescue-ice', states: ['open'], move: melt }], lamp: { idle: warm([0.2, 1.2, 1.1], 6, 5), open: warm([0.2, 1.2, 1.1], 14, 7.5) } },
    'pass.avalanche': { model: 'pass/avalanche', move: roll },
    'pass.slide': { model: 'pass/slide' },
    'pass.mirror': { model: 'pass/mirror-base', parts: [{ model: 'pass/mirror-dish', at: [0, 1.5, 0] }], lamp: { lit: { at: [0, 1.6, 0.9], color: '#ffe0a0', power: 9, range: 6, prism: true } } },
    'pass.ice-door': { parts: [{ model: 'pass/ice-door', states: ['idle'] }, { model: 'pass/ice-door-melt', states: ['half'], move: settle }, { model: 'pass/ice-door-melt', states: ['open'], move: melt }], lamp: { idle: cool([0, 1.4, 1], 9), half: cool([0, 0.7, 0.9], 5) } },
    'pass.telescope': { model: 'pass/telescope' },
  },
  // raft: так вагончик зовут пробные куски
  platforms: { ...Object.fromEntries(['gondola@pass', 'raft@pass', 'pass.gondola'].map((k) => [k, { model: 'pass/gondola', lamp: warm([-1.4, 2.2, -1.3], 15, 8.5) } satisfies ThingLook])) },
  walls: {
    'gate@pass': { model: 'pass/gate', fit: 'width', size: 2 }, 'secret.crack@pass': { model: 'pass/crack', fit: 'width', size: 4 }, 'secret.lever@pass': { model: 'pass/shutter', fit: 'width', size: 4 }, 'secret.lamp@pass': { model: 'pass/frozen', fit: 'width', size: 4 },
    'pass.station': { ...still('pass/station', 6.4), lamp: warm([0, 2.4, 2.6], 22, 10) }, 'pass.hut': { ...still('pass/hut', 4.2), lamp: warm([0.4, 1.6, 2.4], 15, 8) }, 'pass.observatory': { ...still('pass/observatory', 7.6), lamp: warm([0, 2.2, 4.6], 20, 9.5) },
    // Лёд двери рисует предмет с тем же именем: он тает по состояниям.
    'pass.ice-door': { parts: [] },
    'pass.pylon': still('pass/pylon', 6.8), // Со спины это белый навес на белом снегу: мачты с вымпелами по бокам видно с любой стороны.
    'pass.refuge': { model: 'pass/refuge', tall: 2.6, parts: [-2.45, 2.45].flatMap((x) => [{ model: 'pass/mast', at: [x, 0, 0.3] as const }, { model: 'pass/pennant-0', at: [x, 3.05, 0.3] as const, move: fly }]), lamp: warm([0.5, 1.6, 1.2], 26, 9) }, 'pass.slide': still('pass/slide', 1.2),
  },
  zones: { 'bush@pass': { model: 'pass/thicket', fit: 'radius', size: 1, south: true, move: shiver, parts: [{ model: 'forest/eyes', at: [-0.05, 0.6, 0.86], move: peep }] } },
  decor: {
    'start@pass': ends('pass').start,
    // крыша обсерватории с рёбрами купола и телескопом; в файле она уменьшена, см. models/pass/roof.ts
    'arena.owl@pass': { scale: 1 / 0.4, parts: [{ model: 'pass/roof-top' }, { model: 'pass/roof-dome', airy: true, move(out, t) { out.yaw = t.face - Math.PI / 2; } }] },
    'pass.cable': { parts: [{ model: 'pass/cable', at: [0, 6.42, 0] }], still: true, tall: 7, aloft: true }, 'pass.cabin': { parts: [{ model: 'pass/cabin', at: [0, 6.2, 0], move: swing }], tall: 6.4, aloft: true, lamp: warm([0, 4.6, 1], 9, 7) },
    // Тот же канат на 7 м: пролёт до опор короче. Высота делится на масштаб.
    'pass.cable-short': { parts: [{ model: 'pass/cable', at: [0, 6.42 / 0.875, 0] }], scale: 0.875, still: true, tall: 7, aloft: true },
    // Опора над провалом стоит на уровне краёв, ярусы под ней уходят до дна.
    'pass.pylon-small': { parts: [0, -6.3, -12.6].map((y) => ({ model: 'pass/pylon', at: [0, y, 0] as const })), still: true, tall: 6.8, aloft: true },
    'pass.flagline': still('pass/flagline', 2.2), 'pass.pennant': vane(1), 'pass.cairn': still(['pass/cairn-0', 'pass/cairn-1'], 2.2),
    'pass.skis': still('pass/skis'), 'pass.sled': still('pass/sled'), 'pass.thermos': still('pass/thermos'), 'pass.tea': { ...still('pass/tea', 2.5), lamp: warm([0.6, 1.7, 1], 14, 7.5) }, 'pass.ice-lamp': { ...still('pass/ice-lamp'), lamp: warm([0, 0.7, 0.4], 9, 6) }, 'pass.snowman': still('decor/snowman'), 'pass.tracks': still('pass/tracks'),
    'pass.spheres': { ...still('pass/spheres'), lamp: { at: [0, 1.3, 0.6], color: '#ffd070', power: 10, range: 6 } }, 'pass.dish': { model: 'pass/mirror-base', parts: [{ model: 'pass/mirror-dish', at: [0, 1.5, 0] }] },
    'pass.ice': still(['pass/ice-0', 'pass/ice-1']), 'pass.rowan': still('pass/rowan'), 'pass.drift': still(['pass/drift-0', 'pass/drift-1']), 'pass.peak': still(['pass/peak-0', 'pass/peak-1'], 6), 'pass.pine': still(['pass/pine-0', 'pass/pine-1', 'pass/pine-2'], 5),
  },
  fx: [book], sounds,
};
