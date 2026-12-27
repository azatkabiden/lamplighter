// World looks: light, water and weather. Cold and warm state from the docs/STYLE.md table.
import type { GameMap } from '../../core/types.ts';
import { FOREST, type Mood } from '../render/mood.ts';
import type { Plan } from './weather.ts';

export type Place = GameMap['world'] | 'abyss';
type C3 = [number, number, number];
/** Value pair: cold, warm. Linear colors. */
type Two<T> = readonly [T, T];
export type WaterLook = {
  deep: Two<C3>; shallow: Two<C3>; foam: Two<C3>;
  /** Moon and sun glints: color multiplied by brightness. */
  glint: Two<C3>;
  /** Scum on the surface, 0…1. */
  weed: number;
  /** Current, m/s. */
  flow: number;
  /** Strength of light reflection. */
  mirror: number;
  /** Water film on pavement, 0…1. */
  wet: Two<number>;
  /** Chunks with this word in the name have a puddle in the middle. */
  pool?: string;
};
export type AirLook = {
  mist: Two<C3>;
  /** Fireflies and dust: two colors with brightness. */
  motes: Two<readonly [C3, C3]>;
  /** Falling leaves, ash flakes: two colors. */
  leaves: Two<readonly [C3, C3]>;
  /** Drops and snow. */
  fall: C3;
  /** What remains of the picture in darkness. */
  dark: C3;
  /** Color shimmer on the ground: pass aurora, mine rainbow. Strength in cold and warm. */
  aurora: Two<number>; rainbow: Two<number>;
  /** Cloud shadows, 0…1. */
  clouds: Two<number>;
};
export type PlaceLook = { /** How many times weaker the hero lantern shines: on snow everything burns out otherwise. */ lantern: number; mood: { cold: Mood; warm: Mood }; water: WaterLook; air: AirLook; plan: { cold: Plan; warm: Plan }; /** City: what share of windows is lit before the beacon. Its wave lights the rest. */ panes?: number };

type Soil = Mood['soil'];
const F = FOREST, GLOW_WARM = F.warm.glow;
const mood = (base: Mood, o: Partial<Mood>): Mood => ({ ...base, ...o });
const tinted = (s: Soil, k: C3): Soil => s.map((c): C3 => [c[0] * k[0], c[1] * k[1], c[2] * k[2]]);

const MARSH: Soil = [[0.03, 0.085, 0.055], [0.13, 0.215, 0.085], [0.03, 0.115, 0.115], [0.26, 0.23, 0.09], [0.12, 0.09, 0.075], [0.27, 0.2, 0.15], [0.06, 0.055, 0.055], [0.14, 0.125, 0.11]];
const DAWN: Soil = [[0.045, 0.16, 0.08], [0.17, 0.34, 0.11], [0.07, 0.19, 0.15], [0.36, 0.36, 0.17], [0.2, 0.135, 0.105], [0.42, 0.3, 0.22], [0.085, 0.065, 0.06], [0.21, 0.16, 0.13]];
const SLATE: Soil = [[0.1, 0.09, 0.13], [0.19, 0.17, 0.23], [0.085, 0.095, 0.15], [0.21, 0.16, 0.17], [0.16, 0.13, 0.15], [0.29, 0.24, 0.25], [0.09, 0.08, 0.11], [0.18, 0.15, 0.19]];
/** Snow with warm and purple bare patches; the path is trodden to brown earth, so it shows from afar. */
const SNOW: Soil = [[0.4, 0.45, 0.6], [0.66, 0.67, 0.74], [0.4, 0.44, 0.62], [0.67, 0.61, 0.6], [0.2, 0.165, 0.175], [0.4, 0.33, 0.32], [0.27, 0.31, 0.42], [0.44, 0.48, 0.58]];
/** Abyss ash: light and nearly colorless, both hero and black glass read on it. */
const CINDER: Soil = [[0.15, 0.125, 0.165], [0.3, 0.255, 0.31], [0.17, 0.165, 0.215], [0.36, 0.3, 0.32], [0.2, 0.165, 0.185], [0.42, 0.355, 0.36], [0.06, 0.045, 0.065], [0.17, 0.135, 0.17]];
/** Pavement: blue-gray stone, mossy yards, brick spots; the path lighter and warmer. */
const STREET: Soil = [[0.075, 0.1, 0.1], [0.165, 0.165, 0.195], [0.075, 0.12, 0.115], [0.2, 0.14, 0.13], [0.22, 0.19, 0.175], [0.4, 0.345, 0.3], [0.09, 0.09, 0.105], [0.16, 0.15, 0.16]];

