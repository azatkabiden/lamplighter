// Pass: granite under snow, firs, painted wood, cableway, flags. Snow is blue in shadow, fires and flags hold the color.
//
// LOOK NAMES. Write them in map chunk tags; sizes in meters, model face to +Z, long things have length along X.
//
// Walls (block, w and d in parentheses), not walkable through:
// pass.station (7×5) cableway station, platform to +Z          pass.hut (4.4×3.6) cabin with warm window
// pass.observatory (8×8) domed tower                           pass.pylon (1.8×1.8) cableway pylon, 7 m
// pass.refuge (4.4×2) avalanche shelter, open to +Z            pass.slide (4×1.6) permanent snow slide
// Props (prop), the world writes mechanics:
// pass.brazier      brazier, removes cold (r 0.7)              whole world  idle, lit
// pass.vane         pennant on a mast (r 0.3): flies downwind  whole world  idle, hot (gust coming, flapping)
// pass.rescue       Tikhon's cabin in a drift (3×2.2)         4-1   idle (door iced), open
// pass.avalanche    avalanche wall (6×3), rolls to +Z          4-2   idle, hot (about to come), run (rolling)
// pass.slide        post-avalanche debris (4×1.6)              4-2   idle
// pass.mirror       mirror (r 0.8), takes turn from prop       4-3   idle, lit (caught beam)
// pass.ice-door     ice door (4×0.8)                           4-3   idle, half (thawed some), open
// pass.telescope    big telescope (r 1)                        4-3   idle
// The game also calls the brazier by a short name: brazier.
// Platforms: gondola (4×4) trolley car, the 4-1 fight is in it; sides on three faces, entry from +Z.
// The bridge (ground bridge) here is an ice deck with flags, 3.2 wide.
// Decorations (decor):
// cableway: pass.cable (8 m cable along X, hangs at 6.4), pass.cable-short (same cable shorter, 7 m), pass.cabin (cabin on cable, swaying), pass.pylon-small (pylon without wall)
// flags: pass.flagline (5 m line), pass.pennant (pennant on mast), pass.cairn (stone cairn with flags)
// people: pass.skis, pass.sled, pass.thermos, pass.tea (tea tent), pass.ice-lamp (snowball lantern), pass.snowman, pass.tracks (tracks, 2 m)
// observatory: pass.spheres (armillary sphere), pass.dish (mirror without mechanics)
// nature: pass.ice, pass.rowan (rowan), pass.drift, pass.peak, pass.pine
import type { Around, Frame, LampLook, Pose3, ScatterLook, Thing, ThingLook, ViewContent } from '../../stage/types.ts';
import { noise } from '../../stage/plan.ts';
import { peep, shiver } from '../forest/index.ts';
import { ends } from '../forest/shared.ts';
import { book, sounds } from './fx.ts';

const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const isle = (a: Around, step: number, seed: number, edge: number): number => ramp(edge, edge + 0.09, noise(a.x / step, a.z / step, seed));
const dry = (a: Around): boolean => a.water > 0.3 && !a.deck && !a.pit;
/** Rocks and firs: in wall depth and past the edge. */
const deep = (a: Around): number => (a.water < 0.5 || a.road < 2 || a.deck || a.pit ? 0 : a.outside > 0.3 ? (a.outside < 18 ? 1 : 0.5) : a.wall < -0.3 ? 0.9 : 0);
/** Under walls and past the edge. */
const rim = (a: Around, wide = 1.5): number => (!dry(a) || a.road < 1.2 ? 0 : a.outside > 0 ? 0.8 : 1 - ramp(0.1, wide, a.wall));
const calm = (a: Around): number => (a.road < 1.15 || !dry(a) ? 0 : ramp(0.8, 2.6, a.busy));
/** Where people rested: by walls, not on the road or mid-fight. */
const camp = (a: Around): number => (!dry(a) || a.road < 1.5 || a.wall < 0.7 || a.outside > 0 ? 0 : (1 - ramp(1.8, 3.6, a.wall)) * ramp(1.2, 2.6, a.busy));
const TREE = { shadow: true, sink: 0.1 } as const;

