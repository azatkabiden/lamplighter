// Intro: four pictures on the snow of the pass. Beacons burn, one person walks into the blizzard, a beacon goes out, a hand lifts the lantern.
// Each picture stands at its own spot on the set and depends only on its own time, so any moment can be shown on its own.
import * as THREE from 'three';
import { clamp, mix, smooth } from '../anim/vec.ts';
import { REST } from '../hero/rig.ts';
import type { Actor } from '../render/crowd.ts';
import type { Lamp } from '../render/index.ts';
import type { Mood } from '../render/mood.ts';
import { PLACES } from '../world/index.ts';
import { GRAB, HELD, leave, letGo, pickUp, wade } from './acts.ts';
import { dice, Doll, type CinemaSet, type Dots, type P3, type Put } from './set.ts';

/** Picture: how long it lasts, the pass weather and the frame at second t. */
export interface Picture { time: number; weather: string; frame(t: number): void }

/** The intro draws the lantern flame itself, otherwise a dropped lantern would glow even when dead. */
const dim = (m: Mood, o: Partial<Mood> = {}): Mood => ({ ...m, ...o, glow: m.glow.map((g, i) => (i === 5 ? ['#ffb050', 0.12] : g)) });
export const MOODS = { cold: dim(PLACES.pass.mood.cold, { sky: '#5f7ecb', hemi: 0.46, haze: '#33508c', exposure: 0.94, sun: { ...PLACES.pass.mood.cold.sun, power: 1.05 } }), warm: dim(PLACES.pass.mood.warm) };
export const MODELS = ['common/beacon', 'common/lamp-lit', 'common/lamp-post', 'hero/lantern', 'hero/body', 'hero/head', 'people/ignat', ...['pine-0', 'pine-1', 'pine-2', 'peak-0', 'peak-1', 'hut', 'refuge', 'drift-0', 'drift-1', 'boulder-0', 'boulder-1', 'low-0', 'tracks', 'sled', 'cairn-0', 'flagline'].map((n) => `pass/${n}`)] as const;

/** Pictures stand far apart: nothing foreign gets into the frame. */
const APART = 420, FLAME = [0, -0.546, 0] as const, TOWER = 1.36;
const lens = (x: number, y: number, z: number, scale: number, power = 150, range = 34): Lamp => ({ at: [x, y + 4.98 * scale, z], color: '#ffb35e', power, range, under: 0.42 });
const roll = (x: number, z: number): number => 0.34 * Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.17) + 0.12 * Math.sin(x * 0.63 + z * 0.41);
/** Surrounding forest: free says where trees don't belong. */
function forest(seed: number, n: number, x0: number, x1: number, z0: number, z1: number, free: (x: number, z: number) => boolean): Put[] {
  const r = dice(seed), out: Put[] = [];
  for (let i = 0; i < n * 4 && out.length < n; i++) { const x = mix(x0, x1, r()), z = mix(z0, z1, r()), k = r(); if (!free(x, z)) out.push([`pass/pine-${k < 0.4 ? 0 : k < 0.62 ? 1 : 2}`, x, z, r() * 6.3, 0.85 + r() * 0.6]); }
  return out;
}

/** The lantern's living flame and its light. k: strength 0…1. */
function flame(s: CinemaSet, dots: Dots, at: P3, k: number, t: number, power = 34, off: P3 = [0, 0.1, 0]): void {
  const f = k * (0.93 + 0.05 * Math.sin(t * 11) + 0.02 * Math.sin(t * 23));
  dots.put(0, at[0], at[1], at[2], 0.2 * Math.sqrt(k), [5.5 * f, 2.9 * f, 0.85 * f]); dots.put(1, at[0], at[1], at[2], 0.62, [0.5 * f, 0.22 * f, 0.05 * f]);
  s.lantern([at[0] + off[0], at[1] + off[1], at[2] + off[2]], power * f, 15);
}
const T = new THREE.Vector3(), TILT = new THREE.Quaternion(), UPRIGHT = new THREE.Quaternion();
/** Lantern held by the bail at point at; returns the flame position. */
function hold(a: Actor, at: P3, q: THREE.Quaternion): P3 { a.visible = true; a.position.set(...at); a.turn.copy(q); T.set(...FLAME).applyQuaternion(q); return [at[0] + T.x, at[1] + T.y, at[2] + T.z]; }
/** Snow clumps from a point: born at time from, scatter and fall. */
function burst(dots: Dots, first: number, n: number, at: P3, t: number, o: { seed: number; speed: number; up: number; fall: number; life: number; size: number; color: P3 }): void {
  const r = dice(o.seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, v = o.speed * (0.4 + 0.6 * r()), u = o.up * (0.4 + 0.6 * r()), life = o.life * (0.5 + 0.5 * r()), k = t <= 0 || t > life ? 0 : 1 - t / life, y = at[1] + u * t - (o.fall * t * t) / 2;
    dots.put(first + i, at[0] + Math.cos(a) * v * t, y, at[2] + Math.sin(a) * v * t, o.size * (0.5 + 0.5 * k), [o.color[0] * k, o.color[1] * k, o.color[2] * k]);
  }
}

