// Dusk Forest: what walls are built of, what grows on the ground, how map tags look.
import { edges, type Around, type Frame, type Pose3, type ScatterLook, type Thing, type ThingLook, type ViewContent } from '../../stage/types.ts';
import { noise } from '../../stage/plan.ts';
import { book, sounds } from './fx.ts';
import { ends, fire, flicker } from './shared.ts';

const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Forest stands in wall depth and past the map edge, no closer than the road strip. */
const deep = (a: Around): number => (a.water < 0.5 || a.road < 1.9 ? 0 : a.outside > 0.3 ? (a.outside < 20 ? 1 : 0.5) : a.wall < -0.35 ? 0.9 : 0);
/** Deep in the thicket crowns cover the ground: no one there needs undergrowth. */
const dark = (a: Around): number => 1 - 0.85 * ramp(3, 6, a.outside);
/** Forest edge: a strip by walls still walkable. */
const rim = (a: Around): number => (a.water < 0.4 || a.road < 1.2 || a.deck ? 0 : a.outside > 0 ? 0.8 * dark(a) : 1 - ramp(0.1, 1.5, a.wall));
const road = (a: Around): number => (a.water < 0.35 ? 0 : 1 - ramp(0.7, 0.95, a.road));
/** Shore outside water. */
const shore = (a: Around): number => (a.water < 0.05 || a.deck ? 0 : 1 - ramp(0.5, 1.4, a.water));

