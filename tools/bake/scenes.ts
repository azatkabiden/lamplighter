// Which motions and transitions are checked: each alone, on the move, in a row, interrupted, at 30, 60 and 120 frames per second.
import { HERO } from '../../src/data/rules.ts';
import { GESTURES } from '../../src/view/hero/gestures.ts';
import { heroTiming } from './timing.ts';
import type { Scene, Step } from './check-grip.ts';

const act = (id: string, o: Partial<Step> = {}): Step => ({ act: id, ...heroTiming(id), ...o }), rest = (time: number, o: Partial<Step> = {}): Step => ({ act: null, touch: 0, total: time, ...o });
const RUN = HERO.run, SLOW = RUN * HERO.attackWalk, D = Math.SQRT1_2;
/** Where the hero goes relative to gaze: [vx, vz] in speed fractions. */
export const WAYS: Record<string, [number, number]> = { forward: [0, 1], backward: [0, -1], leftward: [1, 0], rightward: [-1, 0], 'forward right': [-D, D], 'backward left': [D, -D] };
export const FPS = [30, 60, 120] as const;
const ROLL = HERO.dodge.distance / HERO.dodge.time;

/** Scenes for a weapon: hits its attacks. full: full set, else a hard sample of it for the normal test. */
export function scenes(hits: readonly string[], full = false): Scene[] {
  const out: Scene[] = [], add = (name: string, steps: (dt: number) => Step[], every = 1): void => {
    // in the sample each scene runs at one rate, rates alternate
    const n = out.length;
    if (full) for (const fps of FPS) out.push({ name: `${name}, ${fps} fps`, fps, steps: steps(1 / fps) });
    else if (every <= 1 || n % every === 0) { const fps = FPS[n % 3]; out.push({ name: `${name}, ${fps} fps`, fps, steps: steps(1 / fps) }); }
  };
  add('idle and turn', () => [rest(1), rest(1, { turn: 3 }), rest(0.4), rest(0.6, { turn: -6 }), rest(0.3)]);
  for (const [g, [x, z]] of Object.entries(WAYS)) add(`run ${g}`, () => [rest(1.3, { vx: x * RUN, vz: z * RUN }), rest(0.5)]);
  add('step forward', () => [rest(1.6, { vz: 1.6 }), rest(0.4)]);
  add('step back and sideways', () => [rest(1, { vz: -SLOW }), rest(1, { vx: SLOW })]);
  add('turns and run changes', () => [rest(0.4, { vz: RUN }), rest(0.35, { vx: RUN, turn: 5 }), rest(0.35, { vz: -RUN, turn: -5 }), rest(0.35, { vx: -RUN, turn: 7 }), rest(0.3, { vz: RUN, turn: -7 }), rest(0.4)]);
  add('about-face on the run', () => [rest(0.5, { vz: RUN, turn: 3 }), rest(0.5, { vx: RUN, vz: 0, turn: 10 }), rest(0.3)]);
  // gaze follows target, run unchanged: face, side, back and return, both ways
  for (const [v, w] of [[RUN, 2], [RUN, -2], [RUN, 4.5], [SLOW, -3], [1.6, 2.5]] as const) add(`look around ${w} rad/s while moving ${v.toFixed(1)}`, () => [rest(0.3, { vz: v }), rest((Math.PI * 2) / Math.abs(w) + 0.2, { vz: v, turn: w })]);
  add('view jitters at the backpedal boundary', () => [rest(0.9, { vz: RUN, turn: 2.2 }), ...Array.from({ length: 16 }, (_, k) => rest(0.1, { vz: RUN, turn: k % 2 ? 5 : -5 }))]);
  add('run there and back', () => [rest(0.5, { vx: RUN }), rest(0.5, { vx: -RUN }), rest(0.4, { vz: -RUN }), rest(0.5, { vz: RUN }), rest(0.4, { vx: -D * RUN, vz: -D * RUN }), rest(0.3)]);
  for (const id of hits) add(id, () => [act(id), rest(0.8)]);
  for (const id of ['hurt', 'down', 'death']) add(id, () => [act(id), rest(0.4)]);
  add('combo', () => [...hits.map((h) => act(h)), rest(0.9)]);
  add('combo ×1.5', () => [...hits.map((h) => act(h, heroTiming(h, 1.5))), rest(0.4)]);
  add('flash while idle', () => [act('flash'), rest(0.3)]);
  for (const [g, [x, z]] of Object.entries(WAYS)) {
    const v = { vx: x * RUN, vz: z * RUN }, slow = { vx: x * SLOW, vz: z * SLOW };
    add(`flash on the run ${g}`, () => [rest(0.3, v), act('flash', v), rest(0.3, v)]);
    add(`roll ${g}`, () => [rest(0.2, v), act('dodge', { vx: x * ROLL, vz: z * ROLL, dash: undefined }), rest(0.3, v)]);
    hits.forEach((id, k) => { if (full || k === Object.keys(WAYS).indexOf(g) % hits.length) add(`${id} while moving ${g}`, () => [rest(0.25, v), act(id, slow), rest(0.3, v)]); });
  }
  for (const id of hits) {
    const { touch, total } = heroTiming(id);
    // roll from every hit frame; in the sample every seventh, offset per hit
    for (const fps of FPS) for (let k = 1; k <= Math.floor(total * fps); k++) if (full || (k * 60) / fps % 21 === (hits.indexOf(id) * 7 + fps / 30) % 21) out.push({ name: `roll out of ${id}, frame ${k}, ${fps} fps`, fps, steps: [act(id, { until: k / fps }), act('dodge', { vz: ROLL }), rest(0.35)] });
    for (const [what, at] of [['during windup', touch * 0.5], ['on contact', touch], ['after', (touch + total) / 2]] as const) {
      add(`death from ${id} ${what}`, () => [act(id, { until: at }), act('death'), rest(0.9)]);
      add(`fall from ${id} ${what}`, () => [act(id, { until: at }), act('down'), rest(0.3)]);
      add(`flash from ${id} ${what}`, () => [act(id, { until: at }), act('flash'), rest(0.9)]);
      if (full) for (const next of hits) add(`${next} from ${id} ${what}`, () => [act(id, { until: at }), act(next), rest(0.9)]);
    }
  }
  return out;
}

