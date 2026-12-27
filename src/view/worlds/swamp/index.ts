// Misty Marshes: banks of peat and roots, willows, boardwalks, lily pads, a sunken village.
//
// LOOK NAMES. Write them in map chunk tags; sizes in meters, model face to +Z, long things have length along X.
//
// Walls (block, w and d in parentheses), not walkable through:
// swamp.roof (5×3.2) sunken house, light from chimney and windows   swamp.roof-broken (5×3.2) same, roof holed
// swamp.belfry (3.2×3.2) waist-deep belfry, 7 m                swamp.hut (4×3.4) stilt hut, door to +Z
// swamp.chapel (4.4×0.7) chapel wall with rose window          swamp.chapel-low (4.4×0.7) waist-high collapse of same wall
// swamp.bitten (3.2×3.2) stub of a marsh beacon for the Toad King's arena
// Props (prop), the world writes mechanics:
// swamp.rescue   Mint's boat in driftwood (4×2)        2-1   states idle, open (boat slid into water)
// swamp.bell     bell on a frame (2.2×1)               2-2   ring: swinging; low and high: water down or up, fire changes
// swamp.gas      gas bubble (r 0.6)                    whole world  idle grows and breathes, hot about to burst, open burst
// swamp.fireflies firefly swarm (r 1.2)              2-3   idle circles, lead flies before the lantern (place moved by mechanics)
// swamp.idol     stone toad                            2-2, 2-3  lit or open: eyes burn brighter
// Platform: raft (4×4) raft with a lantern.
// Decorations (decor):
// water and shore: swamp.boat, swamp.boat-lamp, swamp.boat-sunk, swamp.float (floating lantern), swamp.piles, swamp.pile-lamp, swamp.ford (ford steps 4 m along Z), swamp.lilies, swamp.cattails
// dwellings: swamp.net, swamp.traps, swamp.herbs, swamp.barrel, swamp.crates, swamp.bench, swamp.cock (fallen weathervane), swamp.bones
// nature: swamp.willow (big willow), swamp.snag, swamp.rotwood (glows), swamp.stump, swamp.iris, swamp.snail
// Boardwalks lay themselves: ground floor over water. A low wall is a wattle fence.
import { edges, type Around, type Frame, type Pose3, type ScatterLook, type Thing, type ThingLook, type ViewContent } from '../../stage/types.ts';
import { noise } from '../../stage/plan.ts';
import { peep, shiver } from '../forest/index.ts';
import { ends, fire } from '../forest/shared.ts';
import { book, sounds } from './fx.ts';

const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const isle = (a: Around, step: number, seed: number, edge: number): number => ramp(edge, edge + 0.09, noise(a.x / step, a.z / step, seed));
const dry = (a: Around): boolean => a.water > 0.35 && !a.deck;
/** Willows stand in wall depth and past the edge. */
const deep = (a: Around): number => (a.water < 0.5 || a.road < 2 || a.deck ? 0 : a.outside > 0.3 ? (a.outside < 20 ? 1 : 0.5) : a.wall < -0.3 ? 0.9 : 0);
const rim = (a: Around): number => (!dry(a) || a.road < 1.2 ? 0 : a.outside > 0 ? 0.8 : 1 - ramp(0.1, 1.5, a.wall));
const calm = (a: Around): number => (a.road < 1.15 || !dry(a) ? 0 : ramp(0.8, 2.6, a.busy));
/** Water edge on both sides: on land and shallows. */
const lip = (a: Around, wet: number, land: number): number => (a.pit || a.deck || a.road < 1 || a.water > land || a.water < -wet ? 0 : 1);
const lawn = (a: Around): number => (a.road < 0.95 || a.water < 0.1 || a.deck ? 0 : Math.max(edges(a), ramp(0.95, 1.8, a.road) * (0.05 + 0.8 * ramp(0.45, 0.68, a.patch)))) * (1 - 0.85 * isle(a, 4.4, 52, 0.46));
const pool = (a: Around, from: number, to: number): number => (a.pit || a.deck || a.water > -from || a.water < -to ? 0 : 1);
const TREE = { step: 1, height: 5.8, shadow: true, sink: 0.05 } as const;

