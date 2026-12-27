import type { Shape } from './atlas.ts';
import type { Ink } from './inks.ts';

/**
 * Effect description language: data only. A new effect is an entry in a book (Book), no engine code changes needed.
 *
 *   export const gorn: Book = {
 *     effects: { 'legend.gorn': {
 *       puffs: [{ shape: 'flame', ink: 'fire', n: 18, size: [0.35, 0.1], life: [0.4, 0.8], speed: [2, 4], lift: 0.6, from: 0.5, upright: true }],
 *       marks: [{ shape: 'ring', ink: 'fire', size: [0.6, 1], life: 0.4, wide: true }],
 *       lamp: { ink: 'fire', power: 12, range: 5, life: 0.4 },
 *     } },
 *     zones: { 'legend.gorn': { kind: 'fire', every: [{ rate: 20, puff: {…} }] } },
 *   };
 *   fx.add(gorn);  fx.play('legend.gorn', x, z, { face, r: 2.5 });
 *
 * Played automatically:
 *   cue with the same id; 'hit.<tag>', 'kill.<kind>', 'blocked.<why>'; 'swing.<weapon>[.hit]', 'touch.<attack>[.hit]', 'windup.<attack>';
 *   'shot.<projectile>', 'end.<projectile>.<why>'; 'prop.<def>.<state>', 'wall.<def>[.off]'; 'artifact.<id>', 'potion.<id>', 'flash.<lens>';
 *   'phase.<boss>' and 'phase'; 'layer.under', 'layer.out', 'layer.air', 'layer.land' and the same with '.<def>'.
 * A foe without its own entry takes the shared one by attack kind: 'windup', 'strike.near', 'strike.line' and the trait 'windup.near | line | target | shot | cast'
 * (sector and circle around itself, strip, spot at the target, projectile, the rest). Own: trait 'windup.<attack>', effect 'touch.<attack>'.
 *
 * Where and how big:
 *   r: 'value'       spot radius comes from value of the cue event: emit('cue', { id: 'toad.quake', …, value: 6 }) and wide things grow to 6 m.
 *   aim              where beams and line go: 'hero' at the hero, 'actor' at the one whose id is in value, 'face' forward by r. From code: fx.play(…, { tx, tz }).
 *   puff.on          one-shot particles over a shape, not a point: 'line' along the line to the target, 'circle' and 'sector' over the area (r, arc, face), 'ring' along the edge.
 *                    With per: true the count n is per meter of line and edge or per square meter.
 *   mark.band        ring of constant thickness, m: for big waves. Without it thickness grows with size.
 *   lamp on a zone, projectile or item shines while they live; end on a zone plays when it ends or is cancelled.
 *   throws           lump in the foe's hands by attack id: grows during windup and falls at the action point at the moment of the hit.
 *   zone.priority    what to draw on top and lose last when there are more than 256 zones. Without it: foe warning 3, its puddle 2, own zone 1.
 *                    When equal, the one nearer the hero comes first.
 * A zone with from in the future is visible at once: outline from birth, without hitAt it fills up to from, with hitAt it waits empty until from. With data.x0, z0 a thrown thing flies to the spot.
 *
 * The world doesn't know the spot of the loot.upgrade and loot.transfer signals (0, 0), so they are silent on cue. The camp calls them itself: fx.play('loot.upgrade', forge.x, forge.z).
 * Lengths in meters, time in seconds, angles in radians.
 */
export type Range = readonly [number, number];
export type { Shape };

