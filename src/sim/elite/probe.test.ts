/** Общее для проб элитных и боссов, самих проб здесь нет. Имя .test.ts: только тестам можно брать из соседних модулей. */
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow } from '../../core/make.ts';
import type { Actor, Difficulty } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { atan2, hypot, turn } from '../../core/math.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import type { SimOptions } from '../sim.ts';

/** Чистая арена без камней. */
export function field(difficulty: Difficulty = 'dusk', o: SimOptions = {}): Sim {
  const s = quiet(o, { difficulty });
  s.map.walls.length = 0;
  s.w.navVersion++;
  return s;
}
/** Элитный, который уже в бою, но сам не бьёт: манекен. */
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

/** Все разрешённые пары свойств. */
export function pairs(big = false): [string, string][] {
  const list = Object.values(data.elites).filter((e) => !big || e.bossAllowed), out: [string, string][] = [];
  list.forEach((a, i) => { for (const b of list.slice(i + 1)) if (!a.forbids.includes(b.id) && !b.forbids.includes(a.id)) out.push([a.id, b.id]); });
  return out;
}

/** Кто уже мешал боту, ему первым и достаётся: свечкодув лечит остальных. */
function prey(s: Sim): Actor | null {
  const h = s.hero.actor(), cost = (a: Actor): number => hypot(a.x - h.x, a.z - h.z) - (a.def === 'svechkoduv' ? 100 : 0);
  let best: Actor | null = null;
  for (const a of s.w.actors) if (a.team === 'foe' && !a.dead && a.layer !== 'under' && (!best || cost(a) < cost(best))) best = a;
  return best;
}
/** Бот проб играет по советам таблицы: свечкодува бьёт первым, щитника ждёт спереди, а в его замах катится за спину. */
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
  // Каждые три секунды полсекунды идёт вбок: так обходит камни.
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