const scatter: ScatterLook[] = [
  // road: causeway of log slices, light end grain seen through fog
  { model: ['swamp/rounds-0', 'swamp/rounds-1'], per: 80, thick: (a) => (a.deck || a.water < 0.3 || a.road > 0.72 ? 0 : 1), size: [0.8, 1.15], apart: 1, height: 0.2, tint: 0.14 },
  // fields aren't solid: moss carpets and families of glowing bells
  { model: ['swamp/carpet-0', 'swamp/carpet-1'], per: 20, thick: (a) => (a.water > 1.5 && !a.deck && a.road > 1.9 && a.wall > 0.6 ? isle(a, 4.4, 52, 0.46) : 0), size: [0.8, 1.45], apart: 1.7, height: 0.3, sink: 0.02, tint: 0.2 },
  { model: 'swamp/bells-0', per: 24, thick: (a) => Math.max(calm(a), 0.8 * rim(a)) * isle(a, 3.3, 53, 0.72), size: [0.75, 1.35], apart: 0.8, height: 1.1, lamp: { every: 6, at: [0, 0.6, 0.2], color: '#ff70b0', power: 7, range: 5.5, warm: 0.4 } },
  { model: 'swamp/bells-1', per: 24, thick: (a) => Math.max(calm(a), 0.8 * rim(a)) * isle(a, 3.7, 54, 0.74), size: [0.75, 1.25], apart: 0.8, height: 1.1, lamp: { every: 6, at: [0, 0.6, 0.2], color: '#6fe0c0', power: 6, range: 5, warm: 0.4 } },
  { model: ['swamp/willow-0', 'swamp/willow-1'], per: 7.5, thick: (a) => deep(a) * (a.patch < 0.8 ? 1 : 0.4), size: [0.8, 1.15], tint: 0.14, apart: 2.7, ...TREE },
  { model: 'swamp/willow-2', per: 6, thick: (a) => deep(a) * ramp(0.3, 0.7, a.patch), size: [0.75, 1.1], tint: 0.16, apart: 2, ...TREE },
  { model: 'swamp/snag-0', per: 1.6, thick: deep, size: [0.85, 1.2], apart: 1.6, ...TREE },
  { model: ['swamp/sallow-0', 'swamp/sallow-1'], per: 16, thick: (a) => (a.wall < 0.3 || a.outside > 0 ? rim(a) * (0.35 + a.patch) : 0) + 0.25 * lip(a, 0, 0.9) * isle(a, 3, 41, 0.6), size: [0.55, 1.05], apart: 0.95, height: 1.5, shadow: true, tint: 0.16 },
  { model: 'swamp/stone-0', per: 9, thick: (a) => Math.max(rim(a) * 0.6, lip(a, 0.6, 0.8) * 0.5), size: [0.18, 0.5], apart: 0.7, height: 0.8, sink: 0.12 },
  { model: ['swamp/sedge-0', 'swamp/sedge-1'], per: 620, grass: true, thick: lawn, size: [0.65, 1.25], step: 1, height: 0.7, lean: 0.1, tint: 0.18 },
  // by water, sedge to full height and a wall of cattails
  { model: 'swamp/sedge-0', per: 520, grass: true, thick: (a) => lip(a, 0.35, 0.9) * isle(a, 1.9, 42, 0.4), size: [1.2, 1.9], step: 1, height: 1, lean: 0.12, tint: 0.2 },
  { model: ['swamp/cattail-0', 'swamp/cattail-1'], per: 105, thick: (a) => lip(a, 1.2, 0.35) * isle(a, 2.8, 43, 0.54), size: [0.7, 1.1], apart: 0.55, height: 2.2, tint: 0.12 },
  { model: ['swamp/lilies-0', 'swamp/lilies-1'], per: 34, float: true, thick: (a) => pool(a, 0.5, 6) * isle(a, 3.1, 44, 0.5), size: [0.7, 1.35], apart: 1.35, height: 0.3, tint: 0.12 },
  // boat lanterns drift by themselves: warm dots on black water
  { model: 'swamp/float', per: 1.5, float: true, thick: (a) => pool(a, 0.8, 9), size: [0.9, 1.15], apart: 5, height: 0.7, lamp: { every: 1, at: [0, 0.7, 0.2], color: '#ffa552', power: 10, range: 6.5, warm: 0.6 } },
  { model: 'swamp/duckweed', per: 60, float: true, thick: (a) => pool(a, 0.2, 4) * isle(a, 2.2, 45, 0.52), size: [0.7, 1.4], apart: 0.8, height: 0.1 },
  { model: ['swamp/hummock-0', 'swamp/hummock-1'], per: 22, thick: (a) => Math.max(rim(a) * 0.35, lip(a, 1.6, 0.9) * isle(a, 2.6, 46, 0.5), calm(a) * 0.2 * isle(a, 2.3, 47, 0.6)), size: [0.55, 1.15], apart: 0.9, height: 0.8, tint: 0.14 },
  { model: ['swamp/iris-0', 'swamp/iris-1'], per: 130, thick: (a) => Math.max(calm(a) * isle(a, 1.8, 48, 0.7), lip(a, 0.2, 1) * isle(a, 1.7, 49, 0.62)), size: [0.8, 1.35], height: 0.8 },
  { model: 'swamp/sundew', per: 60, thick: (a) => calm(a) * isle(a, 1.6, 50, 0.7) + 0.3 * rim(a), size: [0.8, 1.3], height: 0.4 },
  // swamp lights: rare glowing stumps
  { model: ['swamp/rotwood-0', 'swamp/rotwood-1'], per: 9, thick: (a) => (dry(a) && a.road > 1.4 ? (a.outside > 0 ? 0.5 : 1 - ramp(0.3, 1.4, a.wall)) : 0) * isle(a, 3, 51, 0.5), size: [0.7, 1.2], apart: 1.3, height: 0.9, shadow: true, lamp: { every: 7, at: [0, 0.6, 0.4], color: '#b4e04a', power: 6, range: 4.5, warm: 0.2 } },
  { model: 'swamp/snail-0', per: 5, thick: (a) => Math.max(rim(a), lip(a, 0, 0.8)), size: [0.9, 1.6], height: 0.4 },
  { model: 'forest/pebbles-0', per: 60, thick: (a) => (a.deck ? 0 : Math.max(lip(a, 0, 1), a.water > 0.3 ? 0.6 * ramp(0.7, 0.95, a.road) * (1 - ramp(1.1, 1.7, a.road)) : 0)), size: [0.7, 1.4], height: 0.2 },
];

