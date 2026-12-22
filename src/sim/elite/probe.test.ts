/** Общее для проб элитных и боссов, самих проб здесь нет. Имя .test.ts: только тестам можно брать из соседних модулей. */
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow } from '../../core/make.ts';
import type { Actor, Difficulty } from '../../core/types.ts';
import { data } from '../../data/index.ts';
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
