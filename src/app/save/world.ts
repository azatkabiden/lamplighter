import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { blankActor, blankShot, blankZone, buttons } from '../../core/make.ts';
import { hashText } from '../../core/rng.ts';
import type { Drop, Profile, Run, World } from '../../core/types.ts';
import { scrapEnded } from '../../sim/loot/index.ts';
import { SAVE_VERSION, loadSim, newProfile } from '../../sim/sim.ts';
import type { SimOptions } from '../../sim/sim.ts';
import type { Card } from './format.ts';
import { rename } from './names.ts';

export interface Body { v: number; map: number; w: World }

// ───────────── Snapshot the world

const maps = new WeakMap<object, number>();
/** The map does not change during a run, and computing its fingerprint is costly. */
function mapHash(s: Sim): number {
  let h = maps.get(s.map);
  if (h === undefined) { h = hashText(JSON.stringify(s.map)); maps.set(s.map, h); }
  return h;
}

/** NaN in JSON becomes null: better keep the last intact write. */
export function checkNumbers(v: unknown, path: string): void {
  if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error(`In world ${v} in field ${path}`); } else if (v && typeof v === 'object') for (const k in v) checkNumbers((v as Record<string, unknown>)[k], k);
}
const ACTOR = blankActor(), SHOT = blankShot(), ZONE = blankZone();
/** Without fields equal to the empty template: loadSim restores them. Changed a template value in core/make: a migration step is needed. */
function lean<T extends object>(it: T, blank: T): Partial<T> {
  const out: Partial<T> = {};
  for (const k in it) if (it[k] !== blank[k]) out[k] = it[k];
  return out;
}

/** Same as s.save() but cheaper: called mid combat. Number check is separate, checkNumbers. short: up to 4 decimals, so the last write fits keepalive. */
export function capture(s: Sim, short = false): string {
  const w = {
    ...s.w,
    actors: s.w.actors.map((a) => { const o = { ...lean(a, ACTOR), mods: lean(a.mods, ACTOR.mods) }; if (short) { o.px = a.x; o.pz = a.z; o.pface = a.face; } return o; }),
    shots: s.w.shots.map((o) => lean(o, SHOT)),
    zones: s.w.zones.map((o) => lean(o, ZONE)),
  };
  // Down, not to nearest: rounding adds no health.
  const round = short ? (_k: string, v: unknown): unknown => (typeof v === 'number' && !Number.isInteger(v) ? Math.floor(v * 1e4) / 1e4 || v : v) : undefined;
  // By fields, not whole: one awkward field moves V8's JSON.stringify to a path five times slower for the whole object.
  const parts = Object.entries(w).map(([k, v]) => `"${k}":${JSON.stringify(v, round)}`);
  return `{"v":${SAVE_VERSION},"map":${mapHash(s)},"w":{${parts.join()}}}`;
}

export const cardOf = (w: World): Card => ({
  kind: w.run.kind, level: w.run.level, difficulty: w.run.difficulty,
  heroLevel: w.profile.level, seconds: w.profile.playSeconds + w.time, createdAt: w.profile.createdAt, beacons: { ...w.profile.beacons },
});

// ───────────── Migration from old world versions

/** steps[n] converts a version n world to n + 1. New SAVE_VERSION: add a step here and a sample to tools/fixtures/save. */
export const steps: Record<number, (w: World) => void> = { 1: rename };

export function migrate(body: Body): Body {
  while (body.v < SAVE_VERSION && steps[body.v]) { steps[body.v](body.w); body.v++; }
  return body;
}

// ───────────── Continue

/** Why a run cannot continue: the generator builds another map; the world is another version; the world does not start (content removed). */
export type EndReason = 'generator' | 'version' | 'content';
/** over: an end already reached stays as is. Otherwise lost (out of tries), win ("take" in the Abyss, beacon already lit) or left, a voluntary return. campaign and abyss handle consequences. */
export interface Ended {
  why: EndReason; run: Run; over: 'win' | 'lost' | 'left';
  /** What stayed on the ground: campaign gives it to the player. */
  drops: Drop[];
  /** How long the run lasted. */
  seconds: number;
}
export type Loaded =
  /** Play on. run.over is already set: show results. */
  | { sim: Sim; profile: Profile; ended: null }
  /** The run is gone, progress is intact. ended = null: the hero was in camp, nothing to say. */
  | { sim: null; profile: Profile; ended: Ended | null };

const idle = (): Input => ({ moveX: 0, moveZ: 0, aimX: 0, aimZ: 0, held: buttons(false), pressed: [], commands: [], assist: false });

/** The world is not patched: the modules themselves put the hero at the campfire and restart the boss fight in their resume. */
export function resume(body: Body, o: SimOptions = {}): Loaded {
  if (body.v > SAVE_VERSION) throw new Error('future');
  const w = migrate(body).w as World | undefined;
  // The world cannot be raised without progress: silently starting anew would lose the old. A previous copy is taken.
  if (!w || typeof w.profile !== 'object' || !w.profile || !w.run) throw new Error('broken');
  w.profile = { ...newProfile(), ...w.profile };
  try {
    if (body.v !== SAVE_VERSION) throw new Error('version');
    const text = JSON.stringify(body);
    // Trial without listeners: a world that falls on the first tick would fall on every start.
    // New version fields missing in the file would only be noticed as NaN.
    const probe = loadSim(text, { ...o, listeners: [], resume: true });
    probe.step(idle());
    checkNumbers(probe.w, '');
    const sim = loadSim(text, { ...o, resume: true });
    return { sim, profile: sim.w.profile, ended: null };
  } catch (e) {
    const code = (e as Error).message, why: EndReason = code === 'map' ? 'generator' : code === 'version' ? 'version' : 'content';
    if (why === 'content') console.info(`The run did not resume: ${String(e)}`);
    const ended = w.run.kind === 'camp' ? null : endOf(w, why);
    // No world, but a salvage was still pending: its embers belong to that run, not the camp.
    if (ended) scrapEnded(w.profile, ended.run);
    return { sim: null, profile: aged(w), ended };
  }
}

function endOf({ run, drops, time }: World, why: EndReason): Ended {
  // The hero lies with no tries, and runOver comes only in 2 s. The beacon burns already: victory.
  const dead = run.kind !== 'camp' && !run.done && run.tries <= 0;
  const over = run.over || (dead ? 'lost' : run.kind === 'abyss' || run.done ? 'win' : 'left');
  return { why, over, drops, seconds: time, run: { ...run, over, done: run.done || over === 'win' } };
}

/** Run time goes into the total. */
function aged(w: World): Profile {
  w.profile.playSeconds += w.time;
  return w.profile;
}

/** Progress for the next place: run → camp → run. */
export function leave(s: Sim): Profile {
  s.command({ type: 'scrapCommit' });
  return aged(JSON.parse(JSON.stringify(s.w)) as World);
}
