// Singing Mines: dark, layered shale, tarred timbering, rails and crystals instead of trees and grass.
//
// LOOK NAMES. Write them in map chunk tags; sizes in meters, model face to +Z, long things have length along X.
//
// Walls (block, w and d in parentheses), not walkable through:
// mines.headframe (5×5) headframe with sheaves, 7 m           mines.crib (1.7×1.7) sleeper crib support, 1.9 m
// mines.pillar (2.2×2.2) hooped pillar                         mines.cavein (4.6×1.6) permanent cave-in
// mines.song-gate (4×1) crystal shortcut door, opened by the 3-2 melody
// Props (prop), the world writes mechanics:
// mines.crystal     druse lit by a hit (r 0.8)                 whole world  idle, lit
// mines.singer.0, mines.singer.1, mines.singer.2, mines.singer.3  singing crystals, notes high to low (r 0.6)  3-2  idle, lit (sounding), wrong (trembles and dies)
// mines.rescue      Spark's cage, jammed (3×2.4)             3-1   idle, open (cage settled)
// mines.winch       winch (2.2×1.4)                            3-1   idle, turn (drum turns)
// mines.cavein      cave-in on rails (4.6×2)                   3-3   idle, open (broken through, passage in the middle)
// mines.cart        cart (1.8×1.1), length along X             3-3   idle, hot (about to move, trembles), run (moving); mines.cart.ore, mines.cart.gem loaded
// mines.switch      switch lever (r 0.4)                       3-3   idle left, on right
// mines.fork        rail switch (4×3), points follow the state 3-3   idle straight, on to branch
// mines.signal      cart signal (r 0.3)                        3-3   idle or stop red, go green
// mines.bell        arena bell-lamp (r 0.8), struck twice      3-3   idle, half (swinging, lamp smolders), lit
// mines.molehill    mound the Drill moves under (r 1.1)        3-3   idle, hot (shaking)
// Platform: cage (4×4) hoist cage with lantern and rope.
// Rails lay themselves: ground rectangle rail along the long side, width 1.7. Put turns and ends as decorations.
// Decorations (decor):
// track: mines.rail-curve (quarter circle, r 1, from −X to +Z), mines.buffer (dead end, beam across track, bumpers to −X), mines.cart-tipped, mines.shaft (frame around a chasm, inside 4.1×4.1)
// timbering: mines.portal (gate over path, passage 3.6), mines.ladder, mines.barrel-lamp, mines.crates, mines.barrel
// people: mines.helmet, mines.picks, mines.canary, mines.candles, mines.powder, mines.desk (engineer's workbench)
// rock: mines.gems, mines.stalagmites, mines.palecaps, mines.seam (vein in the floor, 3 m), mines.spire
import { edges, type Around, type Frame, type LampLook, type Pose3, type ScatterLook, type Thing, type ThingLook, type ViewContent } from '../../stage/types.ts';
import { noise } from '../../stage/plan.ts';
import { peep, shiver } from '../forest/index.ts';
import { ends } from '../forest/shared.ts';
import { book, sounds } from './fx.ts';

