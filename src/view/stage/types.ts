// Contract: how content gets on screen. A folder exports `look: ViewContent`, shared list in content.ts, examples in docs/VIEW.md.
// Key names are `def` from sim: foe, prop, zone, platform, wall, projectile. The scene finds the entry, loads the model, places and removes it.
import type { Actor, DeepReadonly, Shot, World5 } from '../../core/types.ts';
import type { MobKind } from '../anim/clips.ts';
import type { Book, Fx } from '../fx/index.ts';
import type { Ink } from '../fx/inks.ts';
import type { View } from '../render/index.ts';
import type { Bone, Model } from '../render/model.ts';

export type Place = World5 | 'camp' | 'abyss';
export type V3 = readonly [number, number, number];

/**
 * Model name without extension: 'mobs/common/rustle' is public/models/mobs/common/rustle.bin.
 * List: variants, each item has its own, always the same.
 */
export type ModelName = string | readonly string[];

/**
 * Any section key can be refined by place: 'chest@swamp' beats 'chest'. So one kind looks its own way in each world:
 *   mobs: { rustle: base, 'rustle@swamp': { ...base, model: 'mobs/common/rustle-swamp' } }
 * A key ending in an asterisk fits all names with that prefix: 'camp.*'. An exact name wins.
 */
export type Looks<T> = Readonly<Record<string, T>>;

export interface ViewContent {
  /** Foes, guardians, bosses, decoy: by actor.def. */
  mobs?: Looks<MobLook>;
  /** sim props: chest, campfire, lever, trunk, beacon. By prop.def. */
  props?: Looks<ThingLook>;
  /** Wall structures and doors: by wall.def ('camp.forge', 'secret.crack', 'gate'). */
  walls?: Looks<ThingLook>;
  /** Rafts, cages, trams: by platform.def. */
  platforms?: Looks<ThingLook>;
  /** What stands in a zone: bush, smoke, cap. Effects draw the ground picture (fx, zones section). */
  zones?: Looks<ThingLook>;
  /** Look without action: first tag of a `decor` place ('logs', 'bench'). */
  decor?: Looks<ThingLook>;
  /** Townsfolk: first tag of an `npc` place and `rescue` prop (by level: 'zahar'). */
  people?: Looks<ThingLook>;
  /** What lies on the ground: 'embers', 'spark', 'note', 'lens', 'item', 'item.legendary', 'artifact.<id>'. */
  drops?: Looks<ThingLook>;
  /** Ground, walls, plants, water of one place. */
  /** 'place' or 'place@key' on top of it: key is the level, in the Abyss the floor's former world. */
  places?: Partial<Record<Place | `${Place}@${string}`, PlaceLook>>;
  /** Weapons in hand: by family ('sword') or legendary ('last-lantern'). Legendaries without an entry take the family look. */
  weapons?: Looks<WeaponLook>;
  /** Armor: by set or legendary. */
  armor?: Looks<ArmorLook>;
  /** Projectiles: by shot.def. Without an entry effects draw the projectile (fx, shots section). */
  shots?: Looks<ShotLook>;
  /** What's in the left hand during a gesture: 'potion' or artifact id. Grip as for weapons, see MODELS. */
  held?: Looks<string>;
  /** Own effects: language in src/view/fx/look.ts, play themselves by event names. */
  fx?: readonly Book[];
  /**
   * Event sound: name as for the effect, value is a sound from src/audio.
   *   'windup.<attack>', 'touch.<attack>', 'voice.<foe>', 'kill.<foe>', 'hit.<foe>' (material: 'bark' etc.), 'step.<foe>',
   *   'prop.<def>.<state>', 'cue.<id>', 'shot.<projectile>', 'end.<projectile>', 'artifact.<id>', 'phase.<boss>', 'platform.<def>'.
   */
  sounds?: Readonly<Record<string, string>>;
}

// ───────────── Common

/** Item lamp. Without color warm. cold and warm: strength share before and after the beacon (default 1 and 1). */
export interface LampLook { at?: V3; color?: string; power?: number; range?: number; under?: number; cold?: number; warm?: number; flicker?: number; prism?: boolean }

/** Offset of item or its part this frame. The scene zeroes it before each call; axes and rotations of the model itself, rad. */
export interface Pose3 { x: number; y: number; z: number; /** pitch forward */ pitch: number; /** yaw */ yaw: number; /** roll */ roll: number; scale: number; /** White flash 0…1. */ flash: number; /** Model color multiplier, 1 changes nothing. */ tint: number; visible: boolean }