/** 1. Valley under the aurora: beacon after beacon, a keeper stands at the nearest one. */
function beacons(s: CinemaSet, X: number): Picture {
  const far: [number, number, number][] = [[-4.6, -13, TOWER], [15, -44, 1.5], [-24, -76, 1.6], [34, -100, 1.7]], hill = (x: number, z: number): number => roll(x, z) * 0.7 + 5.5 * smooth(24, 95, -z) + 1.6 * smooth(10, 32, Math.abs(x + 1)) * smooth(6, -20, z);
  const path = (x: number, z: number): number => Math.abs(x - 1.2 - 2.4 * Math.sin(z * 0.09 + 0.4)) * 0.85;
  s.ground(190, 95, hill, () => 7.9, X);
  s.put([
    ...far.map(([x, z, k]): Put => ['common/beacon', x, z, 0.3, k]), ['pass/hut', 7.2, -13.5, -0.55, 1.1], ['pass/refuge', 13.5, -20, -0.7, 1.1], ['pass/hut', -13.5, -24, 0.6, 1],
    ['common/lamp-post', 2.6, -4.6, 2.6, 1.1], ['common/lamp-post', 4.6, -19, 2.7, 1.1], ['pass/sled', 5.2, -7.6, 0.5], ['pass/drift-0', -2.4, -3.2, 0.3, 1.3], ['pass/drift-1', 4.3, -3.4, 1.2, 1.3], ['pass/boulder-0', -7.8, -7, 0.7, 1.4], ['pass/boulder-1', -6.9, -5.8, 2, 1.2], ['pass/cairn-0', -9.6, -9.6, 0.2, 1.1],
    ['pass/peak-0', -46, -92, 0.4, 7], ['pass/peak-1', -8, -112, 1.1, 8], ['pass/peak-0', 60, -108, 2.2, 8.5], ['pass/peak-1', 22, -120, 0.2, 7],
    ...forest(3, 120, -52, 56, -96, -4, (x, z) => path(x, z) < 3 || Math.abs(x - 2) < 9 + -z * 0.12 || far.some(([a, b]) => Math.hypot(x - a, z - b) < 6)),
  ], hill, X);
  const lamps: P3[] = [[2.6, -4.6, 2.6], [4.6, -19, 2.7]];
  s.put(lamps.map(([x, z, a]): Put => ['common/lamp-lit', x + 0.625 * Math.cos(a), z - 0.625 * Math.sin(a), a, 1.05, 2.38]), hill, X);
  const keeper = new Doll(s.view, [s.model('people/ignat')], { letGo }), lantern = s.thing('hero/lantern'), dots = s.dots(2 + 260 + 2), r = dice(11);
  // stars: beyond the mountains and higher
  for (let i = 0; i < 260; i++) { const a = (r() - 0.5) * 1.5, y = 0.05 + r() * 0.5, k = r() ** 3; dots.put(2 + i, X + Math.sin(a) * 150, 8 + y * 90, -Math.cos(a) * 150, 0.16 + 0.22 * k, [0.8 + 1.6 * k, 0.9 + 1.5 * k, 1.3 + 1.6 * k]); }
  for (const [i, [x, z, a]] of lamps.entries()) dots.put(262 + i, X + x + 0.625 * Math.cos(a), hill(x, z) + 1.94, z - 0.625 * Math.sin(a), 0.2, [6, 3.2, 1]);
  const light: Lamp[] = [...far.slice(0, 2).map(([x, z, k]) => lens(X + x, hill(x, z), z, k)), { at: [X + 6.2, hill(7, -11) + 1.3, -10.2], color: '#ffb562', power: 26, range: 9 }, ...lamps.map(([x, z, a]): Lamp => ({ at: [X + x + 0.62 * Math.cos(a), hill(x, z) + 2, z - 0.62 * Math.sin(a)], color: '#ffb562', power: 14, range: 8 }))];
  return { time: 6.6, weather: 'aurora', frame(t) {
    const u = t / 6.6, k = smooth(-0.3, 1.2, u); s.env.warm = 1; s.glow(light);
    keeper.set('letGo', 0.1 + 0.15 * u, X - 0.6, hill(-0.6, -7), -7, -2.75, 'hangL');
    flame(s, dots, hold(lantern, keeper.at('hangL'), UPRIGHT), 1, t, 16); dots.flush();
    s.shoot([X + mix(1.6, 0.6, k), mix(2.1, 3, k), mix(6.4, 4.4, k)], [X + mix(-0.4, 0.4, k), mix(3.1, 4.6, k), -16], 40, 14);
  } };
}

