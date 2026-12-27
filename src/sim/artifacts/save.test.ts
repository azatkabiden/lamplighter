import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { data } from '../../data/index.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { loadSim } from '../sim.ts';
import { cast, extra, flame, IDS, spit } from './probe.test.ts';

/** Input depends only on the tick: a world copy gets the same. */
const input = (n: number): Input => ({ ...emptyInput(), aimX: 4, moveX: n > 6 && n < 50 ? 1 : n > 90 && n < 130 ? -1 : 0, pressed: n === 60 || n === 100 ? ['dodge'] : n === 20 ? ['art1'] : [] });
function events(s: Sim, id: string, n: number): void {
  const me = s.hero.actor();
  // Fire into tar, projectile into the mirror.
  if (n === 80) s.ranged.fire({ def: 'x', owner: me.id, team: 'hero', x: 0, z: 0, face: 0, speed: 20, blow: flame });
  if (n % 40 === 10) s.ranged.fire({ def: 'x', owner: 0, team: 'foe', x: me.x + 2, z: me.z, face: Math.PI, speed: 9, blow: spit });
  // A press waiting for readiness.
  if (n === 18) s.cooldown(`artifact:${id}`, 0.12);
}

for (const id of IDS) test(`save at any moment: ${data.artifacts[id].name}`, () => {
  const s = quiet({ extra });
  s.hero.actor().hp = 60;
  for (const [def, x, z] of [['rustle', 4, 0], ['spitter', 5, 3], ['shieldbearer', 3, -3]] as const) { const a = s.ai.spawn(def, x, z); a.hp = a.maxHp = 5000; a.ai.state = 'chase'; }
  s.step(emptyInput());
  assert.ok(cast(s, id, 4));
  const last = Math.min(780, (Math.max(data.artifacts[id].numbers.time ?? 0, 2.5) + 1) * 60);
  let used = 0;
  for (let n = 0; n < last; n++) {
    // If every next tick matched, everything after will too: there's no state besides what's saved.
    const copy = n < 140 || n > last - 70 || n % 6 === 0 ? loadSim(s.save(), { extra }) : null;
    for (const it of copy ? [s, copy] : [s]) { events(it, id, n); it.step(input(n)); }
    used += s.events.filter((e) => e.type === 'artifact').length;
    if (copy) assert.equal(copy.save(), s.save(), `tick ${n}`);
  }
  // The first use was before the first tick. By the second the hook may have nobody to pull.
  if (id !== 'hook') assert.equal(used, 1, 'press waited for readiness');
});

test('resuming a run mid any action does not break the world', () => {
  for (const id of IDS) {
    const s = quiet({ extra }), a = s.ai.spawn('dummy', 4, 0);
    a.hp = 1000;
    s.step({ ...emptyInput(), aimX: 4 });
    assert.ok(cast(s, id, 4));
    for (let n = 0; n < 10; n++) s.step(input(n));
    const back = loadSim(s.save(), { extra, resume: true });
    for (let n = 0; n < 800; n++) back.step(emptyInput());
    assert.ok(back.save() && back.w.env.foeTempo === 1 && !back.w.walls.length && !back.w.zones.length, id);
    assert.ok(!back.w.props.some((p) => p.def.startsWith('artifact.')) && !back.w.actors.some((o) => o.def === 'artifact.top'), id);
  }
});