/** Frame: shared clock and world. */
export interface Frame {
  /** World time between ticks, s: since and until are measured by it. */
  time: number;
  /** Picture time: breathing, swaying. Stops on pause. */
  clock: number;
  dt: number;
  /** Real seconds of the frame: keep going when a hit froze the picture (dt 0). */
  real: number;
  /** 0 cold … 1 warm. */
  warm: number;
  wind: number;
  /** Where the hero is, as drawn. */
  hero: { readonly x: number; readonly z: number };
}

// ───────────── Things

/** Thing for a look: prop, wall, platform, zone, decoration, townsperson alike. What it lacks in sim is 0 or ''. */
export interface Thing {
  readonly id: number; readonly def: string;
  /** Place this frame, smoothed between ticks. face in sim angles. */
  readonly x: number; readonly z: number; readonly face: number;
  /** Radius of prop and zone; length and thickness of wall; platform sides. */
  readonly r: number; readonly w: number; readonly d: number;
  readonly state: string;
  /** When it entered this state and when it leaves. */
  readonly since: number; readonly until: number;
  readonly hp: number; readonly uses: number; readonly light: number; readonly moving: boolean;
  /** Last cue signal without a creature (actor 0) at this place: name after the dot ('rustle' in forest.rustle) and when it came. */
  readonly cue: string; readonly cueAt: number;
  readonly data: Readonly<Record<string, number>>;
  /** Place tags: 'w=4', 'cinder'. */
  readonly tags: readonly string[];
}

export interface PartLook {
  /** See-through item, ribs and posts: doesn't hide the hero and doesn't become transparent. */
  airy?: boolean;
  model: ModelName;
  /** Part axis in the model: move spins it around it. */
  at?: V3;
  /** Only in these states. None: always. */
  states?: readonly string[];
  /** Pose this frame. None: stands. */
  move?: (out: Pose3, t: Thing, f: Frame) => void;
}

export interface ThingLook extends Partial<PartLook> {
  /** Movable and swappable parts: lid, lever, flame. */
  parts?: readonly PartLook[];
  /** Model offset and rotation relative to the place, rad. */
  offset?: V3; turn?: number; scale?: number;
  /** Always faces the camera however the map chunk lies: turn is counted from south. */
  south?: boolean;
  /** Stretch the model: 'width' along wall length (model size is size), 'radius' by zone or prop radius. */
  fit?: 'width' | 'radius'; size?: number;
  /** Never changes or moves: merged with environment, almost free. */
  still?: boolean;
  /** Hangs on a rope or stands in a gap: kept at edge level, not bottom. */
  aloft?: boolean;
  /** Tall structure: merge even if sim may remove it. Everything above a meter becomes transparent before the hero by itself, per model silhouette. */
  tall?: number;
  /** By state: down to what fraction it pales when covering someone (usually 0.25). The threat must remain visible. */
  pale?: Readonly<Record<string, number>>;
  /** Lamp: always or by state. A prop with light > 0 gets a lamp automatically. */
  lamp?: LampLook | Readonly<Record<string, LampLook>>;
  /** Boned model: motions modeled on src/view/anim/rustle.ts. Motion name is the thing's state, else idle. run isn't needed: substitute idle. */
  kind?: (bones: readonly Bone[]) => MobKind;
  /** Which motion to play if the "by state" rule doesn't fit. null: idle. */
  act?: (t: Thing, f: Frame) => string | null;
  /** Fully own item. List models not in model and parts in uses. */
  make?: (kit: Kit, t: Thing) => Own<Thing>;
  uses?: readonly string[];
}

// ───────────── Foes

export type Foe = DeepReadonly<Actor>;
/**
 * Look motions (clips) are recognized by name. Required: idle, run, death and attacks ('rustle.bite').
 * Optional, the scene manages without: sleep (looped, ai.state 'sleep'), spawn (appearance), stun (looped, stunned and frozen),
 * air (looped, layer 'air'), dig (goes underground), out (surfaces).
 * sim signal cue 'bushling.rustle' with the foe's actor plays motion 'rustle' (name after the dot) for value seconds, at value 0 — 0.6 s. A hit beats a signal.
 */
