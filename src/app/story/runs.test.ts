// Прогоны ботами. Сам ничего не проверяет: novice-*.test.ts и hooligan-*.test.ts зовут их каждый своим процессом.
import assert from 'node:assert/strict';
import type { Button } from '../../core/types.ts';
import { PATIENCE } from './hints.ts';
import { play } from './play.ts';

/** Клавиша и команда, которых новичок не знает, пока не увидит подсказку и не подержит её на глазах. */
const REACT = 0.6, KEYS: Partial<Record<Button, string>> = { melee: 'melee', dodge: 'dodge', ranged: 'ranged', flash: 'flash', potion: 'potion', use: 'use', art1: 'artifact', art2: 'artifact' };
const DEEDS: Record<string, string> = { equip: 'wear', charmPick: 'charm', charmLevel: 'charm', artifactSlot: 'slot', upgrade: 'forge', travel: 'road' };

/** От первого шага до второй вылазки: жмёт только то, что подсказали. Отдаёт подсказки, которые видел. */
export function novice(seed: number): Set<string> {
  const met = new Map<string, number>(), bad: string[] = [];
  let t = 0;
  const p = play('medium', seed, 25, (turn, { s, story }) => {
    t += 1 / 60;
    const h = story.now.hint;
    if (h && !met.has(h.id)) met.set(h.id, t);
    // Вплотную к предмету клавишу рисует экран боя: обучение молчит, но новичок её видит.
    if (s.w.hero.useProp && !met.has('use')) met.set('use', t);
    const can = (id: string): boolean => met.has(id) && t - met.get(id)! > REACT;
    const { input, ops } = turn;
    if (!can('walk')) input.moveX = input.moveZ = 0;
    for (const [b, id] of Object.entries(KEYS) as [Button, string][]) if (!can(id)) { input.held[b] = false; input.pressed = input.pressed.filter((x) => x !== b); }
    return { ...turn, input, ops: ops.filter((o) => o.op !== 'command' || !DEEDS[o.c.type] || can(DEEDS[o.c.type])) };
  }, ({ s, worlds }) => worlds > 1 && s.w.run.kind === 'campaign' && s.w.run.level !== '1-1');
  const list = p.cards, done = p.s.w.profile.parts.story!.done;
  console.log(`зерно ${seed}: ${list.map((c) => `${c.id}${c.done ? '✓' : '·'}${c.from.toFixed(0)}+${(c.to - c.from).toFixed(1)}`).join(' ')}\n  реплики: ${p.lines.join(' ')}`);
  assert.ok(p.s.w.profile.beacons.dusk > 0, 'маяк не зажжён');
  bad.push(...p.bad);
  for (const c of list) {
    const long = c.to - c.from;
    if (long > PATIENCE.show + 1) bad.push(`${c.id} висит ${long.toFixed(1)} с`);
    // Клавишу у предмета вплотную перенимает экран боя.
    if (!c.done && !c.cut && c.id !== 'use' && c.id !== 'hold' && !c.id.startsWith('to.') && long < 1) bad.push(`${c.id} мигнула на ${long.toFixed(1)} с`);
  }
  for (const id of new Set(list.filter((c) => c.done).map((c) => c.id))) if (!list.filter((c) => c.id === id).at(-1)!.done) bad.push(`${id} вернулась после дела`);
  for (const id of ['walk', 'melee', 'dodge', 'ranged', 'use', 'wear', 'charm', 'forge', 'road']) if ((id !== 'use' && !met.has(id)) || !done.includes(id)) bad.push(`${id} не показана или не усвоена`);
  // Говорят по одному разу.
  if (new Set(p.lines).size !== p.lines.length) bad.push(`повтор: ${p.lines.join(' ')}`);
  for (const id of ['say.rescue.zahar:0', 'open.person:zahar:0']) if (!p.lines.includes(id)) bad.push(`не сказано: ${id}`);
  assert.deepEqual(bad, []);
  assert.ok(met.has('flash') || met.has('potion'), [...met.keys()].join());
  return new Set(list.map((c) => c.id));
}
/** Выходы, гибели, пауза, окно и команды невпопад. */
export function hooligan(seed: number): void {
  const p = play('hooligan', seed, 15, (t) => t), m = p.s.w.profile.parts.story!;
  console.log(`хулиган ${seed}: мест ${p.worlds}, подсказок ${p.cards.length}, реплик ${p.lines.length}`);
  assert.deepEqual(p.bad, []);
  for (const id in m.shown) assert.ok(m.shown[id] <= PATIENCE.total, `${id}: ${m.shown[id]}`);
  assert.equal(new Set(m.done).size, m.done.length);
  assert.equal(new Set(m.said).size, m.said.length);
}
