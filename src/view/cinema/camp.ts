// Credits: evening at camp. Everyone sits by the fire, one place is free, and near the end Ignat takes it.
import * as THREE from 'three';
import { clamp, mix, smooth, wrap } from '../anim/vec.ts';
import { beast } from '../camp/beasts.ts';
import type { Lamp } from '../render/index.ts';
import { seat } from '../../data/text/cinema.ts';
import { PLACES } from '../world/index.ts';
import { leave, settle, sit } from './acts.ts';
import type { Picture } from './intro.ts';
import { dice, Doll, type CinemaSet, type P3, type Put } from './set.ts';

export const MOODS = PLACES.camp.mood;
const PEOPLE = ['zahar', 'galka', 'mint', 'spark', 'tikhon', 'ignat'], CATS = ['cinder', 'foam', 'snowdrift', 'candle'];
export const MODELS = [...[...PEOPLE, ...CATS].map((n) => `people/${n}`), ...['hearth', 'square', 'tent', 'forge', 'shop', 'tower', 'greenhouse', 'workshop', 'lights'].map((n) => `camp/${n}`), ...['fir', 'fir-tall', 'fir-wide', 'birch', 'aspen', 'log', 'bush-0', 'bush-1', 'grass-0', 'grass-1', 'clover', 'flower-0'].map((n) => `forest/${n}`), 'common/fire', 'common/beacon', 'hero/body', 'hero/head', 'hero/lantern'] as const;

/** How long the credits run, when Ignat steps into the light and when he is at his place. */
export const TIME = 46;
const COME = 25, THERE = 33.5, SAT = 36;
/** When his words play: asked on the way in, thanked after sitting down. */
export const SAID: readonly { from: number; to: number; line: string }[] = [{ from: 30.6, to: 34.4, line: seat[0] }, { from: SAT + 0.4, to: SAT + 4, line: seat[1] }];
/** Place by the fire: where, whose, sit pose. */
type Seat = { who: string; at: readonly [number, number]; deep: number; out: number; hands?: 'knees' | 'warm' | 'mug'; beard?: boolean; size?: number };
const SEATS: readonly Seat[] = [
  { who: 'zahar', at: [-2.15, -1.05], deep: 0.34, out: 0.5, beard: true, size: 1.1 }, { who: 'mint', at: [-1.05, -2.05], deep: 0.36, out: 0.46, hands: 'warm' }, { who: 'spark', at: [0.7, -2.1], deep: 0.36, out: 0.46 },
  { who: 'tikhon', at: [2.05, -1.05], deep: 0.3, out: 0.42, hands: 'warm', beard: true }, { who: 'hero', at: [2.35, 0.45], deep: 0.17, out: 0.36, hands: 'knees' },
];
/** The free place on the left and the path to it. */
const FREE = [-2.45, 0.35] as const, WAY: readonly (readonly [number, number])[] = [[-9.4, 3.6], [-5.6, 2.9], [-3.1, 1.7], [-1.96, 0.5]];
const facing = (x: number, z: number): number => Math.atan2(-x, -z), flat = (x: number, z: number): number => 0.25 * Math.sin(x * 0.17) * Math.cos(z * 0.2) * smooth(9, 18, Math.hypot(x, z));