export interface MobLook {
  model: string;
  /** Skeleton and motions: (bones) => mobKind(skeleton(bones), CLIPS, { stride, paws }). Built once per level. */
  kind?: (bones: readonly Bone[]) => MobKind;
  scale?: number;
  /** Height for health bar and view shadow, m. None: by weight. */
  tall?: number;
  /** Hovers at this height; in a jump (layer 'air') air is added to it. */
  fly?: number; air?: number;
  /** Seconds lying after death while death plays. Default 0.7. */
  death?: number;
  /** Elite model with a pattern. Scale ×1.25, the scene adds trait color and outline anyway. */
  elite?: string;
  /** Boneless things on the foe: shield, candle, cocoon. bone: bone it follows. */
  parts?: readonly MobPart[];
  lamp?: LampLook;
  /** Underground: 'hide' (default) not visible, 'show' drawn anyway. */
  under?: 'hide' | 'show';
  /** Fully own foe: bosses of pieces, swarm, mannequin. List models beyond model in uses. */
  make?: (kit: Kit, a: Foe) => Own<Foe>;
  uses?: readonly string[];
}
export interface MobPart {
  model: string; bone?: string; at?: V3; when?: (a: Foe, f: Frame) => boolean;
  /** Flies on its own, separate from the body: thrown boulder. it already stands at the foe's place, at is the foe, height is ground height. */
  move?: (it: Copy['actor'], a: Foe, at: { readonly x: number; readonly z: number }, height: Kit['height']) => void;
}

/** Own item or own foe. The scene calls update every frame, free on leaving. */
export interface Own<T> {
  /** x, y, z, turn: model place and rotation this frame (turn already in model axes). */
  update(it: T, at: { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; /** Hit flash 0…1, foes only: in actor.flash. */ readonly flash?: number }, f: Frame): void;
  /** Foe was hit: push direction and strength 0…1. */
  flinch?(dx: number, dz: number, force: number): void;
  /** sim signal (cue) with this creature: name after the dot and seconds. */
  cue?(name: string, time: number): void;
  /** Foe died: the scene calls update this many more seconds. */
  death?: number;
  free(): void;
}
/** What the scene gives its functions. Take crowds (addCrowd) via crowd: shared per model and removed automatically. */
export interface Kit {
  readonly view: View; readonly fx: Fx; readonly place: Place;
  /** Model already loaded for the level. */
  model(name: string): Model;
  /** Model copy: kind 'mob' with bones, 'prop' without. The returned free() puts it into stock. */
  copy(name: string, kind: 'mob' | 'prop'): Copy;
  height(x: number, z: number): number;
}
export interface Copy { readonly crowd: ReturnType<View['addCrowd']>; readonly actor: ReturnType<ReturnType<View['addCrowd']>['add']>; readonly bones: ReturnType<View['addCrowd']>['bones']; free(): void }

// ───────────── Place