const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const isle = (a: Around, step: number, seed: number, edge: number): number => ramp(edge, edge + 0.09, noise(a.x / step, a.z / step, seed));
const dry = (a: Around): boolean => a.water > 0.3 && !a.deck && !a.pit;
/** Stone pillars to the roof: in wall depth and past the edge. */
const deep = (a: Around): number => (a.water < 0.5 || a.road < 2 || a.deck || a.pit ? 0 : a.outside > 0.3 ? (a.outside < 20 ? 1 : 0.5) : a.wall < -0.3 ? 0.9 : 0);
/** Deep in rock pillars and darkness cover the ground: almost no small stuff. */
const dark = (a: Around): number => 1 - 0.7 * ramp(2.5, 5, a.outside);
/** Under walls and past the edge. */
const rim = (a: Around, wide = 1.5): number => (!dry(a) || a.road < 1.2 ? 0 : a.outside > 0 ? 0.8 * dark(a) : 1 - ramp(0.1, wide, a.wall));
/** A druse lives where noise is high: a patch of about two meters, empty beyond. */
const family = (a: Around, seed: number, edge: number): number => rim(a, 1.6) * (a.outside > 0 ? 0.5 : 1) * isle(a, 4.2, seed, edge);
const calm = (a: Around): number => (a.road < 1.15 || !dry(a) ? 0 : ramp(0.8, 2.6, a.busy));
/** Where people worked: a strip from the wall to two and a half meters, not on the road or mid-fight. */
const work = (a: Around): number => (!dry(a) || a.road < 1.5 || a.wall < 0.7 || a.outside > 0 ? 0 : (1 - ramp(1.8, 3.6, a.wall)) * ramp(1.2, 2.6, a.busy));
const lip = (a: Around): number => (a.pit || a.deck || a.road < 1 || a.water > 0.9 || a.water < -0.3 ? 0 : 1);
const SPIRE = { height: 5.4, shadow: true, sink: 0.1 } as const;
const gleam = (every: number, color: string, y: number): NonNullable<ScatterLook['lamp']> => ({ every, at: [0, y, 0.45], color, power: 9, range: 5.5, warm: 0.7 });

/** Cliff lip: ragged strip right at the chasm, not on a deck. wide: where the edge crumbled widely, where barely. */
const brink = (a: Around, from: number, to: number): number => (a.pit && !a.deck && a.wall > 0.2 && a.water > from && a.water < to ? 1 : 0);
const wide = (a: Around): number => noise(a.x / 2.6, a.z / 2.6, 77);
const EDGE = { shadow: true, tint: 0.16 } as const;
/** Chasm edge: big slabs rarely, handfuls between, bare patches with rubble. Same edge in the Abyss. */
export const ledge: ScatterLook[] = [
  { model: 'mines/brink-2', per: 60, thick: (a) => brink(a, 0.25, 0.75) * (wide(a) > 0.5 ? 1 : 0.12), size: [0.7, 1.25], apart: 2.3, height: 0.6, ...EDGE },
  { model: ['mines/brink-0', 'mines/brink-1'], per: 420, thick: (a) => brink(a, 0.14, 0.24 + 0.7 * wide(a)) * (wide(a) > 0.4 ? 1 : 0.22), size: [0.45, 1.2], apart: 0.72, height: 0.4, ...EDGE },
  { model: 'mines/brink-3', per: 170, thick: (a) => brink(a, 0.1, 1.5) * (1 - 0.7 * ramp(0.4, 1.5, a.water)), size: [0.7, 1.5], apart: 0.5, height: 0.2, ...EDGE, shadow: false },
];
/** Cliff bottom. */
const chasm = (a: Around): number => (a.pit && !a.deck && a.water < -1.5 ? 1 : 0);

