/** Shared by elite and boss trials, no trials here. Name is .test.ts: only tests may import from neighbor modules. */
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow } from '../../core/make.ts';
import type { Actor, Difficulty } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { atan2, hypot, turn } from '../../core/math.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import type { SimOptions } from '../sim.ts';

/** Clean arena without stones. */
export function field(difficulty: Difficulty = 'dusk', o: SimOptions = {}): Sim {
  const s = quiet(o, { difficulty });
  s.map.walls.length = 0;
  s.w.navVersion++;
  return s;
}
/** An elite already in combat that doesn't attack itself: a mannequin. */
export function put(s: Sim, props: string[], x = 6, z = 0, def = 'dummy'): Actor {
  const a = s.ai.spawn(def, x, z, { elite: props.map((p) => `elite.${p}`) });
  a.ai.state = 'chase';
  return a;
}
export function run(s: Sim, seconds: number, i: Partial<Input> = {}, each?: () => void): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let n = 0; n < Math.round(seconds * 60); n++) {
    s.step({ ...emptyInput(), ...i, pressed: n ? [] : (i.pressed ?? []) });
    seen.push(...s.events);
    each?.();
  }
  return seen;
}
export const hurt = (s: Sim, a: Actor, base: number, kind: 'melee' | 'flash' | 'ranged' = 'melee'): number =>
  s.combat.hit(a, blow({ tag: 'test', kind, scale: 'raw', base }), { source: s.w.hero.id, team: 'hero', x: s.hero.actor().x, z: s.hero.actor().z });
export const immortal = (s: Sim) => (): void => { const h = s.hero.actor(); h.hp = h.maxHp; };

/** All allowed trait pairs. */
export function pairs(big = false): [string, string][] {
  const list = Object.values(data.elites).filter((e) => !big || e.bossAllowed), out: [string, string][] = [];
  list.forEach((a, i) => { for (const b of list.slice(i + 1)) if (!a.forbids.includes(b.id) && !b.forbids.includes(a.id)) out.push([a.id, b.id]); });
  return out;
}

/** Whoever already bothered the bot gets it first: the Candlesnuff heals the others. */
function prey(s: Sim): Actor | null {
  const h = s.hero.actor(), cost = (a: Actor): number => hypot(a.x - h.x, a.z - h.z) - (a.def === 'candlesnuff' ? 100 : 0);
  let best: Actor | null = null;
  for (const a of s.w.actors) if (a.team === 'foe' && !a.dead && a.layer !== 'under' && (!best || cost(a) < cost(best))) best = a;
  return best;
}
/** The trial bot plays by the table tips: hits the Candlesnuff first, waits for the Shieldbearer in front, rolls behind on its windup. */
export function smart(s: Sim, i: Input): Input {
  const h = s.hero.actor(), a = prey(s);
  i.pressed.length = 0;
  i.moveX = i.moveZ = 0;
  i.held.melee = i.held.ranged = false;
  if (!a) return i;
  const d = hypot(a.x - h.x, a.z - h.z) || 1, x = (a.x - h.x) / d, z = (a.z - h.z) / d, guard = data.foes[a.def]?.numbers.guard;
  i.aimX = a.x; i.aimZ = a.z;
  i.held.melee = d < a.r + 1.9;
  i.held.ranged = d > 5;
  // Every three seconds walks sideways for half a second: that gets around rocks.
  const aside = s.w.tick % 180 < 30 && d > 3;
  if (d > a.r + 1.2) { i.moveX = aside ? -z : x; i.moveZ = aside ? x : z; }
  if (guard && a.action && d < 3 && Math.abs(turn(a.face, atan2(-z, -x))) < 1.2) {
    i.held.melee = false;
    i.moveX = x; i.moveZ = z;
    if (!h.drive && s.w.hero.dodge.charges > 0) i.pressed.push('dodge');
    else { i.moveX = x * 0.3 - z; i.moveZ = z * 0.3 + x; }
  }
  if (s.w.hero.flash >= 100 && d < 4) i.pressed.push('flash');
  return i;
}