/** Plots: heath with heather, deep snow, skiers' camps. Change every fifteen meters or so. */
const land = (a: Around): number => noise(a.x / 15, a.z / 15, 87);
const heath = (a: Around): number => ramp(0.5, 0.6, land(a));
const deepSnow = (a: Around): number => 1 - ramp(0.34, 0.46, land(a));
/** Roadside: markers go along it and trodden stone lies. */
const side = (a: Around): number => (dry(a) && a.outside <= 0 && a.road > 1.25 && a.road < 1.9 && a.wall > 0.6 && a.busy > 1.6 ? 1 : 0);
/** Open ground where fights happen: the farther from walls, the sparser the growth. */
const fight = (a: Around): number => (a.outside > 0 ? 1 : 1 - 0.85 * ramp(2.2, 4.5, a.wall));
const LOW = { shadow: true, tint: 0.14 } as const;

const scatter: ScatterLook[] = [
  { model: ['pass/peak-0', 'pass/peak-1'], per: 3.4, thick: (a) => deep(a) * (1 - 0.7 * isle(a, 7, 81, 0.45)), size: [0.8, 1.25], tint: 0.08, apart: 3, height: 7.5, ...TREE },
  { model: ['pass/pine-0', 'pass/pine-1', 'pass/pine-2'], per: 9, thick: (a) => deep(a) * (0.25 + 0.75 * isle(a, 7, 81, 0.42)), size: [0.75, 1.15], tint: 0.12, apart: 1.7, height: 6, lean: 0.05, ...TREE },
  // warm windows behind the wall: you see people live here
  { model: ['pass/chalet-0', 'pass/chalet-1'], per: 0.8, thick: (a) => (a.outside > 3 && a.outside < 13 && a.water > 1 && !a.pit ? 1 : 0), size: [0.95, 1.2], apart: 9, height: 4, shadow: true, sink: 0.05, lamp: { every: 1, at: [0, 1.4, 2.1], color: '#ffa552', power: 22, range: 9 } },
  { model: ['pass/boulder-0', 'pass/boulder-1'], per: 13, thick: (a) => rim(a) * (0.25 + a.patch), size: [0.5, 1.05], apart: 1.1, height: 1.1, shadow: true, sink: 0.1, tint: 0.1 },
  { model: ['pass/drift-0', 'pass/drift-1'], per: 15, thick: (a) => Math.max(rim(a, 2.2) * (1 - 0.6 * heath(a)), 0.7 * calm(a) * deepSnow(a) * isle(a, 4, 82, 0.45)), size: [0.7, 1.5], apart: 1.6, height: 0.6, sink: 0.05 },
  { model: ['pass/ice-0', 'pass/ice-1'], per: 26, thick: (a) => rim(a, 1.6) * (a.outside > 0 ? 0.4 : 1) * isle(a, 4, 83, 0.62) * (1 - heath(a)), size: [0.7, 1.5], apart: 0.8, height: 1.3, shadow: true, lean: 0.2, lamp: { every: 10, at: [0, 0.8, 0.45], color: '#6fd0ff', power: 5, range: 4.5, warm: 0.8 } },
  // trail: warm slabs, markers with lanterns along it
  { model: ['pass/pave-0', 'pass/pave-1'], per: 34, thick: (a) => (a.deck || a.pit || a.water < 0.4 || a.road > 0.85 ? 0 : 0.35 + 0.65 * isle(a, 3.5, 88, 0.36)), size: [0.75, 1.15], apart: 1.2, height: 0.2, tint: 0.14 },
  { model: ['pass/post-0', 'pass/post-1'], per: 9, thick: side, size: [0.92, 1.05], apart: 8.5, height: 2.3, shadow: true, lean: 0.05, lamp: { every: 2, at: [0.36, 1.6, 0.2], color: '#ffa552', power: 9, range: 6, flicker: 0.08 } },
  // heath: heather, juniper, lichen flagstones
  { model: ['pass/scree-0', 'pass/scree-1'], per: 11, thick: (a) => (dry(a) && a.road > 1.2 && a.outside < 4 ? heath(a) * isle(a, 4.2, 89, 0.42) : 0), size: [0.75, 1.3], apart: 1.7, height: 0.3, ...LOW },
  { model: 'pass/heather-0', per: 46, thick: (a) => (dry(a) && a.road > 1.1 && a.outside < 3 ? heath(a) * fight(a) * isle(a, 3.2, 90, 0.44) * (0.35 + 0.65 * Math.max(rim(a, 3), calm(a))) : 0), size: [0.75, 1.4], apart: 0.8, height: 0.45, ...LOW, shadow: false },
  { model: 'pass/heather-1', per: 30, thick: (a) => (dry(a) && a.road > 1.05 && a.outside < 3 ? Math.max(heath(a) * fight(a) * isle(a, 2.8, 91, 0.5), 0.8 * rim(a, 2) * isle(a, 3.1, 92, 0.55)) : 0), size: [0.7, 1.3], apart: 0.8, height: 0.45, ...LOW, shadow: false },
  { model: 'pass/juniper', per: 16, thick: (a) => Math.max(rim(a, 2.4) * (0.3 + 0.7 * heath(a)), 0.25 * heath(a) * calm(a)) * isle(a, 3.6, 93, 0.42), size: [0.7, 1.3], apart: 1.2, height: 0.8, ...LOW },
  { model: ['pass/straw-0', 'pass/straw-1'], per: 130, grass: true, thick: (a) => (dry(a) && a.road > 1.05 ? Math.max(rim(a, 2.6), calm(a) * 0.6) : 0) * isle(a, 2.3, 84, 0.56), size: [0.8, 1.4], height: 0.6, tint: 0.15 },
  { model: 'pass/rowan', per: 9, thick: (a) => rim(a, 2) * isle(a, 5, 85, 0.42), size: [0.85, 1.3], apart: 1.8, height: 1.4, shadow: true },
  { model: 'pass/tracks', per: 9, thick: (a) => (dry(a) && a.wall > 0.8 && a.outside <= 0 && a.road > 1 ? (0.3 + 0.7 * isle(a, 5, 86, 0.5)) * (1 - 0.7 * heath(a)) : 0), size: [0.9, 1.15], apart: 2.4, height: 0.1 },
  { model: ['pass/skis', 'pass/thermos', 'pass/sled'], per: 3.4, thick: camp, size: [0.95, 1.15], apart: 4, height: 1.8, shadow: true },
  { model: 'pass/ice-lamp', per: 5, thick: camp, size: [0.9, 1.2], apart: 5, height: 0.8, lamp: { every: 4, at: [0, 0.7, 0.4], color: '#ffa552', power: 9, range: 6, flicker: 0.08 } },
];