const scatter: ScatterLook[] = [
  // path paved with light slabs, dark ones lie in patches on the floor
  { model: ['mines/flags-0', 'mines/flags-1'], per: 75, thick: (a) => (a.deck || a.pit || a.water < 0.4 || a.road > 0.8 ? 0 : 1), size: [0.75, 1.1], apart: 1.05, height: 0.2, tint: 0.14 },
  { model: 'mines/flags-2', per: 14, thick: (a) => (dry(a) && a.road > 2 && a.wall > 0.8 && a.outside <= 0 ? isle(a, 4.6, 71, 0.45) : 0), size: [0.8, 1.35], apart: 2.3, height: 0.2, tint: 0.2 },
  ...ledge,
  // big druses glow from the bottom: you see it's empty and deep below
  { model: 'mines/crystal-lit', per: 5, thick: chasm, size: [0.9, 1.7], apart: 3.2, height: 2, lamp: { every: 5, at: [0, 2, 0.6], color: '#7a6cff', power: 26, range: 9, warm: 0.8 } },
  { model: ['mines/spire-0', 'mines/spire-1'], per: 7, thick: (a) => deep(a) * (a.patch < 0.75 ? 1 : 0.4), size: [0.8, 1.2], tint: 0.12, apart: 2.4, ...SPIRE },
  { model: 'mines/spire-2', per: 4, thick: (a) => deep(a) * ramp(0.3, 0.7, a.patch), size: [0.75, 1.1], tint: 0.12, apart: 2, ...SPIRE },
  { model: ['mines/block-0', 'mines/block-1'], per: 14, thick: (a) => Math.max(rim(a) * (0.3 + a.patch), 0.4 * lip(a) * isle(a, 3, 61, 0.55)), size: [0.4, 0.95], apart: 1, height: 0.9, shadow: true, sink: 0.12, tint: 0.14 },
  { model: ['mines/stalagmite-0', 'mines/stalagmite-1'], per: 20, thick: (a) => Math.max(rim(a, 1.3), lip(a) * 0.5) * isle(a, 2.4, 62, 0.45), size: [0.65, 1.15], apart: 0.9, height: 1.4, shadow: true, tint: 0.12 },
  // druses: tight families by walls, one color and lamp per family; not scattered on the floor, or they'd look like loot
  { model: 'mines/crystal-0', per: 42, thick: (a) => family(a, 63, 0.64), size: [0.6, 1.75], apart: 0.62, height: 1.2, shadow: true, lean: 0.3, lamp: gleam(9, '#9a7cff', 0.9) },
  { model: 'mines/crystal-1', per: 42, thick: (a) => Math.max(family(a, 64, 0.68), 0.6 * lip(a) * isle(a, 3.4, 64, 0.68)), size: [0.6, 1.7], apart: 0.6, height: 1, shadow: true, lean: 0.3, lamp: gleam(9, '#4fc4ff', 0.8) },
  { model: 'mines/crystal-2', per: 36, thick: (a) => family(a, 65, 0.72), size: [0.7, 1.8], apart: 0.55, height: 0.8, lean: 0.3, lamp: gleam(9, '#ff7ac8', 0.6) },
  { model: ['mines/lichen-0', 'mines/lichen-1'], per: 150, grass: true, thick: (a) => (dry(a) && a.road > 1 ? edges(a) * 0.5 : 0) * isle(a, 2.6, 66, 0.4) + 0.7 * lip(a) * isle(a, 2, 67, 0.5), size: [0.8, 1.5], height: 0.3, tint: 0.2 },
  { model: ['mines/palecap-0', 'mines/palecap-1'], per: 34, thick: (a) => Math.max(rim(a, 2), calm(a) * 0.4, lip(a)) * isle(a, 2.2, 68, 0.6), size: [0.9, 1.7], apart: 0.45, height: 0.6 },
  { model: ['mines/chips-0', 'mines/chips-1'], per: 75, thick: (a) => (dry(a) ? Math.max(rim(a, 2.4) * (1 - 0.9 * ramp(0.8, 2, a.outside)), 0.45 * ramp(0.7, 0.95, a.road) * (1 - ramp(1.1, 1.8, a.road)), calm(a) * 0.3 * a.patch) : 0), size: [0.8, 1.6], height: 0.15, tint: 0.14 },
  // traces of work: by walls and beyond the road, clear where fighting
  { model: ['mines/litter-0', 'mines/litter-1', 'mines/litter-2'], per: 13, thick: (a) => work(a) * (0.35 + 0.65 * isle(a, 3.2, 69, 0.45)), size: [0.8, 1.2], apart: 1.9, height: 0.5, shadow: true, tint: 0.14 },
  { model: ['mines/helmet', 'mines/picks'], per: 3.2, thick: work, size: [0.95, 1.2], apart: 3, height: 1 },
  { model: 'mines/seam', per: 3.6, thick: (a) => (dry(a) && a.road > 1.6 && a.wall > 1.1 && a.outside <= 0 ? ramp(1.5, 3, a.busy) * isle(a, 5, 70, 0.5) : 0), size: [0.9, 1.5], apart: 4.5, height: 0.3, lamp: { every: 6, at: [0, 0.45, 0], color: '#7a5cff', power: 5, range: 4, warm: 0.5 } },
];

