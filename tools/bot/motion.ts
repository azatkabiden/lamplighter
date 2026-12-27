import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { atan2, cos, hypot, sin, TAU, turn } from '../../src/core/math.ts';
import type { Actor, Id, Wall } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { COMBAT, DIFFICULTY, FOES, HERO } from '../../src/data/rules.ts';
import { makeGrid } from '../../src/sim/nav/grid.ts';
import type { Grid } from '../../src/sim/nav/grid.ts';

/** Movement and windup: who moves how fast, hits in how long, doesn't pass through what and how long may stand. */
const CAP = COMBAT.caps, ROLL = HERO.dodge, STEP = 1 / 60, EPS = 1e-6;
/** How long a foe may stand idle with the hero near and in sight, s. Beyond NEAR it may wait its turn. */
const FROZEN = 3, NEAR = 5;
/** A hungry foe moves faster but no more than this; guardian and boss no faster than this many m/s. */
const HURRY = 1.3, BIG = [3, 4.5] as const;
/** This many walking ticks is enough to reach full speed at least once. */
const WALK = 600;
const MOON = data.legends['moon-sickle'].numbers;
/** Windups and projectiles of sketches from sim/examples: not in data. */
const WINDUPS: Record<string, number> = { 'elite.throw': data.elites.thrower.numbers.windup };
const DRAFT_SHOT = 12;
/** A walker doesn't look at a neighbor farther than this many meters ahead. */
const LINE = 5;
/** A foe picks a new speed every six ticks. */
const THINK = 6 * STEP;
const N = { x: 0, z: 0 };

/** To the wall middle. */
function away(w: Wall, x: number, z: number): number {
  const dx = w.x2 - w.x, dz = w.z2 - w.z, dd = dx * dx + dz * dz, k = dd ? Math.max(0, Math.min(1, ((x - w.x) * dx + (z - w.z) * dz) / dd)) : 0;
  return hypot(x - w.x - dx * k, z - w.z - dz * k);
}
const big = (a: Actor): boolean => a.rank === 'guard' || a.rank === 'boss';
/** Nowhere to go: wall, water, neighbor or hero on all eight sides. */
function cornered(s: Sim, a: Actor): boolean {
  for (let k = 0; k < 8; k++) {
    const x = a.x + cos((k * TAU) / 8) * 0.5, z = a.z + sin((k * TAU) / 8) * 0.5;
    if (s.nav.free(x, z, a.r) && !s.w.actors.some((o) => o !== a && !o.dead && o.layer === 'ground' && hypot(o.x - x, o.z - z) < Math.min(o.r + a.r, hypot(o.x - a.x, o.z - a.z)))) return false;
  }
  return true;
}
/** One of its own ahead and slower: in a narrow spot the whole column drags behind. */
const behind = (s: Sim, a: Actor): boolean => s.w.actors.some((o) => {
  const dx = o.x - a.x, dz = o.z - a.z, d = hypot(dx, dz);
  return o !== a && !o.dead && o.team === a.team && o.layer === a.layer && d < LINE && dx * a.vx + dz * a.vz > 0.5 * d * hypot(a.vx, a.vz) && hypot(o.vx, o.vz) < 0.9 * a.speed;
});
function paceOf(a: Actor): number {
  const row = data.foes[a.def] ?? data.foes[data.guards[a.def]?.base];
  return big(a) ? Math.max(BIG[0], Math.min(BIG[1], data.guards[a.def] ? row.speed : BIG[1])) : (row?.speed ?? 0);
}

