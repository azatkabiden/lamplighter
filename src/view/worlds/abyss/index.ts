// Бездна: дно, куда опускаются погасшие огни. Светлый пепел, чёрное стекло когтями, кривые фонари вместо деревьев, над краем висят осколки,
// в трещинах видно звёзды. Огоньки-души холодные, а после маяка янтарные: цвет GLOW 'spot' в src/view/world/moods.ts.
//
// Куски карт у Бездны чужие, поэтому своих имён нет: постройки, механика и украшения остаются из миров, будто провалились сюда,
// а крупное (дома, деревья, крыши) обуглено: список FALLEN.
// Здесь только земля, стены, поросль и общие имена с уточнением '@abyss'.
import { edges, type Around, type Frame, type LampLook, type Looks, type ModelName, type Pose3, type ScatterLook, type Thing, type ThingLook, type ViewContent } from '../../stage/types.ts';
import { noise } from '../../stage/plan.ts';
import { look as forest, peep, shiver } from '../forest/index.ts';
import { ends } from '../forest/shared.ts';
import { look as swamp } from '../swamp/index.ts';
import { ledge } from '../mines/index.ts';
import { look as pass } from '../pass/index.ts';
import { look as city } from '../city/index.ts';

const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const isle = (a: Around, step: number, seed: number, edge: number): number => ramp(edge, edge + 0.09, noise(a.x / step, a.z / step, seed));
const dry = (a: Around): boolean => a.water > 0.4 && !a.deck && !a.pit;
/** В толще стен и за краем. */
const deep = (a: Around): number => (a.water < 0.5 || a.road < 2 || a.deck || a.pit ? 0 : a.outside > 0.3 ? (a.outside < 20 ? 1 : 0.5) : a.wall < -0.3 ? 0.8 : 0);
const rim = (a: Around, wide = 1.6): number => (!dry(a) || a.road < 1.3 ? 0 : a.outside > 0 ? 0.6 : 1 - ramp(0.1, wide, a.wall));
const calm = (a: Around): number => (a.road < 1.3 || !dry(a) ? 0 : ramp(0.9, 2.8, a.busy));
const soul = (every: number, y: number, power: number, range: number): NonNullable<ScatterLook['lamp']> => ({ every, at: [0, y, 0.35], color: '#a4e4ff', power, range, warm: 0, flicker: 0.12 });