/** T24 scenes: gestures alone, running and over hits, hits on hero from various sides, falls, getting up, rest, shot and transitions between all. full: all rates and every start frame. */
export function gestureScenes(hits: readonly string[], full = false): Scene[] {
  const out: Scene[] = [], add = (name: string, steps: () => Step[]): void => { for (const fps of full ? FPS : [FPS[out.length % 3]]) out.push({ name: `${name}, ${fps} fps`, fps, steps: steps() }); };
  const ids = Object.keys(GESTURES), length = (id: string): number => heroTiming(id).total, over = (id: string, o: Partial<Step> = {}): Step => rest(length(id) + 0.05, { over: id, ...o });
  const ways = Object.entries(WAYS).map(([g, [x, z]]) => [g, { vx: x * RUN, vz: z * RUN }] as const), SIDES = [['front', 0, -1], ['in the back', 0, 1], ['fromLeft', -1, 0], ['fromRight', 1, 0], ['diagonal', D, -D]] as const;
  for (const id of ids) {
    add(id, () => [over(id), rest(0.8)]);
    for (const [g, v] of ways) add(`${id} on the run ${g}`, () => [rest(0.3, v), over(id, v), rest(0.4, v)]);
    add(`${id} and a stop halfway`, () => [rest(0.3, ways[0][1]), rest(0.2, { ...ways[0][1], over: id }), rest(1.2)]);
    add(`${id} and a run from halfway`, () => [rest(0.2, { over: id }), rest(1.2, ways[0][1])]);
    // interrupted by everything that occupies the hand, and a hit that doesn't
    for (const by of ['dodge', 'down', 'death', ...hits]) for (const cut of full ? [0.1, 0.2, 0.35, 0.5] : [[0.12, 0.3, 0.45][out.length % 3]]) add(`${by} from ${id} at ${cut} s`, () => [rest(cut, { over: id }), act(by, by === 'dodge' ? { vz: ROLL } : {}), rest(0.8)]);
    for (const hit of hits) for (const at of full ? [0.1, 0.3, 0.6] : [0.2]) add(`${id} over ${hit} at ${at} s`, () => [act(hit, { over: id, at }), rest(0.9)]);
    for (const at of full ? [0.05, 0.15, 0.3] : [0.15]) add(`${id} over a roll at ${at} s`, () => [act('dodge', { vz: ROLL, over: id, at }), rest(0.9)]);
    for (const next of ids) if (next !== id && (full || (ids.indexOf(next) + ids.indexOf(id)) % 4 === 0)) add(`${next} of ${id}`, () => [rest(0.3, { over: id }), over(next), rest(0.6)]);
  }
  for (const [g, x, z] of SIDES) for (const power of [0.2, 1]) {
    add(`hit ${g}, strength ${power}`, () => [rest(0.8, { hurt: [x, z, power] })]);
    add(`hit ${g} on the run, strength ${power}`, () => [rest(0.3, ways[0][1]), rest(0.6, { ...ways[0][1], hurt: [x, z, power] })]);
    add(`hit ${g} under the hammer, strength ${power}`, () => [act(hits[0] ?? 'shoot', { until: 0.25 }), act(hits[1] ?? 'shoot', { hurt: [x, z, power] }), rest(0.4)]);
  }
  add('hit after hit', () => [...Array.from({ length: 5 }, (_, k) => rest(0.12, { hurt: [k % 2 ? 1 : -1, -0.5, 1] })), rest(0.6)]);
  add('hit into potion', () => [rest(0.3, { over: 'potion' }), rest(1.2, { hurt: [0, -1, 1] })]);
  for (const [g, dash] of [['backward', Math.PI], ['forward', 0], ['leftward', Math.PI / 2 + 0.1], ['rightward', -Math.PI / 2 + 0.1]] as const) {
    add(`fall ${g}`, () => [act('down', { dash }), rest(0.5)]);
    add(`fall ${g} from a run`, () => [rest(0.3, ways[0][1]), act('down', { dash }), rest(0.4, ways[0][1])]);
  }
  add('death and getting up', () => [act('death'), rest(0.01), act('death', { until: 0.01 }), act('rise'), rest(0.5)].filter((_, k) => k === 0 || k > 2));
  add('getting up cut off by running', () => [act('death'), act('rise', { until: 0.3 }), rest(0.6, ways[0][1])]);
  add('rest by the campfire', () => [act('rest', { until: 2.5 }), rest(0.6)]);
  add('rest cut off by running', () => [act('rest', { until: 1.2 }), rest(0.6, ways[0][1])]);
  add('rest cut off by a roll', () => [act('rest', { until: 1.2 }), act('dodge', { vz: ROLL }), rest(0.5)]);
  for (const [g, v] of [['standing', {}], ...ways] as const) add(`three shots ${g}`, () => [act('shoot', { ...v, until: 0.2 }), act('shoot', { ...v, until: 0.2 }), act('shoot', v), rest(0.4, v)]);
  add('shot and potion', () => [act('shoot', { over: 'potion', at: 0.1 }), rest(1.2)]);
  add('long idle', () => [rest(14)]);
  return out;
}

