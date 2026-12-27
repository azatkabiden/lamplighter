// Level mood over the world: light, fog, weather and air. What's absent here is taken from the world in moods.ts.
import type { Mood } from '../render/mood.ts';
import { PLACES, type AirLook, type Place, type PlaceLook, type WaterLook } from './moods.ts';
import type { Plan } from './weather.ts';

/** A place the picture itself keeps dark: the lamp hall. Its light is from lamps. */
export type Hall = { /** radius, m */ r: number; /** darkness strength 0…1 */ dark: number; /** visible around the hero, m */ sight: number; /** what share of its circle a lamp keeps lit */ pool: number };
export type LevelLook = {
  cold?: Partial<Mood>; warm?: Partial<Mood>; air?: Partial<AirLook>; water?: Partial<WaterLook>; plan?: { cold?: Plan; warm?: Plan }; lantern?: number;
  /** Fireflies in the air on high quality instead of usual. Still one call. */
  swarm?: number;
  /** What share of fireflies keeps in flocks by shores and lanterns, 0…1. */
  flock?: number;
  /** Boss fight spot under a roof: dark and no rain. */
  hall?: Hall;
};
export type Look = PlaceLook & Pick<LevelLook, 'swarm' | 'flock' | 'hall'>;
type C3 = [number, number, number];
const soil = (of: Place, k: C3, side: 'cold' | 'warm' = 'cold'): Mood['soil'] => PLACES[of].mood[side].soil.map((c): C3 => [c[0] * k[0], c[1] * k[1], c[2] * k[2]]);
const ash = (k: C3): Mood['soil'] => soil('abyss', k);