/** Огонёк вещи прежнего мира, гаснет в тёплом. */
const glint = (color: string): NonNullable<ScatterLook['lamp']> => ({ every: 6, at: [0, 0.75, 0.35], color, power: 8, range: 5, warm: 0.3 });
const scatter: ScatterLook[] = [
  { model: ['abyss/crook-0', 'abyss/crook-1'], per: 3.4, thick: deep, size: [0.85, 1.25], tint: 0.1, apart: 3.4, until: [15, 27, 75], height: 5.8, shadow: true, sink: 0.05, lamp: soul(11, 3.2, 9, 8) },
  { model: 'abyss/crook-2', per: 4, thick: (a) => deep(a) * ramp(0.2, 0.7, a.patch), size: [0.6, 1.2], tint: 0.12, apart: 2.2, until: [15, 27, 75], height: 4, shadow: true, sink: 0.05, lean: 0.16 },
  // осколки дна висят над пустотой на разной высоте
  { model: 'abyss/isle-0', per: 1.5, thick: (a) => (a.outside > 6 && a.outside < 22 ? 1 : 0), size: [0.8, 1.5], apart: 5, until: [18, 30, 75], height: 4, shadow: true, sink: -2.7, lean: 0.1 },
  { model: 'abyss/isle-1', per: 2.4, thick: (a) => (a.outside > 4 && a.outside < 22 ? 1 : 0), size: [0.6, 1.4], apart: 3, until: [18, 30, 75], height: 4, shadow: true, sink: -4, lean: 0.2 },
  { model: ['abyss/low-0', 'abyss/low-1'], per: 5, thick: (a) => (a.outside > 0.5 ? 0.9 * deep(a) : 0), size: [0.7, 1.4], apart: 2, until: [17, 60], height: 1, shadow: true, sink: 0.1, tint: 0.12 },
  { model: ['abyss/plume-0', 'abyss/plume-1'], per: 230, grass: true, thick: (a) => (a.deck ? 0 : edges(a)) * (0.12 + 0.88 * isle(a, 3.4, 81, 0.42)) + 0.8 * calm(a) * isle(a, 2.1, 82, 0.66), size: [0.75, 1.5], until: [13, 23, 50], height: 0.6, lean: 0.12, tint: 0.16 },
  { model: ['abyss/wick-0', 'abyss/wick-1'], per: 26, thick: (a) => Math.max(rim(a, 2.6), calm(a) * 0.35) * isle(a, 3.6, 83, 0.62), size: [0.8, 1.6], apart: 0.6, until: [15, 25, 55], height: 1, lamp: soul(7, 0.8, 7, 5.5) },
  { model: ['abyss/rift-0', 'abyss/rift-1'], per: 4, thick: (a) => (dry(a) && a.road > 1.8 && a.wall > 1.2 && a.outside <= 0 ? ramp(1.6, 3, a.busy) * isle(a, 5, 84, 0.42) : 0), size: [0.8, 1.5], apart: 2.8, until: [22, 50], height: 0.3 },
  // дорога: плиты вровень с пеплом, поэтому путь видно издалека
  { model: ['abyss/slabs-0', 'abyss/slabs-1'], per: 62, thick: (a) => (a.deck || a.water < 0.3 || a.road > 0.75 ? 0 : 1), size: [0.75, 1.1], apart: 1.05, until: [20, 60], height: 0.2, shadow: false, tint: 0.16 },
  // пропасть: бледная кромка, а на дне горят души
  ...ledge,
  { model: 'abyss/wick-0', per: 12, thick: (a) => (a.pit && !a.deck && a.water < -1.3 ? 1 : 0), size: [2.2, 3.6], apart: 2, until: [60], height: 2, lamp: { ...soul(5, 2, 22, 8), warm: 0 } },
  { model: ['abyss/chips-0', 'abyss/chips-1'], per: 70, thick: (a) => (dry(a) ? Math.max(rim(a, 2.4), 0.5 * ramp(0.75, 0.95, a.road) * (1 - ramp(1.1, 1.8, a.road)), 0.25 * calm(a) * a.patch) : 0), size: [0.7, 1.6], until: [15, 34], height: 0.2, tint: 0.14 },
  { model: ['abyss/lost-0', 'abyss/lost-1'], per: 3, thick: (a) => (dry(a) && a.road > 1.4 && a.wall > 0.6 && a.outside <= 0 ? (1 - ramp(2, 4, a.wall)) * ramp(1.2, 2.6, a.busy) : 0), size: [0.85, 1.25], apart: 4, until: [18, 42], height: 0.6, shadow: true, lamp: soul(9, 0.5, 4, 4) },
];

const warm = (at: readonly [number, number, number], power = 13, range = 7.5): LampLook => ({ at, color: '#ffa552', power, range, flicker: 0.08 });
const sway = (out: Pose3, t: Thing, f: Frame): void => { const k = t.moving ? 1 : 0.35; out.roll = 0.022 * k * Math.sin(f.clock * 1.1); out.pitch = 0.016 * k * Math.sin(f.clock * 0.8 + 1); };

/** Записи леса 'имя@forest' под здешним местом. */
const hosted = (of: Looks<ThingLook> = {}): Looks<ThingLook> => Object.fromEntries(Object.entries(of).filter(([k]) => k.endsWith('@forest')).map(([k, l]) => [k.replace('@forest', '@abyss'), l]));