const still = (model: string | readonly string[], tall?: number): ThingLook => ({ model, still: true, tall });
const lime = (power: number, at: readonly [number, number, number]): NonNullable<ThingLook['lamp']> => ({ at, color: '#b4e04a', power, range: 5, warm: 0.3 });
const warm = (at: readonly [number, number, number], power = 12, range = 7): NonNullable<ThingLook['lamp']> => ({ at, color: '#ffa552', power, range, flicker: 0.08 });
/** Bobbing on water. */
const bob = (k: number) => (out: Pose3, t: Thing, f: Frame): void => { out.y = 0.03 * k * Math.sin(f.clock * 1.3 + t.id); out.roll = 0.025 * k * Math.sin(f.clock * 0.9 + t.id * 2); out.pitch = 0.02 * k * Math.sin(f.clock * 1.1 + t.id * 3); };
const swing = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since; out.roll = 0.02 * Math.sin(f.clock * 1.1 + t.id) + (t.state !== 'idle' && s < 5 ? 0.55 * Math.exp(-0.7 * s) * Math.sin(s * 5.2) : 0); };
/** Bubble: inflates with a jerk, a hot one trembles. */
const bubble = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since, hot = t.state === 'hot'; out.visible = t.state !== 'open'; out.scale = (t.state === 'idle' ? 1 - Math.exp(-3 * s) * Math.cos(s * 9) : 1) * (1 + 0.05 * Math.sin(f.clock * (hot ? 24 : 2.3) + t.id)) * (hot ? 1.12 : 1); if (hot) out.flash = 0.25 + 0.25 * Math.sin(f.clock * 24); };
const swarm = (dir: number) => (out: Pose3, t: Thing, f: Frame): void => { out.yaw = dir * f.clock * (t.state === 'lead' ? 1.5 : 0.7) + t.id; out.y = 1.1 + 0.2 * Math.sin(f.clock * 1.3 + dir + t.id); out.pitch = 0.15 * Math.sin(f.clock * 0.8 + dir * 2); out.scale = t.state === 'lead' ? 0.8 : 1; };
/** The raft lists while moving. */
const sway = (out: Pose3, t: Thing, f: Frame): void => { const k = t.moving ? 1 : 0.35; out.roll = 0.022 * k * Math.sin(f.clock * 1.1); out.pitch = 0.016 * k * Math.sin(f.clock * 0.8 + 1); };
/** Mint's boat: while E is held it lifts, then slides off the driftwood. */
const slip = (out: Pose3, t: Thing, f: Frame): void => { if (t.state !== 'open') { const k = t.data.k ?? 0; out.roll = 0.012 * Math.sin(f.clock * 1.7) + 0.16 * k + 0.02 * k * Math.sin(f.clock * 31); out.y = 0.12 * k; return; } const k = Math.min(1, (f.time - t.since) / 0.9); out.y = -0.18 * k * k; out.pitch = 0.1 * Math.sin(k * Math.PI); };