const LEVELS: Readonly<Record<string, LevelLook>> = {
  // ───── forest. 1-1 is the F2 reference, no tweaks
  // hollow: standing turquoise fog, purple sky, spores in the air, mushrooms brightest
  'forest@1-2': {
    cold: { sun: { color: '#c890ff', power: 1.55, from: [9, 15, -7], shade: 0.42 }, sky: '#6c5ce0', ground: '#104a62', hemi: 0.76, haze: '#1c4470', fog: 0.0185, grade: [1.08, 0.9, 1.16], soil: soil('forest', [1.1, 0.72, 1.75]), mush: [[0.02, 0.1, 0.36], [0.04, 0.32, 0.5]] },
    warm: { sun: { color: '#ffc08c', power: 5.6, from: [-14, 10, -7], shade: 0.42 }, sky: '#b4a4ff', haze: '#eaa0a8', fog: 0.0095, exposure: 0.95, grade: [1.05, 1, 0.98], soil: soil('forest', [1.05, 0.9, 1.35], 'warm') },
    air: { mist: [[0.04, 0.2, 0.26], [0.62, 0.32, 0.42]], motes: [[[0.4, 2.2, 2.4], [1.5, 0.7, 2.6]], [[2.6, 1.6, 1.8], [1.2, 2.2, 2.2]]], clouds: [0, 0.2] },
    plan: { cold: [['spores', 70, { mist: 1, motes: 1 }], ['fog', 40, { mist: 1.15, motes: 0.7 }]], warm: [['spores', 60, { mist: 0.08, motes: 1, leaves: 0.2 }]] },
    swarm: 420,
  },
  // storm in the old pine wood: leaden sky, wind bends grass, slanting rain
  'forest@1-3': {
    cold: { sun: { color: '#9fb2d0', power: 0.95, from: [-12, 11, -4], shade: 0.4 }, sky: '#46567c', ground: '#181c28', hemi: 0.74, haze: '#1c2740', fog: 0.0165, exposure: 1.12, env: 0.26, grade: [1.03, 0.92, 1.12], soil: soil('forest', [0.6, 0.62, 1.15]), rim: { hero: ['#9ab4ff', 1.6], mob: ['#c4d6ff', 2] } },
    warm: { sun: { color: '#ffa45a', power: 3.6, from: [-16, 8, -6], shade: 0.4 }, sky: '#a4a0cc', haze: '#b07858', soil: soil('forest', [0.95, 0.8, 0.85], 'warm') },
    air: { mist: [[0.05, 0.065, 0.1], [0.45, 0.28, 0.18]], fall: [1.5, 1.75, 2.2], clouds: [0.6, 0.45], leaves: [[[0.5, 0.42, 0.14], [0.8, 0.4, 0.12]], [[0.75, 0.3, 0.06], [0.7, 0.5, 0.1]]] },
    // moon in a cloud break: cold glint on black water
    water: { flow: 0.5, mirror: 1.5, deep: [[0.008, 0.028, 0.07], [0.07, 0.19, 0.24]], shallow: [[0.026, 0.1, 0.16], [0.2, 0.4, 0.41]], foam: [[0.34, 0.5, 0.68], [0.92, 0.87, 0.76]], glint: [[17, 22, 31], [2.6, 1.9, 1.1]] },
    plan: { cold: [['storm', 70, { mist: 0.5, rain: 1, leaves: 1, breeze: 4.2, storm: 1 }], ['wind', 30, { mist: 0.6, rain: 0.75, leaves: 1, breeze: 3.2, storm: 0.7 }]], warm: [['after the storm', 60, { mist: 0.25, motes: 0.6, leaves: 1, breeze: 0.8 }]] },
    lantern: 0.72,
  },
  // ───── marshes. 2-1: purple dusk, turquoise fog; greenery darker than hero and guardians
  'swamp@2-1': {
    cold: { sun: { color: '#d4c4f4', power: 1.6, from: [-9, 14, -6], shade: 0.5 }, sky: '#6a78bc', ground: '#2a2438', hemi: 0.74, haze: '#2c3f62', fog: 0.0135, exposure: 1.14, grade: [1.04, 0.97, 1.06], soil: soil('swamp', [1.25, 0.8, 1.25]), rim: { hero: ['#ffc48c', 1.8], mob: ['#cfc4ff', 2.2] } },
    // dawn after rain: clearer air, lilac shadows
    warm: { sun: { color: '#ffb48c', power: 6.2, from: [-15, 10, -7], shade: 0.42 }, sky: '#a8a4f4', ground: '#5a5a74', hemi: 1.02, haze: '#d8a0b4', fog: 0.0075, exposure: 0.95, grade: [1.04, 1, 1.02] },
    air: { mist: [[0.05, 0.13, 0.16], [0.42, 0.26, 0.34]] },
    plan: { warm: [['dawn', 80, { mist: 0.2, motes: 1, leaves: 0.2 }], ['clear', 50, { mist: 0.1, motes: 0.8, leaves: 0.3 }]] },
  },
  // chapel: whitish damp, leaden water
  'swamp@2-2': {
    cold: { sun: { color: '#d4dcf4', power: 1.7, from: [8, 15, -8], shade: 0.46 }, sky: '#7c92b8', ground: '#28324a', hemi: 0.88, haze: '#4a6482', fog: 0.019, grade: [0.99, 0.98, 1.06], soil: soil('swamp', [1.25, 0.86, 1.45]) },
    warm: { sky: '#b8b0e0', ground: '#5c5c70', hemi: 1.05, haze: '#dcb49c', fog: 0.0078, exposure: 0.95, sun: { color: '#ffc890', power: 6, from: [-14, 11, -7], shade: 0.42 } },
    air: { mist: [[0.17, 0.23, 0.31], [0.46, 0.33, 0.28]], motes: [[[0.9, 1.3, 1.6], [0.8, 1.2, 1.7]], [[2.7, 2, 0.8], [2.4, 1.3, 1.1]]] },
    water: { deep: [[0.012, 0.022, 0.042], [0.06, 0.075, 0.13]], glint: [[1.3, 1.6, 2], [2.8, 1.8, 1.7]], weed: 0.25 },
    plan: { cold: [['drizzle', 60, { mist: 0.8, rain: 0.5, motes: 0.2 }], ['fog', 40, { mist: 1, motes: 0.4 }]], warm: [['dawn', 80, { mist: 0.24, motes: 1, leaves: 0.2 }], ['clear', 50, { mist: 0.12, motes: 0.8, leaves: 0.3 }]] },
  },
  // pool: clear night, moon, thousands of fireflies
  'swamp@2-3': {
    cold: { sun: { color: '#8ca4ff', power: 1.15, from: [10, 14, -8], shade: 0.55 }, sky: '#2c3c8c', ground: '#101428', hemi: 0.6, haze: '#0a1236', fog: 0.0145, exposure: 1.12, env: 0.22, grade: [0.97, 0.98, 1.1], soil: soil('swamp', [0.62, 0.6, 1.15]), moss: [[0.02, 0.05, 0.06], [0.1, 0.17, 0.15]], rim: { hero: ['#8fb0ff', 1.7], mob: ['#c4dcff', 2.2] } },
    warm: { sun: { color: '#ffb87c', power: 7, from: [-15, 9, -7], shade: 0.44 }, sky: '#a094ff', haze: '#e89a8c', fog: 0.0095, exposure: 0.98, grade: [1.06, 1, 0.97] },
    air: { mist: [[0.02, 0.035, 0.1], [0.5, 0.26, 0.38]], motes: [[[3.4, 2.5, 0.45], [1.9, 3, 0.5]], [[3, 2.1, 0.7], [2.6, 1.6, 0.9]]], clouds: [0, 0] },
    water: { deep: [[0.002, 0.003, 0.016], [0.06, 0.05, 0.13]], shallow: [[0.01, 0.02, 0.06], [0.2, 0.17, 0.26]], glint: [[1.6, 1.9, 3], [2.8, 1.8, 1.7]], mirror: 1.9, weed: 0.3 },
    plan: { cold: [['night', 80, { mist: 0.22, motes: 1 }], ['hush', 40, { mist: 0.35, motes: 0.9 }]], warm: [['dawn', 80, { mist: 0.06, motes: 0.8 }]] },
    swarm: 900, flock: 0.86,
  },
  // ───── mines. 3-1: dust and hoist lamps
  'mines@3-1': {
    cold: { sun: { color: '#d8b8c8', power: 1, from: [-7, 17, -5], shade: 0.5 }, sky: '#7462a8', ground: '#4a2c34', hemi: 0.86, haze: '#2c1a34', grade: [1.05, 0.97, 0.99], soil: soil('mines', [1.35, 1, 0.8]) },
    // after the beacon: dark floor, amber only under lamps
    warm: { sun: { color: '#ffc07a', power: 1.3, from: [-10, 14, -6], shade: 0.5 }, sky: '#8878a4', ground: '#5a4030', hemi: 0.72, haze: '#40281c', fog: 0.0125, exposure: 0.98, grade: [1.06, 1, 0.86], soil: soil('mines', [0.62, 0.62, 0.5], 'warm') },
    air: { mist: [[0.09, 0.05, 0.075], [0.32, 0.18, 0.1]], motes: [[[1.5, 0.9, 0.4], [0.7, 0.55, 0.9]], [[1.7, 1.1, 0.5], [1.3, 0.8, 0.9]]], dark: [0.32, 0.2, 0.3] },
  },
  // singing vein: blue-turquoise, rainbow even before the beacon
  'mines@3-2': {
    cold: { sun: { color: '#8fc8ff', power: 1.05, from: [7, 17, -6], shade: 0.48 }, sky: '#3c74dc', ground: '#1c3058', hemi: 0.9, haze: '#0a2450', grade: [0.94, 1, 1.1], soil: soil('mines', [0.75, 1.05, 1.15]) },
    warm: { sun: { color: '#a8f0e4', power: 1.3, from: [8, 14, -6], shade: 0.5 }, sky: '#4cb4c8', ground: '#2c4660', hemi: 0.76, haze: '#164a58', fog: 0.0125, exposure: 1.02, grade: [0.94, 1.03, 1.03], soil: soil('mines', [0.44, 0.72, 0.74], 'warm') },
    air: { mist: [[0.02, 0.07, 0.14], [0.06, 0.18, 0.2]], motes: [[[0.3, 1.5, 2], [1.4, 0.6, 1.9]], [[1.7, 1.1, 0.5], [0.8, 1.5, 1.7]]], dark: [0.13, 0.24, 0.42], rainbow: [0.42, 1.15] },
    swarm: 260,
  },
  // deep face: heat and soot from below
  'mines@3-3': {
    cold: { sun: { color: '#c89cb8', power: 0.9, from: [-5, 17, -8], shade: 0.5 }, sky: '#5c3c84', ground: '#702c20', hemi: 0.84, haze: '#260c18', fog: 0.0165, grade: [1.06, 0.95, 0.99], soil: soil('mines', [1.1, 0.78, 0.82]) },
    warm: { sun: { color: '#ffa474', power: 1.35, from: [-6, 14, -8], shade: 0.52 }, sky: '#8c6470', ground: '#6e3c24', hemi: 0.74, haze: '#40201a', fog: 0.0135, exposure: 1, grade: [1.06, 0.97, 0.9], soil: soil('mines', [0.68, 0.52, 0.4], 'warm') },
    air: { mist: [[0.1, 0.035, 0.04], [0.32, 0.14, 0.08]], motes: [[[2.4, 0.8, 0.2], [1.6, 0.45, 0.25]], [[2.4, 1, 0.3], [1.6, 0.8, 0.5]]], dark: [0.27, 0.14, 0.22], rainbow: [0, 0.5] },
    plan: { cold: [['soot', 70, { mist: 0.6, motes: 1, breeze: 0.3 }]] },
  },
  // ───── pass. 4-1: clear frosty sunset
  'pass@4-1': {
    cold: { sun: { color: '#ffb48c', power: 2, from: [-15, 8, -6], shade: 0.7 }, sky: '#8a8ce0', ground: '#6a5280', hemi: 0.66, haze: '#a58cb8', fog: 0.0125, grade: [1.03, 0.98, 1.02] },
    air: { mist: [[0.5, 0.4, 0.52], [0.12, 0.13, 0.27]] },
    plan: { cold: [['clear', 70, { mist: 0.35, snow: 0.25, breeze: 0.3 }], ['snow', 35, { mist: 0.5, snow: 0.55, breeze: 0.4 }]] },
  },
  // white slope: sun gone, snow driving
  'pass@4-2': {
    cold: { sun: { color: '#dce8ff', power: 1.2, from: [6, 15, -8], shade: 0.45 }, sky: '#9cb4dc', ground: '#5c7098', hemi: 0.84, haze: '#8fa6c8', fog: 0.016, grade: [0.96, 1.01, 1.03] },
    air: { mist: [[0.4, 0.48, 0.62], [0.12, 0.13, 0.27]] },
    plan: { cold: [['blizzard', 60, { mist: 0.6, snow: 1, breeze: 1.9 }], ['drift', 35, { mist: 0.7, snow: 0.7, breeze: 1.2 }]] },
  },
  // observatory: starry night, aurora just starting
  'pass@4-3': {
    cold: { sun: { color: '#a8c4ff', power: 1.35, from: [10, 13, -7], shade: 0.66 }, sky: '#4460cc', ground: '#30305c', hemi: 0.62, haze: '#1a2660', fog: 0.0125, exposure: 1.04, grade: [0.95, 1, 1.09], rim: { hero: ['#ffc890', 1.3], mob: ['#cfe0ff', 1.9] } },
    warm: { sky: '#6f8cf0', haze: '#1c2f6c' },
    air: { mist: [[0.09, 0.14, 0.32], [0.08, 0.13, 0.3]], motes: [[[1.2, 1.5, 2.2], [0.8, 1.4, 2.4]], [[2.2, 1.4, 0.6], [0.6, 1.9, 1.3]]], aurora: [0.3, 1.15], clouds: [0, 0] },
    plan: { cold: [['stars', 70, { mist: 0.3, snow: 0.22, motes: 0.8 }], ['snow', 35, { mist: 0.4, snow: 0.4, motes: 0.5, breeze: 0.3 }]] },
    lantern: 0.62,
  },
  // ───── city. 5-1: gray-blue rain ending, warm glints of windows and lamps on the wet street
  'city@5-1': {
    cold: { sun: { color: '#c4c8ff', power: 1.7, from: [9, 14, -6], shade: 0.5 }, sky: '#7a80c8', ground: '#4a3450', hemi: 0.86, haze: '#3a3560', fog: 0.0115, exposure: 1.16, grade: [1.05, 0.98, 1.02], soil: soil('city', [1.3, 1.16, 1.12]), rim: { hero: ['#ffc890', 1.6], mob: ['#c4d8ff', 1.9] } },
    plan: { cold: [['drizzle', 45, { mist: 0.22, rain: 0.35 }], ['break', 45, { mist: 0.18, motes: 0.5 }]] },
  },
  // clock square: clear moonlit night, turquoise in shadows, blind windows, lamps and puddles shine
  'city@5-2': {
    cold: { sun: { color: '#d6e8ff', power: 1.95, from: [9, 13, -7], shade: 0.62 }, sky: '#3a7cb0', ground: '#14303e', hemi: 0.52, haze: '#0a2036', fog: 0.0105, exposure: 1.1, grade: [0.95, 1.01, 1.05], soil: soil('city', [0.8, 1, 1.12]), rim: { hero: ['#ffc890', 1.4], mob: ['#c4e4ff', 1.9] } },
    warm: { sun: { color: '#ffcc84', power: 6.2, from: [-14, 11, -7], shade: 0.5 }, sky: '#70a4ff', ground: '#8a4a50', hemi: 1.15, haze: '#d8866c', fog: 0.008, exposure: 1.02, grade: [1.04, 1, 1.02], soil: soil('city', [1.18, 1.1, 1.05], 'warm') },
    air: { mist: [[0.03, 0.08, 0.12], [0.42, 0.26, 0.2]], motes: [[[2.2, 1.3, 0.5], [0.6, 1.2, 1.6]], [[2.6, 1.5, 0.55], [2.4, 1.1, 0.7]]], clouds: [0, 0.1] },
    water: { wet: [1, 0.6], pool: 'square' },
    plan: { cold: [['clear', 70, { mist: 0.1, motes: 0.6 }], ['breeze', 40, { mist: 0.14, motes: 0.5, leaves: 0.35, breeze: 0.4 }]], warm: [['morning', 80, { mist: 0, motes: 1, leaves: 0.4 }]] },
  },
  // tower: city far below in blue haze, above it a crimson storm without rain
  'city@5-3': {
    cold: { sun: { color: '#ff9a8c', power: 1.2, from: [13, 9, -7], shade: 0.62 }, sky: '#5058c4', ground: '#18285c', hemi: 0.72, haze: '#1a2260', fog: 0.0095, exposure: 1.08, grade: [0.98, 0.96, 1.08], soil: soil('city', [0.86, 0.84, 1.2]), rim: { hero: ['#ffc48c', 1.5], mob: ['#b8c8ff', 2.1] } },
    warm: { sun: { color: '#ffc888', power: 5, from: [-15, 9, -7], shade: 0.5 }, sky: '#a098f0', haze: '#8c5c94', fog: 0.0085 },
    air: { mist: [[0.05, 0.05, 0.16], [0.36, 0.2, 0.3]], motes: [[[2.6, 0.9, 0.3], [2.2, 0.5, 0.35]], [[2.9, 1.9, 0.7], [2.4, 1.3, 0.8]]], leaves: [[[0.2, 0.12, 0.16], [0.5, 0.14, 0.08]], [[0.7, 0.26, 0.1], [0.55, 0.2, 0.25]]], dark: [0.13, 0.1, 0.24], clouds: [0.5, 0.1] },
    water: { wet: [0.45, 0.4] },
    plan: { cold: [['thunderstorm', 70, { mist: 0.18, motes: 1, leaves: 0.8, breeze: 1.1, storm: 0.8 }], ['lull', 30, { mist: 0.22, motes: 1, leaves: 0.4, breeze: 0.5, storm: 0.6 }]], warm: [['dawn', 80, { mist: 0.1, motes: 1, leaves: 0.3 }]] },
    swarm: 260, hall: { r: 17, dark: 0.86, sight: 5.5, pool: 0.52 },
  },
  // ───── Abyss: shared ash, tint from the former world
  'abyss@forest': {
    cold: { sky: '#5c9684', ground: '#1c2c24', haze: '#12281f', grade: [0.97, 1.03, 0.98], soil: ash([0.78, 1.08, 0.86]) },
    air: { mist: [[0.045, 0.1, 0.07], [0.3, 0.24, 0.14]], motes: [[[0.6, 2.2, 1.5], [1.5, 1.9, 0.5]], [[2.7, 1.5, 0.5], [1.6, 2, 0.6]]], dark: [0.04, 0.07, 0.06] },
  },
  'abyss@swamp': {
    cold: { sky: '#6c8494', ground: '#3a3418', haze: '#22280f', fog: 0.0185, grade: [1.01, 1.02, 0.94], soil: ash([0.96, 1.04, 0.66]) },
    air: { mist: [[0.1, 0.12, 0.045], [0.34, 0.26, 0.12]], motes: [[[2.2, 1.9, 0.4], [1, 1.9, 0.5]], [[2.7, 1.8, 0.5], [2, 1.7, 0.5]]], dark: [0.07, 0.07, 0.03] },
  },
  'abyss@mines': {
    cold: { sky: '#5c50c4', ground: '#3a1848', haze: '#1c0e42', grade: [1, 0.95, 1.1], soil: ash([0.78, 0.72, 1.25]) },
    air: { mist: [[0.07, 0.04, 0.16], [0.3, 0.15, 0.24]], motes: [[[1.2, 0.8, 2.8], [0.4, 1.8, 2.6]], [[2.7, 1.5, 0.8], [1.8, 0.9, 2.2]]], dark: [0.07, 0.05, 0.14] },
  },
  'abyss@pass': {
    cold: { sun: { color: '#e0ecff', power: 1.35, from: [-9, 15, -6], shade: 0.6 }, sky: '#7ca4d8', ground: '#28304c', haze: '#223a58', grade: [0.95, 1.01, 1.08], soil: ash([1.05, 1.28, 1.42]) },
    air: { mist: [[0.12, 0.19, 0.28], [0.3, 0.26, 0.32]], motes: [[[0.8, 1.6, 2.5], [1, 1.5, 2.2]], [[2.7, 1.7, 0.9], [1, 1.9, 2.2]]], dark: [0.06, 0.09, 0.14] },
  },
  'abyss@city': {
    cold: { sky: '#8c6a80', ground: '#542418', haze: '#38160e', grade: [1.06, 0.97, 0.93], soil: ash([1.2, 0.88, 0.72]) },
    air: { mist: [[0.15, 0.065, 0.045], [0.4, 0.2, 0.12]], motes: [[[2.6, 1.1, 0.35], [2, 0.6, 0.3]], [[2.8, 1.5, 0.5], [2.4, 0.9, 0.4]]], dark: [0.1, 0.05, 0.04] },
  },
};
export const KEYS = Object.keys(LEVELS);

const made = new Map<string, Look>();
/** Place look with level tweak. key: '1-3', in the Abyss the floor's former world. Returns the same the second time. */
export function lookOf(place: Place, key = ''): Look {
  const id = `${place}@${key}`, l = LEVELS[id], base = PLACES[place];
  if (!l) return base;
  let out = made.get(id);
  if (!out) {
    out = {
      lantern: l.lantern ?? base.lantern, mood: { cold: { ...base.mood.cold, ...l.cold }, warm: { ...base.mood.warm, ...l.warm } }, water: { ...base.water, ...l.water }, air: { ...base.air, ...l.air },
      plan: { cold: l.plan?.cold ?? base.plan.cold, warm: l.plan?.warm ?? base.plan.warm }, swarm: l.swarm, flock: l.flock, hall: l.hall, panes: base.panes,
    };
    made.set(id, out);
  }
  return out;
}
