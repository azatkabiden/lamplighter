import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { emptyInput } from '../examples/fight.ts';
import { fingerprint, loadSim } from '../sim.ts';
import { arena, held, item, options, strike } from './probe.test.ts';

type Script = Record<number, Partial<Input> | ((s: Sim) => void)>;

/** Сценарий идёт целиком, потом ещё раз из сохранения каждого шага. Отпечаток обязан сойтись сразу и в конце. */
function everyMoment(s: Sim, script: Script, steps: number, always: Partial<Input> = {}): Sim {
  const go = (to: Sim, n: number): void => {
    const act = script[n];
    if (typeof act === 'function') act(to);
    to.step({ ...emptyInput(), ...always, ...(typeof act === 'object' ? act : {}) });
  };
  const saves: string[] = [];
  for (let n = 0; n < steps; n++) { saves.push(s.save()); go(s, n); }
  const end = fingerprint(s);
  saves.forEach((text, from) => {
    const b = loadSim(text, options);
    assert.equal(b.save(), text, `загрузка на шаге ${from}`);
    for (let n = from; n < steps; n++) go(b, n);
    assert.equal(fingerprint(b), end, `сохранение на шаге ${from}`);
  });
  return s;
}
const kill = (s: Sim): void => strike(s, 1e6);

test('сохранение в любой миг переката, и в последний кадр', () => {
  const s = everyMoment(arena(), { 5: { pressed: ['dodge'], moveX: 1 }, 27: { pressed: ['dodge'], moveX: -1 } }, 70, { moveX: 1 });
  assert.equal(s.w.hero.dodge.charges, 0);
});

test('сохранение вокруг гибели в перекате и до возврата', () => {
  const s = arena();
  s.ai.spawn('dummy', 2.5, 0).hp = 500;
  everyMoment(s, { 2: { pressed: ['dodge'] }, 20: kill }, 170, { moveX: 1 });
  assert.equal(s.w.run.tries, 2);
  assert.ok(s.hero.actor().hp > 0);
});

test('сохранение вокруг гибели во время зелья', () => {
  const s = arena();
  s.hero.actor().hp = 20;
  everyMoment(s, { 2: { pressed: ['potion'] }, 30: kill }, 170);
  assert.equal(s.w.run.tries, 2);
});

test('сохранение вокруг гибели в шаг вспышки', () => {
  const s = arena();
  s.w.hero.flash = 100;
  s.ai.spawn('dummy', 2, 0).hp = 500;
  everyMoment(s, { 3: (to) => { kill(to); to.w.hero.buffered.flash = to.w.time; } }, 150);
  assert.deepEqual([s.w.run.tries, s.w.hero.flash], [2, 0]);
});

test('сохранение вокруг последней гибели', () => {
  const s = arena();
  s.w.run.tries = 1;
  everyMoment(s, { 3: kill }, 150);
  assert.equal(s.w.run.over, 'lost');
});

test('сохранение вокруг смены брони и оружия при 1 здоровье', () => {
  const s = arena(), worn = s.w.profile.worn.armor;
  s.hero.actor().hp = 1;
  const mantle = item(s, 'armor', 'mantle', 7).uid, jacket = item(s, 'armor', 'jacket', 3).uid, axe = item(s, 'melee', 'axe').uid, sling = item(s, 'ranged', 'sling').uid;
  const wear = (uid: string): Partial<Input> => ({ commands: [{ type: 'equip', uid }] });
  everyMoment(s, { 3: wear(mantle), 6: wear(jacket), 9: wear(axe), 12: wear(sling), 40: wear(worn) }, 80, { held: held('melee'), moveX: 1 });
  assert.ok(Math.abs(s.hero.actor().hp - 1) < 1e-9);
});

test('сохранение лёжа, в заморозке и с наполовину нажатым рычагом', () => {
  const s = arena(), lever = s.level.prop('test-lever', 1, 0);
  everyMoment(s, {
    20: (to) => strike(to, 1, { heavy: 1 }),
    100: (to) => to.combat.status(to.hero.actor(), { id: 'frozen', chance: 1, stacks: 1, time: 0, power: 0, scripted: false }, 0, 0),
  }, 220, { held: held('use') });
  assert.ok(lever.uses > 0);
});
