// Первая вылазка ботом: новичок не жмёт клавишу, пока её не подсказали; умелый делает всё сам.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Button } from '../../core/types.ts';
import { PATIENCE } from './hints.ts';
import { play } from './play.ts';

test('новичок: каждая нужная подсказка появилась, помогла и погасла', () => {
  // Кнопка и команда, которых новичок не знает, пока не увидит подсказку и не подержит её на глазах.
  const REACT = 0.6, keys: Partial<Record<Button, string>> = { melee: 'melee', dodge: 'dodge', ranged: 'ranged', flash: 'flash', potion: 'potion', use: 'use', art1: 'artifact', art2: 'artifact' };
  const deeds: Record<string, string> = { equip: 'wear', charmPick: 'charm', charmLevel: 'charm', artifactSlot: 'slot', upgrade: 'forge', travel: 'road' };
  const met = new Map<string, number>(), all = new Set<string>(), bad: string[] = [];
  for (const seed of [3, 8, 4]) {
    met.clear();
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
      for (const [b, id] of Object.entries(keys) as [Button, string][]) if (!can(id)) { input.held[b] = false; input.pressed = input.pressed.filter((x) => x !== b); }
      return { input, ops: ops.filter((o) => o.op !== 'command' || !deeds[o.c.type] || can(deeds[o.c.type])) };
    }, ({ s, worlds }) => worlds > 1 && s.w.run.kind === 'campaign' && s.w.run.level !== '1-1');
    assert.ok(p.s.w.profile.beacons.dusk > 0, `зерно ${seed}: маяк не зажжён`);
    bad.push(...p.bad);
    const list = p.cards;
    console.log(`зерно ${seed}: ${list.map((c) => `${c.id}${c.done ? '✓' : '·'}${c.from.toFixed(0)}+${(c.to - c.from).toFixed(1)}`).join(' ')}\n  реплики: ${p.lines.join(' ')}`);
    for (const c of list) { all.add(c.id); if (c.to - c.from > PATIENCE.show + 1) bad.push(`${c.id} висит ${(c.to - c.from).toFixed(1)} с`); }
    // После дела подсказка не возвращается.
    for (const id of new Set(list.filter((c) => c.done).map((c) => c.id))) if (!list.filter((c) => c.id === id).at(-1)!.done) bad.push(`${id} вернулась после дела`);
    for (const id of ['walk', 'melee', 'dodge', 'ranged', 'use', 'wear', 'charm', 'forge', 'road']) if ((id !== 'use' && !list.some((c) => c.id === id)) || !p.s.w.profile.parts.story!.done.includes(id)) bad.push(`зерно ${seed}: ${id} не показана или не усвоена`);
  }
  assert.deepEqual(bad, []);
  assert.ok(all.has('use'), 'клавишу у предмета издали не показали ни разу');
  assert.ok(all.has('flash') || all.has('potion'), [...all].join());
});

test('умелый: чему научился сам, о том не говорят, и ничего не висит', () => {
  const p = play('strong', 5, 20, (t) => t, ({ worlds }) => worlds > 0), did = new Set(p.story.now ? p.s.w.profile.parts.story!.done : []);
  assert.deepEqual(p.bad, []);
  assert.ok(did.has('walk') && did.has('melee') && did.has('ranged'));
  assert.ok(!p.cards.some((c) => c.id === 'walk'), 'учили ходить того, кто идёт');
  assert.ok(p.cards.length < 10, `подсказок ${p.cards.length}`);
  console.log(`умелый: ${p.cards.map((c) => c.id + (c.done ? '✓' : '·')).join(' ')}`);
});