const TREE = { step: 1, height: 5.5, shadow: true, sink: 0.05, apart: 1.55 } as const, SMALL = { step: 1, height: 0.4 } as const;
/** Grass blades: thick by walls, patches in the glade, thinner where fights happen. */
const lawn = (a: Around): number => (a.road < 0.95 || a.water < 0.15 || a.deck ? 0 : Math.max(edges(a), ramp(0.95, 1.8, a.road) * (0.2 + 0.7 * ramp(0.4, 0.72, a.patch))));
/** Islands: noise 0…1 with patch size about step m, each kind has its own. Above edge a patch, below empty. */
const isle = (a: Around, step: number, seed: number, edge: number): number => ramp(edge, edge + 0.09, noise(a.x / step, a.z / step, seed));
/** Glade off the road and fight center. */
const calm = (a: Around): number => (a.road < 1.15 || a.water < 0.3 || a.deck ? 0 : ramp(0.8, 2.6, a.busy));
const bank = (a: Around): number => (a.water < 0.03 || a.deck || a.pit || a.road < 0.8 ? 0 : 1 - ramp(0.55, 1.1, a.water));
/** Under trees and by stones. */
const nook = (a: Around): number => (a.water < 0.4 || a.road < 1.3 || a.deck ? 0 : a.outside > 0 ? 0.6 * dark(a) : 1 - ramp(0.2, 1.3, a.wall));
/** Mushrooms of hollow 1-2: soft side light so caps don't burn white. */
const FAMILY = { size: [1.05, 1.8], apart: 1.3, height: 1.1, shadow: true, tint: 0.1 } as const;
const halo = (color: string): NonNullable<ScatterLook['lamp']> => ({ every: 5, at: [0, 0.6, 1.1], color, power: 8, range: 6, warm: 0 });
/** Flowers invisible in a storm. */
const BLOOM = ['forest/flower-0,forest/bells-0', 'forest/flower-1', 'forest/flower-2', 'forest/clover'];
const scatter: ScatterLook[] = [
  { model: ['forest/fir-tall', 'forest/fir-wide'], per: 16, thick: (a) => deep(a) * (a.patch < 0.86 ? 1 : 0.25), size: [0.8, 1.25], tint: 0.14, lean: 0.03, ...TREE },
  { model: ['forest/birch', 'forest/aspen'], per: 5, thick: (a) => deep(a) * ramp(0.55, 0.9, a.patch), size: [0.85, 1.15], ...TREE },
  { model: 'forest/fir-small', per: 9, thick: (a) => (a.outside > 0 || a.wall < 0.05 ? deep(a) : 0) + (a.wall < 0 && a.wall > -0.6 && a.road > 1.9 && a.water > 0.5 ? 0.5 : 0), size: [0.55, 1], ...TREE, apart: 1.2 },
  { model: 'forest/dead-0', per: 0.9, thick: deep, size: [0.8, 1.1], ...TREE, step: 0 },
  { model: 'forest/bush-0', step: 1, per: 10, thick: (a) => (a.wall < 0.15 || a.outside > 0 ? rim(a) * (0.3 + a.patch) : 0), size: [0.4, 0.8], apart: 1, height: 1.3, shadow: true, tint: 0.15 },
  { model: ['forest/rock-0', 'forest/rock-1'], per: 12, thick: (a) => Math.max(rim(a) * 0.7, shore(a) * 0.5), size: [0.14, 0.42], apart: 0.6, height: 0.8, sink: 0.12 },
  { model: ['forest/grass-0', 'forest/grass-1', 'forest/grass-2'], per: 1250, grass: true, thick: lawn, size: [0.85, 1.6], step: 1, height: 0.5, lean: 0.12, tint: 0.16 },
  // tall islands and sedge by water
  { model: ['forest/grass-1', 'forest/grass-2'], per: 900, grass: true, thick: (a) => Math.max(calm(a) * isle(a, 2.1, 21, 0.62), bank(a) * isle(a, 1.7, 22, 0.42) * 0.8), size: [1.5, 2.3], step: 1, height: 0.6, lean: 0.14, tint: 0.2 },
  { model: 'forest/fern-0', per: 95, thick: (a) => Math.max(rim(a) * (0.12 + 0.35 * a.patch), 0.8 * Math.max(nook(a), calm(a) * 0.55) * isle(a, 2.6, 23, 0.66)), size: [0.65, 1.2], apart: 0.42, tint: 0.14, ...SMALL, height: 0.6 },
  // flowers in clumps, each pair has its own spots
  { model: ['forest/flower-0', 'forest/bells-0'], per: 330, thick: (a) => calm(a) * isle(a, 1.8, 24, 0.7), size: [0.8, 1.35], ...SMALL },
  { model: 'forest/flower-1', per: 330, thick: (a) => calm(a) * isle(a, 1.7, 25, 0.72), size: [0.8, 1.35], ...SMALL },
  { model: 'forest/flower-2', per: 300, thick: (a) => calm(a) * isle(a, 1.6, 26, 0.74), size: [0.8, 1.35], ...SMALL },
  { model: 'forest/clover', per: 90, thick: (a) => lawn(a) * (1 - 0.5 * a.patch), size: [0.8, 1.4], ...SMALL },
  { model: 'forest/berry', per: 9, thick: (a) => rim(a) * a.patch, size: [0.8, 1.2], ...SMALL },
  { model: 'forest/shroom-0', per: 60, thick: (a) => Math.max(rim(a) * 0.3, nook(a) * isle(a, 1.5, 27, 0.62)), size: [0.9, 1.7], ...SMALL },
  // turquoise families by walls and under trees: a big one with small ones around
  { model: ['forest/mush-0', 'forest/mush-1'], per: 26, thick: (a) => nook(a) * isle(a, 2.9, 28, 0.59), size: [0.55, 1.25], apart: 0.75, height: 0.9, lamp: { every: 6, at: [0, 0.75, 0.35], color: '#38d6c8', power: 7, range: 4.5, warm: 0 } },
  { model: 'forest/mush-0', step: 1, per: 190, thick: (a) => nook(a) * isle(a, 2.9, 28, 0.55), size: [0.14, 0.34], apart: 0.22, height: 0.6 },
  { model: ['forest/root-0', 'forest/log'], per: 5, thick: (a) => (a.wall < 0.35 || a.outside > 0 ? rim(a) : 0), size: [0.75, 1.1], apart: 1.4, height: 0.6, shadow: true },
  { model: ['forest/paver-0', 'forest/paver-1'], per: 190, thick: road, size: [0.2, 0.34], apart: 0.56, height: 0.3, tint: 0.1, lean: 0.03 },
  { model: 'forest/pebbles-0', per: 85, thick: (a) => Math.max(shore(a), a.water < 0.3 || a.deck ? 0 : Math.max(0.5 * ramp(0.7, 0.95, a.road) * (1 - ramp(1.1, 1.7, a.road)), 0.3 * calm(a) * isle(a, 2.3, 29, 0.6), 0.4 * nook(a))), size: [0.7, 1.4], height: 0.2 },
  { model: 'forest/leaf', per: 150, thick: (a) => (a.water < 0.3 || a.deck ? 0 : 0.3 + 0.7 * rim(a)), size: [0.8, 1.5], height: 0.1, tint: 0.3 },
  { model: 'forest/reed-0', per: 420, thick: (a) => (a.pit || a.deck || a.road < 1.2 || a.water > 0.3 || a.water < -0.5 ? 0 : isle(a, 2.2, 30, 0.6)), size: [0.75, 1.15], ...SMALL, height: 1.3 },
  { model: 'forest/lily-1', per: 130, float: true, thick: (a) => (a.pit || a.water > -0.5 || a.water < -3 ? 0 : isle(a, 2.4, 31, 0.64)), size: [1, 1.9], apart: 0.5, height: 0.2 },
];