const still = (model: string | readonly string[], tall?: number): ThingLook => ({ model, still: true, tall });
const warm = (at: readonly [number, number, number], power = 13, range = 7.5): LampLook => ({ at, color: '#ffa552', power, range, flicker: 0.08 });
const gem = (color: string, y: number, power: number, range = 7): LampLook => ({ at: [0, y, 0.7], color, power, range, prism: true });
const since = (t: Thing, f: Frame, time: number): number => Math.min(1, Math.max(0, (f.time - t.since) / time));
/** A lit crystal shivers and breathes a little. */
const ring = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since; if (t.state === 'idle') return; const e = Math.exp(-3.2 * s); out.scale = 1 + 0.07 * e * Math.cos(s * 30) + 0.012 * Math.sin(f.clock * 3 + t.id); out.flash = 0.8 * Math.exp(-6 * s); if (t.state === 'wrong') out.roll = 0.09 * e * Math.sin(s * 42); };
const shake = (out: Pose3, t: Thing, f: Frame): void => { if (t.state !== 'hot' && t.state !== 'run') return; out.roll = 0.025 * Math.sin(f.clock * 41); out.pitch = 0.02 * Math.sin(f.clock * 53); out.y = 0.012 * Math.abs(Math.sin(f.clock * 37)); };
const heave = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since, k = t.state === 'hot' ? 1 : 0; out.scale = 1 - 0.7 * Math.exp(-7 * s) * (t.state === 'idle' ? 1 : 0) + 0.05 * k * Math.sin(f.clock * 33); out.y = 0.05 * k * Math.abs(Math.sin(f.clock * 27)); };
const swing = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since; out.roll = 0.02 * Math.sin(f.clock * 1.3 + t.id) + (t.state !== 'idle' && s < 5 ? 0.6 * Math.exp(-0.8 * s) * Math.sin(s * 5.6) : 0); };
const arm = (out: Pose3, t: Thing, f: Frame): void => { const k = since(t, f, 0.25); out.roll = 0.55 * (t.state === 'idle' ? (t.since > 0 ? 2 * k - 1 : 1) : 1 - 2 * k); };
const points = (out: Pose3, t: Thing, f: Frame): void => { const k = since(t, f, 0.25); out.yaw = 0.13 * (t.state === 'idle' ? (t.since > 0 ? 1 - k : 0) : k); };
const reel = (out: Pose3, t: Thing, f: Frame): void => { out.pitch = t.state === 'turn' ? (f.time - t.since) * 3.2 : 0.4; };
/** Canary hops on its perch and turns its head. */
const hop = (out: Pose3, t: Thing, f: Frame): void => { const c = f.clock * 0.9 + t.id * 1.7, k = c - Math.floor(c), n = Math.floor(c); out.y = k < 0.18 ? 0.05 * Math.sin((k / 0.18) * Math.PI) : 0; out.yaw = 1.3 * Math.sin(n * 2.7); out.pitch = 0.12 * Math.max(0, Math.sin(f.clock * 7 + t.id)) * (n % 3 ? 0 : 1); };
/** Spark's cage settles to the floor. */
const settle = (out: Pose3, t: Thing, f: Frame): void => { if (t.state !== 'open') { const q = t.data.k ?? 0; out.roll = 0.01 * Math.sin(f.clock * 1.9) + 0.03 * q * Math.sin(f.clock * 27); out.y = 0.1 * q; return; } const k = since(t, f, 0.7); out.y = -0.1 * k * k; out.roll = 0.05 * Math.sin(k * Math.PI * 3) * (1 - k); };
const NOTES = ['#9a6cff', '#4fc4ff', '#ff72c4', '#ffb648'] as const;
const singer = (k: number): ThingLook => { const a = `mines/singer-${k}`, l = gem(NOTES[k], 1.3, 15, 7); return { parts: [{ model: a, states: ['idle', 'wrong'], move: ring }, { model: `${a}-lit`, states: ['lit', 'open'], move: ring }], lamp: { idle: { ...l, power: 2.5, range: 3.5, prism: false }, lit: l, open: l } }; };
/** Lantern on the nose: a moving cart shows from far in the dark. */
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
  // raft: what test chunks call the cage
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