const RIVER: WaterLook = {
  deep: [[0.005, 0.03, 0.062], [0.07, 0.19, 0.24]], shallow: [[0.014, 0.105, 0.135], [0.2, 0.4, 0.41]], foam: [[0.24, 0.4, 0.52], [0.92, 0.87, 0.76]],
  glint: [[1.1, 1.5, 2.3], [2.6, 1.9, 1.1]], weed: 0, flow: 0.24, mirror: 1, wet: [0, 0],
};
const AIR: AirLook = {
  mist: [[0.03, 0.07, 0.17], [0.62, 0.4, 0.24]],
  motes: [[[2.3, 1.5, 0.5], [0.5, 1.9, 2.1]], [[2.6, 2, 1], [2.4, 1.5, 0.6]]],
  leaves: [[[0.16, 0.2, 0.07], [0.3, 0.13, 0.05]], [[0.75, 0.3, 0.06], [0.7, 0.5, 0.1]]],
  fall: [0.42, 0.56, 0.85], dark: [0.02, 0.02, 0.05], aurora: [0, 0], rainbow: [0, 0], clouds: [0.25, 0.35],
};

const forest: PlaceLook = {
  lantern: 1,
  mood: F, water: RIVER, air: AIR,
  plan: {
    cold: [['fog', 50, { mist: 0.65, motes: 0.8, leaves: 0.15 }], ['clear', 40, { mist: 0.25, motes: 1, leaves: 0.25 }], ['rain', 55, { mist: 0.45, rain: 0.7, motes: 0.15, leaves: 0.2, breeze: 0.4 }]],
    warm: [['clear', 70, { mist: 0.12, motes: 1, leaves: 0.7 }], ['leaf fall', 45, { mist: 0.1, motes: 0.7, leaves: 1, breeze: 0.5 }]],
  },
};

const swamp: PlaceLook = {
  lantern: 1,
  mood: {
    cold: mood(F.cold, { sun: { color: '#a4c8e4', power: 1.4, from: [-9, 15, -6], shade: 0.45 }, sky: '#4d7da0', ground: '#1a2430', hemi: 0.76, haze: '#1f4458', fog: 0.0145, exposure: 1.14, env: 0.28, grade: [0.98, 1, 1.03], soil: MARSH, moss: [[0.03, 0.08, 0.045], [0.17, 0.27, 0.1]] }),
    warm: mood(F.warm, { sun: { color: '#ffb498', power: 6.6, from: [-15, 11.5, -7], shade: 0.36 }, sky: '#c8b4f4', ground: '#6a6a78', hemi: 1.3, haze: '#f0b4bc', fog: 0.0105, exposure: 1.02, env: 0.36, grade: [1.03, 1, 1], soil: DAWN, moss: [[0.05, 0.13, 0.05], [0.3, 0.42, 0.14]] }),
  },
  water: {
    deep: [[0.002, 0.006, 0.016], [0.06, 0.075, 0.13]], shallow: [[0.012, 0.032, 0.05], [0.2, 0.19, 0.24]], foam: [[0.2, 0.3, 0.38], [1, 0.72, 0.68]],
    glint: [[0.8, 1.25, 1.7], [2.8, 1.8, 1.7]], weed: 0.55, flow: 0.05, mirror: 1.25, wet: [0, 0],
  },
  air: {
    ...AIR, mist: [[0.05, 0.13, 0.16], [0.8, 0.44, 0.42]], motes: [[[2.5, 1.9, 0.4], [1.5, 2.1, 0.45]], [[2.7, 2, 0.8], [2.4, 1.3, 1.1]]],
    leaves: [[[0.1, 0.14, 0.05], [0.16, 0.15, 0.05]], [[0.62, 0.36, 0.12], [0.75, 0.4, 0.33]]], fall: [0.45, 0.6, 0.72],
  },
  plan: {
    cold: [['fog', 60, { mist: 0.5, motes: 0.8 }], ['drizzle', 45, { mist: 0.4, rain: 0.4, motes: 0.3 }], ['fireflies', 45, { mist: 0.3, motes: 1 }]],
    warm: [['dawn', 80, { mist: 0.35, motes: 1, leaves: 0.2 }], ['clear', 50, { mist: 0.18, motes: 0.8, leaves: 0.3 }]],
  },
};