/** Ground point and what's around. Distances in meters, far is 99. */
export interface Around {
  readonly x: number; readonly z: number;
  /** To the nearest wall; inside a wall below 0. */
  readonly wall: number;
  /** To water, ice, lava and chasm; inside below 0. */
  readonly water: number;
  readonly road: number;
  /** To the nearest foe, boss, chest or campfire spot: where people fight and walk. */
  readonly busy: number;
  /** Beyond the map edge: how many meters, inside 0. */
  readonly outside: number;
  /** Bridge deck or log: nothing grows here. */
  readonly deck: boolean;
  /** The nearest "water" is actually a chasm or lava. */
  readonly pit: boolean;
  /** Smooth noise 0…1, neighbors alike: used to form patches. */
  readonly patch: number;
}
/** Scatter: grass, mushrooms, trees, stones. One call per model. */
export interface ScatterLook {
  model: ModelName;
  /** Items per 100 m² where thick is 1. */
  per: number;
  /** Density 0…1 at a point. "Sparser near fights, denser at edges" is edges(a). */
  thick: (a: Around) => number;
  /** Model level, one for the whole scatter: independent of distance, or the look would change in view. Usually 0, most detailed. On Low the next one. */
  step?: number;
  size?: readonly [number, number];
  /** Height with margin, m. */
  height?: number;
  /** No closer than this to each other, m. */
  apart?: number;
  /** Lies on water, not the bottom: lily pads. */
  float?: boolean;
  /** Light at copies: glow on grass around. Lamps no closer than every to each other, m. */
  lamp?: LampLook & { every: number };
  /** Grass: obeys grass distance from quality. */
  grass?: boolean;
  shadow?: boolean;
  /** Random tilt, rad; color variance 0…1; sink into ground, m. */
  lean?: number; tint?: number; sink?: number;
}
/** Wall piece. Model X axis along the wall, middle at zero. */
export interface WallPiece { model: string; /** length along wall, thickness, height, m */ long: number; deep: number; high: number; weight?: number; /** Gap at wall ends so a slanted one doesn't stick out. */ inset?: number }
export interface PlaceLook {
  ground?: {
    /** Bump amplitude, m (default 0.05). Ground is flat by road and water. */
    bumps?: number;
    /** Road width, m (default 2). 0: no road. */
    road?: number;
    /** Chasm depth inside a chunk, m (default 7). Shallower: the bottom is visible from above. */
    pit?: number;
    /** Ragged chasm edge: edge recedes inward at most this many meters, snow rim outside. On the map and in walking the chasm is as before. */
    ragged?: number;
    /** Ground beyond the map edge and chasms drop this many meters. way: path fraction 0…1 at the nearby chunk. The walked floor stays. */
    fall?: (way: number) => number;
    /** Top arena is round: beyond this radius from the boss spot the ground drops exactly along an arc, m. Walls around it get no face, the arena look draws it. */
    round?: number;
    /** Darken ground: 0 dark, 1 open. Ground colors and paint are in Mood.soil (src/view/world/moods.ts). */
    shade?: (a: Around) => number;
  };
  /** Normal and low walls. A wall thicker than the model is covered in several rows. A round wall (column) takes post. */
  walls?: { high: readonly WallPiece[]; low?: readonly WallPiece[]; post?: readonly WallPiece[]; /** Wall at a cliff (ground.fall): parapet above and face below, model top at zero, face to +Z, stacked in tiers to the bottom. */ edge?: readonly WallPiece[]; face?: readonly WallPiece[]; /** Walls don't block the view: make the bottom transparent. */ blocks?: boolean };
  scatter?: readonly ScatterLook[];
  /** Only in a 'place@key' entry: scatter beyond the usual. */
  more?: readonly ScatterLook[];
  /** No scatter around the boss spot, m: the 'arena.<boss>' look lies there. */
  bare?: number;
  /** Ground over water and chasm. long along the bridge, deep across. */
  bridge?: WallPiece;
  /** Rails, planks over the rail rectangle. */
  rail?: WallPiece;
  /** Models this place needs beyond those listed. */
  uses?: readonly string[];
}

// ───────────── Hero items

export interface WeaponLook {
  /** Model in right hand. null for the bow: it is wholly in offhand. */
  model: string | null;
  /** Second dagger, second glove, bow. */
  offhand?: string;
  /** Stance and hit family from src/view/hero/holds.ts if it differs from the key. */
  family?: string;
  /** Projectile the item itself becomes: while airborne the hand is empty. */
  away?: string;
  /** Trail behind the blade: two points in item axes and paint. */
  trail?: { from: V3; to: V3; ink: Ink };
  /** Glows: lamp at an item point. */
  lamp?: LampLook;
}
export interface ArmorLook { /** Replaces hero/body. */ model: string; /** Replaces hero/head. */ head?: string }
export interface ShotLook {
  model: string;
  scale?: number;
  /** Flight height, m (default 1.05). The arc's apex is computed. */
  y?: number;
  /** Turns per second around: 'roll' own axis, 'flat' vertical (disc), 'tumble' somersault. None: flies nose (+Z) first. */
  spin?: { how: 'roll' | 'flat' | 'tumble'; speed: number };
  /** Fully own look. */
  make?: (kit: Kit, s: DeepReadonly<Shot>) => Own<DeepReadonly<Shot>>;
  uses?: readonly string[];
}

/** "Sparser near fights, denser at edges": 0.15 mid-glade, 1 at walls and past the edge, empty on road, in water and inside rocks. */
export const edges = (a: Around): number => {
  // deeper than half a meter in rock no grass shows
  if (a.road < 1.1 || a.water < 0.25 || a.wall < -0.5) return 0;
  const near = Math.max(0, 1 - Math.max(0, a.wall - 0.4) / 5), calm = Math.min(1, Math.max(0, (a.busy - 1.2) / 5));
  return Math.min(1, 0.15 + 0.85 * Math.max(near, a.outside > 0 ? 1 : 0)) * (0.35 + 0.65 * calm) * (0.35 + 1.1 * a.patch);
};