export function makeMotion() {
  let grid: Grid, path = 0, limit = 0, steps = 0;
  const still = new Map<Id, { x: number; z: number; face: number; since: number }>();
  /** Who goes faster than the limit: since when and the previous limit. */
  const over = new Map<Id, { since: number; top: number }>();
  /** Whose windup began when and how long it lasts. */
  const windups = new Map<Id, { id: string; at: number; time: number }>();
  /** Speed limit of each foe in the last tick. */
  const pace = new Map<Id, number>();
  let swing = { at: -9, windup: 0, total: 0, open: false, broken: true };
  /** Best share of full speed over walking ticks: hero and each foe kind. */
  const walked = new Map<string, { n: number; best: number }>();

  /** Walls that already stood a tick ago. */
  let old = new Set<Id>();
  /** Where the windup is drawn from: a leaper hits at the end from there, not where it landed. */
  const drawn = new Map<Id, { x: number; z: number }>();

  /** Foe hit through a wall: neither middle nor sides of the hero visible from the hit's middle. */
  function walls(s: Sim, events: readonly GameEvent[]): string {
    for (const e of events) {
      const row = e.type === 'hit' && e.target === s.w.hero.id && !e.secondary ? s.reg.attacks[e.tag] : null;
      if (e.type !== 'hit' || !row?.blow || !row.warn || row.touch || row.ground || row.atTarget) continue;
      const a = s.actor(e.source);
      if (!a || a.drive) continue;
      const seen = (o: { x: number; z: number }): boolean => {
        const dx = e.x - o.x, dz = e.z - o.z, d = hypot(dx, dz), k = d > 0 ? (0.8 * HERO.radius) / d : 0;
        return [0, k, -k].some((n) => grid.ray(o.x, o.z, e.x - dz * n, e.z + dx * n, true, N) === 1);
      };
      // The circle may lie apart from the body: the Choir jumps into it, and hits from its own middle.
      if (!seen(a) && !seen(drawn.get(a.id) ?? a) && !s.w.zones.some((z) => z.owner === a.id && z.blow?.tag === e.tag && seen(z))) return `${e.tag} from (${a.x.toFixed(1)}, ${a.z.toFixed(1)}) to (${e.x.toFixed(1)}, ${e.z.toFixed(1)}) through a wall`;
    }
    drawn.clear();
    for (const a of s.w.actors) { const z = a.action?.phase === 'windup' ? s.zone(a.action.zone) : null; if (z) drawn.set(a.id, { x: z.x, z: z.z }); }
    const me = s.hero.actor(), fresh = s.w.walls.filter((w) => !old.has(w.id));
    if (fresh.length || old.size !== s.w.walls.length) old = new Set(s.w.walls.map((w) => w.id));
    if (me.layer !== 'ground' || me.platform || (me.x === me.px && me.z === me.pz)) return '';
    // A wall grew right on the hero (Snowling) and pushed them out: they didn't walk through it.
    if (fresh.some((w) => away(w, me.px, me.pz) < w.r + me.r)) return '';
    return grid.ray(me.px, me.pz, me.x, me.z, true, N) < 1 ? `the hero went through a wall from (${me.px.toFixed(1)}, ${me.pz.toFixed(1)}) to (${me.x.toFixed(1)}, ${me.z.toFixed(1)})` : '';
  }

  function gait(key: string, share: number, least: number): string {
    const w = walked.get(key) ?? { n: 0, best: 0 };
    walked.set(key, w);
    w.n++; w.best = Math.max(w.best, share);
    if (w.n < WALK) return '';
    walked.delete(key);
    return w.best < least ? `${key} in ${WALK / 60} s of walking did not reach even ${(w.best * 100).toFixed(0)}% of its speed` : '';
  }
  /** Speed by data and bonuses: never higher for a single tick, and at full force at least sometimes. */
  function speed(s: Sim, events: readonly GameEvent[]): string {
    const me = s.hero.actor();
    for (const a of s.w.actors) {
      const hero = a === me, own = hero ? HERO.run : a.team === 'foe' ? paceOf(a) : 0;
      // On raft and cage you're carried: nowhere to walk by yourself.
      if (!own || a.drive || a.dead || a.platform) continue;
      const most = own * Math.max(0.1, 1 + Math.min(CAP.move, a.mods.move)), v = hypot(a.vx, a.vz);
      const fast = v > most * (hero ? 1 : HURRY) + 0.02 && (hero || a.mods.move >= 0) && v > own * (hero ? 0 : HURRY), was = over.get(a.id);
      const late = was ?? { since: s.w.time, top: pace.get(a.id) ?? 0 };
      if (!fast) over.delete(a.id); else over.set(a.id, late);
      // Slowed or bonus removed on the move: a foe brakes not at once but doesn't exceed the old limit.
      const slowing = !hero && v <= late.top + EPS && s.w.time - late.since <= s.w.env.accel + THINK;
      pace.set(a.id, most * HURRY + 0.02);
      if (fast && !slowing) return `${a.def} moves at ${v.toFixed(2)} m/s, by the data no more than ${(most * (hero ? 1 : HURRY)).toFixed(2)}`;
      if (a.move.mode === 'stay' || a.action || a.tempo < 1 || a.mods.move < 0 || (!hero && (a.ai.state !== 'chase' || a.move.speed < 1))) continue;
      // Near its point it brakes rightly: nav gives full speed only up to most / 6 m before stopping.
      if (a.move.mode === 'to' && hypot(a.move.x - a.x, a.move.z - a.z) <= a.move.stop + most / 6) continue;
      // Hero stands or ran into an obstacle: not walking.
      if (hero && (hypot(a.move.x, a.move.z) <= 0.95 || !grid.open(a.x, a.z, a.x + a.move.x * 0.5, a.z + a.move.z * 0.5, a.r, false))) continue;
      // On shallows all but swamp ones are slower by the marsh rule.
      if (s.nav.ground(a.x, a.z) === 'shallow') continue;
      if (!hero && behind(s, a)) continue;
      const bad = gait(a.def, v / most, hero ? 0.95 : 0.6);
      // The cage carried the hero off: unreachable, and the foe rightly stands on the shore.
      if (bad && !hero && s.nav.distance(a, me) >= 1e6) continue;
      if (bad) return bad;
    }
    // Position changes no faster than speed, push and wind together; crowd and wall move a bit more.
    const d = me.drive, moved = hypot(me.x - me.px, me.z - me.pz);
    // "Molehill" teleports at once.
    if (d || events.some((e) => e.type === 'cue' && e.id === 'artifact.burrow.out') || me.platform || me.hp <= 0 || s.w.platforms.length) { path = limit = steps = 0; return ''; }
    path += moved; limit += (HERO.run * (1 + CAP.move) + hypot(me.fx, me.fz) + hypot(me.kx, me.kz) * 1.15) * STEP;
    if (++steps < 30) return '';
    const far = path, most = limit;
    path = limit = steps = 0;
    return far > most * 1.05 + 0.5 ? `the hero covered ${far.toFixed(1)} m in half a second, but could only ${most.toFixed(1)}` : '';
  }

  /** Foe windup no shorter than the table, and no hit before the windup. */
  function telegraph(s: Sim, events: readonly GameEvent[]): string {
    const now = s.w.time;
    for (const e of events) {
      if (e.type === 'windup') {
        const row = data.attacks[e.id]?.windup ?? WINDUPS[e.id], a = s.actor(e.actor), dark = DIFFICULTY[s.w.run.difficulty];
        // Died the same tick: no more bonuses, nothing to check the windup against.
        if (row === undefined || !a || a.dead) continue;
        const want = (a?.rank === 'boss' ? row : Math.min(row, Math.max(dark.minWindup, row * dark.windup))) * (1 + (a?.mods.windup ?? 0));
        if (Math.abs(e.time - want) > 0.01) return `${e.id}: windup ${e.time.toFixed(2)} s, by the data ${want.toFixed(2)}`;
        const was = windups.get(e.actor);
        // "Echo" repeats a windup by itself, without pause.
        if (was && was.id === e.id && a && !big(a) && !s.w.mod.ai.echoes.length && now - was.at < was.time + FOES.rest[0] / 2 && now - was.at > STEP / 2) return `${e.id}: new windup after ${(now - was.at).toFixed(2)} s, there was no breather`;
        windups.set(e.actor, { id: e.id, at: now, time: e.time });
      }
      if (e.type === 'interrupted') windups.delete(e.actor);
      if (e.type === 'touch' && e.actor !== s.w.hero.id) {
        const w = windups.get(e.actor);
        if (w?.id === e.id && !s.w.mod.ai.echoes.length && now - w.at < w.time - 2 * STEP) return `${e.id} hit ${(now - w.at).toFixed(2)} s after the start of a ${w.time.toFixed(2)} s windup`;
      }
      if (e.type === 'shot') {
        const shot = s.w.shots.find((o) => o.id === e.shot), a = s.actor(e.owner);
        if (!shot || !a || a.team === 'none' || shot.total) continue;
        const list = (data.foes[a.def] ?? data.guards[a.def])?.attacks.map((id) => data.attacks[id].numbers.speed ?? 0) ?? [], most = a.id === s.w.hero.id ? data.ranged[e.def]?.speed : Math.max(DRAFT_SHOT, ...list);
        if (most && hypot(shot.vx, shot.vz) > most * 1.01) return `projectile ${e.def} flies ${hypot(shot.vx, shot.vz).toFixed(1)} m/s, by the data ${most}`;
      }
    }
    return '';
  }

  /** "Moon Sickle" speeds up only this hit: its signal says by how much. */
  const moon = (events: readonly GameEvent[], hero: Id): number => { const e = events.find((o) => o.type === 'cue' && o.id === 'legend.moon-sickle' && o.actor === hero); return e?.type === 'cue' ? e.value * MOON.max : 0; };
  /** Hero hit tempo and roll length. */
  function tempo(s: Sim, events: readonly GameEvent[]): string {
    const me = s.hero.actor(), now = s.w.time;
    for (const e of events) {
      if (e.type === 'swing' && e.actor === me.id) {
        const f = data.melee[e.id], time = f.hits[e.step].time, fast = 1 + Math.min(CAP.attackSpeed, me.mods.attackSpeed + moon(events, me.id)), late = HERO.swapTouch;
        if (e.total < time / fast - 0.005 || e.total > time / fast + late + 0.005) return `hit ${e.id} lasts ${e.total.toFixed(2)} s, by the data ${(time / fast).toFixed(2)}`;
        if (!swing.broken && now - swing.at < swing.total - 2 * STEP) return `new hit ${e.id} after ${(now - swing.at).toFixed(2)} s, the previous one lasts ${swing.total.toFixed(2)}`;
        swing = { at: now, windup: e.windup, total: e.total, open: true, broken: false };
      }
      if (e.type === 'touch' && e.actor === me.id && swing.open) {
        swing.open = false;
        if (now - swing.at < swing.windup - 2 * STEP) return `hit ${e.id} landed after ${(now - swing.at).toFixed(2)} s, windup ${swing.windup.toFixed(2)}`;
      }
      if (e.type === 'dodge' && e.actor === me.id) {
        // Raft and tram in this same tick carry off a dash's start or end.
        const d = me.drive, rode = s.w.platforms.reduce((most, p) => Math.max(most, hypot(p.x - p.px, p.z - p.pz)), 0);
        if (d?.mode === 'dash' && (hypot(d.x - d.x0, d.z - d.z0) > ROLL.distance + rode + 0.01 || Math.abs(d.time - ROLL.time) > EPS)) return `roll of ${hypot(d.x - d.x0, d.z - d.z0).toFixed(1)} m in ${d.time.toFixed(2)} s, by the data ${ROLL.distance} m in ${ROLL.time}`;
      }
      // Roll, flash, weapon swap, fall and death cut a hit.
      if (['dodge', 'flash', 'equipped', 'heroDown'].includes(e.type) || (e.type === 'hit' && e.target === me.id && e.heavy)) swing.broken = true;
    }
    return '';
  }

  /** A living foe near the hero doesn't stand like a post: walks, hits or waits its turn on the move. Every 10 ticks: more isn't needed. */
  function frozen(s: Sim): string {
    const { w } = s, me = s.hero.actor(), now = w.time;
    if (w.tick % 10) return '';
    if (w.run.over || me.hp <= 0 || me.hidden) { still.clear(); return ''; }
    const alive = new Set<Id>();
    // Mannequin under gaze and Shade in light freeze by rule, and Old Man Stump's decoy doesn't walk at all.
    // Hero rides a raft or cage: unreachable from shore, waiting is rightful.
    for (const a of w.actors) {
      const known = big(a) ? !!s.reg.bosses[a.def] : !!s.reg.mobs[a.def], far = hypot(a.x - me.x, a.z - me.z);
      if (a.team !== 'foe' || !known || a.layer !== 'ground' || a.tempo === 0 || !a.speed || a.action || a.drive || a.wardUntil > now || a.data.peace || a.data.still || a.data.lit || (me.platform && a.platform !== me.platform) || far > NEAR || now - a.bornAt < FROZEN || grid.ray(a.x, a.z, me.x, me.z, true, N) < 1) continue;
      alive.add(a.id);
      // Turning toward a hero circling nearby counts too: hits go only forward.
      const was = still.get(a.id), aside = Math.abs(turn(a.face, atan2(me.z - a.z, me.x - a.x))) > 0.4;
      if (!was || hypot(a.x - was.x, a.z - was.z) > 0.05 || (aside && a.face !== was.face)) { still.set(a.id, { x: a.x, z: a.z, face: a.face, since: now }); continue; }
      was.face = a.face;
      const time = now - was.since, most = FROZEN + (big(a) ? FOES.boss.rest[1] : 0);
      if (time > most && !cornered(s, a)) return `${a.def} stands ${time.toFixed(1)} s at ${far.toFixed(1)} m from the hero, state ${a.ai.state}`;
    }
    for (const id of still.keys()) if (!alive.has(id)) still.delete(id);
    return '';
  }

  return {
    enter(s: Sim): void {
      grid = makeGrid(s, s.map);
      still.clear(); over.clear(); pace.clear(); windups.clear(); drawn.clear(); path = limit = steps = 0; swing = { ...swing, open: false, broken: true };
    },
    /** Swapping items cuts a hit. */
    command(): void { swing.broken = true; },
    walls,
    speed,
    beats: (s: Sim, events: readonly GameEvent[]): string => telegraph(s, events) || tempo(s, events),
    frozen,
  };
}
