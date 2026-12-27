import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { hypot } from '../../src/core/math.ts';
import type { Actor, Id } from '../../src/core/types.ts';
import { within } from '../../src/data/worlds/place.ts';
import { checkNumbers } from '../../src/app/save/world.ts';
import { fingerprint, loadSim } from '../../src/sim/sim.ts';
import type { Deed, Watch } from './game.ts';
import { differ, makeLedger } from './ledger.ts';
import type { Fault } from './ledger.ts';
import { makeRooms } from './rooms.ts';
import { makeRules } from './rules.ts';
import { options } from './scene.ts';
import type { Plan } from './scene.ts';
import type { Turn } from './words.ts';

/**
 * What the watchdog catches: NaN; off map and through walls; standing; eternal fight; not finished in time limit; items; embers; experience; reward;
 forbidden command accepted; health; cooldowns; stock; damage, statuses and protection; speed and windup; attempts; level progress; foe frozen; extinguished piling up;
 exit with return changed the game; loaded copy diverged; code error; tick hung; record diverged from game.
 */
export type Kind = 'nan' | 'outside' | 'stuck' | 'endless' | 'late' | 'items' | 'embers' | 'xp' | 'reward' | 'rules' | 'heal' | 'cooldown' | 'ammo' | 'damage' | 'speed' | 'tries' | 'room' | 'idle' | 'leak' | 'resume' | 'save' | 'crash' | 'hang' | 'record';
export interface Found { kind: Kind; step: number; what: string; stack: string }

/** Limits, s: standing still; fight without a single event moving it. Hooligan may stand longer. */
const STUCK = 60, IDLER = 150, ENDLESS = 300, LONG = 120;
/** Full number check every this many ticks; how many ticks a world copy runs alongside. */
const DEEP = 300, BESIDE = 90;
/** Task moved: standing then is no shame. */
const MOVES = new Set(['pickup', 'prop', 'wave', 'travel', 'beacon', 'equipped', 'revive', 'heroDown', 'embers']);
const TURNS = new Set(['kill', 'heroDown', 'phase', 'bossEnd', 'travel', 'beacon', 'runOver']);
/** These foes don't see the hero: not in the fight. */
const AWAY = new Set(['idle', 'sleep', 'home']);

const big = (a: Actor): boolean => a.rank === 'guard' || a.rank === 'boss';

/** Those in the fight: see the hero or near them. Nearest first. */
function foesOf(s: Sim): string {
  const me = s.hero.actor(), far = (a: Actor): number => hypot(a.x - me.x, a.z - me.z);
  const list = s.w.actors.filter((a) => a.team === 'foe' && !a.dead && (!AWAY.has(a.ai.state) || far(a) < 6)).sort((a, b) => far(a) - far(b));
  return list.slice(0, 5).map((a) => `${a.def}#${a.id} ${a.ai.state} ${Math.ceil(a.hp)}/${Math.ceil(a.maxHp)} at ${far(a).toFixed(1)} m${a.wardUntil > s.w.time ? ', invulnerable' : ''}`).join('; ') || 'nobody nearby, the hero alone keeps the fight going';
}