/** Transitions: from every frame of every motion into another. All pairs, each every fifth frame offset, so every frame is interrupted by someone. every: 1 all frames of all pairs. */
export function pairScenes(hits: readonly string[], every = 5): Scene[] {
  const out: Scene[] = [], moves = [...hits, 'dodge', 'down', 'death', 'rise', 'rest', 'shoot'], gestures = Object.keys(GESTURES).filter((g) => g !== 'look'), all = [...moves, ...gestures, 'run'], run = { vz: RUN };
  // scene end is run or stance: from here the hand takes the lantern
  const play = (id: string, until?: number): Step => { const n = Math.min(until ?? 9, id === 'rest' ? 1.2 : id === 'run' ? 0.5 : heroTiming(id).total); return id === 'run' ? rest(n, run) : GESTURES[id] ? rest(n, { over: id }) : act(id, { until: n, ...(id === 'dodge' ? { vz: ROLL } : {}) }); };
  all.forEach((a, i) => all.forEach((b, j) => {
    // what doesn't happen in the world: you get up only after death, lying and dead aren't hit, a hit is cut only by roll, fall and death (gesture goes over it), and a roll only by death and, when invulnerability ends, a fall
    if ((a === 'death') !== (b === 'rise')) return;
    const fps = FPS[(i + j) % 3], total = Math.min(1, play(a).until ?? play(a).total), whole = (a === 'down' && b !== 'death') || (a === 'dodge' && b !== 'down' && b !== 'death') || a === 'death' || (hits.includes(a) && !['dodge', 'down', 'death'].includes(b));
    for (let k = whole ? Math.floor(total * 60) - 1 : a === 'dodge' && b === 'down' ? Math.ceil(HERO.dodge.safe * 60) : 1 + ((i * 3 + j * 7) % every); k < total * 60; k += every) out.push({ name: `${b} from ${a} at ${(k / 60).toFixed(3)} s, ${fps} fps`, fps, steps: [...(a === 'rise' ? [play('death')] : []), play(a, Math.max(1, Math.round((k / 60) * fps)) / fps), play(b), rest(0.25, j % 2 ? run : {})] });
  }));
  return out;
}
