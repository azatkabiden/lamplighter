/** Страж на целой карте с воротами. Пробные куски встают на место настоящих, как в level/play.test.ts. */
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import { data } from '../../../data/index.ts';
import { byId } from '../../../data/units.ts';
import { within } from '../../../data/worlds/place.ts';
import { sampleOf } from '../../../data/worlds/sample/index.ts';
import { emptyInput } from '../../examples/fight.ts';
import { immortal, run, smart } from '../../elite/probe.test.ts';
import { starter } from '../../loot/index.ts';
import { createSim, newProfile } from '../../sim.ts';

const real = { ...data.pieces }, swap = (pieces: typeof data.pieces): void => { for (const id of Object.keys(data.pieces)) delete data.pieces[id]; Object.assign(data.pieces, pieces); };
swap(byId(sampleOf('forest')));
after(() => swap(real));

/** Герой в проёме, бой начат, ворота ещё открыты. */
function arena(seed: number) {
  const s = createSim({ kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 1, seed, conditions: [] }, starter(newProfile()));
  const no = s.map.pieces.findIndex((p) => p.role === 'arena'), room = s.map.pieces[no], me = s.hero.actor();
  const gate = s.map.spots.find((p) => p.kind === 'gate' && within(room, p.x, p.z, -1))!;
  const d = Math.hypot(room.x - gate.x, room.z - gate.z), x = (room.x - gate.x) / d, z = (room.z - gate.z) / d;
  /** Точка на k метров вглубь от ворот. */
  const at = (k: number) => s.nav.nearest(gate.x + x * k, gate.z + z * k, 0.4);
  const go = (k: number): void => { const p = at(k); s.place(me, p.x, p.z); };
  for (const k of [6, 5, 4.7]) { if (s.boss.active()) break; go(k); run(s, 1 / 60); }
  assert.ok(s.boss.active(), 'бой начался');
  return { s, no, room, go, at, gate, a: s.boss.active()! };
}
const shut = (s: Sim, no: number): boolean => s.w.mod.level.rooms[no].gates.length > 0;

test('ворота закрылись, страж и призванные снаружи: их возвращает внутрь', () => {
  const { s, no, room, go, at, a } = arena(1);
  s.boss.summon(a, 'shoroh', 2);
  const all = [a, ...s.w.actors.filter((b) => b.master === a.id)];
  assert.ok(all.every((b) => b.ai.group === 10 + no), 'группа куска');
  assert.equal(s.ai.alive(10 + no), 3);
  // Ворота открыты, пока герой не в куске.
  go(-4);
  run(s, 1 / 60);
  assert.ok(!shut(s, no));
  const out = at(-6);
  for (const b of all) s.place(b, out.x, out.z);
  go(8);
  run(s, 2 / 60);
  assert.ok(shut(s, no));
  for (const b of all) assert.ok(within(room, b.x, b.z), b.def);
});

test('страж оказался за закрытыми воротами: через полторы секунды дома и снова в бою', () => {
  const { s, no, room, go, at, a } = arena(2);
  go(8);
  run(s, 4, {}, immortal(s));
  assert.ok(shut(s, no));
  s.ai.interrupt(a);
  const out = at(-6);
  s.place(a, out.x, out.z);
  run(s, 1.2, {}, immortal(s));
  assert.ok(!within(room, a.x, a.z), 'сначала идёт сам');
  run(s, 0.5, {}, immortal(s));
  assert.ok(within(room, a.x, a.z));
  assert.ok(run(s, 12, {}, immortal(s)).some((e) => e.type === 'windup' && e.actor === a.id));
});

test('бой в проёме: рывки не оставляют стража снаружи, арена проходится', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { s, no, room, go, a } = arena(seed), i = emptyInput();
    let lost = 0, worst = 0;
    // Страж рвётся наружу, герой каждые три секунды то в проёме, то внутри.
    for (let n = 0; n < 60 * 24; n++) {
      immortal(s)();
      if (n % 180 === 0) go(n % 360 ? 8 : 0.5);
      if (n % 180 === 60 && !a.dead) { s.ai.interrupt(a); s.nav.dash(a, s.hero.actor().x * 2 - a.x, s.hero.actor().z * 2 - a.z, 0.5); }
      s.step(emptyInput());
      const out = shut(s, no) && !within(room, a.x, a.z);
      lost = out ? lost + 1 / 60 : 0;
      worst = Math.max(worst, lost);
    }
    assert.ok(worst < 2.5, `${seed}: снаружи ${worst}`);
    // Бот гонится за ближним, а враги соседних кусков за воротами и выходят из очереди снова: убираются каждый шаг.
    const others = (): void => { for (const b of s.w.actors) if (b.team === 'foe' && b.ai.group !== a.ai.group) b.dead = true; };
    go(8);
    for (let n = 0; n < 60 * 120 && !a.dead; n++) { immortal(s)(); others(); s.step(smart(s, i)); }
    run(s, 0.2);
    assert.ok(a.dead && s.w.mod.level.rooms[no].state === 'clear' && !shut(s, no), `${seed}`);
  }
});