export function camp(s: CinemaSet): Picture {
  const r = dice(17), put: Put[] = [], yard = (x: number, z: number): boolean => Math.hypot(x, z * 1.1) < 6 || HOUSES.some(([, a, b]) => Math.hypot(x - a, z - b) < 4.6) || (z > 3 && Math.abs(x - 1) < 7);
  const HOUSES: Put[] = [['camp/tent', 7.6, -3.2, -0.7], ['camp/forge', -8.6, -7.4, 0.35], ['camp/shop', 8.4, -9.6, -0.35], ['camp/tower', 1.6, -13.4, 0], ['camp/greenhouse', -5.2, -15.2, 0.2], ['camp/workshop', 14.4, -15, -0.3]];
  for (let i = 0; i < 400 && put.length < 110; i++) { const x = mix(-34, 38, r()), z = mix(-46, 1, r()), k = r(); if (!yard(x, z) && Math.hypot(x - 1, z + 6) > 15) put.push([`forest/${k < 0.35 ? 'fir' : k < 0.6 ? 'fir-tall' : k < 0.75 ? 'fir-wide' : k < 0.88 ? 'birch' : 'aspen'}`, x, z, r() * 6.3, 0.9 + r() * 0.5]); }
  const bare = (x: number, z: number): number => Math.min(Math.hypot(x, z) - 4.2, ...HOUSES.map(([, a, b]) => Math.hypot(x - a, z - b) - 3.4));
  for (let i = 0; i < 9000; i++) { const x = mix(-15, 17, r()), z = mix(-18, 7, r()), k = r(); if (bare(x, z) > 0.4 * r()) put.push([k < 0.62 ? 'forest/grass-0' : k < 0.9 ? 'forest/grass-1' : k < 0.96 ? 'forest/clover' : 'forest/flower-0', x, z, r() * 6.3, 0.7 + r() * 0.7]); }
  const stool = ([x, z]: readonly [number, number]): Put => ['forest/log', x * 1.04, z * 1.04, facing(x, z), 0.82, -0.02];
  s.ground(120, 80, flat, (x, z) => Math.max(0, Math.hypot(x, z) - 3.4) * 0.8);
  s.put([['camp/hearth', 0, 0], ['camp/square', 0, 0], ['camp/lights', -4.6, -5.2, 0.4], ['camp/lights', 5.4, -5.8, -0.5], ['common/beacon', -15, -34, 0.3, 1.5], ...HOUSES, ...SEATS.map((q) => stool(q.at)), stool(FREE), ...put], flat);

  const sitters = SEATS.map((q, i) => ({ q, turn: facing(...q.at), doll: new Doll(s.view, q.who === 'hero' ? [s.model('hero/body'), s.model('hero/head')] : [s.model(`people/${q.who}`)], { sit: sit({ deep: q.deep, out: q.out, seed: i + 1, hands: q.hands, beard: q.beard }) }, q.size) }));
  const ignat = new Doll(s.view, [s.model('people/ignat')], { walk: leave, settle: settle({ deep: 0.4, out: 0.52 }), sit: sit({ deep: 0.4, out: 0.52, seed: 5, hands: 'warm' }) });
  const pet = (n: string, act: string) => { const m = s.model(`people/${n}`), k = beast(m.bones!, n !== 'galka'); return { doll: new Doll(s.view, [m], { act: k.clips[act] }), time: act === 'sleep' ? 4 : 5 }; };
  const pets: { at: P3; turn: number; k: ReturnType<typeof pet> }[] = [{ at: [1.35, 0, 0.95], turn: -2.2, k: pet('cinder', 'sleep') }, { at: [-1.1, 0, 1.25], turn: 2.5, k: pet('foam', 'wash') }, { at: [3.1, 0, -0.5], turn: -1.5, k: pet('snowdrift', 'look') }, { at: [0.35, 0, -2.9], turn: 0.2, k: pet('candle', 'look') }, { at: [0.5, 0, 1.75], turn: 1.9, k: pet('galka', 'idle') }];
  const lantern = s.thing('hero/lantern'), fire = s.prop('common/fire'), N = 26, dots = s.dots(N), power = 34;
  lantern.visible = true; lantern.position.set(2.75, 0.79, 1.15); lantern.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.6);
  const hearth: Lamp = { at: [0, 1.9, 0.3], color: '#ffa24e', power, range: 15, under: 0.12 };
  s.lamps([{ at: [-9.6, 1.6, -5], color: '#ff9a4a', power: 26, range: 9, cold: 1 }, { at: [8, 2.4, -7.4], color: '#ffb562', power: 26, range: 9, cold: 1 }, { at: [1.6, 5, -11.4], color: '#ffb562', power: 26, range: 10, cold: 1 }, { at: [-15, 7.4, -34], color: '#ffb35e', power: 120, range: 30, under: 0.42, cold: 1 }]);
  const long = WAY.slice(1).map((p, i) => Math.hypot(p[0] - WAY[i][0], p[1] - WAY[i][1])), all = long.reduce((a, b) => a + b, 0), home = facing(...FREE);
  /** Path point at fraction k and where to look. */
  const along = (k: number): [number, number, number] => { let d = clamp(k) * all, i = 0; while (i < long.length - 1 && d > long[i]) d -= long[i++]; const a = WAY[i], b = WAY[i + 1], e = Math.min(1, d / long[i]); return [mix(a[0], b[0], e), mix(a[1], b[1], e), Math.atan2(b[0] - a[0], b[1] - a[1])]; };
  return { time: TIME, weather: 'evening', frame(t) {
    s.env.warm = 0.62 - 0.12 * smooth(0, TIME, t);
    const f = 0.92 + 0.05 * Math.sin(t * 9.1) + 0.03 * Math.sin(t * 15.7); hearth.power = power * f; s.glow([hearth]); s.lantern([2.75, 0.4, 1.15], 9, 6);
    fire.position.set(0, 0.12, 0); fire.scale = 1.05 + 0.07 * Math.sin(t * 8.3) + 0.04 * Math.sin(t * 13.1);
    // Ignat: arrived, turned, sat
    const k = clamp((t - COME) / (THERE - COME)), [wx, wz, way] = along(k), done = smooth(THERE - 0.6, THERE + 0.5, t), u = clamp((t - THERE - 0.3) / (SAT - THERE)), root = smooth(0.2, 0.8, u), before = along(k - 0.06)[2], turn = before + wrap(way - before) * 0.5;
    const x = mix(wx, FREE[0], root), z = mix(wz, FREE[1], root), look = turn + wrap(home - turn) * done;
    if (k < 1) ignat.set('walk', (k * all) / 1.3, wx, 0, wz, look, 'hangL'); else if (u < 1) ignat.set('settle', Math.min(0.985, u), x, 0, z, look, 'hangL'); else ignat.set('sit', (t - THERE - 0.3 - (SAT - THERE)) / 6, x, 0, z, home, 'hangL');
    ignat.visible(t > COME - 1);
    // heads turn to whoever came up
    const seen = smooth(COME + 4, COME + 5.6, t) * (1 - 0.6 * smooth(SAT + 1, SAT + 4, t));
    for (const [i, { q, turn: face, doll }] of sitters.entries()) {
      doll.set('sit', t / (5.4 + i * 0.5) + i * 0.21, q.at[0], 0, q.at[1], face);
      if (seen > 0) { doll.bend('head', 0, clamp(wrap(Math.atan2(x - q.at[0], z - q.at[1]) - face), -0.95, 0.95) * seen, 0); doll.show(); }
    }
    for (const [i, p] of pets.entries()) p.k.doll.set('act', t / p.k.time + i * 0.3, ...p.at, p.turn);
    for (let i = 0; i < N; i++) { const q = (t * (0.32 + (i % 5) * 0.05) + i * 0.618) % 1, a = i * 2.4 + q * 2, g = (1 - q) * Math.min(1, q * 8); dots.put(i, Math.cos(a) * (0.16 + 0.5 * q), 0.6 + q * 3.1, Math.sin(a) * (0.16 + 0.5 * q), 0.02 + 0.014 * (i % 3), [5 * g, 2 * g, 0.4 * g]); }
    dots.flush();
    const c = smooth(0, TIME, t);
    s.shoot([mix(2, 1.3, c), mix(3.6, 2.8, c), mix(10.2, 8.9, c)], [mix(2, 1.6, c), mix(1.5, 1.2, c), -0.8], 33, 5);
  } };
}