const mines: PlaceLook = {
  lantern: 0.9,
  mood: {
    cold: mood(F.cold, { sun: { color: '#9a8cff', power: 0.95, from: [-7, 17, -5], shade: 0.5 }, sky: '#6654cc', ground: '#33224c', hemi: 0.86, haze: '#1e1244', fog: 0.0145, exposure: 1.24, env: 0.24, grade: [1.01, 0.96, 1.07], soil: SLATE, rim: { hero: ['#9a8cff', 1.6], mob: ['#a8d4ff', 1.9] } }),
    warm: mood(F.warm, { sun: { color: '#ffb468', power: 2.5, from: [-10, 14, -6], shade: 0.45 }, sky: '#8f8ae0', ground: '#5c4054', hemi: 1.15, haze: '#5a3a52', fog: 0.0125, exposure: 0.98, env: 0.32, grade: [1.05, 0.98, 0.93], soil: tinted(SLATE, [1.2, 1.12, 1.1]) }),
  },
  water: {
    deep: [[0.002, 0.002, 0.008], [0.03, 0.022, 0.045]], shallow: [[0.022, 0.016, 0.055], [0.15, 0.1, 0.12]], foam: [[0.18, 0.15, 0.36], [0.72, 0.5, 0.34]],
    glint: [[0.8, 0.7, 2], [2.4, 1.5, 0.7]], weed: 0, flow: 0.02, mirror: 1.8, wet: [0.62, 0.42],
  },
  air: {
    ...AIR, mist: [[0.045, 0.028, 0.1], [0.3, 0.16, 0.09]], motes: [[[0.55, 0.42, 1.3], [0.3, 0.75, 1.4]], [[1.7, 1.1, 0.5], [1.3, 0.8, 0.9]]], leaves: [[[0.1, 0.09, 0.13], [0.1, 0.09, 0.13]], [[0.3, 0.2, 0.12], [0.3, 0.2, 0.12]]],
    dark: [0.24, 0.18, 0.4], rainbow: [0.1, 0.65], clouds: [0, 0],
  },
  plan: { cold: [['dark', 60, { mist: 0.4, motes: 0.7 }], ['draft', 25, { mist: 0.55, motes: 1, breeze: 0.6 }]], warm: [['lamps', 80, { mist: 0.18, motes: 1 }]] },
};

const pass: PlaceLook = {
  lantern: 0.42,
  mood: {
    cold: mood(F.cold, { sun: { color: '#ffd9cc', power: 1.45, from: [-12, 11, -6], shade: 0.66 }, sky: '#7898ea', ground: '#5a5488', hemi: 0.7, haze: '#7a8cc4', fog: 0.0165, exposure: 1, env: 0.22, grade: [0.96, 1, 1.05], soil: SNOW, moss: [[0.42, 0.51, 0.7], [0.8, 0.86, 0.96]] }),
    warm: mood(F.cold, {
      warm: 0, sun: { color: '#8fe8c8', power: 1.05, from: [-13, 12.5, -7], shade: 0.55 }, sky: '#8f7be0', ground: '#7a4a78', hemi: 0.82, haze: '#33306c', fog: 0.0115, exposure: 1.1, env: 0.24, grade: [1.02, 0.99, 1.03], soil: SNOW, moss: [[0.42, 0.51, 0.7], [0.8, 0.86, 0.96]],
      glow: GLOW_WARM, rim: { hero: ['#ffb0d8', 1.1], mob: ['#b4ccff', 1.5] },
    }),
  },
  water: {
    deep: [[0.1, 0.24, 0.35], [0.06, 0.15, 0.25]], shallow: [[0.34, 0.52, 0.66], [0.24, 0.36, 0.48]], foam: [[0.74, 0.84, 0.95], [0.7, 0.74, 0.88]],
    glint: [[1.3, 1.6, 2], [0.8, 1.9, 1.6]], weed: 0, flow: 0, mirror: 0.7, wet: [0, 0],
  },
  air: {
    ...AIR, dark: [0.1, 0.16, 0.3], mist: [[0.36, 0.47, 0.66], [0.12, 0.13, 0.27]], motes: [[[0.6, 0.75, 1], [0.6, 0.75, 1]], [[2.2, 1.4, 0.6], [0.6, 1.9, 1.3]]], leaves: [[[0.7, 0.8, 0.95], [0.6, 0.7, 0.9]], [[0.7, 0.8, 0.95], [0.6, 0.7, 0.9]]],
    fall: [0.86, 0.92, 1], aurora: [0, 1], clouds: [0.3, 0],
  },
  plan: {
    cold: [['snow', 50, { mist: 0.6, snow: 0.6, breeze: 0.3 }], ['blizzard', 35, { mist: 0.9, snow: 1, breeze: 0.8 }], ['haze', 40, { mist: 1, snow: 0.35 }]],
    warm: [['aurora', 80, { mist: 0.15, snow: 0.22, motes: 0.5 }]],
  },
};