/** 2. Blizzard. A lone person walks away from us with a lantern, leaving a trail. */
function blizzard(s: CinemaSet, X: number): Picture {
  const land = (x: number, z: number): number => roll(x, z) * smooth(1.2, 5, Math.abs(x)) + 0.9 * smooth(3, 13, Math.abs(x)), r = dice(5);
  s.ground(120, 80, land, () => 7.9, X);
  s.put([...forest(8, 46, -26, 26, -50, 3, (x) => Math.abs(x) < 4.2), ['pass/drift-0', -2.6, -1.4, 0.3, 1.5], ['pass/drift-1', 2.5, -4.2, 1.4, 1.5], ['pass/boulder-0', 3.6, -8, 0.4, 1.4], ['pass/drift-0', 3.2, 0.6, 2.6, 1.4], ['common/lamp-post', -2.6, -6.4, 0.4, 1.1], ['pass/low-0', -4.4, -10, 0.4, 1.3],
    ...Array.from({ length: 7 }, (_, i): Put => ['pass/tracks', 0.02 * (r() - 0.5), 2.6 - i * 2.05, Math.PI / 2, 1, 0.01])], land, X);
  const man = new Doll(s.view, [s.model('people/ignat')], { wade }), lantern = s.thing('hero/lantern'), dots = s.dots(2), PACE = 0.95;
  return { time: 6.4, weather: 'blizzard', frame(t) {
    const z = 0.6 - t * PACE, u = t / 6.4, near = smooth(0, 1, u); s.env.warm = 0; s.glow([]);
    man.set('wade', (t * PACE) / 1.45, X, land(0, z), z, Math.PI + 0.05 * Math.sin(t * 0.8), 'hangL');
    TILT.setFromEuler(new THREE.Euler(0.12 * Math.sin(t * 4.2), 0, 0.2 + 0.1 * Math.sin(t * 4.2 + 1)));
    flame(s, dots, hold(lantern, man.at('hangL'), TILT), 1, t, 60); dots.flush();
    s.shoot([X + mix(1.35, 0.75, near), mix(1.25, 1.75, near), mix(5.2, 4.1, near)], [X - 0.1, mix(1.2, 1.15, near), z - 1], 34, 5);
  } };
}

/** 3. The beacon goes out, fingers open, the lantern falls into the snow. */
function dark(s: CinemaSet, X: number): Picture {
  const land = (x: number, z: number): number => roll(x, z) * 0.8 * smooth(2.5, 8, Math.hypot(x, z)), B: P3 = [4.6, -15, 1.36];
  s.ground(140, 90, land, () => 7.9, X);
  s.put([['common/beacon', B[0], B[1], -0.1, B[2]], ...forest(21, 60, -34, 38, -58, -7, (x, z) => Math.hypot(x - B[0], z - B[1]) < 7 || Math.abs(x - z * -0.12) < 3), ['pass/boulder-0', 7.2, -5, 1, 1.6], ['pass/drift-0', 2.6, -2.2, 0.3, 1.5], ['pass/drift-1', -3, -1.8, 1.2, 1.5], ['pass/drift-1', 1.9, 0.9, 2.4, 1.1], ['pass/peak-0', -22, -62, 0.8, 7], ['pass/peak-1', 32, -66, 0.8, 7]], land, X);
  const man = new Doll(s.view, [s.model('people/ignat')], { letGo, leave }), lantern = s.thing('hero/lantern'), N = 60, dots = s.dots(2 + N), OUT = 1.5, DROP = 3.2, LAND = 0.3, GO = 4.4, at: P3 = [-0.35, 0, -0.5];
  const lamp: Lamp[] = [lens(X + B[0], land(B[0], B[1]), B[1], B[2], 190, 40)], power = lamp[0].power, side = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, -0.45, -1.42)), fell: P3 = [X - 0.95, 0.27, 0.25];
  let from: P3 | null = null;
  return { time: 6.4, weather: 'snow', frame(t) {
    // the beacon flickered, flickered and went out
    const lit = t < OUT ? 1 : Math.max(0, 1 - smooth(OUT, OUT + 1.3, t)) * (Math.sin(t * 17) > -0.35 || t < OUT + 0.15 ? 1 : 0.35);
    s.env.warm = 0.62 * lit; lamp[0].power = power * lit; s.glow(lit > 0.01 ? lamp : []);
    const act = clamp((t - DROP + 0.95) / 1.7, 0, 0.98), step = Math.max(0, t - GO), z = at[2] - step * 0.75 * smooth(0, 0.6, step);
    if (!from) { man.set('letGo', 0.56, X + at[0], 0, at[2], Math.PI - 0.35, 'hangL'); from = man.at('hangL'); }
    if (step > 0) man.set('leave', (at[2] - z) / 1.3, X + at[0] + (at[2] - z) * 0.35, land(at[0], z), z, Math.PI - 0.35, 'hangL'); else man.set('letGo', act, X + at[0], 0, at[2], Math.PI - 0.35, 'hangL');
    // falls and settles on its side
    const f = clamp((t - DROP) / LAND), w = smooth(0, 1, clamp((t - DROP - 0.1) / 0.55)), g = f * f, held = man.at('hangL');
    TILT.slerpQuaternions(UPRIGHT, side, w);
    const pos: P3 = t < DROP ? held : [mix(from[0], fell[0], w), mix(mix(from[1], 0.74, g), fell[1], w), mix(from[2], fell[2], w)], glow = t < DROP + 0.2 ? 1 : (1 - smooth(DROP + 0.5, DROP + 2.4, t)) * (0.7 + 0.3 * Math.sin(t * 19));
    const fire = hold(lantern, pos, TILT); flame(s, dots, fire, Math.max(0, glow), t, 30);
    burst(dots, 2, N, [fell[0] - 0.35, 0.1, fell[2] + 0.1], t - DROP - 0.36, { seed: 4, speed: 1.1, up: 1.9, fall: 5.5, life: 0.95, size: 0.055, color: [0.75, 0.85, 1.05] }); dots.flush();
    const k = smooth(OUT + 0.6, DROP + 0.8, t);
    s.shoot([X + mix(0.6, -0.55, k), mix(1.3, 0.78, k), mix(5.4, 3.7, k)], [X + mix(1, 0.05, k), mix(2.35, 0.95, k), mix(-5, -1.2, k)], mix(40, 38, k), 7);
  } };
}