/** Крупные вещи миров здесь обуглены и в пепле: форма прежняя, краски из models/abyss/fallen.ts. */
const FALLEN = ['forest/oak', 'forest/bridge', 'forest/patch-ferns', 'forest/patch-flowers', 'forest/patch-reeds', ...['hut', 'roof-0', 'roof-1', 'belfry', 'willow-1', 'cattail-0', 'cattail-1'].map((n) => `swamp/${n}`), ...['hut', 'station', 'refuge', 'observatory', 'pylon', 'peak-0', 'peak-1', 'pine-0', 'pine-1', 'pine-2', 'tea'].map((n) => `pass/${n}`), ...['house-0', 'house-1', 'house-2', 'shop', 'clocktower', 'tree-0', 'tree-1', 'roof-0', 'roof-1', 'roof-2', 'stop', 'bay', 'bay-lit', 'stack'].map((n) => `city/${n}`)];
const old = (m: string): string => (FALLEN.includes(m) ? `abyss/old-${m.replace('/', '-')}` : m);
const model = <T extends { model?: ModelName }>(l: T): T => (l.model === undefined ? l : { ...l, model: typeof l.model === 'string' ? old(l.model) : l.model.map(old) });
const sunk = (section: 'props' | 'walls' | 'decor'): Looks<ThingLook> => {
  const out: Record<string, ThingLook> = {};
  for (const w of [forest, swamp, pass, city]) for (const [k, l] of Object.entries(w[section] ?? {})) {
    if (k.includes('@') || ![l, ...(l.parts ?? [])].some((p) => (typeof p.model === 'string' ? [p.model] : p.model ?? []).some((m) => FALLEN.includes(m)))) continue;
    out[`${k}@abyss`] = { ...model(l), ...(l.parts ? { parts: l.parts.map(model) } : {}) };
  }
  return out;
};