const city: PlaceLook = {
  lantern: 0.95, panes: 0.12,
  mood: {
    cold: mood(F.cold, { sun: { color: '#a9b6e0', power: 1.35, from: [-9, 15, -6], shade: 0.5 }, sky: '#6278b4', ground: '#2c2a44', hemi: 0.8, haze: '#283056', fog: 0.0145, exposure: 1.12, env: 0.36, grade: [0.98, 0.99, 1.04], soil: STREET,
      // dead windows reflect the sky: houses stand blind
      glow: F.cold.glow.map((g, i): [typeof g[0], number] => (i === 2 ? ['#4a6296', 0.62] : [g[0], g[1]])) }),
    warm: mood(F.warm, { sun: { color: '#ffb27c', power: 2.3, from: [-15, 10, -7], shade: 0.5 }, sky: '#7f86dc', ground: '#54345a', hemi: 0.95, haze: '#7c4a78', fog: 0.0125, exposure: 0.98, env: 0.32, grade: [1.03, 0.98, 0.99], soil: tinted(STREET, [1.2, 1.12, 1.08]) }),
  },
  water: {
    deep: [[0.006, 0.012, 0.026], [0.045, 0.026, 0.055]], shallow: [[0.03, 0.05, 0.08], [0.17, 0.1, 0.14]], foam: [[0.3, 0.38, 0.5], [0.85, 0.56, 0.48]],
    glint: [[0.9, 1.15, 1.7], [2.6, 1.4, 0.9]], weed: 0, flow: 0.12, mirror: 1.8, wet: [1, 0.75],
  },
  air: {
    ...AIR, mist: [[0.07, 0.095, 0.15], [0.34, 0.14, 0.23]], motes: [[[0.5, 0.6, 0.8], [0.5, 0.6, 0.8]], [[2.6, 1.5, 0.55], [2.4, 1.1, 0.7]]],
    leaves: [[[0.14, 0.13, 0.12], [0.24, 0.12, 0.05]], [[0.7, 0.26, 0.1], [0.55, 0.2, 0.25]]], fall: [0.5, 0.6, 0.8],
  },
  plan: {
    cold: [['rain', 60, { mist: 0.45, rain: 0.75, breeze: 0.25 }], ['downpour', 35, { mist: 0.6, rain: 1, breeze: 0.6, storm: 1 }], ['drizzle', 40, { mist: 0.65, rain: 0.3, leaves: 0.15 }]],
    warm: [['evening', 80, { mist: 0.15, motes: 0.8, leaves: 0.3 }]],
  },
};