/** Puff of strokes. Computed by the GPU from birth to death: costs nothing after launch. */
export interface Puff {
  shape: Shape; ink: Ink;
  /** How many, before quality and "reduce motion". */
  n: number;
  /** Size at start and end of life. */
  size: Range; life: Range; speed?: Range;
  /** out: in all directions; along: along face; back: against; in: toward the center from distance from. */
  dir?: 'out' | 'along' | 'back' | 'in';
  /** Spread half-angle for along and back. */
  cone?: number;
  /** How much upward: 0 along the ground, 1 straight up. */
  lift?: number;
  drag?: number;
  /** Downward acceleration, m/s². Negative lifts. */
  fall?: number;
  /** Spawn radius and height. */
  from?: number; y?: Range;
  /** Turns per second; upright: no random tilt; stretch: elongate along flight. */
  spin?: number; upright?: boolean; stretch?: number;
  /** Multiply from, speed and size by the spot radius r. */
  wide?: boolean;
  delay?: number;
  /** Born not all at once but over this many seconds. */
  over?: number;
  /** stay: fly along with the owner; hero: at end of life they fly into the hero. */
  to?: 'stay' | 'hero';
  /** Shape they are born over. None: around the spot at distance from. */
  on?: 'line' | 'circle' | 'sector' | 'ring';
  /** n per meter or square meter of the on shape. */
  per?: boolean;
  /** Never thin out or evict: without it the meaning is lost. */
  key?: boolean;
}
/** Ground drawing: ring, scorch, cracks, circle of light. */
export interface Mark { shape: Shape; ink: Ink; size: Range; life: number; wide?: boolean; turn?: 'face' | 'any'; spin?: number; delay?: number; stay?: boolean; alpha?: number; /** Flash: weakens with "fewer flashes". */ flash?: boolean; /** Ring of this thickness, m; shape doesn't matter. */ band?: number }
/** Weapon stroke along an arc. Arc and length come from the spot (arc, r) if not set. */
export interface Slash { ink: Ink; r?: number; inner?: number; arc?: number; /** arc: arc; thrust: forward stab; chop: top to bottom. */ kind?: 'arc' | 'thrust' | 'chop'; dir?: 1 | -1; tilt?: number; y?: number; sweep: number; life: number; delay?: number; width?: number }
/** Beam from the spot to the target (tx, tz) or up by up. */
export interface Ray { style: RayStyle; ink: Ink; width: number; life: number; up?: number; delay?: number; /** Start and end height. */ y?: Range; flash?: boolean }
export type RayStyle = 'beam' | 'bolt' | 'thread' | 'pillar' | 'god' | 'rope' | 'tail';
/** Momentary lamp: the renderer lights the ground and figures with it. */
export interface Glow { ink: Ink; power: number; range: number; life: number; y?: number; delay?: number }

export interface Effect { r?: 'value'; aim?: 'hero' | 'actor' | 'face'; puffs?: readonly Puff[]; marks?: readonly Mark[]; slashes?: readonly Slash[]; rays?: readonly Ray[]; lamp?: Glow }

/** Continuous source: rate per second, on a zone with wide also per square meter. */
export interface Drip { rate: number; puff: Puff; perArea?: boolean }

/**
 * Zone on the ground. kind sets the drawing inside. danger: danger outline (color from the player's scheme), safe: help outline,
 * soft: no outline. Unset: a foreign one with damage is dangerous, own is safe.
 */
export interface ZoneLook { kind: ZoneKind; edge?: 'danger' | 'safe' | 'soft'; every?: readonly Drip[]; /** Moment of the hit. */ strike?: string; /** Ended or cancelled without a hit. */ end?: string; alpha?: number; /** Shines while the zone lives (life doesn't matter). The four nearest the hero burn. */ lamp?: Glow; hide?: boolean; priority?: number; /** Strips merge into one lane: shared outline, no seams. */ join?: boolean }
export type ZoneKind = 'warn' | 'fire' | 'poison' | 'cold' | 'light' | 'tar' | 'pull' | 'dark' | 'wind' | 'plain';

/** Projectile: head, tail, drops along the way. */
export interface ShotLook { ink: Ink; head?: Shape; size?: number; /** Tail length, m. */ tail?: number; width?: number; spin?: number; every?: readonly Drip[]; y?: number; /** Arc height of a thrown thing. */ arc?: number; /** Spot under a thrown thing, m. */ spot?: number; lamp?: Glow }
/** Status or trait on a body: drops and drawing while it lasts. */
export interface AuraLook { every?: readonly Drip[]; /** Strokes that hang around the body. */ orbit?: { shape: Shape; ink: Ink; n: number; size: number; y: number; r: number; speed: number; upright?: boolean }; mark?: { shape: Shape; ink: Ink; size: number; spin?: number; alpha?: number }; start?: string; /** Grows in front of the body toward the moment of the hit: projectile charge. Only for windup traits. */ charge?: { shape: Shape; ink: Ink; size: number; y: number; ahead: number } }
export interface PropLook { every?: readonly Drip[]; lamp?: Glow; mark?: { shape: Shape; ink: Ink; size: number; spin?: number; alpha?: number }; ray?: { style: RayStyle; ink: Ink; width: number; up: number } }

export interface Book {
  effects?: Record<string, Effect>;
  zones?: Record<string, ZoneLook>;
  shots?: Record<string, ShotLook>;
  /** By status id ('fire') or trait ('artifact.drum', 'elite.mirror'). A trait with data.until is visible until that time. */
  auras?: Record<string, AuraLook>;
  /** By attack id: lump in hands, at the moment of the hit it falls at the action point. */
  throws?: Record<string, ShotLook>;
  /** By 'def' or 'def.state'. */
  props?: Record<string, PropLook>;
  /** What the foe is made of: crumbs on hit. None: by world. */
  matter?: Record<string, Matter>;
}
export type Matter = 'bark' | 'slime' | 'stone' | 'ice' | 'rag' | 'metal';