const still = (model: string | readonly string[], tall?: number): ThingLook => ({ model, still: true, tall });
/** Wind foliage: merging doesn't take it, hence copies. */
const green = (model: string, lamp?: ThingLook['lamp']): ThingLook => ({ model, lamp });
const rustle = (t: Thing, clock: number): number => 0.02 * Math.sin(clock * 1.7 + t.id) + 0.012 * Math.sin(clock * 5.3 + t.id * 2);
/** A bush with someone inside shudders in jerks. Eyes hide in the leaves until light falls on the bush. */
const tremble = (t: Thing, clock: number): number => (t.data.stir ? 0.035 * Math.sin(clock * 31 + t.id) * Math.max(0, Math.sin(clock * 2.3 + t.id)) : 0);
/** Bush sway and ambush shudder. */
export const shiver = (out: Pose3, t: Thing, f: Frame): void => { out.roll = rustle(t, f.clock) + tremble(t, f.clock); out.pitch = rustle(t, f.clock + 9) + tremble(t, f.clock + 3); };
export const peep = (out: Pose3, t: Thing, f: Frame): void => { const blink = (f.clock * 0.9 + t.id * 0.37) % 3.1; out.visible = !!t.data.eyes && blink > 0.16; out.scale = 0.8; out.x = 0.05 * Math.sin(f.clock * 0.8 + t.id); };
/** Cart: k 0 lies on its side, 1 stands on wheels. Overshoots slightly at the end. */
const heave = (out: Pose3, t: Thing, f: Frame): void => {
  const s = f.time - t.since, k = t.state === 'open' ? 1 : (t.data.k ?? 0) * 0.8, u = t.state === 'open' && s < 0.5 ? 0.8 + 0.2 * (s / 0.5) : k;
  out.pitch = 1.2 * (1 - u) + (t.state === 'open' && s < 1.4 ? 0.09 * Math.exp(-4 * s) * Math.sin(s * 13) : 0) + (k > 0 && k < 0.8 ? 0.012 * Math.sin(f.clock * 23) : 0);
  out.yaw = 0.06; out.roll = 0.05 * (1 - u); out.y = 0.78 - 0.15 * u; out.z = -0.2;
};
const cyan = (power: number, at: readonly [number, number, number]): NonNullable<ThingLook['lamp']> => ({ at, color: '#46d8e0', power, range: 5.5, warm: 0 });