export const look: ViewContent = {
  places: {
    abyss: {
      ground: { bumps: 0.035, road: 2.2 },
      walls: {
        high: [{ model: 'abyss/wall-0', long: 2.2, deep: 1.8, high: 2 }, { model: 'abyss/wall-1', long: 2.2, deep: 1.8, high: 2.4 }, { model: 'abyss/wall-2', long: 2.3, deep: 1.8, high: 2, weight: 0.3 }],
        low: [{ model: 'abyss/low-0', long: 2.2, deep: 0.8, high: 0.8 }, { model: 'abyss/low-1', long: 2.2, deep: 0.8, high: 0.8 }],
        post: [{ model: 'abyss/post-0', long: 2.2, deep: 2.2, high: 2.4 }, { model: 'abyss/post-1', long: 2.2, deep: 2.2, high: 2.4 }],
      },
      bridge: { model: 'abyss/deck', long: 2, deep: 3.2, high: 0.1 },
      rail: { model: 'mines/rail-0', long: 2, deep: 1.7, high: 0.17 },
      scatter,
    },
    // этаж помнит прежний мир: у стен и за краем стоят его вещи, живое в них ещё светится
    'abyss@forest': { more: [
      { model: ['abyss/old-forest-fir-0', 'abyss/old-forest-fir-1'], per: 7, thick: deep, size: [0.8, 1.2], tint: 0.1, apart: 2.4, until: [15, 27, 75], height: 6, shadow: true, sink: 0.05, lean: 0.06 },
      { model: ['forest/mush-0', 'forest/mush-1'], per: 24, thick: (a) => rim(a, 2) * isle(a, 3.2, 91, 0.5), size: [0.55, 1.3], apart: 0.75, until: [27, 70], height: 0.9, lamp: glint('#38d6c8') },
    ] },
    'abyss@swamp': { more: [
      { model: 'abyss/old-swamp-willow-1', per: 1.6, thick: deep, size: [0.75, 1], apart: 5, until: [16, 30, 75], height: 5, shadow: true, sink: 0.05 },
      { model: ['abyss/old-swamp-cattail-0', 'abyss/old-swamp-cattail-1'], per: 70, thick: (a) => Math.max(rim(a, 2.4), a.outside > 0 && a.outside < 5 && !a.pit ? 0.5 : 0) * isle(a, 3, 92, 0.48), size: [0.8, 1.35], apart: 0.5, until: [15, 26, 60], height: 1.5 },
      { model: ['swamp/rotwood-0', 'swamp/rotwood-1'], per: 7, thick: (a) => rim(a, 2) * isle(a, 3.2, 93, 0.5), size: [0.7, 1.3], apart: 0.8, until: [27, 70], height: 0.7, lamp: glint('#c8e858') },
    ] },
    'abyss@mines': { more: [
      { model: ['mines/crystal-0', 'mines/crystal-1'], per: 11, thick: (a) => Math.max(rim(a, 1.8), a.outside > 0.5 ? 0.5 * deep(a) : 0) * isle(a, 4, 94, 0.42), size: [0.7, 1.5], apart: 1.3, until: [16, 28, 65], height: 1.6, shadow: true, lamp: glint('#7a8cff') },
    ] },
    'abyss@pass': { more: [
      { model: ['abyss/old-pass-pine-0', 'abyss/old-pass-pine-1', 'abyss/old-pass-pine-2'], per: 6, thick: deep, size: [0.75, 1.15], apart: 2, until: [15, 27, 75], height: 6, shadow: true, sink: 0.1, lean: 0.05 },
      { model: ['pass/ice-0', 'pass/ice-1'], per: 26, thick: (a) => rim(a, 1.8) * isle(a, 3.6, 95, 0.46), size: [0.7, 1.6], apart: 0.8, until: [15, 26, 60], height: 1.3, shadow: true, lean: 0.2, lamp: glint('#6fd0ff') },
    ] },
    'abyss@city': { more: [
      { model: ['abyss/old-city-house-0', 'abyss/old-city-house-1', 'abyss/old-city-house-2'], per: 1.3, thick: (a) => (a.outside > 3 && a.outside < 16 && !a.pit && a.water > 1 ? 1 : 0), size: [0.85, 1.05], apart: 7.5, until: [17, 32, 80], height: 5, shadow: true, sink: 0.4, lean: 0.12 },
      { model: 'city/lamp-half', per: 3.4, thick: (a) => rim(a, 2.2) * (a.outside > 0 ? 0.4 : 1), size: [0.9, 1.05], apart: 6, until: [18, 50], height: 2.6, shadow: true, lean: 0.14, lamp: { ...glint('#ff8a3c'), at: [0, 2.1, 0.5], power: 9, range: 6.5, flicker: 0.4 } },
    ] },
  },
  // лесные вещи без имени мира: мишень, грибы, сторожевой костёр, ствол
  props: { ...sunk('props'), ...hosted(forest.props) },
  decor: { ...sunk('decor'), 'start@abyss': { ...ends('city').start, model: 'abyss/start' } },
  platforms: { 'raft@abyss': { model: 'swamp/raft', move: sway, lamp: warm([-1.3, 1.6, -1.6]) }, 'cage@abyss': { model: 'mines/cage', parts: [{ model: 'mines/cable', at: [0, 3.45, 0] }], lamp: warm([-1.6, 2.1, -1.5]) } },
  walls: { ...sunk('walls'), 'gate@abyss': { model: 'abyss/gate', fit: 'width', size: 2 }, 'secret.crack@abyss': { model: 'mines/crack', fit: 'width', size: 4 }, 'secret.lever@abyss': { model: 'mines/shutter', fit: 'width', size: 4 }, 'secret.lamp@abyss': { model: 'mines/crystal-door', fit: 'width', size: 4 } },
  zones: { ...hosted(forest.zones), 'bush@abyss': { model: 'abyss/thicket', fit: 'radius', size: 1, south: true, move: shiver, parts: [{ model: 'forest/eyes', at: [-0.05, 0.6, 0.86], move: peep }] } },
};