/** Looks at the world after each action and changes nothing in it. */
export function makeGuard(plan: Plan) {
  const ledger = makeLedger(), rules = makeRules(), rooms = makeRooms();
  let s: Sim | null = null, x = 0, z = 0, since = 0, fight = 0, calm = 0, clock = 0, early: Fault = null;
  /** Long fights with one foe, wounded or not: not an error but balance info. */
  const duels = new Map<Id, { def: string; time: number; low: number }>(), long: { def: string; seconds: number }[] = [];
  let beside: { s: Sim; from: Sim; left: number } | null = null, held: { hp: number; flash: number; ammo: number; big: boolean; foes: Map<Id, number> } | null = null;

  const watch: Watch = {
    before(what, now): void {
      if (early) return;
      ledger.before(what, now);
      if (what === 'reload') held = { hp: now.hero.actor().hp, flash: now.w.hero.flash, ammo: now.w.hero.ammo, big: now.w.actors.some(big), foes: new Map(now.w.actors.map((a) => [a.id, a.hp])) };
    },
    after(d: Deed): void {
      if (early) return;
      early = ledger.after(d) ?? (d.what === 'reload' ? returned(d.s) : null);
      if (d.what === 'command') early ??= rules.command(d.s);
      if (d.what === 'step') early ??= rules.after(d.s, d.events) ?? rooms.after(d.s, d.events);
      if (d.what === 'reload' || d.what === 'travel') { const same = d.what === 'reload'; rules.enter(d.s, same); rooms.enter(same); }
    },
  };

  /** After exit with return all as before. Boss fight restarts and what was gained in it is taken: may become less, not more. */
  function returned(now: Sim): Fault {
    const me = now.hero.actor(), h = now.w.hero;
    for (const [name, was, is] of [['health', held!.hp, me.hp], ['flash', held!.flash, h.flash], ['reserve', held!.ammo, h.ammo]] as const) if (is > was + 1e-6 || (!held!.big && is < was - 1e-6)) return { kind: 'resume', what: `${name} before quitting ${was.toFixed(1)}, after return ${is.toFixed(1)}` };
    for (const a of now.w.actors) { const was = held!.foes.get(a.id); if (was !== undefined && a.id !== me.id && !big(a) && a.hp !== was) return { kind: 'resume', what: `${a.def} had ${was.toFixed(1)} health before quitting, after return ${a.hp.toFixed(1)}` }; }
    return null;
  }

  /** Some fighter was wounded more than before: fight moves. */
  function duel(now: Sim, fresh: boolean): boolean {
    let moved = false;
    if (fresh) duels.clear();
    const alive = new Set<Id>();
    for (const a of now.w.actors) {
      if (a.team !== 'foe' || a.dead || a.hp >= a.maxHp) continue;
      alive.add(a.id);
      const d = duels.get(a.id);
      if (!d) { duels.set(a.id, { def: a.def, time: 0, low: a.hp }); moved = true; } else if (a.hp < d.low - a.maxHp * 0.001) { d.low = a.hp; moved = true; }
      if (d && !AWAY.has(a.ai.state) && now.hero.inCombat()) d.time += 1 / 60;
    }
    for (const [id, d] of duels) if (!alive.has(id)) { duels.delete(id); if (d.time > LONG) long.push({ def: d.def, seconds: Math.round(d.time) }); }
    return moved;
  }

  function check(now: Sim, events: readonly GameEvent[], step: number): Fault {
    const me = now.hero.actor(), fresh = now !== s;
    clock += 1 / 60;
    for (const a of now.w.actors) if (!Number.isFinite(a.x + a.z + a.hp + a.vx + a.vz + a.face + a.kx + a.kz)) return { kind: 'nan', what: `${a.def}: x ${a.x}, z ${a.z}, hp ${a.hp}, v ${a.vx} ${a.vz}` };
    for (const list of [now.w.shots, now.w.zones]) for (const o of list) if (!Number.isFinite(o.x + o.z)) return { kind: 'nan', what: `${o.def}: x ${o.x}, z ${o.z}` };
    if (!Number.isFinite(now.w.hero.flash + now.w.hero.ammo)) return { kind: 'nan', what: `flash ${now.w.hero.flash}, reserve ${now.w.hero.ammo}` };
    if (step % DEEP === 0) try { checkNumbers(now.w, ''); } catch (e) { return { kind: 'nan', what: (e as Error).message }; }

    const b = now.map.bounds;
    for (const a of now.w.actors) if (!a.dead && (a.x < b.x0 - 1 || a.x > b.x1 + 1 || a.z < b.z0 - 1 || a.z > b.z1 + 1)) return { kind: 'outside', what: `${a.def} at (${a.x}, ${a.z}), map ${b.x0}…${b.x1} by ${b.z0}…${b.z1}` };
    if (now.map.pieces.length && !now.map.pieces.some((it) => within(it, me.x, me.z, -1))) return { kind: 'outside', what: `the hero is outside the map pieces: (${me.x}, ${me.z})` };
    if (early) return early;

    if (fresh || hypot(me.x - x, me.z - z) > 2 || events.some((e) => MOVES.has(e.type) || (e.type === 'hit' && e.source === me.id && e.amount > 0))) { x = me.x; z = me.z; since = clock; }
    const limit = plan.bot === 'hooligan' ? IDLER : STUCK;
    if (clock - since > limit) return { kind: 'stuck', what: `${limit} s at (${me.x.toFixed(1)}, ${me.z.toFixed(1)}), ${now.w.run.level}` };
    if (now.hero.inCombat()) { fight += 1 / 60; calm = 0; } else if ((calm += 1 / 60) > 5) fight = 0;
    if (duel(now, fresh) || fresh || events.some((e) => TURNS.has(e.type))) fight = 0;
    if (fight > ENDLESS) return { kind: 'endless', what: `${ENDLESS} s of combat with no kills, wounded or deaths: ${foesOf(now)}` };

    if (beside && beside.from === now) {
      if (--beside.left <= 0) {
        const same = fingerprint(beside.s) === fingerprint(now), what = same ? '' : differ(JSON.parse(beside.s.save()), JSON.parse(now.save())) || 'only the field order';
        beside = null;
        if (!same) return { kind: 'save', what: `the loaded copy diverged within ${BESIDE} steps: ${what}` };
      }
    } else beside = null;
    s = now;
    return null;
  }

  return {
    watch,
    /** Finding recorded and play goes on: per-action checks continue. */
    forgive(): void { early = null; },
    /** Before a move: the copy makes the same move. */
    before(now: Sim, turn: Turn, step: number): void {
      if (plan.twin && step % (plan.twin * 60) === plan.twin * 30) beside = { s: loadSim(now.save(), options()), from: now, left: BESIDE };
      if (!beside) return;
      if (beside.from !== now || turn.ops.some((o) => o.op === 'reload')) { beside = null; return; }
      for (const o of turn.ops) if (o.op === 'command') beside.s.command(o.c);
      beside.s.step(turn.input);
    },
    after(now: Sim, events: readonly GameEvent[], step: number): Found | null {
      const f = check(now, events, step);
      return f && { ...f, step, stack: '' };
    },
    /** Fights with one foe longer than two minutes. */
    get long(): readonly { def: string; seconds: number }[] { return [...long, ...[...duels.values()].filter((d) => d.time > LONG).map((d) => ({ def: d.def, seconds: Math.round(d.time) }))]; },
    /** World crashed: what was noticed before matters more. */
    get early(): Fault { return early; },
  };
}