/** Late evening: campfire, windows and garlands shine. Cold: near night by a lone fire, warm: last ray over a lived-in yard. Shares by stage in src/view/camp. */
const camp: PlaceLook = {
  lantern: 0.8,
  mood: {
    cold: mood(F.cold, { sun: { color: '#8aa4f0', power: 1.1, from: [-11, 12, -6], shade: 0.5 }, sky: '#4a62c4', ground: '#22264c', hemi: 0.6, haze: '#141d4a', fog: 0.0125, exposure: 1.06, env: 0.26, glow: GLOW_WARM }),
    warm: mood(F.warm, { sun: { color: '#ff9244', power: 3.3, from: [-15, 7.5, -5], shade: 0.5 }, sky: '#5468d8', ground: '#46345c', hemi: 0.95, haze: '#a8604e', fog: 0.0105, exposure: 0.98, env: 0.2, grade: [1.04, 0.98, 0.99] }),
  },
  water: { ...RIVER, deep: [[0.005, 0.03, 0.062], [0.02, 0.055, 0.1]], shallow: [[0.014, 0.105, 0.135], [0.06, 0.13, 0.17]], foam: [[0.24, 0.4, 0.52], [0.6, 0.45, 0.42]], glint: [[1.1, 1.5, 2.3], [2.6, 1.5, 0.8]] },
  air: { ...AIR, mist: [[0.03, 0.07, 0.17], [0.24, 0.13, 0.13]] },
  plan: { cold: [['still', 90, { mist: 0.3, motes: 0.7, leaves: 0.2 }]], warm: [['evening', 60, { mist: 0.15, motes: 1, leaves: 0.4 }], ['leaf fall', 40, { mist: 0.12, motes: 0.8, leaves: 0.9, breeze: 0.4 }]] },
};

/** Abyss: pale ash under black glass, crimson haze at edges, icy lights. After the beacon lights are amber, shadows stay purple. */
const abyss: PlaceLook = {
  lantern: 0.72,
  mood: {
    cold: mood(F.cold, {
      sun: { color: '#cfc4e8', power: 1.25, from: [-9, 15, -6], shade: 0.62 }, sky: '#6f6a9c', ground: '#3a1822', hemi: 0.72, haze: '#3a1026', fog: 0.0165, exposure: 1.1, env: 0.24, grade: [1.03, 0.98, 1.01], soil: CINDER,
      rim: { hero: ['#ffc890', 1.2], mob: ['#b8dcff', 1.9] },
    }),
    warm: mood(F.warm, {
      sun: { color: '#ffc68e', power: 2.6, from: [-13, 11, -7], shade: 0.56 }, sky: '#7f86d8', ground: '#4a2c58', hemi: 1.05, haze: '#54305c', fog: 0.0125, exposure: 0.98, env: 0.28, grade: [1.03, 0.98, 0.98], soil: tinted(CINDER, [1.06, 1.04, 1.1]),
      glow: GLOW_WARM.map((g, i): [typeof g[0], number] => (i === 1 ? ['#ffb45a', 2.6] : [g[0], g[1]])),
    }),
  },
  water: { deep: [[0.002, 0.002, 0.008], [0.02, 0.012, 0.03]], shallow: [[0.03, 0.02, 0.05], [0.14, 0.08, 0.1]], foam: [[0.4, 0.5, 0.66], [0.95, 0.62, 0.36]], glint: [[1.6, 2, 2.6], [2.8, 1.8, 0.9]], weed: 0, flow: 0.04, mirror: 1.7, wet: [0, 0] },
  air: {
    ...AIR, mist: [[0.12, 0.05, 0.09], [0.36, 0.18, 0.16]], motes: [[[0.8, 1.7, 2.4], [1.9, 0.6, 0.3]], [[2.7, 1.5, 0.5], [2.4, 0.9, 0.4]]],
    leaves: [[[0.34, 0.3, 0.37], [0.2, 0.17, 0.22]], [[0.45, 0.36, 0.36], [0.7, 0.28, 0.09]]], dark: [0.09, 0.03, 0.06], clouds: [0.35, 0.25],
  },
  plan: { cold: [['ash', 60, { mist: 0.45, motes: 0.9, leaves: 1, breeze: 0.3 }], ['haze', 40, { mist: 0.8, motes: 0.6, leaves: 0.5 }]], warm: [['embers', 80, { mist: 0.2, motes: 1, leaves: 0.6 }]] },
};

export const PLACES: Record<Place, PlaceLook> = { forest, swamp, mines, pass, city, camp, abyss };
