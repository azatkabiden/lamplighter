import type { Content, Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow, shape } from '../../core/make.ts';
import type { Actor } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { charmFactor, growth } from '../../data/formulas.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { makeItem } from '../loot/index.ts';

/** Общее для тестов артефактов. */
export const IDS = Object.keys(data.artifacts);
export const extra: Content[] = [{ bosses: { dummy: { phases: [], think() {} } } }];

/** Пустое поле без камней. Карту после этого не загрузить: для сохранений есть quiet. */
export function field(): Sim {
  const s = quiet({ extra });
  s.map.walls.length = 0;
  for (const p of s.w.props) p.dead = true;
  return s;
}
export function step(s: Sim, seconds: number, i: Partial<Input> = {}): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let n = 0; n < Math.round(seconds * 60); n++) {
    s.step({ ...emptyInput(), aimX: s.w.hero.aimX, aimZ: s.w.hero.aimZ, ...i, pressed: n === 0 ? (i.pressed ?? []) : [], commands: n === 0 ? (i.commands ?? []) : [] });
    seen.push(...s.events);
  }
  return seen;
}
export function cast(s: Sim, id: string, x: number, z = 0): boolean {
  s.w.profile.artifactSlots[0] = id;
  s.w.hero.aimX = x;
  s.w.hero.aimZ = z;
  return s.artifacts.use(0);
}
export const ready = (s: Sim, id: string): boolean => s.ready(`artifact:${id}`);
/** Рост урона артефактов у этого героя. */
export const rise = (s: Sim): number => growth(s.hero.power()) * charmFactor(s.hero.power());
export function wear(s: Sim, family: string, legend = '', power = 1): void {
  const item = makeItem(s.w.profile, 'armor', family, power, legend ? 'legendary' : 'common', legend);
  s.w.profile.bag.push(item);
  s.command({ type: 'equip', uid: item.uid });
}

export const PLACES = ['small', 'normal', 'heavy', 'elite', 'guard', 'boss', 'air', 'under', 'raft', 'wall'] as const;
export type Place = (typeof PLACES)[number];
/** Мишень в (4, 0) от героя в нуле. */
export function target(s: Sim, at: Place): Actor {
  if (at === 'raft') {
    s.map.grounds.push({ kind: 'deep', x: 9, z: 0, hw: 7.8, hd: 10, face: 0, level: 0 });
    s.level.platform({ def: 'raft', path: [{ x: 5, z: 0 }, { x: 11, z: 0 }], hw: 4, hd: 3, speed: 2 });
  }
  if (at === 'wall') s.map.walls.push({ x: 4.9, z: -6, x2: 4.9, z2: 6, r: 0.4, low: false });
  const a = at === 'boss' ? s.boss.start('dummy', 4, 0) : s.ai.spawn('dummy', 4, 0, { rank: at === 'guard' ? 'guard' : 'plain' });
  if (at === 'elite') s.elite.make(a, []);
  Object.assign(a, { weight: at === 'small' ? 'small' : at === 'heavy' || at === 'boss' || at === 'guard' ? 'heavy' : 'normal', speed: 3, hp: 1e4, maxHp: 1e4, layer: at === 'air' ? 'air' : at === 'under' ? 'under' : 'ground' });
  a.r = { small: 0.35, heavy: 0.75, guard: 1.1, boss: 1.5 }[at as string] ?? 0.45;
  // Вступление босса: пока он неуязвим, бить его нечем.
  do step(s, 1 / 60, { aimX: 4 }); while (a.wardUntil > s.w.time);
  return a;
}
export const bite = blow({ tag: 'test.bite', scale: 'raw', base: 10 });
export const spit = blow({ tag: 'test.spit', kind: 'ranged', scale: 'raw', base: 10 });
export const flame = blow({ tag: 'test.fire', kind: 'ranged', element: 'fire', scale: 'raw', base: 0 });
export const kindle = (s: Sim, x: number, z: number): void => { s.combat.strike(shape({ r: 0.2 }), x, z, 0, flame, { source: s.w.hero.id, team: 'hero', x, z }); };