export const look: ViewContent = {
  places: {
    swamp: {
      ground: { bumps: 0.03, road: 2 },
      walls: {
        high: [{ model: 'swamp/bank-0', long: 2.2, deep: 1.8, high: 1.7 }, { model: 'swamp/bank-1', long: 2.1, deep: 1.8, high: 2.1 }, { model: 'swamp/bank-2', long: 2.3, deep: 1.8, high: 1.4, weight: 0.7 }, { model: 'swamp/bank-3', long: 2.4, deep: 1.7, high: 1.7, weight: 0.7 }],
        low: [{ model: 'swamp/wattle-0', long: 2.1, deep: 0.4, high: 0.85 }, { model: 'swamp/wattle-1', long: 2.1, deep: 0.4, high: 0.85, weight: 0.5 }],
        post: [{ model: 'swamp/stump-0', long: 2.1, deep: 2.1, high: 1.9 }, { model: 'swamp/stump-1', long: 2.1, deep: 2.1, high: 1.5 }],
      },
      bridge: { model: 'swamp/deck-0', long: 2, deep: 3.2, high: 0.1 },
      scatter,
    },
    // Pool Lurker's shoal: light sand instead of grass, both hero and purple guardian show on it
    'swamp@2-1': { ground: { bumps: 0.012 }, bare: 8.4 },
  },
  props: {
    'beacon@swamp': ends('swamp').beacon,
    'stash@swamp': { model: 'swamp/stash' },
    'swamp.rescue': { model: 'swamp/rescue', move: slip, lamp: warm([-1, 1.3, 0.3]) },
    'swamp.bell': { model: 'swamp/bell-frame', parts: [{ model: 'swamp/bell', at: [0, 2.12, 0], move: swing }, { model: 'common/fire', at: [0, 0.02, 0.62], states: ['ring', 'low', 'high'] }], lamp: { ring: fire([0, 0.8, 0.7], 16, 8), low: fire([0, 0.8, 0.7], 12, 7), high: fire([0, 0.8, 0.7], 12, 7) } },
    'swamp.gas': { model: 'swamp/gas', move: bubble, lamp: { hot: { at: [0, 0.6, 0], color: '#ffb84a', power: 10, range: 4.5, flicker: 0.3 } } },
    'swamp.fireflies': { parts: [{ model: 'swamp/fireflies', move: swarm(1) }, { model: 'swamp/fireflies', move: swarm(-1) }], lamp: { idle: { at: [0, 1.1, 0], color: '#d8f060', power: 7, range: 5, flicker: 0.12 }, lead: { at: [0, 1.1, 0], color: '#e8f070', power: 12, range: 7, flicker: 0.12 } } },
    'swamp.idol': { model: 'swamp/idol', lamp: { idle: lime(4, [0, 1.4, 0.9]), lit: lime(14, [0, 1.4, 0.9]), open: lime(14, [0, 1.4, 0.9]) } as NonNullable<ThingLook['lamp']> },
  },
  // swamp.raft: the name the mechanics drive the raft by
  platforms: Object.fromEntries(['raft@swamp', 'swamp.raft'].map((k) => [k, { model: 'swamp/raft', move: sway, lamp: warm([-1.3, 1.6, -1.6], 13, 7.5) } satisfies ThingLook])),
  walls: {
    'gate@swamp': { model: 'swamp/gate', fit: 'width', size: 2 }, 'secret.crack@swamp': { model: 'swamp/crack', fit: 'width', size: 4 }, 'secret.lever@swamp': { model: 'swamp/sluice', fit: 'width', size: 4 }, 'secret.lamp@swamp': { model: 'swamp/veil', fit: 'width', size: 4 },
    'swamp.roof': { ...still('swamp/roof-0', 2.2), lamp: { ...warm([2.9, 1, 0], 9, 6) } }, 'swamp.roof-broken': still('swamp/roof-1', 2.2), 'swamp.belfry': still('swamp/belfry', 6.5), 'swamp.hut': { ...still('swamp/hut', 3.8), lamp: warm([-1.15, 2.2, 1.9], 13, 8) }, 'swamp.hut@swamp': { ...still(['swamp/hut-1', 'swamp/hut-2'], 4.2), scale: 0.91, lamp: warm([0, 2.4, 2.1], 13, 8) },
    'swamp.chapel': still('swamp/chapel-0', 3.1), 'swamp.chapel-low': still('swamp/chapel-1', 1.6), 'swamp.bitten': still('swamp/bitten', 3.2),
  },
  zones: {
    'bush@swamp': { model: ['swamp/sallow-0', 'swamp/sallow-1'], fit: 'radius', size: 0.85, south: true, move: shiver, parts: [{ model: 'forest/eyes', at: [-0.05, 0.6, 0.86], move: peep }] },
  },
  decor: {
    'start@swamp': ends('swamp').start,
    'arena.lurker@swamp': { model: 'swamp/arena', scale: 2, lamp: { at: [0, 4.4, 0], color: '#c4dcf0', power: 26, range: 12.5, flicker: 0.04, warm: 0.25 } },
    'swamp.idol': { model: 'swamp/idol', lamp: lime(4, [0, 1.4, 0.9]) },
    'swamp.boat': { model: 'swamp/boat-0', move: bob(1) }, 'swamp.boat-lamp': { model: 'swamp/boat-1', move: bob(1), lamp: warm([1.1, 1.3, 0.3]) }, 'swamp.boat-sunk': still('swamp/boat-sunk'), 'swamp.float': { model: 'swamp/float', move: bob(1.2), lamp: warm([0, 0.7, 0.2], 8, 5.5) },
    'swamp.piles': still(['swamp/piles-0', 'swamp/piles-1']), 'swamp.pile-lamp': { ...still('swamp/pile-lamp'), lamp: warm([0.46, 1.8, 0.2], 13, 7.5) },
    'swamp.ford': { parts: [-1.5, -0.5, 0.5, 1.5].map((z, i) => ({ model: ['swamp/ford-0', 'swamp/ford-1'][i % 2], at: [i % 2 ? 0.25 : -0.22, 0.02, z] as const })) },
    'swamp.lilies': { model: 'swamp/lilies-0' }, 'swamp.cattails': { model: ['swamp/cattail-0', 'swamp/cattail-1'] },
    'swamp.net': { model: 'swamp/net' }, 'swamp.traps': still('swamp/traps'), 'swamp.herbs': still('swamp/herb-rack'), 'swamp.barrel': still('forest/barrel'), 'swamp.crates': still('forest/crates'), 'swamp.bench': still('forest/bench'), 'swamp.cock': still('swamp/cock'), 'swamp.bones': still('swamp/fishbones'),
    'swamp.willow': { model: 'swamp/willow-1' }, 'swamp.snag': { model: ['swamp/snag-0', 'swamp/snag-1'] }, 'swamp.rotwood': { model: ['swamp/rotwood-0', 'swamp/rotwood-1'], lamp: lime(8, [0, 0.7, 0.4]) }, 'swamp.stump': still(['swamp/stump-0', 'swamp/stump-1']), 'swamp.iris': { model: ['swamp/iris-0', 'swamp/iris-1'] }, 'swamp.snail': still(['swamp/snail-0', 'swamp/snail-1']),
  },
  fx: [book], sounds,
};