const still = (model: string | readonly string[], tall?: number): ThingLook => ({ model, still: true, tall });
const warm = (at: readonly [number, number, number], power = 13, range = 7.5): LampLook => ({ at, color: '#ffa552', power, range, flicker: 0.08 });
const cool = (at: readonly [number, number, number], power: number, range = 6): LampLook => ({ at, color: '#7fd4ff', power, range });
const since = (t: Thing, f: Frame, time: number): number => Math.min(1, Math.max(0, (f.time - t.since) / time));
/** Pennant: the stronger the wind, the higher it flies and the finer it trembles. Flaps hard before a gust (hot). */
const fly = (out: Pose3, t: Thing, f: Frame): void => { const g = t.state === 'hot' ? 1.6 : 0.35 + 0.65 * Math.min(1.5, f.wind), c = f.clock * (2 + 4.5 * g) + t.id * 1.3; out.roll = -0.75 * Math.exp(-1.7 * g) + 0.07 * g * Math.sin(c * 1.4); out.yaw = 0.22 * Math.sin(c) * Math.min(1, g); };
const swing = (out: Pose3, t: Thing, f: Frame): void => { out.roll = (0.025 + 0.03 * Math.min(1.5, f.wind)) * Math.sin(f.clock * 1.25 + t.id); out.pitch = 0.02 * Math.sin(f.clock * 0.9 + t.id * 2); };
/** Avalanche trembles and rolls. */
const roll = (out: Pose3, t: Thing, f: Frame): void => { if (t.state !== 'hot' && t.state !== 'run') return; out.y = 0.09 * Math.abs(Math.sin(f.clock * 13)); out.pitch = 0.05 * Math.sin(f.clock * 17); out.roll = 0.02 * Math.sin(f.clock * 23); };
/** Brazier caught: flame grew in a jerk and breathes. */
const flare = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since; out.scale = Math.min(1, s * 5) * (1 + 0.5 * Math.exp(-4 * s) + 0.05 * Math.sin(f.clock * 9 + t.id)); out.yaw = 0.2 * Math.sin(f.clock * 3 + t.id); };
/** Ice settled and melted. */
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
    // Owl arena is a roof: under the roofing the ground is flat and bare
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
  // raft: what test chunks call the trolley car
  platforms: { ...Object.fromEntries(['gondola@pass', 'raft@pass', 'pass.gondola'].map((k) => [k, { model: 'pass/gondola', lamp: warm([-1.4, 2.2, -1.3], 15, 8.5) } satisfies ThingLook])) },
  walls: {
    'gate@pass': { model: 'pass/gate', fit: 'width', size: 2 }, 'secret.crack@pass': { model: 'pass/crack', fit: 'width', size: 4 }, 'secret.lever@pass': { model: 'pass/shutter', fit: 'width', size: 4 }, 'secret.lamp@pass': { model: 'pass/frozen', fit: 'width', size: 4 },
    'pass.station': { ...still('pass/station', 6.4), lamp: warm([0, 2.4, 2.6], 22, 10) }, 'pass.hut': { ...still('pass/hut', 4.2), lamp: warm([0.4, 1.6, 2.4], 15, 8) }, 'pass.observatory': { ...still('pass/observatory', 7.6), lamp: warm([0, 2.2, 4.6], 20, 9.5) },
    // The door's ice is drawn by the prop of the same name: it melts by states.
    'pass.ice-door': { parts: [] },
    'pass.pylon': still('pass/pylon', 6.8), // From behind it's a white awning on white snow: masts with pennants at the sides show from any side.
    'pass.refuge': { model: 'pass/refuge', tall: 2.6, parts: [-2.45, 2.45].flatMap((x) => [{ model: 'pass/mast', at: [x, 0, 0.3] as const }, { model: 'pass/pennant-0', at: [x, 3.05, 0.3] as const, move: fly }]), lamp: warm([0.5, 1.6, 1.2], 26, 9) }, 'pass.slide': still('pass/slide', 1.2),
  },
  zones: { 'bush@pass': { model: 'pass/thicket', fit: 'radius', size: 1, south: true, move: shiver, parts: [{ model: 'forest/eyes', at: [-0.05, 0.6, 0.86], move: peep }] } },
  decor: {
    'start@pass': ends('pass').start,
    // observatory roof with dome ribs and telescope; in the file it's scaled down, see models/pass/roof.ts
    'arena.owl@pass': { scale: 1 / 0.4, parts: [{ model: 'pass/roof-top' }, { model: 'pass/roof-dome', airy: true, move(out, t) { out.yaw = t.face - Math.PI / 2; } }] },
    'pass.cable': { parts: [{ model: 'pass/cable', at: [0, 6.42, 0] }], still: true, tall: 7, aloft: true }, 'pass.cabin': { parts: [{ model: 'pass/cabin', at: [0, 6.2, 0], move: swing }], tall: 6.4, aloft: true, lamp: warm([0, 4.6, 1], 9, 7) },
    // Same cable at 7 m: shorter span to pylons. Height is divided by scale.
    'pass.cable-short': { parts: [{ model: 'pass/cable', at: [0, 6.42 / 0.875, 0] }], scale: 0.875, still: true, tall: 7, aloft: true },
    // Pylon over a gap stands at edge level, tiers below go to the bottom.
    'pass.pylon-small': { parts: [0, -6.3, -12.6].map((y) => ({ model: 'pass/pylon', at: [0, y, 0] as const })), still: true, tall: 6.8, aloft: true },
    'pass.flagline': still('pass/flagline', 2.2), 'pass.pennant': vane(1), 'pass.cairn': still(['pass/cairn-0', 'pass/cairn-1'], 2.2),
    'pass.skis': still('pass/skis'), 'pass.sled': still('pass/sled'), 'pass.thermos': still('pass/thermos'), 'pass.tea': { ...still('pass/tea', 2.5), lamp: warm([0.6, 1.7, 1], 14, 7.5) }, 'pass.ice-lamp': { ...still('pass/ice-lamp'), lamp: warm([0, 0.7, 0.4], 9, 6) }, 'pass.snowman': still('decor/snowman'), 'pass.tracks': still('pass/tracks'),
    'pass.spheres': { ...still('pass/spheres'), lamp: { at: [0, 1.3, 0.6], color: '#ffd070', power: 10, range: 6 } }, 'pass.dish': { model: 'pass/mirror-base', parts: [{ model: 'pass/mirror-dish', at: [0, 1.5, 0] }] },
    'pass.ice': still(['pass/ice-0', 'pass/ice-1']), 'pass.rowan': still('pass/rowan'), 'pass.drift': still(['pass/drift-0', 'pass/drift-1']), 'pass.peak': still(['pass/peak-0', 'pass/peak-1'], 6), 'pass.pine': still(['pass/pine-0', 'pass/pine-1', 'pass/pine-2'], 5),
  },
  fx: [book], sounds,
};