export const look: ViewContent = {
  fx: [book], sounds,
  places: {
    forest: {
      ground: { bumps: 0.07, road: 2.2 },
      walls: {
        high: [{ model: 'forest/cliff-0', long: 2.2, deep: 1.75, high: 1.9 }, { model: 'forest/cliff-1', long: 2, deep: 1.75, high: 2.4 }, { model: 'forest/cliff-2', long: 2.3, deep: 1.75, high: 1.6 }],
        low: [{ model: 'forest/log-low-0', long: 2.1, deep: 0.85, high: 0.75 }, { model: 'forest/log-low-1', long: 2.1, deep: 0.85, high: 0.75 }],
        post: [{ model: 'forest/menhir-0', long: 2, deep: 2.2, high: 2.4 }, { model: 'forest/menhir-1', long: 2, deep: 2.2, high: 2.4 }],
      },
      scatter,
    },
    // mushroom hollow: glowing families in the glades too, turquoise and purple
    'forest@1-2': { scatter: scatter.filter((l) => !String(l.model).includes('mush')), more: [
      { ...FAMILY, model: 'forest/glowcap-0', per: 17, thick: (a) => Math.max(nook(a), 0.6 * calm(a)) * isle(a, 3.4, 32, 0.54), lamp: halo('#c050e0') },
      { ...FAMILY, model: 'forest/glowcap-1', per: 22, thick: (a) => Math.max(nook(a), 0.35 * calm(a)) * isle(a, 2.9, 28, 0.57), lamp: halo('#30b4e0') },
      { model: ['forest/shroom-0', 'forest/shroom-2'], per: 60, thick: (a) => calm(a) * isle(a, 2.4, 33, 0.58), size: [0.9, 1.8], ...SMALL },
    ] },
    // storm felled the old pine wood: snags with hanging tops, fallen firs, branches on the ground
    'forest@1-3': { ground: { bumps: 0.02 }, bare: 8.4, scatter: scatter.filter((l) => ![...BLOOM, 'forest/berry', 'forest/shroom-0'].includes(String(l.model))).map((l) => (String(l.model).includes('fir-tall') ? { ...l, per: 8 } : l)), more: [
      { model: ['forest/broken-0', 'forest/broken-1'], per: 15, thick: deep, size: [0.85, 1.2], tint: 0.12, ...TREE, apart: 2.6 },
      { model: 'forest/snag', per: 7, thick: (a) => (a.wall < 0.15 || a.outside > 0 ? rim(a) : 0), size: [0.8, 1.25], ...TREE, apart: 3.5, height: 2.4 },
      { model: 'forest/fallen', per: 2.6, thick: (a) => (a.outside > 0.5 && a.outside < 14 ? deep(a) : 0), size: [0.85, 1.2], tint: 0.1, ...TREE, apart: 4.5 },
      // rotwood by black water: shows the shore
      { model: 'swamp/rotwood-0', per: 60, thick: (a) => (a.deck || a.water < 0.25 || a.water > 1.6 || a.road < 1.4 || a.outside > 4 ? 0 : isle(a, 2.6, 33, 0.5)), size: [0.6, 1.1], apart: 2.2, height: 0.9, shadow: false, lamp: { every: 6, at: [0, 0.55, 0.4], color: '#8ae08a', power: 6, range: 4.5, warm: 0.1 } },
      { model: ['forest/log', 'forest/root-0'], per: 5, thick: (a) => nook(a) + 0.35 * calm(a), size: [0.6, 1], apart: 3, height: 0.6, shadow: true },
    ] },
  },
  props: {
    'beacon@forest': ends('forest').beacon,
    'stash@forest': { model: 'forest/stash' }, 'track@forest': { model: 'forest/tracks' }, 'target@forest': { model: 'forest/target' }, 'trunk@forest': { model: 'forest/trunk' },
    'crack@forest': { move(out) { out.visible = false; } },
    'thicket@forest': { parts: [-1, 1].map((s) => ({ model: 'forest/hedge', at: [s, 0, 0] as const, move(out, t, f) { const k = t.state === 'open' ? Math.min(1, (f.time - t.since) / 0.5) : 0; out.scale = 1 - 0.55 * k; out.x = s * 0.7 * k; out.roll = rustle(t, f.clock); } })) },
    // cap plays the hit: squashed and bounced back with overshoot
    'mushroom@forest': { model: 'forest/giant-stem', parts: [{ model: 'forest/giant-cap', move(out, t, f) { const s = f.time - t.since; if (t.state !== 'idle' && s < 0.9) { const k = Math.exp(-4 * s) * Math.sin(s * 17); out.y = -0.16 * k; out.scale = 1 + 0.07 * k; } out.roll = 0.015 * Math.sin(f.clock * 1.3 + t.id); } }], lamp: cyan(7, [0.3, 1.1, 0.9]) },
    'forest.lift': { model: 'forest/cart-load', parts: [{ model: 'forest/cart-body', move: heave }] },
    'forest.cocoon': { model: 'forest/cocoon', move(out, t, f) { const s = f.time - t.since; out.roll = 0.02 * Math.sin(f.clock * 2.1); if (t.state !== 'open') return; out.scale = 1 - 0.6 * Math.min(1, s / 0.3); out.visible = s < 0.3; }, lamp: { idle: { at: [0, 1.1, 0.5], color: '#8fb8ff', power: 4, range: 3.5, warm: 0 } } },
    'forest.firepit': { parts: [{ model: 'common/fire', at: [0, 0.14, 0], states: ['lit'], move: flicker }], lamp: { idle: fire([0, 0.5, 0.1], 5, 5), lit: fire([0, 0.9, 0.1], 18, 9) } },
    'watchfire@forest': { model: 'forest/watchfire', parts: [{ model: 'common/fire', at: [0, 1.2, 0], states: ['lit', 'open'], move: flicker }], lamp: { lit: fire([0, 1.9, 0], 20, 9.5), open: fire([0, 1.9, 0], 20, 9.5) } },
  },
  walls: {
    'forest.cart.base': {}, 'forest.thorns': { model: 'forest/thorns', fit: 'width', size: 4 },
    'gate@forest': { model: 'forest/gate', fit: 'width', size: 2 },
    'secret.crack@forest': { model: 'forest/crack', fit: 'width', size: 4 }, 'secret.lever@forest': { model: 'forest/trap-door', fit: 'width', size: 4 }, 'secret.lamp@forest': { model: 'forest/thorns', fit: 'width', size: 4 },
    'forest.cart': still('forest/cart', 1.7), 'forest.wagon': { ...still('forest/wagon', 2.8), lamp: { at: [1.9, 1.75, 0.4], color: '#ffa552', power: 10, range: 6.5, flicker: 0.08 } }, 'forest.hut': still('forest/hut', 4.3), 'forest.hut@forest@1-2': still('forest/hut-1', 4.3), 'forest.hut@forest@1-3': still('forest/hut-2', 4.3),
  },
  zones: {
    'bush@forest': { model: ['forest/bush-0', 'forest/bush-1', 'forest/bush-2'], fit: 'radius', size: 1.05, south: true, move: shiver, parts: [{ model: 'forest/eyes', at: [-0.05, 0.6, 0.86], move: peep }] },
    'spores@forest': { parts: [[-1.3, 0.5, 1], [0.9, 1.2, 0.8], [1.2, -0.9, 1.1], [-0.5, -1.4, 0.7]].map(([x, z, k], i) => ({ model: 'forest/mush-1', at: [x, 0, z] as const, move(out: Pose3, t: Thing, f: Frame) { out.yaw = i * 2; out.scale = k * (1 + (t.data.lit ? 0.07 * Math.sin(f.clock * 5 + i) : 0)); } })), lamp: cyan(8, [0, 0.9, 0]) },
  },
  decor: {
    'start@forest': ends('forest').start,
    // cut stump of a great tree: a pale circle amid the dark storm
    'arena.stump@forest': { model: 'forest/arena', scale: 2, lamp: { at: [0, 4.6, 0], color: '#a8e8d0', power: 34, range: 13 } },
    'forest.shrooms': green('forest/patch-shrooms', cyan(12, [0.2, 0.7, 0.4])), 'forest.ferns': green('forest/patch-ferns'), 'forest.flowers': green('forest/patch-flowers'), 'forest.reeds': green('forest/patch-reeds'), 'forest.lily': green('forest/patch-lily'),
    'forest.oak': green('forest/oak'), 'forest.web': green('forest/web', { at: [0, 1.1, 0.5], color: '#8fb8ff', power: 4, range: 3.5, warm: 0 }),
    'forest.roots': still('forest/roots'), 'forest.log': still('forest/log'), 'forest.log-bridge': still('forest/log-bridge'), 'forest.stump': still(['forest/stump-0', 'forest/stump-1']), 'forest.bridge': still('forest/bridge'), 'forest.stepstones': { parts: [-1.4, -0.45, 0.5, 1.45].map((z, i) => ({ model: 'forest/step', at: [i % 2 ? 0.28 : -0.25, 0.02, z] as const })) },
    'forest.oldlantern': { model: 'common/lamp-old', parts: [{ model: 'common/lamp-dark', at: [0.568, 2.166, 0.041] }] }, 'forest.deadfire': still('forest/deadfire'), 'forest.bedroll': still('forest/bedroll'), 'forest.signpost': still('common/sign'), 'forest.tent': still('forest/tent'), 'forest.bench': still('forest/bench'),
    'forest.gravestone': still('forest/gravestone'), 'forest.rubble': still('forest/rubble'), 'forest.arch': still('forest/arch', 3.6), 'forest.millstone': still('forest/millstone'), 'forest.runes': { ...still('forest/rubble'), lamp: cyan(4, [0, 0.8, 0]) }, 'forest.candles': { ...still('forest/candles'), lamp: fire([0, 0.6, 0], 6, 4) },
    'forest.woodpile': still('forest/woodpile'), 'forest.barrel': still('forest/barrel'), 'forest.crates': still('forest/crates'), 'forest.sacks': still('forest/sacks'), 'forest.wheel': still('forest/wheel'), 'forest.ruts': still('forest/ruts'), 'forest.bones': still('forest/bones'), 'forest.snags': still('forest/snag'), 'forest.fence': still(['forest/fence-0', 'forest/fence-1']), 'forest.fallen': green('forest/fallen'),
    'lesson.foe': {}, 'lesson.pair': {}, 'lesson.eyes': {},
  },
};