/** 4. Another hand takes the lantern. A spark, and the flame lives again. */
function spark(s: CinemaSet, X: number): Picture {
  const land = (x: number, z: number): number => roll(x, z) * smooth(2, 7, Math.hypot(x, z));
  s.ground(120, 80, land, () => 7.9, X);
  s.put([...forest(31, 44, -26, 26, -44, -5, (x, z) => Math.hypot(x, z) < 6), ['pass/drift-0', -2, -1.8, 0.3, 1.5], ['pass/drift-1', 1.9, -1.3, 1.2, 1.4], ['pass/boulder-0', -4, -4, 1, 1.5], ['pass/cairn-0', 3.4, -4, 1, 1.2]], land, X);
  const hero = new Doll(s.view, [s.model('hero/body'), s.model('hero/head')], { pickUp }), lantern = s.thing('hero/lantern'), N = 70, dots = s.dots(2 + N), TIME = 6.2, hand = hero.s.index['hand.L'] * 3, R = hero.s.rest;
  const grip: P3 = [REST.grip[0] - R[hand], REST.grip[1] - R[hand + 1], REST.grip[2] - R[hand + 2]], side = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, -0.12, 1.53, 'YXZ')), LIT = 0.56, stand = new THREE.Quaternion();
  let lies: P3 | null = null;
  return { time: TIME, weather: 'snow', frame(t) {
    const u = clamp(smooth(-0.05, 1, t / TIME) * 0.98 + 0.005, 0, 0.985);
    if (!lies) { hero.set('pickUp', GRAB, X, 0, 0, 0.12); lies = hero.at('hand.L', grip); }
    hero.set('pickUp', u, X, 0, 0, 0.12);
    const w = smooth(GRAB + 0.05, HELD - 0.12, u), at = u < GRAB ? lies : hero.at('hand.L', grip), k = smooth(LIT, LIT + 0.16, u), blink = u > GRAB && u < LIT ? 0.5 * Math.max(0, Math.sin((u - GRAB) * 90)) : 0;
    stand.setFromAxisAngle(T.set(0, 1, 0), 0.5); TILT.slerpQuaternions(side, stand, w);
    const fire = hold(lantern, at, TILT); s.env.warm = 0.5 * k; s.glow([]);
    flame(s, dots, fire, Math.max(0.0001, k, blink), t, 24, [0.22 * k, 0.3 * k, 0.4 * k]);
    const since = ((u - LIT) * TIME) / 1.3; burst(dots, 2, N, fire, since, { seed: 9, speed: 0.75, up: 1.5, fall: 1.1, life: 2.2, size: 0.03, color: [6, 2.8, 0.7] }); dots.flush();
    const c = smooth(0.42, 0.86, u);
    s.shoot([X + mix(0.95, 0.6, c), mix(0.8, 1.25, c), mix(2.9, 3.4, c)], [X + mix(0.8, 0.22, c), mix(0.2, 0.84, c), mix(0.55, 0.1, c)], mix(20, 33, c), 1.6);
  } };
}

export const intro = (s: CinemaSet): Picture[] => [beacons, blizzard, dark, spark].map((make, i) => make(s, i * APART));
